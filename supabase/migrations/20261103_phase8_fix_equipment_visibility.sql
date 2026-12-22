-- =============================================================================
-- AgriResQ Phase 8: Fix Equipment Visibility in Farmer Hub & Marketplace
-- Migration: 20261103_phase8_fix_equipment_visibility.sql
--
-- Security & Access Guarantees:
-- 1. Creates a SECURITY DEFINER function `is_verified_owner(uuid)` so PostgreSQL
--    can evaluate whether an equipment owner is verified without triggering recursive
--    RLS denials against `public.profiles`.
-- 2. Preserves profile privacy: Never exposes private owner profiles (phone numbers,
--    email addresses, internal verification notes) to anonymous or non-admin callers.
-- 3. Enables published equipment (`status IN ('Available Now', 'Booked')`) from
--    verified owners to be visible to all users (farmers, guests, and admins).
-- 4. Preserves owner isolation: Owners can only update and delete their own listings.
-- =============================================================================

-- 1. Helper function: check if an owner is verified using SECURITY DEFINER
CREATE OR REPLACE FUNCTION public.is_verified_owner(p_user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  IF p_user_id IS NULL THEN
    RETURN false;
  END IF;
  RETURN EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = p_user_id 
      AND role IN ('equipment_owner', 'admin') 
      AND is_verified = true
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.is_verified_owner(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_verified_owner(UUID) TO anon, authenticated, service_role;

-- 2. Update equipment SELECT policy using the secure helper function
DROP POLICY IF EXISTS "equipment_select_public_and_owner" ON public.equipment;
CREATE POLICY "equipment_select_public_and_owner"
ON public.equipment FOR SELECT
USING (
  (
    status IN ('Available Now', 'Booked')
    AND public.is_verified_owner(owner_id)
  )
  OR (auth.uid() = owner_id)
  OR public.is_admin(auth.uid())
);

-- 3. Re-affirm update and delete policies (Owners only modify their own listings)
DROP POLICY IF EXISTS "equipment_update_own" ON public.equipment;
CREATE POLICY "equipment_update_own"
ON public.equipment FOR UPDATE
USING (auth.uid() = owner_id OR public.is_admin(auth.uid()))
WITH CHECK (auth.uid() = owner_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "equipment_delete_own" ON public.equipment;
CREATE POLICY "equipment_delete_own"
ON public.equipment FOR DELETE
USING (auth.uid() = owner_id OR public.is_admin(auth.uid()));

