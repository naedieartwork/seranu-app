import React, { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { PanduanCategory } from '../types/islamic';

interface ArticleThumbnailProps {
  coverUrl?: string | null;
  title?: string;
  category: Exclude<PanduanCategory, 'Semua'> | string;
  className?: string;
}

export const ArticleThumbnail: React.FC<ArticleThumbnailProps> = ({
  coverUrl,
  title,
  category,
  className = 'w-full h-32'
}) => {
  const normalizedUrl = typeof coverUrl === 'string' ? coverUrl.trim() : '';
  const [hasFailed, setHasFailed] = useState<boolean>(false);

  useEffect(() => {
    setHasFailed(false);
  }, [normalizedUrl]);

  const showImage = Boolean(normalizedUrl) && !hasFailed;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#164A38] via-[#0E3326] to-[#061A14] border border-[#D4AF37]/30 select-none ${className}`}
    >
      {showImage ? (
        <img
          src={normalizedUrl}
          alt={title ? `Sampul ${title}` : `Sampul ${category} Serambi Nusantara`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setHasFailed(true)}
          className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <div className="w-full h-full bg-gradient-to-br from-[#1A5842] via-[#0F382A] to-[#061A14] flex flex-col items-center justify-center gap-2 px-4 text-center relative">
          <div
            aria-hidden="true"
            className="absolute -top-10 -right-10 w-32 h-32 rounded-full bg-[#D4AF37]/10 blur-2xl pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-10 -left-10 w-28 h-28 rounded-full bg-emerald-400/10 blur-2xl pointer-events-none"
          />
          <div className="w-10 h-10 rounded-xl bg-[#0B2920]/80 border border-[#D4AF37]/40 text-[#D4AF37] flex items-center justify-center shadow-sm">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="space-y-0.5 relative">
            <div className="text-xs font-bold text-[#FFE57F] tracking-wide">
              {category}
            </div>
            <div className="text-[11px] font-medium text-[#D5E2DA]/80">
              Serambi Nusantara
            </div>
          </div>
        </div>
      )}

      {/* Subtle Dark Emerald Vignette Overlay so photo blends seamlessly with SERANU dark theme */}
      {showImage && (
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#061A14]/75 via-[#061A14]/15 to-transparent pointer-events-none"
          aria-hidden="true"
        />
      )}
    </div>
  );
};
