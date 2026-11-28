import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ExternalLink, MapPin, Phone, Sparkles, X } from 'lucide-react';
import { RemoteMajelisPartner } from '../services/supabaseData';
import { isSafeHttpUrl } from '../lib/supabase';
import { SLIDE_UP_BACKDROP_PROPS, SLIDE_UP_PANEL_PROPS } from './SlideUpModal';

function formatWhatsAppDisplay(digits: string): string {
  const clean = digits.replace(/\D/g, '');
  if (!clean) return 'Hubungi WhatsApp';
  if (clean.startsWith('62') && clean.length >= 10) {
    const local = clean.slice(2);
    const p1 = local.slice(0, 3);
    const p2 = local.slice(3, 7);
    const p3 = local.slice(7);
    return `+62 ${p1}-${p2}${p3 ? `-${p3}` : ''}`;
  }
  return `+${clean}`;
}

const WhatsAppGlyph: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.6 5.96L0 24l6.31-1.65a11.86 11.86 0 0 0 5.75 1.47h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.44ZM12.07 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.52-5.27c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.89 7c0 5.45-4.44 9.89-9.89 9.89Zm5.42-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
  </svg>
);

export const PartnerLogoBadge: React.FC<{
  logoUrl?: string | null;
  name: string;
  sizeClass?: string;
}> = ({ logoUrl, name, sizeClass = 'w-11 h-11 sm:w-12 sm:h-12' }) => {
  const [logoFailed, setLogoFailed] = useState<boolean>(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [logoUrl]);

  if (logoUrl && !logoFailed) {
    return (
      <img
        src={logoUrl}
        alt={`Logo ${name}`}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setLogoFailed(true)}
        className={`${sizeClass} rounded-2xl object-cover border border-[#D4AF37]/40 bg-[#061A14] shrink-0 shadow-sm`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} rounded-2xl bg-gradient-to-br from-[#174E3B] via-[#0F3629] to-[#08221A] border border-[#D4AF37]/45 text-[#FFE57F] flex items-center justify-center shrink-0 shadow-sm`}
    >
      <Sparkles className="w-5 h-5 text-[#D4AF37]" />
    </div>
  );
};

export interface PartnerDetailSheetProps {
  partner: RemoteMajelisPartner | null;
  onClose: () => void;
}

/**
 * Modal Slide-Up (Bottom Sheet) Detail Mitra Resmi yang digunakan bersama
 * oleh komponen iklan baris (InFeedPartnerBanner) dan carousel group (PartnerGroupCarousel).
 */
export const PartnerDetailSheet: React.FC<PartnerDetailSheetProps> = ({
  partner,
  onClose
}) => {
  useEffect(() => {
    if (!partner) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [partner, onClose]);

  if (typeof document === 'undefined') return null;

  const ctaText = partner?.ctaLabel || 'Info Lebih Lanjut';
  const fullDescription = partner ? partner.description || partner.tagline : '';
  const safeCtaUrl =
    partner?.ctaUrl && isSafeHttpUrl(partner.ctaUrl) ? partner.ctaUrl : null;

  const whatsappHref = partner?.whatsappDigits
    ? `https://wa.me/${partner.whatsappDigits}?text=${encodeURIComponent(
        `Assalamu'alaikum ${partner.name}, saya mendapatkan informasi mitra ini melalui aplikasi SERANU.`
      )}`
    : null;

  const formattedAddress = partner
    ? [partner.address, partner.city]
        .map(part => (part || '').trim())
        .filter(Boolean)
        .join(', ')
    : '';

  return createPortal(
    <AnimatePresence>
      {partner && (
        <motion.div
          key={`partner-sheet-backdrop-${partner.id}`}
          {...SLIDE_UP_BACKDROP_PROPS}
          className="fixed inset-0 z-[105] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden"
          onClick={onClose}
        >
          <motion.div
            key={`partner-sheet-panel-${partner.id}`}
            {...SLIDE_UP_PANEL_PROPS}
            role="dialog"
            aria-modal="true"
            aria-label={`Detail Mitra ${partner.name}`}
            className="will-change-transform w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#0B2920] border-t sm:border border-[#D4AF37]/40 px-5 sm:px-6 pt-3 pb-7 shadow-2xl space-y-4 max-h-[88vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
          >
            {/* Drag Handle */}
            <div className="w-11 h-1.5 bg-[#1B4A39] rounded-full mx-auto" />

            {/* Bagian Atas: Logo + Kategori + [ads] + Nama Lengkap + Tombol Tutup X */}
            <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-emerald-800/40">
              <div className="flex items-start gap-3.5 min-w-0 flex-1">
                <PartnerLogoBadge
                  logoUrl={partner.logoUrl}
                  name={partner.name}
                  sizeClass="w-14 h-14"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#10362A] border border-[#D4AF37]/30 text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                      {partner.category || 'Mitra Resmi SERANU'}
                    </span>
                    {partner.showAdsBadge && (
                      <span className="text-[11px] text-emerald-400/75 font-medium tracking-wide">
                        [ads]
                      </span>
                    )}
                  </div>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#F7F4EB] leading-snug">
                    {partner.name}
                  </h2>
                  {partner.tagline && partner.description && (
                    <p className="text-xs font-medium text-[#D4AF37]/95 leading-snug">
                      {partner.tagline}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup detail mitra"
                className="w-9 h-9 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37] text-[#EAE3D2] hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Bagian Isi: Deskripsi Lengkap + Alamat & Telepon jika tersedia */}
            <div className="space-y-3.5">
              {fullDescription && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                    Deskripsi Lengkap
                  </div>
                  <p className="text-xs sm:text-sm text-[#EAE3D2] leading-relaxed whitespace-pre-line">
                    {fullDescription}
                  </p>
                </div>
              )}

              {(formattedAddress || partner.phoneNumber) && (
                <div className="space-y-2 pt-2.5 border-t border-emerald-800/35">
                  {formattedAddress && (
                    <div className="flex items-start gap-2.5 text-xs text-[#B7C4BC] leading-relaxed">
                      <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                      <span>{formattedAddress}</span>
                    </div>
                  )}
                  {partner.phoneNumber && (
                    <div className="flex items-center gap-2.5 text-xs text-[#B7C4BC]">
                      <Phone className="w-4 h-4 text-[#D4AF37] shrink-0" />
                      <a
                        href={`tel:${partner.phoneNumber}`}
                        className="font-medium text-[#EAE3D2] hover:text-[#FFE57F] transition-colors"
                      >
                        {partner.phoneNumber}
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Baris Tombol Aksi 1 Baris: Kontak WhatsApp (Kiri flex-1) + Ikon Tautan Eksternal (Kanan shrink-0) */}
            {(whatsappHref || safeCtaUrl || partner.phoneNumber) && (
              <div className="flex items-center gap-2.5 pt-3 border-t border-emerald-800/40">
                {whatsappHref ? (
                  <>
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-w-0 min-h-[46px] px-4 py-2.5 rounded-2xl bg-gradient-to-br from-[#25D366] to-[#1DA851] hover:brightness-105 text-[#051B11] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
                    >
                      <WhatsAppGlyph className="w-4 h-4 shrink-0" />
                      <span className="truncate">
                        {formatWhatsAppDisplay(partner.whatsappDigits)}
                      </span>
                    </a>

                    {safeCtaUrl && (
                      <a
                        href={safeCtaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Lihat Selengkapnya"
                        aria-label="Lihat Selengkapnya"
                        className="w-[46px] h-[46px] rounded-2xl bg-[#10362A] border border-[#D4AF37]/45 hover:border-[#D4AF37] hover:bg-[#154535] text-[#D4AF37] hover:text-[#FFE57F] flex items-center justify-center shrink-0 transition-colors cursor-pointer shadow-sm"
                      >
                        <ExternalLink className="w-5 h-5 stroke-[2.2]" />
                      </a>
                    )}
                  </>
                ) : safeCtaUrl ? (
                  <a
                    href={safeCtaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-w-0 min-h-[46px] px-4 py-2.5 rounded-2xl bg-gradient-to-br from-[#DFBE58] via-[#D4AF37] to-[#B89225] hover:brightness-105 text-[#061A14] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
                  >
                    <span className="truncate">{ctaText}</span>
                    <ExternalLink className="w-4 h-4 stroke-[2.2] shrink-0" />
                  </a>
                ) : partner.phoneNumber ? (
                  <a
                    href={`tel:${partner.phoneNumber}`}
                    className="flex-1 min-w-0 min-h-[46px] px-4 py-2.5 rounded-2xl bg-gradient-to-br from-[#DFBE58] via-[#D4AF37] to-[#B89225] hover:brightness-105 text-[#061A14] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
                  >
                    <Phone className="w-4 h-4 shrink-0" />
                    <span className="truncate">{partner.phoneNumber}</span>
                  </a>
                ) : null}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
