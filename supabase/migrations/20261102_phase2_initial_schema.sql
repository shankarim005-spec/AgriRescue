-- =============================================================================
-- AgriResQ Phase 2: Production-Hardened Database Schema & Security Migration
-- Version: 20261102_02 (Revised)
-- Security: Explicit RLS, Strict Search Paths, Advisory Lock Rate Limiting,
--           Atomic Overlap Prevention, Immutable Booking & Emergency Fields
-- =============================================================================

-- Enable cryptographic extension for UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================================================
-- 1. PROFILES TABLE & ACCESS CONTROL
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'farmer' CHECK (role IN ('farmer', 'equipment_owner', 'admin')),
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  phone TEXT NOT NULL CHECK (char_length(trim(phone)) >= 10),
  location TEXT NOT NULL,
  village_or_taluk TEXT,
  avatar_url TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT false,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Secure Admin Checking Function with hardened search_path
CREATE OR REPLACE FUNCTION public.is_admin(p_user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  IF p_user_id IS NULL THEN
    RETURN false;
  END IF;
  RETURN EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = p_user_id AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.is_admin(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO anon, authenticated, service_role;

-- Public Owner Profile View (Exposes only non-sensitive identity fields)
CREATE OR REPLACE VIEW public.public_owner_profiles AS
SELECT
  id,
  full_name,
  avatar_url,
  location,
  is_verified,
  created_at
FROM public.profiles
WHERE role IN ('equipment_owner', 'admin');

GRANT SELECT ON public.public_owner_profiles TO anon, authenticated;

-- =============================================================================
-- 2. EQUIPMENT TABLE
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.equipment (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 3),
  category TEXT NOT NULL CHECK (category IN (
    'Tractors', 'Harvesters', 'Water Pumps', 'Rotavators', 'Trailers', 'Seeders', 'Sprayers', 'Other'
  )),
  type TEXT NOT NULL,
  description TEXT NOT NULL,
  image_url TEXT NOT NULL,
  location TEXT NOT NULL,
  distance_label TEXT,
  latitude NUMERIC(10, 7),
  longitude NUMERIC(10, 7),
  price_per_hour NUMERIC(10, 2) NOT NULL CHECK (price_per_hour >= 100 AND price_per_hour <= 50000),
  price_label TEXT DEFAULT 'Sample rental rate',
  status TEXT NOT NULL DEFAULT 'Pending Inspection' CHECK (status IN (
    'Available Now', 'Booked', 'Under Maintenance', 'Pending Inspection', 'Archived'
  )),
  is_available BOOLEAN NOT NULL DEFAULT false,
  rating NUMERIC(3, 2) DEFAULT 4.80 CHECK (rating >= 1.0 AND rating <= 5.0),
  rating_count INTEGER NOT NULL DEFAULT 0 CHECK (rating_count >= 0),
  specs JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_equipment_catalog ON public.equipment(category, is_available, status);
CREATE INDEX IF NOT EXISTS idx_equipment_owner ON public.equipment(owner_id);

-- =============================================================================
-- 3. BOOKINGS TABLE
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  equipment_id UUID NOT NULL REFERENCES public.equipment(id) ON DELETE RESTRICT,
  farmer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  booking_date DATE NOT NULL,
  time_slot TEXT NOT NULL CHECK (time_slot IN (
    'Morning Slot (6 AM - 12 PM)',
    'Afternoon Slot (12 PM - 6 PM)',
    'Full Day (24h)',
    'Multi-Day Lease'
  )),
  duration_hours INTEGER NOT NULL CHECK (duration_hours >= 1 AND duration_hours <= 168),
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL CHECK (end_time > start_time),
  need_operator BOOLEAN NOT NULL DEFAULT true,
  hourly_rate_snapshot NUMERIC(10, 2) NOT NULL,
  estimated_cost NUMERIC(10, 2) NOT NULL CHECK (estimated_cost >= 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN (
    'pending', 'confirmed', 'rejected', 'completed', 'cancelled'
  )),
  farmer_name TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  farm_address TEXT NOT NULL,
  notes TEXT,
  status_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_bookings_conflict_check 
ON public.bookings(equipment_id, start_time, end_time) 
WHERE status IN ('pending', 'confirmed');

CREATE INDEX IF NOT EXISTS idx_bookings_farmer ON public.bookings(farmer_id, status);
CREATE INDEX IF NOT EXISTS idx_bookings_owner ON public.bookings(owner_id, status);

-- =============================================================================
-- 4. EMERGENCY REQUESTS TABLE
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.emergency_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  farmer_name TEXT NOT NULL CHECK (char_length(trim(farmer_name)) >= 2),
  phone TEXT NOT NULL CHECK (char_length(trim(phone)) >= 10),
  equipment_needed TEXT NOT NULL,
  location TEXT NOT NULL,
  urgency_reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN (
    'pending', 'assigned', 'dispatched', 'resolved', 'cancelled'
  )),
  assigned_owner_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  response_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_emergency_status ON public.emergency_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_emergency_assigned ON public.emergency_requests(assigned_owner_id);

-- =============================================================================
-- 5. TRUSTED DATABASE TRIGGERS & FUNCTIONS
-- =============================================================================

-- 5.1 Signup Isolation Trigger: Enforces farmer role & unverified status by default
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    role,
    full_name,
    phone,
    location,
    is_verified,
    verified_at
  ) VALUES (
    NEW.id,
    'farmer', -- Always hardcoded; client role metadata is completely ignored
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), 'Agri Member'),
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), ''), 'Pending Contact'),
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'location'), ''), 'All Regions'),
    false,    -- Verification is strictly administrative
    NULL
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 5.2 Profile Privilege Anti-Tampering Trigger
CREATE OR REPLACE FUNCTION public.prevent_profile_role_tampering()
RETURNS TRIGGER AS $$
DECLARE
  v_is_admin_caller BOOLEAN;
