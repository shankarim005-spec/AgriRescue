import { supabase, isSupabaseConfigured } from '../lib/supabaseClient.js';
import { isUuid } from './equipmentService.js';
import { addClientNotification } from './notificationService.js';

// In-memory & local session booking registry
const SESSION_BOOKINGS_KEY = 'agriresq_session_bookings';
let memoryBookings = [];

function getSessionBookings() {
  if (typeof window === 'undefined' || typeof sessionStorage === 'undefined') {
    return memoryBookings;
  }
  try {
    const raw = sessionStorage.getItem(SESSION_BOOKINGS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return memoryBookings;
  }
}

function saveSessionBooking(booking) {
  if (typeof window === 'undefined' || typeof sessionStorage === 'undefined') {
    memoryBookings.unshift(booking);
    return;
  }
  try {
    const list = getSessionBookings();
    list.unshift(booking);
    sessionStorage.setItem(SESSION_BOOKINGS_KEY, JSON.stringify(list));
  } catch (err) {
    console.warn('[AgriResQ Bookings] Failed to save session booking:', err);
  }
}

/**
 * Validates and submits an equipment booking request.
 * Strictly adheres to Resource Allocation requirements:
 * 1. Validates equipment selection, dates, duration, slots, contact info, and pricing.
 * 2. Prevents self-booking by equipment owners.
 * 3. Prevents calendar and database overlapping reservation conflicts.
 * 4. Saves confirmed records to Supabase public.bookings with full schema integrity.
 * 5. Dispatches reactive events so Owner Portal and Farmer My Bookings refresh dynamically.
 */
export async function createBooking({
  equipment,
  bookingDate,
  timeSlot,
  durationHours,
  farmerName,
  phone,
  farmAddress = 'Local Farm',
  needOperator = true,
  user = null,
  profile = null,
}) {
  if (!equipment) {
    return { success: false, error: 'No equipment selected for booking.' };
  }

  const cleanName = farmerName?.trim();
  const cleanPhone = phone?.replace(/\D/g, '') || '';
  const duration = Number(durationHours);
  const todayStr = new Date().toISOString().split('T')[0];

  // 1. Validation
  if (!cleanName || cleanName.length < 2) {
    return { success: false, error: 'Please enter a valid farmer name (at least 2 characters).' };
  }
  if (!cleanPhone || cleanPhone.length < 10) {
    return { success: false, error: 'Please enter a valid 10-digit contact phone number.' };
  }
  if (!bookingDate) {
    return { success: false, error: 'Please select a booking date.' };
  }
  if (bookingDate < todayStr) {
    return { success: false, error: 'Booking date cannot be in the past.' };
  }
  if (!duration || duration < 1 || duration > 168) {
    return { success: false, error: 'Duration must be between 1 and 168 hours.' };
  }

  const validTimeSlots = [
    'Morning Slot (6 AM - 12 PM)',
    'Afternoon Slot (12 PM - 6 PM)',
    'Full Day (24h)',
    'Multi-Day Lease',
  ];
  if (!validTimeSlots.includes(timeSlot)) {
    return { success: false, error: 'Please select a recognized time slot.' };
  }

  const pricePerHour = Number(equipment.pricePerHour) || 
    parseInt(String(equipment.samplePrice || '').replace(/[^0-9]/g, ''), 10) || 
    1200;
  const estimatedCost = pricePerHour * duration;

  // 2. Prevent Self-Booking
  const ownerId = equipment.owner_id || (typeof equipment.owner === 'object' ? equipment.owner?.id : null);
  if (user && ownerId && user.id === ownerId) {
    return {
      success: false,
      error: 'Self-Booking Blocked: You cannot book your own equipment listing.',
    };
  }

  // 3. Conflict Check: Static equipment calendar
  if (Array.isArray(equipment.bookedDates) && equipment.bookedDates.includes(bookingDate)) {
    return {
      success: false,
      error: `Schedule Conflict: ${equipment.name} is already committed on ${bookingDate}. Please choose another date.`,
    };
  }

  // 4. Conflict Check: Active session storage
  const sessionList = getSessionBookings();
  const sessionConflict = sessionList.find(
    (b) => b.equipment_id === equipment.id && b.booking_date === bookingDate && b.time_slot === timeSlot && b.status !== 'cancelled' && b.status !== 'rejected'
  );
  if (sessionConflict) {
    return {
      success: false,
      error: `Booking Conflict: ${equipment.name} is already reserved for ${bookingDate} (${timeSlot}) in this session.`,
    };
  }

  // Calculate canonical start_time and end_time ISO strings
  const baseDate = new Date(`${bookingDate}T00:00:00Z`);
  const startTime = new Date(baseDate);
  let endTime = new Date(baseDate);

  if (timeSlot === 'Morning Slot (6 AM - 12 PM)') {
    startTime.setUTCHours(6, 0, 0, 0);
    endTime.setUTCHours(12, 0, 0, 0);
  } else if (timeSlot === 'Afternoon Slot (12 PM - 6 PM)') {
    startTime.setUTCHours(12, 0, 0, 0);
    endTime.setUTCHours(18, 0, 0, 0);
  } else if (timeSlot === 'Full Day (24h)') {
    startTime.setUTCHours(0, 0, 0, 0);
    endTime.setUTCDate(endTime.getUTCDate() + 1);
  } else {
    // Multi-Day Lease
    startTime.setUTCHours(0, 0, 0, 0);
    endTime = new Date(startTime.getTime() + duration * 3600 * 1000);
  }

  const equipmentHasDbUuid = isUuid(equipment.id);

  // 5. Case A: Supabase insertion (Authenticated user + valid equipment UUID)
  if (isSupabaseConfigured && user && equipmentHasDbUuid) {
    try {
      const insertPayload = {
        equipment_id: equipment.id,
        farmer_id: user.id,
        owner_id: ownerId || user.id, // Trigger will overwrite with authoritative v_machine.owner_id
        booking_date: bookingDate,
        time_slot: timeSlot,
        duration_hours: duration,
        start_time: startTime.toISOString(),
        end_time: endTime.toISOString(),
        need_operator: Boolean(needOperator !== false),
        hourly_rate_snapshot: pricePerHour,
        estimated_cost: estimatedCost,
        farmer_name: cleanName,
        contact_phone: cleanPhone,
        farm_address: farmAddress || profile?.location || equipment.location || 'Local Farm',
        status: 'pending',
      };

      const { data: createdBooking, error: insertError } = await supabase
        .from('bookings')
        .insert(insertPayload)
        .select()
        .single();

      if (insertError) {
        let friendlyMsg = insertError.message;
        if (insertError.message.includes('Booking conflict') || insertError.message.includes('overlapping')) {
          friendlyMsg = `Schedule Conflict: ${equipment.name} is already booked for an overlapping time window. Please select another date or slot.`;
        } else if (insertError.message.includes('cannot book your own equipment')) {
          friendlyMsg = 'Self-Booking Blocked: You cannot book your own equipment listing.';
        } else if (insertError.message.includes('not available')) {
          friendlyMsg = `Unavailable: ${equipment.name} is currently not available for rental.`;
        }
        return { success: false, error: friendlyMsg };
      }

      // Notify owner and farmer of new booking request
      if (ownerId) {
        addClientNotification({
          userId: ownerId,
          title: 'New Booking Request',
          message: `Farmer ${cleanName} requested ${equipment.name} for ${bookingDate} (${timeSlot}).`,
          type: 'booking',
          referenceId: createdBooking.id,
          referenceType: 'booking',
        });
      }
      if (user?.id) {
        addClientNotification({
          userId: user.id,
          title: 'Booking Request Submitted',
          message: `Your booking request for ${equipment.name} on ${bookingDate} (${timeSlot}) was placed.`,
          type: 'booking',
          referenceId: createdBooking.id,
          referenceType: 'booking',
        });
      }

      // Dispatch event for reactive updates in OwnerPortal and MyBookingsModal
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('agriresq:booking_created', { detail: createdBooking })
        );
      }

      return {
        success: true,
        savedToDb: true,
        booking: createdBooking,
        estimatedCost,
        pricePerHour,
      };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  // 6. Case B: Development / Local Catalog Mode (Transparent Fallback)
  const localBooking = {
    id: `local-${Date.now()}`,
    equipment_id: equipment.id,
    equipment_name: equipment.name,
    equipment_category: equipment.category,
    farmer_id: user?.id || null,
    owner_id: ownerId || 'demo-owner',
    booking_date: bookingDate,
    time_slot: timeSlot,
    duration_hours: duration,
    start_time: startTime.toISOString(),
    end_time: endTime.toISOString(),
    need_operator: Boolean(needOperator !== false),
    farmer_name: cleanName,
    contact_phone: cleanPhone,
    farm_address: farmAddress || profile?.location || equipment.location || 'Local Farm',
    hourly_rate_snapshot: pricePerHour,
    estimated_cost: estimatedCost,
    status: 'pending',
    created_at: new Date().toISOString(),
    is_local_mock: true,
  };

  saveSessionBooking(localBooking);

  // Notify owner and farmer for local dev session
  if (ownerId) {
    addClientNotification({
      userId: ownerId,
      title: 'New Booking Request',
      message: `Farmer ${cleanName} requested ${equipment.name} for ${bookingDate} (${timeSlot}).`,
      type: 'booking',
      referenceId: localBooking.id,
      referenceType: 'booking',
    });
  }
  if (user?.id) {
    addClientNotification({
      userId: user.id,
      title: 'Booking Request Submitted',
      message: `Your booking request for ${equipment.name} on ${bookingDate} (${timeSlot}) was placed.`,
      type: 'booking',
      referenceId: localBooking.id,
      referenceType: 'booking',
    });
  }

  // Dispatch event for reactive UI update
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('agriresq:booking_created', { detail: localBooking })
    );
  }

  let notice = '';
  if (!isSupabaseConfigured) {
    notice = 'Supabase environment variables not configured. Booking saved in local browser session.';
  } else if (!user) {
    notice = 'You are currently not signed in. Please sign in to permanently persist bookings in Supabase.';
  } else if (!equipmentHasDbUuid) {
    notice = `Machinery '${equipment.name}' is from the development catalog without a UUID in public.equipment. Registering this machinery in the database will enable direct persistence.`;
  }

  return {
    success: true,
    savedToDb: false,
    booking: localBooking,
    estimatedCost,
    pricePerHour,
    notice,
  };
}

