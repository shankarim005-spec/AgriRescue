-- =============================================================================
-- AgriResQ Phase 6: Public Equipment Marketplace & Owner Profile Access
-- Migration: 20261103_phase6_equipment_integration.sql
--
-- Security Hardening & Integrity:
-- 1. Grants read access on public.profiles strictly for verified equipment owners
--    (role IN ('equipment_owner', 'admin') AND is_verified = true).
-- 2. Enables PostgREST to resolve the foreign key join from public.equipment(owner_id)
--    to public.profiles(id) without leaking private unverified user profiles.
-- 3. Ensures the public equipment RLS subquery (EXISTS (SELECT 1 FROM profiles ...))
--    can be evaluated correctly for unauthenticated visitors and standard farmers.
-- =============================================================================

-- Allow public and authenticated users to select non-sensitive public profiles of verified owners
DROP POLICY IF EXISTS "profiles_select_public_verified_owners" ON public.profiles;
CREATE POLICY "profiles_select_public_verified_owners"
ON public.profiles FOR SELECT
USING (
  (role IN ('equipment_owner', 'admin') AND is_verified = true)
);

-- Reaffirm equipment public select policy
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

-- Reaffirm verified owner insert policy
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