BEGIN
  v_is_admin_caller := public.is_admin(auth.uid());

  IF NOT v_is_admin_caller THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Forbidden: You cannot alter your account role.';
    END IF;
    IF NEW.is_verified IS DISTINCT FROM OLD.is_verified THEN
      RAISE EXCEPTION 'Forbidden: You cannot alter your verification status.';
    END IF;
    IF NEW.verified_at IS DISTINCT FROM OLD.verified_at THEN
      RAISE EXCEPTION 'Forbidden: You cannot alter verification timestamps.';
    END IF;
  END IF;

  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_prevent_profile_role_tampering ON public.profiles;
CREATE TRIGGER trg_prevent_profile_role_tampering
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_role_tampering();

-- 5.3 Equipment Owner Verification Enforcement Trigger
CREATE OR REPLACE FUNCTION public.enforce_equipment_verification_rules()
RETURNS TRIGGER AS $$
DECLARE
  v_owner_verified BOOLEAN;
  v_owner_role TEXT;
BEGIN
  SELECT is_verified, role INTO v_owner_verified, v_owner_role
  FROM public.profiles
  WHERE id = NEW.owner_id;

  -- Prevent unverified owners from publishing or making equipment available
  IF (NEW.is_available = true OR NEW.status = 'Available Now') THEN
    IF NOT COALESCE(v_owner_verified, false) OR v_owner_role NOT IN ('equipment_owner', 'admin') THEN
      RAISE EXCEPTION 'Forbidden: Only verified equipment owners can publish available machinery.';
    END IF;
  END IF;

  -- Prevent transferring machinery ownership on update
  IF TG_OP = 'UPDATE' AND NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    IF NOT public.is_admin(auth.uid()) THEN
      RAISE EXCEPTION 'Forbidden: Machinery ownership cannot be transferred.';
    END IF;
  END IF;

  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_enforce_equipment_verification ON public.equipment;
CREATE TRIGGER trg_enforce_equipment_verification
  BEFORE INSERT OR UPDATE ON public.equipment
  FOR EACH ROW EXECUTE FUNCTION public.enforce_equipment_verification_rules();

-- 5.4 Server-Side Booking Validation, Pricing & Conflict Prevention Trigger
CREATE OR REPLACE FUNCTION public.enforce_booking_creation_rules()
RETURNS TRIGGER AS $$
DECLARE
  v_machine RECORD;
  v_base_ts TIMESTAMPTZ;
