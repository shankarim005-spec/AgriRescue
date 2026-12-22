import { supabase, isSupabaseConfigured } from '../lib/supabaseClient.js';
import { EQUIPMENT_DATA } from '../data/equipmentData.js';
import { addClientNotification } from './notificationService.js';

const SESSION_EMERGENCY_KEY = 'agriresq_emergency_history';
let memoryEmergencyRequests = [];

function getSessionEmergencyRequests() {
  if (typeof window === 'undefined' || typeof sessionStorage === 'undefined') {
    return memoryEmergencyRequests;
  }
  try {
    const raw = sessionStorage.getItem(SESSION_EMERGENCY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return memoryEmergencyRequests;
  }
}

function saveSessionEmergencyRequest(req) {
  if (typeof window === 'undefined' || typeof sessionStorage === 'undefined') {
    memoryEmergencyRequests.unshift(req);
    return;
  }
  try {
    const list = getSessionEmergencyRequests();
    list.unshift(req);
    sessionStorage.setItem(SESSION_EMERGENCY_KEY, JSON.stringify(list));
  } catch (err) {
    console.warn('[AgriResQ Emergency] Failed to save session emergency:', err);
  }
}

/**
 * Submit Emergency SOS Request
 * Persists to public.emergency_requests table in Supabase.
 */
export async function submitEmergencyRequest({
  farmerName,
  phone,
  equipmentNeeded,
  location,
  urgencyReason,
  farmerId = null,
}) {
  const cleanName = farmerName?.trim();
  const cleanPhone = phone?.replace(/\D/g, '') || '';
  const cleanLoc = location?.trim();

  // 1. Validation
  if (!cleanName || cleanName.length < 2) {
    return { success: false, error: 'Please enter a valid contact name (at least 2 characters).' };
  }
  if (!cleanPhone || cleanPhone.length < 10) {
    return { success: false, error: 'Please enter a valid 10-digit direct contact number.' };
  }
  if (!cleanLoc || cleanLoc.length < 3) {
    return { success: false, error: 'Please enter your farm village, landmark, or location.' };
  }
  if (!equipmentNeeded) {
    return { success: false, error: 'Please specify the equipment urgently required.' };
  }

  // 2. Persist to Supabase public.emergency_requests
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from('emergency_requests')
        .insert({
          farmer_id: farmerId,
          farmer_name: cleanName,
          phone: cleanPhone,
          equipment_needed: equipmentNeeded,
          location: cleanLoc,
          urgency_reason: urgencyReason || 'Field work critical emergency',
          status: 'pending',
        })
        .select()
        .single();

      if (error) {
        if (error.message.includes('rate limit')) {
          return {
            success: false,
            error: 'Emergency SOS rate limit reached for this phone number (max 3 requests per 15 min). Please call 1800-AGRI-RESQ directly.',
            isRateLimited: true,
          };
        }
        return { success: false, error: error.message };
      }

      saveSessionEmergencyRequest(data);

      if (farmerId) {
        addClientNotification({
          userId: farmerId,
          title: 'Emergency SOS Transmitted 🚨',
          message: `Urgent request for ${equipmentNeeded} at ${cleanLoc} logged (Ref: #${data.id.slice(0, 8).toUpperCase()}). Rapid coordinator dispatch active.`,
          type: 'emergency',
          referenceId: data.id,
          referenceType: 'emergency',
        });
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('agriresq:emergency_created', { detail: data })
        );
      }

      return {
        success: true,
        savedToDb: true,
        request: data,
        referenceId: data.id.slice(0, 8).toUpperCase(),
        standbyMatches: findStandbyMachines(equipmentNeeded, cleanLoc),
      };
    } catch (err) {
      console.warn('[AgriResQ Emergency] Database insert error, falling back to local dispatch session:', err);
    }
  }

  // 3. Fallback when Supabase unconfigured
  const mockEmergency = {
    id: `local-sos-${Date.now()}`,
    farmer_id: farmerId,
    farmer_name: cleanName,
    phone: cleanPhone,
    equipment_needed: equipmentNeeded,
    location: cleanLoc,
    urgency_reason: urgencyReason,
    status: 'pending',
    created_at: new Date().toISOString(),
    is_local_mock: true,
  };

  saveSessionEmergencyRequest(mockEmergency);

  if (farmerId) {
    addClientNotification({
      userId: farmerId,
      title: 'Emergency SOS Transmitted 🚨',
      message: `Urgent request for ${equipmentNeeded} at ${cleanLoc} logged (Ref: #${mockEmergency.id.slice(-8).toUpperCase()}). Local dispatch active.`,
      type: 'emergency',
      referenceId: mockEmergency.id,
      referenceType: 'emergency',
    });
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('agriresq:emergency_created', { detail: mockEmergency })
    );
  }

  return {
    success: true,
    savedToDb: false,
    request: mockEmergency,
    referenceId: mockEmergency.id.slice(-8).toUpperCase(),
    standbyMatches: findStandbyMachines(equipmentNeeded, cleanLoc),
    notice: 'Emergency alert logged in local dispatch session. For urgent field response, dial toll-free 1800-AGRI-RESQ.',
  };
}

/**
 * Finds standby machines in that category for immediate matching
 */
