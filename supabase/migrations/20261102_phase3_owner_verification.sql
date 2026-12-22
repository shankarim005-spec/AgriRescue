-- =============================================================================
-- AgriResQ Phase 3: Equipment Owner Secure Registration & Verification Migration
-- Migration: 20261102_phase3_owner_verification.sql
-- Security Hardening:
--   1. Adds owner_verification_status and owner_request_date to public.profiles.
--   2. Prevents privilege escalation: Signup trigger assigns role = 'farmer' and
--      is_verified = false regardless of user metadata, while safely recording
--      owner_verification_status = 'pending' when Equipment Owner is requested.
--   3. Establishes public.owner_verification_requests for administrative tracking.
--   4. Extends tamper-protection trigger to lock owner_verification_status against client modification.
--   5. Enforces equipment publishing restrictions (unverified users cannot insert or publish machinery).
--   6. Provides secure admin RPCs: approve_equipment_owner() and reject_equipment_owner().
-- =============================================================================

-- 1. ADD OWNER VERIFICATION FIELDS TO PROFI
LES
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS owner_verification_status TEXT NOT NULL DEFAULT 'none'
CHECK (owner_verification_status IN ('none', 'pending', 'approved', 'rejected'));

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS owner_request_date TIMESTAMPTZ;

-- Backfill existing verified equipment owners to 'approved' status
UPDATE public.profiles
SET owner_verification_status = 'approved'
WHERE role IN ('equipment_owner', 'admin') AND is_verified = true;

CREATE INDEX IF NOT EXISTS idx_profiles_owner_status 
ON public.profiles(owner_verification_status) 
WHERE owner_verification_status = 'pending';

-- =============================================================================
-- 2. DEDICATED OWNER VERIFICATION REQUESTS QUEUE TABLE
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.owner_verification_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  applicant_name TEXT NOT NULL CHECK (char_length(trim(applicant_name)) >= 2),
  applicant_phone TEXT NOT NULL CHECK (char_length(trim(applicant_phone)) >= 10),
  applicant_location TEXT NOT NULL,
  notes TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_owner_req_user ON public.owner_verification_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_owner_req_status ON public.owner_verification_requests(status, created_at DESC);

-- Enable RLS on verification requests queue
ALTER TABLE public.owner_verification_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "owner_requests_select" ON public.owner_verification_requests;
CREATE POLICY "owner_requests_select"
ON public.owner_verification_requests FOR SELECT
USING (
  auth.uid() = user_id OR public.is_admin(auth.uid())
);

DROP POLICY IF EXISTS "owner_requests_insert_self" ON public.owner_verification_requests;
CREATE POLICY "owner_requests_insert_self"
ON public.owner_verification_requests FOR INSERT
WITH CHECK (
  auth.uid() = user_id
);

DROP POLICY IF EXISTS "owner_requests_update_admin" ON public.owner_verification_requests;
CREATE POLICY "owner_requests_update_admin"
ON public.owner_verification_requests FOR UPDATE
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "owner_requests_delete_admin" ON public.owner_verification_requests;
CREATE POLICY "owner_requests_delete_admin"
ON public.owner_verification_requests FOR DELETE
USING (public.is_admin(auth.uid()));

-- =============================================================================
-- 3. HARDENED SIGNUP ISOLATION TRIGGER (handle_new_user)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  v_raw_requested_role TEXT;
  v_owner_status TEXT := 'none';
  v_owner_req_date TIMESTAMPTZ := NULL;
  v_full_name TEXT;
  v_phone TEXT;
  v_location TEXT;
  v_village TEXT;
