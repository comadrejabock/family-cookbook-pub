import { describe, it, expect, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
import { photoLocation } from '@/lib/privatePhotos';
describe('legacy private photo locations', () => {
  it('resolves original public locations without changing stored paths', () => {
    const base = import.meta.env.VITE_SUPABASE_URL;
    expect(photoLocation(`${base}/storage/v1/object/public/notebook-photos/recipe%20page.jpg`)).toEqual({ bucket: 'notebook-photos', path: 'recipe page.jpg' });
  });
  it('does not request signing for external images or local previews', () => {
    expect(photoLocation('https://example.com/photo.jpg')).toBeNull();
    expect(photoLocation('blob:local-preview')).toBeNull();
  });
});