/**
 * Fetch all bookings for the currently authenticated user (farmer or equipment owner)
 * Authorized by Supabase RLS policy `bookings_select_participants`
 * (auth.uid() = farmer_id OR auth.uid() = owner_id OR is_admin(auth.uid()))
 */
export async function fetchFarmerBookings(userId) {
  let dbBookings = [];
  let queryError = null;

  if (isSupabaseConfigured && userId) {
    try {
      const { data, error } = await supabase
        .from('bookings')
        .select(`
          *,
          equipment:equipment_id (
            id,
            name,
            category,
            image_url,
            location
          )
        `)
        .or(`farmer_id.eq.${userId},owner_id.eq.${userId}`)
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('[AgriResQ Bookings] Failed to query bookings:', error);
        queryError = error.message;
      } else if (data) {
        dbBookings = data
          .filter((b) => isUuid(b.id) && isUuid(b.equipment_id))
          .map((b) => ({
            ...b,
            isLiveDatabase: true,
            is_session_only: false,
          }));
      }
    } catch (err) {
      console.warn('[AgriResQ Bookings] Failed to query bookings:', err);
      queryError = err.message || 'Network query failure';
    }
  }

  // Combine with session bookings for transparent presentation
  const sessionList = getSessionBookings()
    .filter((b) => !userId || b.farmer_id === userId || b.owner_id === userId || b.is_local_mock)
    .map((b) => ({
      ...b,
      isLiveDatabase: false,
      is_session_only: true,
      equipment: {
        id: b.equipment_id,
        name: b.equipment_name || 'Agricultural Machine',
        category: b.equipment_category || 'Equipment',
        image_url: b.equipment_image_url || null,
        location: b.farm_address || 'Local Region',
      },
    }));

  const allBookings = [...dbBookings, ...sessionList];
  allBookings.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

  if (queryError) {
    allBookings.error = queryError;
  }

  return allBookings;
}

