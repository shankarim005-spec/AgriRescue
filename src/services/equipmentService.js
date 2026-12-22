import { supabase, isSupabaseConfigured } from '../lib/supabaseClient.js';
import { EQUIPMENT_DATA } from '../data/equipmentData.js';

/**
 * Checks if a string is a valid UUID format
 */
export const isUuid = (val) => {
  return typeof val === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
};

/**
 * Fetches public verified equipment from Supabase.
 * Merges live database records with development seed data (placing live records first),
 * and clearly tags each record to distinguish live database vs demo catalog entries.
 */
export async function fetchPublicEquipment(filters = {}) {
  const { category, location, date, query, sortBy = 'nearest' } = filters;
  let liveItems = [];

  if (isSupabaseConfigured) {
    try {
      let req = supabase
        .from('equipment')
        .select(`
          id,
          name,
          category,
          type,
          description,
          image_url,
          location,
          distance_label,
          latitude,
          longitude,
          price_per_hour,
          price_label,
          status,
          is_available,
          rating,
          rating_count,
          specs,
          owner_id,
          created_at
        `)
        .in('status', ['Available Now', 'Booked']);

      if (category && category !== 'All Equipment' && category !== 'More') {
        req = req.ilike('category', `%${category}%`);
      }

      if (location && location !== 'All Regions' && location !== 'All Locations') {
        const cleanLoc = location.split(',')[0].trim();
        req = req.ilike('location', `%${cleanLoc}%`);
      }

      const { data, error } = await req.order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        // Map database records to normalized frontend shape (only valid UUIDs)
        liveItems = data
          .filter((item) => isUuid(item.id))
          .map((item) => ({
            id: item.id,
            name: item.name,
            category: item.category,
            type: item.type,
            description: item.description,
            image: (item.image_url && item.image_url.trim()) ? item.image_url.trim() : '/images/equipment-placeholder.svg',
            location: item.location,
            distance: item.distance_label || 'Local Hub',
            samplePrice: `₹${Number(item.price_per_hour).toLocaleString()} / hr`,
            pricePerHour: Number(item.price_per_hour),
            priceLabel: item.price_label || 'Hourly rental rate',
            status: item.status,
            available: item.is_available ?? (item.status === 'Available Now'),
            bookedDates: [],
            rating: `${Number(item.rating || 4.8).toFixed(1)} (${item.rating_count || 12} reviews)`,
            owner: {
              id: item.owner_id,
              name: 'Verified Partner',
              location: item.location,
              verified: true,
            },
            specs: Array.isArray(item.specs) ? item.specs : [],
            isLiveDatabase: true,
            isDevelopmentData: false,
          }));
      }
    } catch (err) {
      console.warn('[AgriResQ Equipment] Database fetch error, falling back to seed data:', err.message);
    }
  }

  // Development Fallback: clearly identified as Development Data (Requirement 5)
  const devItems = EQUIPMENT_DATA.map((item) => ({
    ...item,
    isLiveDatabase: false,
    isDevelopmentData: true,
  }));

  // Place live verified equipment at the top, followed by clearly distinguished seed items
  const combined = [...liveItems, ...devItems];
  return applyLocalFiltering(combined, { category, location, date, query, sortBy });
}

/**
 * Filter and sort helper
 */
function applyLocalFiltering(items, { category, location, date, query, sortBy }) {
  let filtered = [...items];

  if (category && category !== 'All Equipment' && category !== 'More') {
    filtered = filtered.filter((i) =>
      i.category.toLowerCase().includes(category.toLowerCase()) ||
      i.type.toLowerCase().includes(category.toLowerCase())
    );
  }

  if (location && location !== 'All Regions' && location !== 'All Locations') {
    const loc = location.split(',')[0].trim().toLowerCase();
    filtered = filtered.filter((i) => i.location.toLowerCase().includes(loc));
  }

  if (query && query.trim()) {
    const q = query.trim().toLowerCase();
    filtered = filtered.filter((i) =>
      i.name.toLowerCase().includes(q) ||
      i.description.toLowerCase().includes(q) ||
      i.location.toLowerCase().includes(q)
    );
  }

  if (date) {
    filtered = filtered.filter((i) => {
      if (Array.isArray(i.bookedDates) && i.bookedDates.includes(date)) return false;
      return true;
    });
  }

  if (sortBy === 'price-low' || sortBy === 'price-asc') {
    filtered.sort((a, b) => (a.pricePerHour || 0) - (b.pricePerHour || 0));
  } else if (sortBy === 'price-high' || sortBy === 'price-desc') {
    filtered.sort((a, b) => (b.pricePerHour || 0) - (a.pricePerHour || 0));
  } else if (sortBy === 'rating') {
    filtered.sort((a, b) => parseFloat(b.rating) - parseFloat(a.rating));
  } else if (sortBy === 'nearest') {
    // Prioritize live verified records, then proximity
    filtered.sort((a, b) => {
      if (a.isLiveDatabase && !b.isLiveDatabase) return -1;
      if (!a.isLiveDatabase && b.isLiveDatabase) return 1;
      const distA = parseFloat(a.distance) || 0;
      const distB = parseFloat(b.distance) || 0;
      return distA - distB;
    });
  }

  return filtered;
}

/**
 * Fetch equipment owned by a specific user (Owner Portal)
 */
