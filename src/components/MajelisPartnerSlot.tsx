import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Sparkles
} from 'lucide-react';
import {
  fetchActiveMajelisPartners,
  filterPartnersForPlacement,
  PartnerDisplayModel,
  RemoteMajelisPartner,
  resolvePartnerActionUrl,
  subscribeMajelisPartnersInvalidation
} from '../services/supabaseData';

export function useActiveMajelisPartners(syncVersion = 0): RemoteMajelisPartner[] {
  const [partners, setPartners] = useState<RemoteMajelisPartner[]>([]);
  const [invalidationTick, setInvalidationTick] = useState<number>(0);

  useEffect(() => {
    const unsubscribe = subscribeMajelisPartnersInvalidation(() => {
      setInvalidationTick(prev => prev + 1);
    });
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setInvalidationTick(prev => prev + 1);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const forceRefresh = syncVersion > 0 || invalidationTick > 0;
    void fetchActiveMajelisPartners({ forceRefresh }).then(res => {
      if (!active || res.error) return;
      setPartners(res.partners);
    });
    return () => {
      active = false;
    };
  }, [syncVersion, invalidationTick]);

  return partners;
}

const PartnerLogoEmblem: React.FC<{
  logoUrl?: string | null;
  name: string;
  sizeClass?: string;
}> = ({ logoUrl, name, sizeClass = 'w-12 h-12 sm:w-14 sm:h-14' }) => {
  const [failed, setFailed] = useState<boolean>(false);

  useEffect(() => {
    setFailed(false);
  }, [logoUrl]);

  if (logoUrl && !failed) {
    return (
      <img
        src={logoUrl}
        alt={`Logo ${name}`}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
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

// ============================================================================
// MODEL 1: TUNGGAL (Banner Kartu Sorotan)
// ============================================================================
interface PartnerTunggalViewProps {
  partner: RemoteMajelisPartner;
  frameless?: boolean;
  className?: string;
}

const PartnerTunggalView: React.FC<PartnerTunggalViewProps> = ({
  partner,
  frameless = true,
  className = ''
}) => {
  const actionHref = resolvePartnerActionUrl(partner);
  const ctaText = partner.ctaLabel || 'Info Lebih Lanjut';

  const innerContent = (
    <>
      {/* Baris Kategori & Label Halus [ads] */}
      <div className="flex items-center justify-between gap-2 mb-2.5 text-[11px] font-semibold text-[#D4AF37] min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="truncate">Mitra Resmi SERANU</span>
          {partner.category && (
            <>
              <span aria-hidden="true" className="text-[#D4AF37]/60 shrink-0">
                ·
              </span>
              <span className="text-[#EAE3D2]/85 font-normal truncate">
                {partner.category}
              </span>
            </>
          )}
        </div>
        {partner.showAdsBadge && (
          <span className="text-[10px] font-semibold text-[#B7C4BC]/85 tracking-wide shrink-0">
            [ads]
          </span>
        )}
      </div>

      {/* Logo + Nama + Tagline + Deskripsi */}
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <PartnerLogoEmblem logoUrl={partner.logoUrl} name={partner.name} />

          <div className="flex-1 min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold text-[#F7F4EB] group-hover:text-[#FFE57F] transition-colors leading-snug">
              {partner.name}
            </h3>
            {partner.tagline && (
              <p className="text-xs text-[#D4AF37]/95 font-medium mt-0.5 leading-snug">
                {partner.tagline}
              </p>
            )}
          </div>
        </div>

        {partner.description && (
          <p className="text-xs text-[#B7C4BC] leading-relaxed line-clamp-2">
            {partner.description}
          </p>
        )}
      </div>

      {/* Tautan Aksi CTA */}
      {actionHref && (
        <div
          className={
            frameless
              ? 'mt-2.5 pb-4 border-b border-[#1B4A39] flex items-center justify-start'
              : 'mt-3 pt-2.5 border-t border-[#1B4A39]/80 flex items-center justify-start'
          }
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D4AF37] group-hover:text-[#FFE57F] transition-colors whitespace-nowrap">
            <span>{ctaText}</span>
            <ExternalLink className="w-3.5 h-3.5 stroke-[2.2] shrink-0" />
          </span>
        </div>
      )}
    </>
  );

  const containerClass = frameless
    ? `block bg-transparent border-0 shadow-none px-1 py-0.5 select-none group ${className}`
    : `block rounded-3xl bg-gradient-to-br from-[#0F3528] via-[#0B2920] to-[#071F17] border border-[#D4AF37]/30 hover:border-[#D4AF37]/55 p-4 sm:p-5 shadow-xl transition-colors select-none group ${className}`;

  if (actionHref) {
    return (
      <section aria-label={`Mitra Resmi: ${partner.name}`}>
        <a
          href={actionHref}
          target="_blank"
          rel="noopener noreferrer"
          className={containerClass}
        >
          {innerContent}
        </a>
      </section>
    );
  }

  return (
    <section aria-label={`Mitra Resmi: ${partner.name}`} className={containerClass}>
      {innerContent}
    </section>
  );
};

// ============================================================================
// MODEL 2: GROUP (Carousel / Slider Geser)
// ============================================================================
const AUTO_SLIDE_INTERVAL_MS = 5500;

interface PartnerGroupViewProps {
  partners: RemoteMajelisPartner[];
  frameless?: boolean;
  className?: string;
}

const PartnerGroupView: React.FC<PartnerGroupViewProps> = ({
  partners,
  frameless = false,
  className = ''
}) => {
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [direction, setDirection] = useState<number>(1);
  const [isPaused, setIsPaused] = useState<boolean>(false);

  const touchStartXRef = useRef<number | null>(null);
  const resumeTimerRef = useRef<number | null>(null);

  const total = partners.length;
  const safeIndex = total > 0 ? activeIndex % total : 0;
  const activePartner = total > 0 ? partners[safeIndex] : null;

  useEffect(() => {
    setActiveIndex(prev => (total > 0 ? prev % total : 0));
  }, [total]);

  const goToSlide = (targetIndex: number, customDir?: number) => {
    if (total <= 1) return;
    const normalized = ((targetIndex % total) + total) % total;
    if (normalized === safeIndex) return;
    const computedDir =
      typeof customDir === 'number' ? customDir : normalized > safeIndex ? 1 : -1;
    setDirection(computedDir);
    setActiveIndex(normalized);
  };

  const handleNext = () => goToSlide(safeIndex + 1, 1);
  const handlePrev = () => goToSlide(safeIndex - 1, -1);

  const temporarilyPauseAutoSlide = () => {
    setIsPaused(true);
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
    }
    resumeTimerRef.current = window.setTimeout(() => {
      setIsPaused(false);
    }, 6000);
  };

  useEffect(() => {
    if (total <= 1 || isPaused) return;
    const timer = window.setInterval(() => {
      setDirection(1);
      setActiveIndex(prev => (prev + 1) % total);
    }, AUTO_SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [total, isPaused]);

  useEffect(() => {
    return () => {
      if (resumeTimerRef.current !== null) {
        window.clearTimeout(resumeTimerRef.current);
      }
    };
  }, []);

  if (!activePartner) return null;

  const actionHref = resolvePartnerActionUrl(activePartner);
  const ctaText = activePartner.ctaLabel || 'Info Lebih Lanjut';

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (total <= 1) return;
    touchStartXRef.current = e.touches[0].clientX;
    setIsPaused(true);
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (total <= 1 || touchStartXRef.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(deltaX) > 40) {
      if (deltaX < 0) handleNext();
      else handlePrev();
    }
    temporarilyPauseAutoSlide();
  };

  const slideBody = (
    <div className="space-y-2">
      <div className="flex items-center gap-3.5">
        <PartnerLogoEmblem
          logoUrl={activePartner.logoUrl}
          name={activePartner.name}
          sizeClass="w-12 h-12"
        />

        <div className="min-w-0 flex-1">
          {activePartner.category && (
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#D4AF37] truncate">
              {activePartner.category}
            </div>
          )}
          <h3 className="text-sm sm:text-base font-extrabold text-[#F7F4EB] group-hover:text-[#FFE57F] transition-colors truncate">
            {activePartner.name}
          </h3>
          {activePartner.tagline && (
            <p className="text-xs font-medium text-[#D4AF37]/90 truncate mt-0.5">
              {activePartner.tagline}
            </p>
          )}
        </div>
      </div>

      {activePartner.description && (
        <p className="text-xs text-[#B7C4BC] line-clamp-2 leading-relaxed">
          {activePartner.description}
        </p>
      )}

      {actionHref && (
        <div className="pt-0.5 flex items-center justify-start">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D4AF37] group-hover:text-[#FFE57F] transition-colors">
            <span>{ctaText}</span>
            <ExternalLink className="w-3.5 h-3.5 stroke-[2.2] shrink-0" />
          </span>
        </div>
      )}
    </div>
  );

  return (
    <section
      aria-label="Slider Mitra Resmi SERANU"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={
        frameless
          ? `w-full overflow-hidden pb-3.5 border-b border-[#1B4A39] ${className}`
          : `rounded-3xl bg-gradient-to-br from-[#0F3528] via-[#0B2920] to-[#071F17] border border-[#D4AF37]/30 p-4 sm:p-5 shadow-xl overflow-hidden ${className}`
      }
    >
      {/* Header Slider: Badge + Panah < > */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          {activePartner.showAdsBadge && (
            <span className="px-2 py-0.5 rounded-md bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[10px] font-bold uppercase tracking-wider text-[#FFE57F] shrink-0">
              Mitra
            </span>
          )}
          <span className="text-[11px] font-bold text-[#D4AF37] truncate">
            Jaringan Mitra Aktif SERANU
          </span>
        </div>

        {total > 1 && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                handlePrev();
                temporarilyPauseAutoSlide();
              }}
              aria-label="Mitra sebelumnya"
              className="w-7 h-7 rounded-lg bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37]/50 text-[#EAE3D2] flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                handleNext();
                temporarilyPauseAutoSlide();
              }}
              aria-label="Mitra berikutnya"
              className="w-7 h-7 rounded-lg bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37]/50 text-[#EAE3D2] flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Konten Slide Aktif */}
      <AnimatePresence mode="wait" custom={direction}>
        <motion.div
          key={activePartner.id}
          custom={direction}
          initial={{ opacity: 0, x: direction > 0 ? 18 : -18 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: direction > 0 ? -18 : 18 }}
          transition={{ duration: 0.25 }}
        >
          {actionHref ? (
            <a
              href={actionHref}
              target="_blank"
              rel="noopener noreferrer"
              className="block group"
            >
              {slideBody}
            </a>
          ) : (
            <div className="block group">{slideBody}</div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Indikator Titik */}
      {total > 1 && (
        <div className="flex items-center justify-center gap-1.5 mt-3">
          {partners.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                goToSlide(idx);
                temporarilyPauseAutoSlide();
              }}
              aria-label={`Tampilkan mitra ${p.name}`}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === safeIndex
                  ? 'w-5 bg-[#D4AF37]'
                  : 'w-1.5 bg-[#1B4A39] hover:bg-[#D4AF37]/60'
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
};

// ============================================================================
// MODEL 3: BARIS (Sisipan Teks Ringkas — Artikel Detail)
// ============================================================================
interface PartnerBarisViewProps {
  partners: RemoteMajelisPartner[];
  seedIndex?: number;
  autoRotateMs?: number;
  className?: string;
}

const PartnerBarisView: React.FC<PartnerBarisViewProps> = ({
  partners,
  seedIndex = 0,
  autoRotateMs = 10000,
  className = ''
}) => {
  const safeCount = partners.length;
  const [activeIndex, setActiveIndex] = useState<number>(() =>
    safeCount > 0 ? Math.abs(seedIndex) % safeCount : 0
  );

  useEffect(() => {
    setActiveIndex(safeCount > 0 ? Math.abs(seedIndex) % safeCount : 0);
  }, [seedIndex, safeCount]);

  useEffect(() => {
    if (safeCount <= 1 || autoRotateMs <= 0) return;
    const timer = window.setInterval(() => {
      setActiveIndex(prev => (prev + 1) % safeCount);
    }, autoRotateMs);
    return () => window.clearInterval(timer);
  }, [safeCount, autoRotateMs]);

  if (safeCount === 0) return null;

  const activePartner = partners[activeIndex % safeCount];
  const actionHref = resolvePartnerActionUrl(activePartner);
  const summaryText = activePartner.tagline || activePartner.description;

  const rowContent = (
    <>
      <div className="flex-1 min-w-0">
        {activePartner.showAdsBadge && (
          <span className="block text-[10px] font-mono leading-none text-[#D4AF37]/65 mb-1 select-none">
            [ads]
          </span>
        )}

        <p className="text-xs leading-snug line-clamp-2 text-[#B7C4BC]">
          <span className="font-semibold text-[#F7F4EB] group-hover:text-[#FFE57F] transition-colors">
            {activePartner.name}
          </span>
          {summaryText && (
            <>
              <span aria-hidden="true" className="text-[#D4AF37]/70 mx-1.5">
                ·
              </span>
              <span>{summaryText}</span>
            </>
          )}
        </p>
      </div>

      <ChevronRight
        aria-hidden="true"
        className="w-3.5 h-3.5 text-[#D4AF37] shrink-0 group-hover:translate-x-0.5 transition-transform"
      />
    </>
  );

  return (
    <aside aria-label={`Mitra: ${activePartner.name}`} className={className}>
      {actionHref ? (
        <a
          href={actionHref}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex items-center justify-between gap-3 py-2.5 px-0 border-y border-[#1B4A39]/85 bg-transparent hover:bg-[#10362A]/25 transition-colors active:opacity-80"
        >
          {rowContent}
        </a>
      ) : (
        <div className="group flex items-center justify-between gap-3 py-2.5 px-0 border-y border-[#1B4A39]/85 bg-transparent">
          {rowContent}
        </div>
      )}
    </aside>
  );
};

// ============================================================================
// KOMPONEN TERPADU: MajelisPartnerSlot
// ============================================================================
export interface MajelisPartnerSlotProps {
  page: string;
  model?: PartnerDisplayModel | 'auto';
  preferredModel?: 'tunggal' | 'group';
  frameless?: boolean;
  seedIndex?: number;
  autoRotateMs?: number;
  majelisSyncVersion?: number;
  className?: string;
}

export const MajelisPartnerSlot: React.FC<MajelisPartnerSlotProps> = ({
  page,
  model = 'auto',
  preferredModel = 'tunggal',
  frameless = false,
  seedIndex = 0,
  autoRotateMs = 10000,
  majelisSyncVersion = 0,
  className = ''
}) => {
  const allPartners = useActiveMajelisPartners(majelisSyncVersion);

  const { tunggalList, groupList, barisList } = useMemo(() => {
    const pagePartners = filterPartnersForPlacement(allPartners, page);
    return {
      tunggalList: pagePartners.filter(p => p.displayModel === 'tunggal'),
      groupList: pagePartners.filter(p => p.displayModel === 'group'),
      barisList: pagePartners.filter(p => p.displayModel === 'baris')
    };
  }, [allPartners, page]);

  if (model === 'baris') {
    if (barisList.length === 0) return null;
    return (
      <PartnerBarisView
        partners={barisList}
        seedIndex={seedIndex}
        autoRotateMs={autoRotateMs}
        className={className}
      />
    );
  }

  if (model === 'tunggal') {
    if (tunggalList.length === 0) return null;
    return (
      <PartnerTunggalView
        partner={tunggalList[0]}
        frameless={frameless}
        className={className}
      />
    );
  }

  if (model === 'group') {
    if (groupList.length === 0) return null;
    return (
      <PartnerGroupView
        partners={groupList}
        frameless={frameless}
        className={className}
      />
    );
  }

  // model === 'auto': tampilkan sesuai preferredModel bila tersedia, atau model aktif lain pada halaman
  if (preferredModel === 'group') {
    if (groupList.length > 0) {
      return (
        <PartnerGroupView
          partners={groupList}
          frameless={frameless}
          className={className}
        />
      );
    }
    if (tunggalList.length > 0) {
      return (
        <PartnerTunggalView
          partner={tunggalList[0]}
          frameless={frameless}
          className={className}
        />
      );
    }
    return null;
  }

  if (tunggalList.length > 0) {
    return (
      <PartnerTunggalView
        partner={tunggalList[0]}
        frameless={frameless}
        className={className}
      />
    );
  }
  if (groupList.length > 0) {
    return (
      <PartnerGroupView
        partners={groupList}
        frameless={frameless}
        className={className}
      />
    );
  }
  return null;
};
