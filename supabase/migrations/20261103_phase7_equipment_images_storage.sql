-- =============================================================================
-- AgriResQ Phase 7: Equipment Photos Storage Bucket Policies & Column Defaults
-- Migration: 20261103_phase7_equipment_images_storage.sql
--
-- Security Hardening & Isolation:
-- 1. Relies on existing 'equipment-images' bucket created in Supabase Dashboard.
-- 2. Enforces owner folder isolation: Owners can only upload, update, and delete
--    files under their own user UUID folder namespace: {owner_id}/{filename}.
-- 3. Restricts upload & update privileges strictly to verified equipment owners and admins.
-- 4. Allows public unauthenticated read access strictly scoped to 'equipment-images'.
-- 5. Makes public.equipment(image_url) non-breaking with default neutral placeholder fallback.
-- 6. Avoids modifying storage table ownership, RLS state, or unrelated buckets.
-- =============================================================================

-- 1. Ensure public.equipment image_url supports neutral fallback
ALTER TABLE public.equipment
ALTER COLUMN image_url DROP NOT NULL;

ALTER TABLE public.equipment
ALTER COLUMN image_url SET DEFAULT '/images/equipment-placeholder.svg';

-- 2. Storage Policies on storage.objects (Scoped strictly to equipment-images)

-- 2.1 Public Read: Allow public read access strictly for equipment-images
DROP POLICY IF EXISTS "equipment_images_public_read" ON storage.objects;
CREATE POLICY "equipment_images_public_read"
ON storage.objects FOR SELECT
USING (bucket_id = 'equipment-images');

-- 2.2 Owner Insert: Verified equipment owners only, scoped to their own UUID folder
DROP POLICY IF EXISTS "equipment_images_owner_insert" ON storage.objects;
CREATE POLICY "equipment_images_owner_insert"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'equipment-images'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
      AND profiles.role IN ('equipment_owner', 'admin')
      AND profiles.is_verified = true
  )
);

-- 2.3 Owner Update: Verified owners only, scoped to their own UUID folder
DROP POLICY IF EXISTS "equipment_images_owner_update" ON storage.objects;
CREATE POLICY "equipment_images_owner_update"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'equipment-images'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
      AND profiles.role IN ('equipment_owner', 'admin')
      AND profiles.is_verified = true
  )
)
WITH CHECK (
  bucket_id = 'equipment-images'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
      AND profiles.role IN ('equipment_owner', 'admin')
      AND profiles.is_verified = true
  )
);

-- 2.4 Owner Delete: Folder-scoped so owners can purge their own files
DROP POLICY IF EXISTS "equipment_images_owner_delete" ON storage.objects;
CREATE POLICY "equipment_images_owner_delete"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'equipment-images'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- 2.5 Admin Policy: Platform administrators can manage all equipment photos
DROP POLICY IF EXISTS "equipment_images_admin_manage" ON storage.objects;
CREATE POLICY "equipment_images_admin_manage"
ON storage.objects FOR ALL
TO authenticated
USING (
  bucket_id = 'equipment-images'
  AND public.is_admin(auth.uid())
)
WITH CHECK (
  bucket_id = 'equipment-images'
  AND public.is_admin(auth.uid())
);