export async function fetchOwnerEquipment(ownerId) {
  if (!isSupabaseConfigured || !ownerId) {
    return { success: false, data: [] };
  }

  try {
    const { data, error } = await supabase
      .from('equipment')
      .select('*')
      .eq('owner_id', ownerId)
      .order('created_at', { ascending: false });

    if (error) return { success: false, error: error.message, data: [] };
    return { success: true, data: data || [] };
  } catch (err) {
    return { success: false, error: err.message, data: [] };
  }
}

/**
 * Create a new equipment listing (Verified Equipment Owners only)
 */
export async function createEquipmentListing({
  ownerId,
  name,
  category,
  type,
  description,
  imageUrl,
  location,
  pricePerHour,
  specs = [],
}) {
  if (!isSupabaseConfigured || !ownerId) {
    return { success: false, error: 'Database is not configured or user is unauthenticated.' };
  }

  const cleanName = name?.trim();
  const cleanLoc = location?.trim();
  const numericPrice = Number(pricePerHour);

  if (!cleanName || cleanName.length < 3) {
    return { success: false, error: 'Equipment name must be at least 3 characters.' };
  }

  if (!numericPrice || numericPrice < 100 || numericPrice > 50000) {
    return { success: false, error: 'Hourly rental rate must be between ₹100 and ₹50,000.' };
  }

  // Pre-validate that owner is verified and has owner or admin role
  try {
    const { data: ownerProfile, error: profileErr } = await supabase
      .from('profiles')
      .select('id, role, is_verified')
      .eq('id', ownerId)
      .maybeSingle();

    if (!profileErr && ownerProfile) {
      if (!ownerProfile.is_verified || (ownerProfile.role !== 'equipment_owner' && ownerProfile.role !== 'admin')) {
        return {
          success: false,
          error: 'Forbidden: Only approved and verified equipment owners can publish equipment listings.'
        };
      }
    }
  } catch (err) {
    console.warn('[AgriResQ Equipment] Profile check note:', err);
  }

  const defaultSpecs = Array.isArray(specs) && specs.length > 0 ? specs : [
    { label: `${cleanName} (${category || 'Machinery'})`, value: category || 'Machinery' },
    { label: 'Verified Operational Fleet', value: 'Verified' },
    { label: 'Available for Dispatch', value: 'Active' }
  ];

  try {
    const { data, error } = await supabase
      .from('equipment')
      .insert({
        owner_id: ownerId,
        name: cleanName,
        category: category || 'Tractors',
        type: type || cleanName,
        description: description?.trim() || `${cleanName} ready for agricultural operations.`,
        image_url: imageUrl?.trim() || '/images/equipment-placeholder.svg',
        location: cleanLoc || 'Regional Hub',
        distance_label: 'Local Hub',
        price_per_hour: numericPrice,
        price_label: `₹${numericPrice.toLocaleString()} / hr`,
        status: 'Available Now',
        is_available: true,
        specs: defaultSpecs,
      })
      .select()
      .single();

    if (error) {
      let friendlyError = error.message;
      if (error.message.includes('row-level security') || error.message.includes('violates')) {
        friendlyError = 'Forbidden: Only approved and verified equipment owners can publish equipment listings.';
      }
      return { success: false, error: friendlyError };
    }

    // Trigger dynamic catalog refresh in listeners
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('agriresq:equipment_updated'));
    }

    return { success: true, data };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * Update an existing equipment listing (availability, rate, status)
 */
export async function updateEquipmentListing(equipmentId, updates) {
  if (!isSupabaseConfigured || !equipmentId) {
    return { success: false, error: 'Invalid parameters.' };
  }

  try {
    const payload = {
      updated_at: new Date().toISOString(),
    };

    if (updates.name !== undefined) payload.name = updates.name.trim();
    if (updates.category !== undefined) payload.category = updates.category;
    if (updates.type !== undefined) payload.type = updates.type.trim();
    if (updates.description !== undefined) payload.description = updates.description.trim();
    if (updates.imageUrl !== undefined) payload.image_url = updates.imageUrl.trim();
    if (updates.image_url !== undefined) payload.image_url = updates.image_url.trim();
    if (updates.pricePerHour !== undefined) {
      payload.price_per_hour = Number(updates.pricePerHour);
      payload.price_label = `₹${Number(updates.pricePerHour).toLocaleString()} / hr`;
    }
    if (updates.isAvailable !== undefined) payload.is_available = Boolean(updates.isAvailable);
    if (updates.status !== undefined) payload.status = updates.status;
    if (updates.location !== undefined) payload.location = updates.location.trim();

    const { data, error } = await supabase
      .from('equipment')
      .update(payload)
      .eq('id', equipmentId)
      .select()
      .single();

    if (error) return { success: false, error: error.message };

    // Trigger dynamic catalog refresh in listeners
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('agriresq:equipment_updated'));
    }

    return { success: true, data };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * Remove / Archive an equipment listing
 */
export async function deleteEquipmentListing(equipmentId) {
  if (!isSupabaseConfigured || !equipmentId) {
    return { success: false, error: 'Invalid parameters.' };
  }

  try {
    const { error } = await supabase
      .from('equipment')
      .delete()
      .eq('id', equipmentId);

    if (error) {
      // If foreign key constraint blocks hard delete (e.g. existing bookings), archive safely
      if (error.code === '23503') {
        const { error: archiveError } = await supabase
          .from('equipment')
          .update({ is_available: false, status: 'Archived', updated_at: new Date().toISOString() })
          .eq('id', equipmentId);

        if (archiveError) return { success: false, error: archiveError.message };

        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('agriresq:equipment_updated'));
        }

        return { success: true, archived: true };
      }
      return { success: false, error: error.message };
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('agriresq:equipment_updated'));
    }

    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}
