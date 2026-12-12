import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  : null;

/**
 * Uploads a file to Supabase Storage and returns its public URL.
 */
export async function uploadToStorage(bucket, file, folder = 'uploads') {
  if (!supabase) throw new Error('Supabase client is not configured.');
  if (!file) return null;

  const ext = file.name.split('.').pop();
  const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const filePath = `${folder}/${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(filePath, file, { upsert: false });

  if (uploadError) {
    throw new Error(uploadError.message || 'File upload failed.');
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
  return {
    publicUrl: data.publicUrl,
    fileName: file.name,
    filePath
  };
}
