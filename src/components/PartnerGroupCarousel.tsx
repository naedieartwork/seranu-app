import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import {
  filterPartnersForPlacement,
  RemoteMajelisPartner
} from '../services/supabaseData';
import { useActiveMajelisPartners } from './MajelisPartnerSlot';
import { PartnerDetailSheet, PartnerLogoBadge } from './PartnerDetailSheet';

export interface PartnerGroupCarouselProps {
  page: string;
  majelisSyncVersion?: number;
  title?: string;
  className?: string;
}

const AUTO_SLIDE_INTERVAL_MS = 4000;
const MANUAL_INTERACTION_RESUME_MS = 5000;
const PROGRAMMATIC_SCROLL_WINDOW_MS = 650;
const FALLBACK_CARD_STEP_PX = 272; // w-[260px] + gap-3 (12px)

/**
 * Bagian Mitra Resmi bergaya "group" (carousel geser horizontal dengan auto-slide & snap)
 * untuk halaman Beranda. Menyembunyikan diri sepenuhnya jika tidak ada mitra aktif.
 */
export const PartnerGroupCarousel: React.FC<PartnerGroupCarouselProps> = ({
  page,
  majelisSyncVersion = 0,
  title = 'Mitra Resmi & Layanan Umat',
  className = ''
}) => {
  const activePartners = useActiveMajelisPartners(majelisSyncVersion);
  const [selectedPartner, setSelectedPartner] = useState<RemoteMajelisPartner | null>(null);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [isInteractionPaused, setIsInteractionPaused] = useState<boolean>(false);
  const [isPointerHovering, setIsPointerHovering] = useState<boolean>(false);
  const [isTouching, setIsTouching] = useState<boolean>(false);

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const activeIndexRef = useRef<number>(0);
  const resumeTimerRef = useRef<number | null>(null);
  const programmaticTimerRef = useRef<number | null>(null);
  const isProgrammaticScrollRef = useRef<boolean>(false);

  const groupPartners = useMemo(
    () => filterPartnersForPlacement(activePartners, page, 'group'),
    [activePartners, page]
  );

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  // Reset indeks aktif jika daftar mitra berubah
  useEffect(() => {
    if (groupPartners.length === 0) {
      setActiveIndex(0);
      return;
    }
    if (activeIndexRef.current >= groupPartners.length) {
      setActiveIndex(0);
      if (carouselRef.current) {
        carouselRef.current.scrollTo({ left: 0, behavior: 'auto' });
      }
    }
  }, [groupPartners.length]);

  const clearResumeTimer = useCallback(() => {
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
  }, []);

  const scheduleAutoSlideResume = useCallback(() => {
    clearResumeTimer();
    setIsInteractionPaused(true);
    resumeTimerRef.current = window.setTimeout(() => {
      setIsInteractionPaused(false);
      resumeTimerRef.current = null;
    }, MANUAL_INTERACTION_RESUME_MS);
  }, [clearResumeTimer]);

  const scrollToCardIndex = useCallback(
    (targetIndex: number) => {
      const container = carouselRef.current;
      if (!container || groupPartners.length === 0) return;

      const clampedIndex = Math.max(0, Math.min(targetIndex, groupPartners.length - 1));
      const targetCard = container.children[clampedIndex] as HTMLElement | undefined;

      isProgrammaticScrollRef.current = true;
      if (programmaticTimerRef.current !== null) {
        window.clearTimeout(programmaticTimerRef.current);
      }

      const targetLeft =
        clampedIndex === 0
          ? 0
          : targetCard
          ? targetCard.offsetLeft
          : clampedIndex * FALLBACK_CARD_STEP_PX;

      container.scrollTo({
        left: targetLeft,
        behavior: 'smooth'
      });

      setActiveIndex(clampedIndex);
      activeIndexRef.current = clampedIndex;

      programmaticTimerRef.current = window.setTimeout(() => {
        isProgrammaticScrollRef.current = false;
        programmaticTimerRef.current = null;
      }, PROGRAMMATIC_SCROLL_WINDOW_MS);
    },
    [groupPartners.length]
  );

  // Timer auto-slide setiap 4 detik dengan jeda otomatis saat berinteraksi / modal terbuka / <= 1 kartu
  useEffect(() => {
    if (
      groupPartners.length <= 1 ||
      selectedPartner !== null ||
      isInteractionPaused ||
      isPointerHovering ||
      isTouching
    ) {
      return;
    }

    const intervalId = window.setInterval(() => {
      const container = carouselRef.current;
      if (!container) return;

      const currentIdx = activeIndexRef.current;
      const reachedScrollEnd =
        container.scrollLeft + container.clientWidth >= container.scrollWidth - 4;
      const shouldLoopToStart =
        currentIdx >= groupPartners.length - 1 || reachedScrollEnd;

      const nextIdx = shouldLoopToStart ? 0 : currentIdx + 1;
      scrollToCardIndex(nextIdx);
    }, AUTO_SLIDE_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [
    groupPartners.length,
    selectedPartner,
    isInteractionPaused,
    isPointerHovering,
    isTouching,
    scrollToCardIndex
  ]);

  // Bersihkan seluruh timer saat unmount
  useEffect(() => {
    return () => {
      clearResumeTimer();
      if (programmaticTimerRef.current !== null) {
        window.clearTimeout(programmaticTimerRef.current);
      }
    };
  }, [clearResumeTimer]);

  const handleManualScroll = useCallback(() => {
    const container = carouselRef.current;
    if (!container || groupPartners.length === 0) return;

    const scrollLeft = container.scrollLeft;
    const atEnd = scrollLeft + container.clientWidth >= container.scrollWidth - 4;

    if (atEnd) {
      setActiveIndex(groupPartners.length - 1);
      activeIndexRef.current = groupPartners.length - 1;
    } else {
      let closestIdx = 0;
      let minDistance = Number.POSITIVE_INFINITY;

      for (let i = 0; i < container.children.length; i += 1) {
        const child = container.children[i] as HTMLElement;
        const distance = Math.abs(child.offsetLeft - scrollLeft);
        if (distance < minDistance) {
          minDistance = distance;
          closestIdx = i;
        }
      }

      if (closestIdx !== activeIndexRef.current) {
        setActiveIndex(closestIdx);
        activeIndexRef.current = closestIdx;
      }
    }

    if (!isProgrammaticScrollRef.current) {
      scheduleAutoSlideResume();
    }
  }, [groupPartners.length, scheduleAutoSlideResume]);

  const handleTouchStart = () => {
    setIsTouching(true);
    clearResumeTimer();
    setIsInteractionPaused(true);
  };

  const handleTouchEnd = () => {
    setIsTouching(false);
    scheduleAutoSlideResume();
  };

  const handleMouseEnter = () => {
    setIsPointerHovering(true);
    clearResumeTimer();
  };

  const handleMouseLeave = () => {
    setIsPointerHovering(false);
    scheduleAutoSlideResume();
  };

  const handleDotClick = (index: number) => {
    scrollToCardIndex(index);
    scheduleAutoSlideResume();
  };

  if (groupPartners.length === 0) {
    return null;
  }

  const showAdsLabel = groupPartners.some(partner => partner.showAdsBadge);

  return (
    <>
      <section aria-label={title} className={`space-y-2.5 ${className}`}>
        {/* Baris Judul Bagian & Label Halus [ads] */}
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="text-sm font-bold text-[#F7F4EB] tracking-tight">
            {title}
          </h2>
          {showAdsLabel && (
            <span className="text-[11px] text-emerald-400/70 font-medium tracking-wide shrink-0">
              [ads]
            </span>
          )}
        </div>

        {/* Wadah Carousel Geser Horizontal dengan Auto-Slide & Snap */}
        <div
          ref={carouselRef}
          onScroll={handleManualScroll}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          className="relative flex overflow-x-auto snap-x snap-mandatory gap-3 pb-1 scrollbar-hide [scrollbar-width:none] [&::-webkit-scrollbar]:hidden touch-pan-x"
        >
          {groupPartners.map(partner => {
            const summaryText = partner.tagline || partner.description;
            const ctaText = partner.ctaLabel || 'Info Lebih Lanjut';

            return (
              <button
                key={partner.id}
                type="button"
                onClick={() => setSelectedPartner(partner)}
                className="group w-[260px] shrink-0 snap-start rounded-2xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37]/50 p-3.5 text-left flex flex-col justify-between gap-2.5 transition-all active:scale-[0.985] cursor-pointer shadow-md"
              >
                <div className="space-y-2.5 min-w-0">
                  {/* Bagian Atas Kartu: Logo Persegi, Kategori Emas, dan Nama Mitra */}
                  <div className="flex items-start gap-2.5 min-w-0">
                    <PartnerLogoBadge
                      logoUrl={partner.logoUrl}
                      name={partner.name}
                      sizeClass="w-11 h-11"
                    />
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#D4AF37] truncate">
                        {partner.category || 'Mitra Resmi SERANU'}
                      </div>
                      <h3 className="text-[13px] font-extrabold text-[#F7F4EB] group-hover:text-[#FFE57F] transition-colors leading-snug line-clamp-2">
                        {partner.name}
                      </h3>
                    </div>
                  </div>

                  {/* Bagian Tengah Kartu: Deskripsi / Tagline Singkat 2 Baris */}
                  {summaryText && (
                    <p className="text-xs text-[#B7C4BC] leading-relaxed line-clamp-2">
                      {summaryText}
                    </p>
                  )}
                </div>

                {/* Bagian Bawah Kartu: Tautan Aksi Ringkas */}
                <div className="pt-2 border-t border-emerald-800/35 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#D4AF37] group-hover:text-[#FFE57F] transition-colors truncate">
                    {ctaText}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 stroke-[2.2] text-[#D4AF37] group-hover:text-[#FFE57F] shrink-0 transition-colors" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Indikator Titik Halus (Pagination Dots) */}
        {groupPartners.length > 1 && (
          <div
            role="tablist"
            aria-label="Navigasi kartu mitra"
            className="flex justify-center items-center gap-1.5 mt-2"
          >
            {groupPartners.map((partner, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={partner.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Tampilkan mitra ${partner.name}`}
                  onClick={() => handleDotClick(idx)}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    isActive
                      ? 'w-3 bg-[#D4AF37]'
                      : 'w-1.5 bg-emerald-800/60 hover:bg-emerald-700/80'
                  }`}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* Modal Slide-Up Detail Mitra Resmi (Identik dengan InFeedPartnerBanner) */}
      <PartnerDetailSheet
        partner={selectedPartner}
        onClose={() => setSelectedPartner(null)}
      />
    </>
  );
};
