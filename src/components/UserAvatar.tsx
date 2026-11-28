import React, { useEffect, useState } from 'react';
import { isSafeHttpUrl } from '../lib/supabase';

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  size?: 'sm' | 'lg';
  className?: string;
  alt?: string;
}

function getInitials(rawName?: string | null): string {
  const cleaned = (rawName || '').trim();
  if (!cleaned) return 'S';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].charAt(0).toUpperCase();
  }
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  src,
  name,
  size = 'sm',
  className = '',
  alt
}) => {
  const [hasError, setHasError] = useState<boolean>(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  const validSrc = src && isSafeHttpUrl(src) && !hasError ? src : null;
  const initials = getInitials(name);

  const sizeClasses =
    size === 'lg'
      ? 'w-20 h-20 text-2xl border-2'
      : 'w-11 h-11 text-sm border-[1.5px]';

  return (
    <div
      className={`relative rounded-full overflow-hidden shrink-0 border-[#D4AF37]/80 bg-gradient-to-br from-[#195440] via-[#0F382B] to-[#072018] shadow-md flex items-center justify-center select-none ${sizeClasses} ${className}`}
    >
      {validSrc ? (
        <img
          src={validSrc}
          alt={alt || `Foto profil ${name || 'Pengguna SERANU'}`}
          className="w-full h-full object-cover"
          onError={() => setHasError(true)}
        />
      ) : (
        <span className="font-extrabold tracking-wide text-[#FFE57F] drop-shadow-sm">
          {initials}
        </span>
      )}
    </div>
  );
};
