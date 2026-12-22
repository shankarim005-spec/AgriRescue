-- =============================================================================
-- AgriResQ Phase 4: Secure One-Time Initial Admin Bootstrap Migration
-- Migration: 20261102_phase4_admin_bootstrap.sql
--
-- Security Guarantees:
-- 1. Single-Use Zero-Admin Gate: Strictly permitted only when zero administrators exist.
-- 2. Concurrency Protection: Transaction-level advisory lock serializes simultaneous attempts.
-- 3. Console-Only Authorization: Verifies session_user IN ('postgres', 'supabase_admin') and auth.uid() IS NULL.
-- 4. Inaccessible via Public API: Revoked from PUBLIC, anon, and authenticated roles.
-- 5. No Trigger Disabling or Replication Hacks: Operates with all triggers fully active.
-- 6. Zero Data Modification on Migration: Running this migration does not alter or delete any existing data.
-- 7. Permanent Self-Lock: As soon as the first admin is initialized, the bootstrap permanently closes.
-- =============================================================================

-- =============================================================================
-- 1. UPDATE PREVENT_PROFILE_ROLE_TAMPERING TO SAFELY ALLOW COLD-START BOOTSTRAP
-- =============================================================================
CREATE OR REPLACE FUNCTION public.prevent_profile_role_tampering()
RETURNS TRIGGER AS $$
DECLARE
  v_is_admin_caller BOOLEAN;
  v_is_bootstrap_caller BOOLEAN;
BEGIN
  -- Standard authorization: Caller is an authenticated platform admin
  v_is_admin_caller := public.is_admin(auth.uid());

  -- Controlled bootstrap authorization:
  -- Strictly permitted ONLY when ALL of the following criteria are met:
  --   a) Transaction-local flag set exclusively by bootstrap_initial_admin()
  --   b) Connecting session user is the database administrator console ('postgres', 'supabase_admin')
  --   c) auth.uid() is NULL (pure database console, not an API request with JWT)
  --   d) ZERO administrators currently exist on the platform
  v_is_bootstrap_caller := (
    current_setting('app.internal_bootstrap_active', true) = 'true'
    AND session_user IN ('postgres', 'supabase_admin')
    AND auth.uid() IS NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.profiles WHERE role = 'admin'
    )
  );

  IF NOT (v_is_admin_caller OR v_is_bootstrap_caller) THEN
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
-- 2. DEDICATED ONE-TIME INITIAL ADMIN BOOTSTRAP FUNCTION
-- =============================================================================
CREATE OR REPLACE FUNCTION public.bootstrap_initial_admin(
  p_admin_email TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_clean_email TEXT;
  v_target_user_id UUID;
  v_existing_admins INTEGER;
BEGIN
  -- Concurrency Defense: Exclusive transaction-level advisory lock
  -- Prevents concurrent invocations from racing to create multiple admins
  PERFORM pg_advisory_xact_lock(hashtext('agriresq_admin_bootstrap_lock'));

  v_clean_email := LOWER(TRIM(p_admin_email));

  IF v_clean_email IS NULL OR v_clean_email = '' THEN
    RAISE EXCEPTION 'Invalid argument: Administrator email address is required.';
  END IF;

  -- Security Check 1: Must be executed by direct database console / service_role
  IF session_user NOT IN ('postgres', 'supabase_admin') AND current_user NOT IN ('postgres', 'service_role', 'supabase_admin') THEN
    RAISE EXCEPTION 'Unauthorized: bootstrap_initial_admin can only be executed by database console.';
  END IF;

  -- Security Check 2: Hard zero-admin gate (Permanent self-lock)
  SELECT COUNT(*) INTO v_existing_admins
  FROM public.profiles
  WHERE role = 'admin';

  IF v_existing_admins > 0 THEN
    RAISE EXCEPTION 'Bootstrap permanently locked: % platform administrator(s) already exist. Subsequent promotions must be performed by an existing admin.', v_existing_admins;
  END IF;

  -- Security Check 3: Verify target account exists in auth.users
  SELECT id INTO v_target_user_id
  FROM auth.users
  WHERE email = v_clean_email;

  IF v_target_user_id IS NULL THEN
    RAISE EXCEPTION 'Target user "%" not found in auth.users. Please create the account via the application first.', v_clean_email;
  END IF;

  -- Security Check 4: Verify target profile exists in public.profiles
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_target_user_id) THEN
    RAISE EXCEPTION 'Target profile for user "%" does not exist in public.profiles.', v_clean_email;
  END IF;

  -- Enable transaction-local flag for the duration of this atomic transaction only
  PERFORM set_config('app.internal_bootstrap_active', 'true', true);

  -- Elevate the single initial account
  UPDATE public.profiles
  SET
    role = 'admin',
    is_verified = true,
    verified_at = timezone('utc'::text, now()),
    owner_verification_status = 'approved',
    updated_at = timezone('utc'::text, now())
  WHERE id = v_target_user_id;

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Initial platform administrator bootstrapped successfully.',
    'user_id', v_target_user_id,
    'email', v_clean_email,
    'role', 'admin',
    'is_verified', true,
    'bootstrapped_at', timezone('utc'::text, now())
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Strict revocation: Deny access to PostgREST and public clients
REVOKE ALL ON FUNCTION public.bootstrap_initial_admin(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.bootstrap_initial_admin(TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.bootstrap_initial_admin(TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_initial_admin(TEXT) TO postgres, service_role;