BEGIN
  -- 1. Fetch authoritative machinery record and lock for concurrency
  SELECT id, owner_id, price_per_hour, is_available, status
  INTO v_machine
  FROM public.equipment
  WHERE id = NEW.equipment_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid booking: Equipment record does not exist.';
  END IF;

  IF NOT v_machine.is_available OR v_machine.status != 'Available Now' THEN
    RAISE EXCEPTION 'Invalid booking: Machinery is currently not available for rent.';
  END IF;

  IF v_machine.owner_id = auth.uid() THEN
    RAISE EXCEPTION 'Invalid booking: You cannot book your own equipment.';
  END IF;

  IF NEW.booking_date < CURRENT_DATE THEN
    RAISE EXCEPTION 'Invalid booking: Booking date cannot be in the past.';
  END IF;

  -- 2. Calculate canonical start_time and end_time bounds
  v_base_ts := (NEW.booking_date::text || ' 00:00:00+00')::timestamptz;
  
  IF NEW.time_slot = 'Morning Slot (6 AM - 12 PM)' THEN
    NEW.start_time := v_base_ts + INTERVAL '6 hours';
    NEW.end_time := v_base_ts + INTERVAL '12 hours';
  ELSIF NEW.time_slot = 'Afternoon Slot (12 PM - 6 PM)' THEN
    NEW.start_time := v_base_ts + INTERVAL '12 hours';
    NEW.end_time := v_base_ts + INTERVAL '18 hours';
  ELSIF NEW.time_slot = 'Full Day (24h)' THEN
    NEW.start_time := v_base_ts;
    NEW.end_time := v_base_ts + INTERVAL '24 hours';
  ELSIF NEW.time_slot = 'Multi-Day Lease' THEN
    NEW.start_time := v_base_ts;
    NEW.end_time := v_base_ts + (NEW.duration_hours || ' hours')::interval;
  ELSE
    RAISE EXCEPTION 'Invalid booking: Unrecognized time slot.';
  END IF;

  -- 3. Atomic overlap prevention: Check for conflicting active bookings
  IF EXISTS (
    SELECT 1 FROM public.bookings
    WHERE equipment_id = NEW.equipment_id
      AND status IN ('pending', 'confirmed')
      AND (NEW.start_time, NEW.end_time) OVERLAPS (start_time, end_time)
  ) THEN
    RAISE EXCEPTION 'Booking conflict: Equipment is already booked for an overlapping time window.';
  END IF;

  -- 4. Overwrite client payload with authoritative server data
  NEW.farmer_id := auth.uid();
  NEW.owner_id := v_machine.owner_id;
  NEW.hourly_rate_snapshot := v_machine.price_per_hour;
  NEW.estimated_cost := ROUND(v_machine.price_per_hour * NEW.duration_hours, 2);
  NEW.status := 'pending';
  NEW.created_at := timezone('utc'::text, now());
  NEW.updated_at := timezone('utc'::text, now());

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_enforce_booking_creation ON public.bookings;
CREATE TRIGGER trg_enforce_booking_creation
  BEFORE INSERT ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_booking_creation_rules();