/**
 * Fetch incoming booking requests for an equipment owner
 */
export async function fetchOwnerBookings(ownerId) {
  let dbBookings = [];
  let queryError = null;

  if (isSupabaseConfigured && ownerId) {
    try {
      const { data, error } = await supabase
        .from('bookings')
        .select(`
          *,
          equipment:equipment_id (
            id,
            name,
            category,
            image_url,
            location
          )
        `)
        .eq('owner_id', ownerId)
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('[AgriResQ Bookings] Error querying owner bookings:', error);
        queryError = error.message;
      } else if (data) {
        dbBookings = data
          .filter((b) => isUuid(b.id) && isUuid(b.equipment_id))
          .map((b) => ({
            ...b,
            isLiveDatabase: true,
            is_session_only: false,
          }));
      }
    } catch (err) {
      console.warn('[AgriResQ Bookings] Exception in fetchOwnerBookings:', err);
      queryError = err.message || 'Network query failure';
    }
  }

  // Merge session bookings for local testing/demo listings
  const sessionList = getSessionBookings()
    .filter((b) => !ownerId || b.owner_id === ownerId || b.is_local_mock)
    .map((b) => ({
      ...b,
      isLiveDatabase: false,
      is_session_only: true,
      equipment: {
        id: b.equipment_id,
        name: b.equipment_name || 'Agricultural Machinery',
        category: b.equipment_category || 'Equipment',
        image_url: b.equipment_image_url || null,
        location: b.farm_address || 'Local Region',
      },
    }));

  const combined = [...dbBookings, ...sessionList];
  combined.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

  if (queryError) {
    return { success: false, error: queryError, data: combined };
  }

  return { success: true, data: combined };
}

