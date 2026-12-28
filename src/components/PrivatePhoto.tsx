import { ImgHTMLAttributes } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { photoLocation, signedPhotoUrl } from '@/lib/privatePhotos';

/** Original stored links stay stable; only authenticated displays request short-lived links. */
export default function PrivatePhoto({ src, ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  const { profile, session } = useAuth();
  const privatePhoto = src ? photoLocation(src) : null;
  const allowed = !!session && !!profile?.active;
  const { data } = useQuery({
    queryKey: ['private-photo', session?.user.id, src],
    queryFn: () => signedPhotoUrl(src!),
    enabled: !!privatePhoto && allowed,
    staleTime: 30_000,
    refetchInterval: 45_000,
    gcTime: 0,
    retry: 1,
  });
  return <img {...props} src={privatePhoto ? (allowed ? data : undefined) : src} />;
}
