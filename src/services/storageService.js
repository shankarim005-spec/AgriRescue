import { supabase, isSupabaseConfigured } from '../lib/supabaseClient.js';

export const EQUIPMENT_BUCKET = 'equipment-images';
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Validates an image file before upload
 * @param {File} file
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateImageFile(file) {
  if (!file) {
    return { valid: false, error: 'No file selected.' };
  }

  // Validate MIME type
  const isTypeValid = ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase()) ||
    /\.(jpe?g|png|webp)$/i.test(file.name);

  if (!isTypeValid) {
    return {
      valid: false,
      error: 'Invalid file format. Please upload a JPG, JPEG, PNG, or WEBP image.'
    };
  }

  // Validate file size
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: `File size (${sizeMb} MB) exceeds the maximum allowed limit of 5 MB.`
    };
  }

  return { valid: true };
}

/**
 * Uploads an equipment photo to the Supabase Storage bucket 'equipment-images'
 * under the owner's isolated folder namespace: `{ownerId}/{timestamp}-{random}.{ext}`
 *
 * @param {File} file - The file object from file input
 * @param {string} ownerId - The authenticated owner's user UUID
 * @returns {Promise<{ success: boolean, publicUrl?: string, path?: string, error?: string }>}
 */
export async function uploadEquipmentImage(file, ownerId) {
  if (!isSupabaseConfigured) {
    return { success: false, error: 'Supabase storage is not configured.' };
  }

  if (!ownerId) {
    return { success: false, error: 'User authentication required for upload.' };
  }

  const validation = validateImageFile(file);
  if (!validation.valid) {
    return { success: false, error: validation.error };
  }

  try {
    const rawExt = file.name.split('.').pop()?.toLowerCase();
    const cleanExt = rawExt === 'jpeg' ? 'jpg' : (rawExt || 'jpg');
    const randomSuffix = Math.random().toString(36).substring(2, 9);
    const fileName = `${Date.now()}_${randomSuffix}.${cleanExt}`;
    const filePath = `${ownerId}/${fileName}`;

    const mimeMap = {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
    };
    const resolvedContentType = file.type || mimeMap[cleanExt] || 'image/jpeg';

    const { data, error } = await supabase.storage
      .from(EQUIPMENT_BUCKET)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: resolvedContentType,
      });

    if (error) {
      let friendlyError = error.message;
      if (error.message.includes('Bucket not found')) {
        friendlyError = `Storage bucket '${EQUIPMENT_BUCKET}' was not found. Please create the bucket in your Supabase project.`;
      } else if (error.message.includes('row-level security') || error.message.includes('policy')) {
        friendlyError = 'Permission denied: Only verified equipment owners can upload photos to the equipment gallery.';
      }
      return { success: false, error: friendlyError };
    }

    const { data: urlData } = supabase.storage
      .from(EQUIPMENT_BUCKET)
      .getPublicUrl(data.path);

    return {
      success: true,
      publicUrl: urlData.publicUrl,
      path: data.path,
    };
  } catch (err) {
    return {
      success: false,
      error: err.message || 'An unexpected error occurred while uploading the photo.'
    };
  }
}

/**
 * Deletes an uploaded equipment photo from storage
 * @param {string} filePath - The path inside the bucket, e.g. `{ownerId}/{filename}`
 */
export async function deleteEquipmentImage(filePath) {
  if (!isSupabaseConfigured || !filePath) return { success: false };

  try {
    const { error } = await supabase.storage
      .from(EQUIPMENT_BUCKET)
      .remove([filePath]);

    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