BEGIN
  -- Sanitize inputs from client metadata
  v_full_name := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), 'Agri Member');
  v_phone     := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), ''), 'Pending Contact');
  v_location  := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'location'), ''), 'All Regions');
  v_village   := NULLIF(TRIM(NEW.raw_user_meta_data->>'village_or_taluk'), '');

  -- Safely inspect requested_role or role from metadata
  v_raw_requested_role := LOWER(TRIM(COALESCE(
    NEW.raw_user_meta_data->>'requested_role',
    NEW.raw_user_meta_data->>'role',
    'farmer'
  )));

  -- Record pending owner verification ONLY when equipment_owner is explicitly requested
  IF v_raw_requested_role = 'equipment_owner' THEN
    v_owner_status := 'pending';
    v_owner_req_date := timezone('utc'::text, now());
  ELSE
    v_owner_status := 'none';
    v_owner_req_date := NULL;
  END IF;

  -- SECURITY ENFORCEMENT:
  -- Role is ALWAYS hardcoded to 'farmer' and is_verified is ALWAYS false upon registration.
  -- Arbitrary metadata keys such as role='admin' or is_verified='true' are strictly ignored.
  INSERT INTO public.profiles (
    id,
    role,
    full_name,
    phone,
    location,
    village_or_taluk,
    is_verified,
    verified_at,
    owner_verification_status,
    owner_request_date,
    created_at,
    updated_at
  ) VALUES (
    NEW.id,
    'farmer', -- Always start as farmer; privileged role elevation requires administrative approval
    v_full_name,
    v_phone,
    v_location,
    v_village,
    false,    -- Verification is strictly administrative
    NULL,
    v_owner_status,
    v_owner_req_date,
    timezone('utc'::text, now()),
    timezone('utc'::text, now())
  );

  -- If user requested equipment owner verification, log to queue
  IF v_owner_status = 'pending' THEN
    INSERT INTO public.owner_verification_requests (
      user_id,
      status,
      applicant_name,
      applicant_phone,
      applicant_location,
      notes
    ) VALUES (
      NEW.id,
      'pending',
      v_full_name,
      v_phone,
      v_location,
      'Registered via AgriResQ Equipment Owner signup workflow'
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Ensure trigger is active on auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =============================================================================
-- 4. HARDENED PROFILE ANTI-TAMPERING TRIGGER
-- =============================================================================
CREATE OR REPLACE FUNCTION public.prevent_profile_role_tampering()
RETURNS TRIGGER AS $$
DECLARE
  v_is_admin_caller BOOLEAN;
BEGIN
  v_is_admin_caller := public.is_admin(auth.uid());

  IF NOT v_is_admin_caller THEN
    -- Non-admins cannot alter their role
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Forbidden: You cannot alter your account role.';
    END IF;

    -- Non-admins cannot alter their verification status
    IF NEW.is_verified IS DISTINCT FROM OLD.is_verified THEN
      RAISE EXCEPTION 'Forbidden: You cannot alter your verification status.';
    END IF;

    -- Non-admins cannot alter verification timestamps
    IF NEW.verified_at IS DISTINCT FROM OLD.verified_at THEN
      RAISE EXCEPTION 'Forbidden: You cannot alter verification timestamps.';
    END IF;

    -- Non-admins cannot self-approve or manipulate owner verification status
    IF NEW.owner_verification_status IS DISTINCT FROM OLD.owner_verification_status THEN
      RAISE EXCEPTION 'Forbidden: You cannot alter your owner verification status.';
    END IF;

    -- Non-admins cannot alter owner request timestamp
    IF NEW.owner_request_date IS DISTINCT FROM OLD.owner_request_date THEN
      RAISE EXCEPTION 'Forbidden: You cannot alter owner request timestamp.';
    END IF;
  END IF;

  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- =============================================================================
-- 5. EQUIPMENT INSERTION PRIVILEGE ENFORCEMENT
-- =============================================================================
DROP POLICY IF EXISTS "equipment_insert_verified_owner" ON public.equipment;
CREATE POLICY "equipment_insert_verified_owner"
ON public.equipment FOR INSERT
WITH CHECK (
  auth.uid() = owner_id
  AND EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('equipment_owner', 'admin')
      AND profiles.is_verified = true
  )
);

-- =============================================================================
-- 6. ADMINISTRATIVE WORKFLOW RPCS
-- =============================================================================