-- 5.5 Comprehensive Booking Protection & Status Transition Trigger
CREATE OR REPLACE FUNCTION public.enforce_booking_update_rules()
RETURNS TRIGGER AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_is_admin_caller BOOLEAN;
BEGIN
  v_is_admin_caller := public.is_admin(v_caller);

  -- 1. Protect immutable booking fields against modification
  IF NOT v_is_admin_caller THEN
    IF (
      NEW.id IS DISTINCT FROM OLD.id OR
      NEW.equipment_id IS DISTINCT FROM OLD.equipment_id OR
      NEW.farmer_id IS DISTINCT FROM OLD.farmer_id OR
      NEW.owner_id IS DISTINCT FROM OLD.owner_id OR
      NEW.booking_date IS DISTINCT FROM OLD.booking_date OR
      NEW.time_slot IS DISTINCT FROM OLD.time_slot OR
      NEW.duration_hours IS DISTINCT FROM OLD.duration_hours OR
      NEW.start_time IS DISTINCT FROM OLD.start_time OR
      NEW.end_time IS DISTINCT FROM OLD.end_time OR
      NEW.need_operator IS DISTINCT FROM OLD.need_operator OR
      NEW.hourly_rate_snapshot IS DISTINCT FROM OLD.hourly_rate_snapshot OR
      NEW.estimated_cost IS DISTINCT FROM OLD.estimated_cost OR
      NEW.farmer_name IS DISTINCT FROM OLD.farmer_name OR
      NEW.contact_phone IS DISTINCT FROM OLD.contact_phone OR
      NEW.farm_address IS DISTINCT FROM OLD.farm_address OR
      NEW.created_at IS DISTINCT FROM OLD.created_at
    ) THEN
      RAISE EXCEPTION 'Forbidden: Core booking terms and schedule cannot be altered after creation.';
    END IF;
  END IF;

  -- 2. Validate status transitions
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    IF OLD.status IN ('completed', 'rejected', 'cancelled') THEN
      RAISE EXCEPTION 'Forbidden: Cannot alter booking in terminal state "%".', OLD.status;
    END IF;

    IF v_caller = OLD.farmer_id THEN
      IF OLD.status = 'pending' AND NEW.status = 'cancelled' THEN
        -- Allowed farmer cancellation
        NULL;
      ELSE
        RAISE EXCEPTION 'Forbidden: Farmers may only cancel pending bookings.';
      END IF;
    ELSIF v_caller = OLD.owner_id THEN
      IF OLD.status = 'pending' AND NEW.status IN ('confirmed', 'rejected') THEN
        -- Allowed owner review
        NULL;
      ELSIF OLD.status = 'confirmed' AND NEW.status IN ('completed', 'cancelled') THEN
        -- Allowed owner resolution
        NULL;
      ELSE
        RAISE EXCEPTION 'Forbidden: Invalid status transition by equipment owner.';
      END IF;
    ELSIF NOT v_is_admin_caller THEN
      RAISE EXCEPTION 'Forbidden: You do not have permission to change this booking status.';
    END IF;
  END IF;

  NEW.updated_at := timezone('utc'::text, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_enforce_booking_update_rules ON public.bookings;
CREATE TRIGGER trg_enforce_booking_update_rules
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_booking_update_rules();

-- 5.6 Atomic SOS Rate Limiting Trigger (Concurrency Safe via Advisory Lock)
CREATE OR REPLACE FUNCTION public.rate_limit_emergency_sos()
RETURNS TRIGGER AS $$
DECLARE
  v_clean_phone TEXT;
  v_recent_count INTEGER;
BEGIN
  -- Normalize phone to digits only
  v_clean_phone := regexp_replace(NEW.phone, '\D', '', 'g');

  IF char_length(v_clean_phone) < 10 THEN
    RAISE EXCEPTION 'Invalid phone number for emergency dispatch.';
  END IF;

  -- Transaction-level advisory lock serializes concurrent submissions for the same phone
  PERFORM pg_advisory_xact_lock(hashtext('sos_rate_limit_' || v_clean_phone));

  -- Count submissions for this normalized phone within the past 15 minutes
  SELECT COUNT(*) INTO v_recent_count
  FROM public.emergency_requests
  WHERE regexp_replace(phone, '\D', '', 'g') = v_clean_phone
    AND created_at > (timezone('utc'::text, now()) - INTERVAL '15 minutes');

  IF v_recent_count >= 3 THEN
    RAISE EXCEPTION 'Emergency SOS rate limit reached for this contact number. Please call 1800-AGRI-RESQ directly.';
  END IF;

  NEW.status := 'pending';
  NEW.assigned_owner_id := NULL;
  NEW.created_at := timezone('utc'::text, now());
  NEW.updated_at := timezone('utc'::text, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_rate_limit_emergency ON public.emergency_requests;
CREATE TRIGGER trg_rate_limit_emergency
  BEFORE INSERT ON public.emergency_requests
  FOR EACH ROW EXECUTE FUNCTION public.rate_limit_emergency_sos();

-- 5.7 Emergency Request Update Rules Trigger
CREATE OR REPLACE FUNCTION public.enforce_emergency_update_rules()
RETURNS TRIGGER AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_is_admin_caller BOOLEAN;
BEGIN
  v_is_admin_caller := public.is_admin(v_caller);

  IF v_is_admin_caller THEN
    NEW.updated_at := timezone('utc'::text, now());
    RETURN NEW;
  END IF;

  -- Immutable field enforcement for non-admins
  IF (
    NEW.id IS DISTINCT FROM OLD.id OR
    NEW.farmer_id IS DISTINCT FROM OLD.farmer_id OR
    NEW.farmer_name IS DISTINCT FROM OLD.farmer_name OR
    NEW.phone IS DISTINCT FROM OLD.phone OR
    NEW.equipment_needed IS DISTINCT FROM OLD.equipment_needed OR
    NEW.location IS DISTINCT FROM OLD.location OR
    NEW.urgency_reason IS DISTINCT FROM OLD.urgency_reason OR
    NEW.created_at IS DISTINCT FROM OLD.created_at
  ) THEN
    RAISE EXCEPTION 'Forbidden: Emergency request incident details cannot be altered.';
  END IF;

  -- Only admins can change assigned responder
  IF NEW.assigned_owner_id IS DISTINCT FROM OLD.assigned_owner_id THEN
    RAISE EXCEPTION 'Forbidden: Only platform coordinators can assign or reassign responders.';
  END IF;

  -- Assigned owner may only transition status to dispatched/resolved or add notes
  IF v_caller IS NOT NULL AND v_caller = OLD.assigned_owner_id THEN
    IF NEW.status NOT IN ('assigned', 'dispatched', 'resolved') THEN
      RAISE EXCEPTION 'Forbidden: Invalid status update by assigned responder.';
    END IF;
    NEW.updated_at := timezone('utc'::text, now());
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Forbidden: You do not have permission to modify this emergency request.';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_enforce_emergency_update ON public.emergency_requests;
CREATE TRIGGER trg_enforce_emergency_update
  BEFORE UPDATE ON public.emergency_requests
  FOR EACH ROW EXECUTE FUNCTION public.enforce_emergency_update_rules();

-- 5.8 Secure Contact Exchange Function (Guarded Phone Number Disclosure)
CREATE OR REPLACE FUNCTION public.get_confirmed_booking_contact(p_booking_id UUID)
RETURNS TABLE (
  booking_id UUID,
  other_party_name TEXT,
  other_party_phone TEXT,
  target_location TEXT
) AS $$
DECLARE
  v_booking RECORD;
  v_caller UUID := auth.uid();
BEGIN
  SELECT * INTO v_booking FROM public.bookings WHERE id = p_booking_id;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found.';
  END IF;

  IF v_booking.status NOT IN ('confirmed', 'completed') THEN
    RAISE EXCEPTION 'Contact details are only disclosed for confirmed bookings.';
  END IF;

  IF v_caller = v_booking.farmer_id THEN
    RETURN QUERY
    SELECT 
      v_booking.id,
      p.full_name,
      p.phone,
      p.location
    FROM public.profiles p
    WHERE p.id = v_booking.owner_id;
    RETURN;
  END IF;

  IF v_caller = v_booking.owner_id THEN
    RETURN QUERY
    SELECT 
      v_booking.id,
      v_booking.farmer_name,
      v_booking.contact_phone,
      v_booking.farm_address;
    RETURN;
  END IF;

  RAISE EXCEPTION 'Unauthorized.';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.get_confirmed_booking_contact(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_confirmed_booking_contact(UUID) TO authenticated;

-- =============================================================================
-- 6. ROW LEVEL SECURITY (RLS) POLICIES
-- =============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_requests ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 6.1 PROFILES POLICIES
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "profiles_select_self_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_self_or_admin"
ON public.profiles FOR SELECT
USING (
  auth.uid() = id 
  OR public.is_admin(auth.uid())
);

DROP POLICY IF EXISTS "profiles_update_self" ON public.profiles;
CREATE POLICY "profiles_update_self"
ON public.profiles FOR UPDATE
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_insert_deny" ON public.profiles;
CREATE POLICY "profiles_insert_deny"
ON public.profiles FOR INSERT
WITH CHECK (false);

DROP POLICY IF EXISTS "profiles_delete_deny" ON public.profiles;
CREATE POLICY "profiles_delete_deny"
ON public.profiles FOR DELETE
USING (false);

-- -----------------------------------------------------------------------------
-- 6.2 EQUIPMENT POLICIES
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "equipment_select_public_and_owner" ON public.equipment;
CREATE POLICY "equipment_select_public_and_owner"
ON public.equipment FOR SELECT
USING (
  (
    status = 'Available Now' 
    AND is_available = true 
    AND EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE profiles.id = equipment.owner_id AND profiles.is_verified = true
    )
  )
  OR (auth.uid() = owner_id)
  OR public.is_admin(auth.uid())
);

DROP POLICY IF EXISTS "equipment_insert_verified_owner" ON public.equipment;
CREATE POLICY "equipment_insert_verified_owner"
ON public.equipment FOR INSERT
WITH CHECK (
  auth.uid() = owner_id
  AND EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE profiles.id = auth.uid() AND profiles.role IN ('equipment_owner', 'admin')
  )
);

DROP POLICY IF EXISTS "equipment_update_own" ON public.equipment;
CREATE POLICY "equipment_update_own"
ON public.equipment FOR UPDATE
USING (auth.uid() = owner_id)
WITH CHECK (
  auth.uid() = owner_id
  AND (
    (is_available = false AND status != 'Available Now')
    OR EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE profiles.id = auth.uid() 
        AND profiles.is_verified = true 
        AND profiles.role IN ('equipment_owner', 'admin')
    )
  )
);

