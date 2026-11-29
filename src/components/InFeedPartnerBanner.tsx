import React, { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { RemoteMajelisPartner } from '../services/supabaseData';
import { PartnerDetailSheet, PartnerLogoBadge } from './PartnerDetailSheet';

export interface InFeedPartnerBannerProps {
  partner: RemoteMajelisPartner;
  className?: string;
  variant?: 'inline' | 'card';
}

/**
 * Komponen sisipan Mitra Resmi bergaya baris tunggal yang statis (bukan slider/carousel)
 * dengan modal slide-up (bottom sheet) detail mitra saat diketuk.
 */
export const InFeedPartnerBanner: React.FC<InFeedPartnerBannerProps> = ({
  partner,
  className = '',
  variant = 'inline'
}) => {
  const [isDetailOpen, setIsDetailOpen] = useState<boolean>(false);

  const ctaText = partner.ctaLabel || 'Info Lebih Lanjut';
  const summaryText = partner.tagline || partner.description;

  const buttonClassName =
    variant === 'card'
      ? 'group w-full text-left block rounded-2xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37]/50 px-4 py-3.5 shadow-lg transition-colors cursor-pointer'
      : 'group w-full text-left block bg-transparent py-3 px-2 border-y border-emerald-800/30 hover:border-[#D4AF37]/40 transition-colors cursor-pointer';

  return (
    <>
      <aside
        aria-label={`Mitra Resmi: ${partner.name}`}
        className={`${variant === 'card' ? '' : 'my-3'} ${className}`.trim()}
      >
        <button
          type="button"
          onClick={() => setIsDetailOpen(true)}
          className={buttonClassName}
        >
          <div className="flex items-start gap-3">
            <PartnerLogoBadge
              logoUrl={partner.logoUrl}
              name={partner.name}
              sizeClass="w-11 h-11 sm:w-12 sm:h-12"
            />

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#D4AF37] truncate">
                  {partner.category || 'Mitra Resmi SERANU'}
                </div>
                {partner.showAdsBadge && (
                  <span className="text-[11px] text-emerald-400/70 font-medium tracking-wide shrink-0">
                    [ads]
                  </span>
                )}
              </div>

              <h3 className="text-sm font-extrabold text-[#F7F4EB] group-hover:text-[#FFE57F] transition-colors leading-snug truncate">
                {partner.name}
              </h3>

              {summaryText && (
                <p className="text-xs text-[#B7C4BC] leading-relaxed line-clamp-2">
                  {summaryText}
                </p>
              )}

              <div className="pt-1 flex items-center justify-start">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D4AF37] group-hover:text-[#FFE57F] transition-colors whitespace-nowrap">
                  <span>{ctaText}</span>
                  <ExternalLink className="w-3.5 h-3.5 stroke-[2.2] shrink-0" />
                </span>
              </div>
            </div>
          </div>
        </button>
      </aside>

      {/* Modal Slide-Up (Bottom Sheet) Detail Mitra Resmi */}
      <PartnerDetailSheet
        partner={isDetailOpen ? partner : null}
        onClose={() => setIsDetailOpen(false)}
      />
    </>
  );
};
