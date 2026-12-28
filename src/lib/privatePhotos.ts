import { supabase } from '@/integrations/supabase/client';

export function photoLocation(source: string) {
  try {
    const url = new URL(source);
    if (url.origin !== new URL(import.meta.env.VITE_SUPABASE_URL).origin) return null;
    const match = url.pathname.match(/\/storage\/v1\/(?:object|render\/image)\/(?:public|sign|authenticated)\/(dish-photos|notebook-photos)\/(.+)/);
    return match ? { bucket: match[1], path: decodeURIComponent(match[2]) } : null;
  } catch { return null; }
}

export async function signedPhotoUrl(source: string) {
  const location = photoLocation(source);
  if (!location) return source;
  const { data, error } = await supabase.storage.from(location.bucket).createSignedUrl(location.path, 60);
  if (error) throw error;
  return data.signedUrl;
}