DROP POLICY IF EXISTS "equipment_delete_own" ON public.equipment;
CREATE POLICY "equipment_delete_own"
ON public.equipment FOR DELETE
USING (auth.uid() = owner_id);

-- -----------------------------------------------------------------------------
-- 6.3 BOOKINGS POLICIES
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "bookings_select_participants" ON public.bookings;
CREATE POLICY "bookings_select_participants"
ON public.bookings FOR SELECT
USING (
  auth.uid() = farmer_id 
  OR auth.uid() = owner_id 
  OR public.is_admin(auth.uid())
);

DROP POLICY IF EXISTS "bookings_insert_authenticated" ON public.bookings;
CREATE POLICY "bookings_insert_authenticated"
ON public.bookings FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "bookings_update_participants" ON public.bookings;
CREATE POLICY "bookings_update_participants"
ON public.bookings FOR UPDATE
USING (
  auth.uid() = farmer_id 
  OR auth.uid() = owner_id 
  OR public.is_admin(auth.uid())
);

DROP POLICY IF EXISTS "bookings_delete_deny" ON public.bookings;
CREATE POLICY "bookings_delete_deny"
ON public.bookings FOR DELETE
USING (false);

-- -----------------------------------------------------------------------------
-- 6.4 EMERGENCY REQUESTS POLICIES
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "emergency_insert_public" ON public.emergency_requests;
CREATE POLICY "emergency_insert_public"
ON public.emergency_requests FOR INSERT
WITH CHECK (true);

DROP POLICY IF EXISTS "emergency_select_restricted" ON public.emergency_requests;
CREATE POLICY "emergency_select_restricted"
ON public.emergency_requests FOR SELECT
USING (
  (auth.uid() IS NOT NULL AND auth.uid() = farmer_id)
  OR (auth.uid() IS NOT NULL AND auth.uid() = assigned_owner_id)
  OR public.is_admin(auth.uid())
);

DROP POLICY IF EXISTS "emergency_update_assigned_or_admin" ON public.emergency_requests;
CREATE POLICY "emergency_update_assigned_or_admin"
ON public.emergency_requests FOR UPDATE
USING (
  (auth.uid() IS NOT NULL AND auth.uid() = assigned_owner_id)
  OR public.is_admin(auth.uid())
)
WITH CHECK (
  (auth.uid() IS NOT NULL AND auth.uid() = assigned_owner_id)
  OR public.is_admin(auth.uid())
);

DROP POLICY IF EXISTS "emergency_delete_deny" ON public.emergency_requests;
CREATE POLICY "emergency_delete_deny"
ON public.emergency_requests FOR DELETE
USING (false);