/**
 * Fetch all platform bookings (Platform Admin only)
 * Authorized by Supabase RLS policy `bookings_select_participants` via public.is_admin(auth.uid())
 */
export async function fetchAdminBookings() {
  let dbBookings = [];
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from('bookings')
        .select(`
          *,
          equipment:equipment_id (
            id,
            name,
            category,
            location
          )
        `)
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('[AgriResQ Bookings] Error querying admin bookings:', error);
        return { success: false, error: error.message, data: [] };
      } else if (data) {
        dbBookings = data
          .filter((b) => isUuid(b.id) && isUuid(b.equipment_id))
          .map((b) => ({
            ...b,
            isLiveDatabase: true,
            is_session_only: false,
          }));
      }
    } catch (err) {
      console.warn('[AgriResQ Bookings] Exception in fetchAdminBookings:', err);
      return { success: false, error: err.message, data: [] };
    }
  }

  // Merge session bookings for local testing/demo listings
  const sessionList = getSessionBookings().map((b) => ({
    ...b,
    isLiveDatabase: false,
    is_session_only: true,
    equipment: {
      id: b.equipment_id,
      name: b.equipment_name || 'Agricultural Machinery',
      category: b.equipment_category || 'Equipment',
      location: b.farm_address || 'Local Region',
    },
  }));

  const combined = [...dbBookings, ...sessionList];
  combined.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

  return { success: true, data: combined };
}