-- 6.1 Admin Approval RPC: Elevates user to verified equipment owner
CREATE OR REPLACE FUNCTION public.approve_equipment_owner(
  p_user_id UUID,
  p_admin_notes TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_target_profile public.profiles%ROWTYPE;
BEGIN
  -- Strict administrative check
  IF v_caller IS NULL OR NOT public.is_admin(v_caller) THEN
    RAISE EXCEPTION 'Unauthorized: Only platform administrators can approve equipment owners.';
  END IF;

  -- Ensure target profile exists
  SELECT * INTO v_target_profile
  FROM public.profiles
  WHERE id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found.';
  END IF;

  -- Elevate profile: role = equipment_owner, is_verified = true, status = approved
  UPDATE public.profiles
  SET
    role = 'equipment_owner',
    is_verified = true,
    verified_at = timezone('utc'::text, now()),
    owner_verification_status = 'approved',
    updated_at = timezone('utc'::text, now())
  WHERE id = p_user_id;

  -- Update verification queue item
  UPDATE public.owner_verification_requests
  SET
    status = 'approved',
    notes = COALESCE(p_admin_notes, notes),
    reviewed_by = v_caller,
    reviewed_at = timezone('utc'::text, now()),
    updated_at = timezone('utc'::text, now())
  WHERE user_id = p_user_id AND status = 'pending';

  RETURN jsonb_build_object(
    'success', true,
    'user_id', p_user_id,
    'role', 'equipment_owner',
    'is_verified', true,
    'owner_verification_status', 'approved'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.approve_equipment_owner(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.approve_equipment_owner(UUID, TEXT) TO authenticated, service_role;

-- 6.2 Admin Rejection RPC
CREATE OR REPLACE FUNCTION public.reject_equipment_owner(
  p_user_id UUID,
  p_rejection_reason TEXT DEFAULT 'Equipment owner application was rejected by administration.'
)
RETURNS JSONB AS $$
DECLARE
  v_caller UUID := auth.uid();
BEGIN
  -- Strict administrative check
  IF v_caller IS NULL OR NOT public.is_admin(v_caller) THEN
    RAISE EXCEPTION 'Unauthorized: Only platform administrators can reject equipment owner applications.';
  END IF;

  -- Update profile status to rejected (role remains farmer)
  UPDATE public.profiles
  SET
    owner_verification_status = 'rejected',
    updated_at = timezone('utc'::text, now())
  WHERE id = p_user_id;

  -- Update verification queue item
  UPDATE public.owner_verification_requests
  SET
    status = 'rejected',
    notes = p_rejection_reason,
    reviewed_by = v_caller,
    reviewed_at = timezone('utc'::text, now()),
    updated_at = timezone('utc'::text, now())
  WHERE user_id = p_user_id AND status = 'pending';

  RETURN jsonb_build_object(
    'success', true,
    'user_id', p_user_id,
    'owner_verification_status', 'rejected'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.reject_equipment_owner(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reject_equipment_owner(UUID, TEXT) TO authenticated, service_role;

-- 6.3 User Owner Verification Request RPC (for existing farmers applying later)
CREATE OR REPLACE FUNCTION public.request_owner_verification(
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_profile public.profiles%ROWTYPE;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_caller;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found.';
  END IF;

  IF v_profile.role = 'equipment_owner' AND v_profile.is_verified THEN
    RAISE EXCEPTION 'You are already a verified equipment owner.';
  END IF;

  UPDATE public.profiles
  SET 
    owner_verification_status = 'pending',
    owner_request_date = timezone('utc'::text, now()),
    updated_at = timezone('utc'::text, now())
  WHERE id = v_caller;

  INSERT INTO public.owner_verification_requests (
    user_id,
    status,
    applicant_name,
    applicant_phone,
    applicant_location,
    notes
  ) VALUES (
    v_caller,
    'pending',
    v_profile.full_name,
    v_profile.phone,
    v_profile.location,
    COALESCE(p_notes, 'Requested owner verification via portal')
  );

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Equipment owner verification request submitted successfully.'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.request_owner_verification(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.request_owner_verification(TEXT) TO authenticated;