function findStandbyMachines(equipmentNeeded, location) {
  const keyword = equipmentNeeded.toLowerCase().split(' ')[0];
  const locWord = location.toLowerCase().split(',')[0].trim();

  const candidates = EQUIPMENT_DATA.filter((m) => {
    return (
      m.category.toLowerCase().includes(keyword) ||
      m.type.toLowerCase().includes(keyword) ||
      m.name.toLowerCase().includes(keyword)
    );
  });

  candidates.sort((a, b) => {
    const aLoc = a.location.toLowerCase().includes(locWord) ? 1 : 0;
    const bLoc = b.location.toLowerCase().includes(locWord) ? 1 : 0;
    return bLoc - aLoc;
  });

  return candidates.slice(0, 2).map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    location: item.location,
    distance: item.distance || '3.5 km away',
    ownerName: item.owner?.name || 'Local Standby Partner',
    ownerPhone: item.owner?.phone || 'Dispatched via Dispatch Center',
  }));
}

/**
 * Fetch all emergency requests for the current user or phone
 */
export async function fetchUserEmergencyRequests(userId, phone = '') {
  let dbList = [];
  if (isSupabaseConfigured && (userId || phone)) {
    try {
      let query = supabase.from('emergency_requests').select('*').order('created_at', { ascending: false });

      if (userId) {
        query = query.eq('farmer_id', userId);
      } else if (phone) {
        query = query.eq('phone', phone.replace(/\D/g, ''));
      }

      const { data, error } = await query;
      if (!error && data) {
        dbList = data;
      }
    } catch (err) {
      console.warn('[AgriResQ Emergency] Fetch error:', err);
    }
  }

  const sessionList = getSessionEmergencyRequests();
  return [...dbList, ...sessionList];
}

/**
 * Fetch all emergency requests for platform administrators
 */
export async function fetchAdminEmergencyRequests() {
  let dbList = [];
  let dbError = null;

  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from('emergency_requests')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('[AgriResQ Emergency] Admin fetch error:', error);
        dbError = error.message || 'Failed to fetch emergency requests from database.';
      } else if (data) {
        dbList = data;
      }
    } catch (err) {
      console.warn('[AgriResQ Emergency] Exception in fetchAdminEmergencyRequests:', err);
      dbError = err.message || 'An unexpected error occurred while querying emergency requests.';
    }
  }

  const sessionList = getSessionEmergencyRequests();
  // Filter out duplicates if session records share IDs
  const seen = new Set(dbList.map((r) => r.id));
  const combined = [...dbList];
  for (const item of sessionList) {
    if (!seen.has(item.id)) {
      combined.push(item);
    }
  }
  combined.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

  if (dbError) {
    return {
      success: false,
      error: dbError,
      data: combined,
    };
  }

  return { success: true, data: combined };
}

/**
 * Update an emergency request status (Admins or assigned coordinators)
 * Allowed statuses: 'pending', 'assigned', 'dispatched', 'resolved', 'cancelled'
 */
export async function updateEmergencyRequestStatus({
  requestId,
  status,
  responseNotes = '',
  assignedOwnerId = null,
}) {
  if (typeof requestId === 'string' && requestId.startsWith('local-sos-')) {
    const list = getSessionEmergencyRequests();
    const idx = list.findIndex((r) => r.id === requestId);
    if (idx !== -1) {
      list[idx].status = status;
      if (responseNotes) list[idx].response_notes = responseNotes;
      if (assignedOwnerId) list[idx].assigned_owner_id = assignedOwnerId;
      list[idx].updated_at = new Date().toISOString();

      if (typeof window !== 'undefined' && typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(SESSION_EMERGENCY_KEY, JSON.stringify(list));
      }

      const req = list[idx];
      if (req.farmer_id) {
        addClientNotification({
          userId: req.farmer_id,
          title: status === 'dispatched' ? 'Emergency Dispatch Active! 🚨' : 'Emergency Status Updated',
          message: `Your SOS for ${req.equipment_needed} status is now: ${status.toUpperCase()}.${responseNotes ? ` Note: ${responseNotes}` : ''}`,
          type: 'emergency',
          referenceId: req.id,
          referenceType: 'emergency',
        });
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('agriresq:emergency_updated', {
            detail: { requestId, status, responseNotes, assignedOwnerId },
          })
        );
      }

      return { success: true, request: list[idx] };
    }
    return { success: false, error: 'Emergency request not found in session.' };
  }

  if (!isSupabaseConfigured || !requestId) {
    return { success: false, error: 'Database is not configured.' };
  }

  try {
    const payload = {
      status,
      updated_at: new Date().toISOString(),
    };
    if (responseNotes) payload.response_notes = responseNotes;
    if (assignedOwnerId) payload.assigned_owner_id = assignedOwnerId;

    const { data, error } = await supabase
      .from('emergency_requests')
      .update(payload)
      .eq('id', requestId)
      .select()
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    if (data?.farmer_id) {
      addClientNotification({
        userId: data.farmer_id,
        title: status === 'dispatched' ? 'Emergency Dispatch Active! 🚨' : 'Emergency Status Updated',
        message: `Your SOS for ${data.equipment_needed} status is now: ${status.toUpperCase()}.${responseNotes ? ` Note: ${responseNotes}` : ''}`,
        type: 'emergency',
        referenceId: data.id,
        referenceType: 'emergency',
      });
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('agriresq:emergency_updated', {
          detail: { requestId, status, responseNotes, assignedOwnerId },
        })
      );
    }

    return { success: true, request: data };
  } catch (err) {
    return { success: false, error: err.message };
  }
}