/**
 * Update booking status (Owner accepts/rejects, or Farmer cancels)
 */
export async function updateBookingStatus(bookingId, newStatus, reason = '') {
  if (typeof bookingId === 'string' && bookingId.startsWith('local-')) {
    // Update local session storage booking
    const list = getSessionBookings();
    const idx = list.findIndex((b) => b.id === bookingId);
    if (idx !== -1) {
      list[idx].status = newStatus;
      list[idx].status_reason = reason;
      list[idx].updated_at = new Date().toISOString();
      if (typeof window !== 'undefined' && typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(SESSION_BOOKINGS_KEY, JSON.stringify(list));
      }

      const b = list[idx];
      if (newStatus === 'confirmed') {
        addClientNotification({
          userId: b.farmer_id || 'demo-farmer',
          title: 'Booking Confirmed! 🎉',
          message: `Your reservation for ${b.equipment_name || 'equipment'} on ${b.booking_date} has been confirmed by the owner.`,
          type: 'booking',
          referenceId: b.id,
          referenceType: 'booking',
        });
      } else if (newStatus === 'rejected') {
        addClientNotification({
          userId: b.farmer_id || 'demo-farmer',
          title: 'Booking Request Declined',
          message: `Your reservation request for ${b.equipment_name || 'equipment'} on ${b.booking_date} was declined by the owner.${reason ? ` Reason: ${reason}` : ''}`,
          type: 'booking',
          referenceId: b.id,
          referenceType: 'booking',
        });
      } else if (newStatus === 'cancelled') {
        addClientNotification({
          userId: b.owner_id || 'demo-owner',
          title: 'Booking Cancelled',
          message: `Reservation for ${b.equipment_name || 'equipment'} on ${b.booking_date} was cancelled by the farmer.`,
          type: 'booking',
          referenceId: b.id,
          referenceType: 'booking',
        });
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('agriresq:booking_updated', {
            detail: { bookingId, newStatus, reason },
          })
        );
      }

      return { success: true, booking: list[idx] };
    }
    return { success: false, error: 'Booking not found.' };
  }

  if (!isSupabaseConfigured || !bookingId) {
    return { success: false, error: 'Database is not configured.' };
  }

  try {
    const payload = {
      status: newStatus,
      updated_at: new Date().toISOString(),
    };
    if (reason) payload.status_reason = reason;

    const { data, error } = await supabase
      .from('bookings')
      .update(payload)
      .eq('id', bookingId)
      .select(`
        *,
        equipment:equipment_id (
          name
        )
      `)
      .single();

    if (error) return { success: false, error: error.message };

    const b = data;
    const equipName = b.equipment?.name || 'machinery';

    if (newStatus === 'confirmed') {
      addClientNotification({
        userId: b.farmer_id,
        title: 'Booking Confirmed! 🎉',
        message: `Your reservation for ${equipName} on ${b.booking_date} (${b.time_slot}) has been confirmed by the owner.`,
        type: 'booking',
        referenceId: b.id,
        referenceType: 'booking',
      });
    } else if (newStatus === 'rejected') {
      addClientNotification({
        userId: b.farmer_id,
        title: 'Booking Request Declined',
        message: `Your reservation request for ${equipName} on ${b.booking_date} was declined by the owner.${reason ? ` (${reason})` : ''}`,
        type: 'booking',
        referenceId: b.id,
        referenceType: 'booking',
      });
    } else if (newStatus === 'cancelled') {
      addClientNotification({
        userId: b.owner_id,
        title: 'Booking Cancelled',
        message: `Farmer ${b.farmer_name} cancelled the booking for ${equipName} on ${b.booking_date}.`,
        type: 'booking',
        referenceId: b.id,
        referenceType: 'booking',
      });
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('agriresq:booking_updated', {
          detail: { bookingId, newStatus, reason },
        })
      );
    }

    return { success: true, booking: data };
  } catch (err) {
    return { success: false, error: err.message };
  }
}
