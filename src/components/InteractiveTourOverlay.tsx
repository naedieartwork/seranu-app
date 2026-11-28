import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, MousePointerClick, X } from 'lucide-react';

export interface TourStepItem {
  id: string;
  selector: string;
  stepLabel: string;
  title: string;
  conciseText: string;
  preferredPlacement?: 'top' | 'bottom';
}

export const SERANU_TOUR_STEPS: TourStepItem[] = [
  {
    id: 'bottom-nav',
    selector: '[data-tour="bottom-nav-bar"]',
    stepLabel: '1/4 · Navigasi Bawah',
    title: 'Bilah Navigasi Utama',
    conciseText:
      "Pindah cepat antar-menu utama: Beranda, Amaliyah, Al-Qur'an, Doa, dan Artikel langsung dari bilah bawah.",
    preferredPlacement: 'top'
  },
  {
    id: 'quick-access',
    selector: '[data-tour="beranda-quick-access"]',
    stepLabel: '2/4 · Akses Cepat Halaman',
    title: '8 Pintasan Ibadah & Layanan',
    conciseText:
      'Akses cepat Majelis, Kiblat, Kalender Hijriah, Cari Masjid, Jadwal Sholat, Zakat & Fidyah, Rekap Infaq, serta tombol Lihat Semua.',
    preferredPlacement: 'bottom'
  },
  {
    id: 'prayer-card',
    selector: '[data-tour="beranda-prayer-card"]',
    stepLabel: '3/4 · Kartu Waktu Salat',
    title: 'Waktu Salat & Hitung Mundur',
    conciseText: 'Pantau hitung mundur menuju waktu salat berikutnya dan aktifkan pengingat adzan langsung dari sini.',
    preferredPlacement: 'bottom'
  },
  {
    id: 'location-gps',
    selector: '[data-tour="beranda-location"]',
    stepLabel: '4/4 · Wilayah & GPS',
    title: 'Pemilih Wilayah & Deteksi GPS',
    conciseText: 'Pilih kota/kabupaten atau ketuk GPS untuk menyelaraskan jadwal salat dan arah kiblat otomatis.',
    preferredPlacement: 'bottom'
  }
];

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
  borderRadius: string;
}

interface InteractiveTourOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

const SMOOTH_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const SAFE_GAP = 20; // Minimal 20px jarak bebas antara tooltip dan garis outline spotlight
const VIEWPORT_MARGIN = 16;

export const InteractiveTourOverlay: React.FC<InteractiveTourOverlayProps> = ({
  isOpen,
  onClose
}) => {
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [tooltipHeight, setTooltipHeight] = useState<number>(172);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 390,
    h: typeof window !== 'undefined' ? window.innerHeight : 844
  });

  const tooltipRef = useRef<HTMLDivElement | null>(null);

  const currentStep = SERANU_TOUR_STEPS[stepIndex] || SERANU_TOUR_STEPS[0];
  const totalSteps = SERANU_TOUR_STEPS.length;

  const measureCurrentTarget = useCallback(
    (shouldScroll: boolean = false) => {
      if (typeof window === 'undefined') return;
      const step = SERANU_TOUR_STEPS[stepIndex];
      if (!step) return;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewportSize({ w: vw, h: vh });

      const el = document.querySelector(step.selector) as HTMLElement | null;
      if (!el) {
        setTargetRect(null);
        return;
      }

      if (shouldScroll && step.id !== 'bottom-nav') {
        const rawRect = el.getBoundingClientRect();
        const absTop = rawRect.top + window.scrollY;
        const neededTooltipSpace = tooltipHeight + SAFE_GAP + VIEWPORT_MARGIN;

        if (step.preferredPlacement === 'bottom') {
          const desiredTop = 80;
          const spaceBelowNow = vh - rawRect.bottom;
          if (rawRect.top < 72 || spaceBelowNow < neededTooltipSpace) {
            window.scrollTo({
              top: Math.max(0, absTop - desiredTop),
              behavior: 'smooth'
            });
          }
        } else {
          const desiredTop = Math.max(
            neededTooltipSpace + 12,
            Math.min(vh - 84 - rawRect.height, (vh - rawRect.height) / 2 + 40)
          );
          if (rawRect.top < neededTooltipSpace || rawRect.bottom > vh - 76) {
            window.scrollTo({
              top: Math.max(0, absTop - desiredTop),
              behavior: 'smooth'
            });
          }
        }
      }

      const rect = el.getBoundingClientRect();
      const computedStyle = window.getComputedStyle(el);
      const rawRadius = computedStyle.borderRadius;

      if (step.id === 'bottom-nav') {
        // Measure the raised center AMALIYAH button so the spotlight & cutout include its full height cleanly
        let minTop = rect.top;
        const buttons = el.querySelectorAll('button, button > div');
        buttons.forEach(node => {
          const childRect = (node as HTMLElement).getBoundingClientRect();
          if (childRect.height > 0 && childRect.top < minTop) {
            minTop = childRect.top;
          }
        });
        const topWithPad = Math.max(0, Math.floor(minTop - 6));
        setTargetRect({
          top: topWithPad,
          left: 0,
          width: vw,
          height: Math.max(rect.height, Math.ceil(vh - topWithPad)),
          borderRadius: '16px 16px 0px 0px'
        });
        return;
      }

      const borderRadius =
        rawRadius && rawRadius !== '0px' ? rawRadius : '20px';

      const pad = 4;
      setTargetRect({
        top: Math.max(0, Math.round(rect.top - pad)),
        left: Math.max(0, Math.round(rect.left - pad)),
        width: Math.min(vw, Math.round(rect.width + pad * 2)),
        height: Math.round(rect.height + pad * 2),
        borderRadius
      });
    },
    [stepIndex, tooltipHeight]
  );

  // Measure actual rendered tooltip height so placement never overlaps the spotlight outline
  useLayoutEffect(() => {
    if (!isOpen || !tooltipRef.current) return;
    const updateHeight = () => {
      if (tooltipRef.current) {
        const measured = Math.ceil(tooltipRef.current.getBoundingClientRect().height);
        if (measured > 0 && Math.abs(measured - tooltipHeight) > 1) {
          setTooltipHeight(measured);
        }
      }
    };
    updateHeight();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateHeight);
      ro.observe(tooltipRef.current);
      return () => ro.disconnect();
    }
  }, [isOpen, stepIndex, tooltipHeight]);

  useEffect(() => {
    if (!isOpen) {
      setStepIndex(0);
      setTargetRect(null);
      return;
    }
    measureCurrentTarget(true);
    const t1 = window.setTimeout(() => measureCurrentTarget(false), 240);
    const t2 = window.setTimeout(() => measureCurrentTarget(false), 520);

    const handleUpdate = () => measureCurrentTarget(false);
    window.addEventListener('resize', handleUpdate);
    window.addEventListener('scroll', handleUpdate, true);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', handleUpdate);
      window.removeEventListener('scroll', handleUpdate, true);
    };
  }, [isOpen, stepIndex, measureCurrentTarget]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        if (stepIndex < totalSteps - 1) setStepIndex(prev => prev + 1);
        else onClose();
      } else if (e.key === 'ArrowLeft') {
        if (stepIndex > 0) setStepIndex(prev => prev - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, stepIndex, totalSteps, onClose]);

  const handleNext = () => {
    if (stepIndex < totalSteps - 1) {
      setStepIndex(prev => prev + 1);
    } else {
      onClose();
    }
  };

  const handlePrev = () => {
    if (stepIndex > 0) {
      setStepIndex(prev => prev - 1);
    }
  };

  // Dynamically compute non-overlapping tooltip coordinates with >= 20px safe margin from spotlight outline
  const vw = viewportSize.w;
  const vh = viewportSize.h;
  const tooltipWidth = Math.min(340, vw - 28);
  let tooltipLeft = (vw - tooltipWidth) / 2;
  let placeAbove = false;
  let tooltipPosStyle: React.CSSProperties = {
    top: 84,
    left: tooltipLeft,
    width: tooltipWidth
  };

  if (targetRect) {
    const centerX = targetRect.left + targetRect.width / 2;
    tooltipLeft = Math.min(
      Math.max(14, centerX - tooltipWidth / 2),
      vw - tooltipWidth - 14
    );

    const spotlightTop = targetRect.top;
    const spotlightBottom = targetRect.top + targetRect.height;

    const spaceAbove = spotlightTop - VIEWPORT_MARGIN;
    const spaceBelow = vh - VIEWPORT_MARGIN - spotlightBottom;
    const requiredSpace = tooltipHeight + SAFE_GAP;

    if (currentStep.id === 'bottom-nav') {
      // Always place above the bottom nav with generous clearance above the raised AMALIYAH button
      placeAbove = true;
    } else if (currentStep.preferredPlacement === 'top') {
      placeAbove = spaceAbove >= requiredSpace || spaceAbove >= spaceBelow;
    } else {
      placeAbove = spaceBelow < requiredSpace && spaceAbove > spaceBelow;
    }

    if (placeAbove) {
      // Anchor by `bottom` so exact distance from spotlightTop is guaranteed >= SAFE_GAP (20px)
      const desiredBottom = vh - spotlightTop + SAFE_GAP;
      const maxBottom = Math.max(VIEWPORT_MARGIN, vh - VIEWPORT_MARGIN - tooltipHeight);
      const clampedBottom = Math.min(desiredBottom, maxBottom);

      tooltipPosStyle = {
        bottom: Math.max(VIEWPORT_MARGIN, clampedBottom),
        left: tooltipLeft,
        width: tooltipWidth
      };
    } else {
      // Anchor by `top` so exact distance from spotlightBottom is guaranteed >= SAFE_GAP (20px)
      const desiredTop = spotlightBottom + SAFE_GAP;
      const maxTop = Math.max(VIEWPORT_MARGIN, vh - VIEWPORT_MARGIN - tooltipHeight);
      const clampedTop = Math.min(desiredTop, maxTop);

      tooltipPosStyle = {
        top: Math.max(VIEWPORT_MARGIN, clampedTop),
        left: tooltipLeft,
        width: tooltipWidth
      };
    }
  }

  // Animated visual cursor pointer target coordinates along the corner of the highlighted target
  const pointerX = targetRect
    ? Math.min(vw - 40, Math.max(16, targetRect.left + targetRect.width - 34))
    : vw / 2;
  const pointerY = targetRect
    ? Math.min(vh - 40, Math.max(16, targetRect.top + 10))
    : vh / 2;

  // Build smooth pixel-based clip-path polygon for the dimmed & blurred non-focus backdrop
  const backdropClipPath = targetRect
    ? `polygon(0px 0px, ${vw}px 0px, ${vw}px ${vh}px, 0px ${vh}px, 0px 0px, ${targetRect.left}px ${targetRect.top}px, ${targetRect.left}px ${targetRect.top + targetRect.height}px, ${targetRect.left + targetRect.width}px ${targetRect.top + targetRect.height}px, ${targetRect.left + targetRect.width}px ${targetRect.top}px, ${targetRect.left}px ${targetRect.top}px)`
    : undefined;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="seranu-interactive-tour"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: SMOOTH_EASE }}
          className="fixed inset-0 z-[120] pointer-events-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Panduan Interaktif SERANU"
        >
          {/* Dimmed + Animated Blur Backdrop covering ONLY non-focus areas outside the spotlight cutout */}
          <div
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 bg-[#030F0B]/70 backdrop-blur-[4px]"
            style={{
              clipPath: backdropClipPath,
              WebkitClipPath: backdropClipPath,
              transition:
                'clip-path 380ms cubic-bezier(0.22, 1, 0.36, 1), -webkit-clip-path 380ms cubic-bezier(0.22, 1, 0.36, 1), backdrop-filter 320ms ease, opacity 280ms ease'
            }}
          />

          {/* Smooth Animated Spotlight Outline Frame on Target Element */}
          {targetRect && (
            <motion.div
              initial={{
                opacity: 0,
                top: targetRect.top,
                left: targetRect.left,
                width: targetRect.width,
                height: targetRect.height,
                borderRadius: targetRect.borderRadius
              }}
              animate={{
                opacity: 1,
                top: targetRect.top,
                left: targetRect.left,
                width: targetRect.width,
                height: targetRect.height,
                borderRadius: targetRect.borderRadius
              }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.38, ease: SMOOTH_EASE }}
              className="fixed z-[121] pointer-events-none"
              style={{
                outline: '2.5px solid #FFE259',
                outlineOffset: '1px',
                boxShadow:
                  '0 0 20px 3px rgba(255, 226, 89, 0.5), 0 0 38px 6px rgba(212, 175, 55, 0.22)'
              }}
            />
          )}

          {/* Animated Visual Cursor / Pointer Beacon */}
          {targetRect && (
            <motion.div
              initial={{ opacity: 0, x: pointerX, y: pointerY, scale: 0.8 }}
              animate={{ opacity: 1, x: pointerX, y: pointerY, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.38, ease: SMOOTH_EASE }}
              className="fixed top-0 left-0 z-[122] pointer-events-none flex items-center justify-center"
            >
              <span className="absolute w-9 h-9 rounded-full bg-[#FFE259]/35 animate-ping" />
              <div className="relative w-7 h-7 rounded-full bg-[#FFE259] text-[#061A14] shadow-[0_4px_14px_rgba(0,0,0,0.5)] flex items-center justify-center">
                <MousePointerClick className="w-3.5 h-3.5 stroke-[2.5]" />
              </div>
            </motion.div>
          )}

          {/* Solid Dark Emerald Borderless Tooltip Positioned Dynamically with >= 20px Safe Margin */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              ref={tooltipRef}
              key={currentStep.id}
              initial={{ opacity: 0, y: placeAbove ? 10 : -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: placeAbove ? 6 : -6, scale: 0.98 }}
              transition={{ duration: 0.26, ease: SMOOTH_EASE }}
              style={tooltipPosStyle}
              className="fixed z-[125] rounded-2xl bg-[#071E17] border-0 outline-none p-4 shadow-[0_18px_44px_rgba(0,0,0,0.62)] text-[#F7F4EB]"
              onClick={e => e.stopPropagation()}
            >
              {/* Top Row: Step Label & Close Button */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#D4AF37]">
                  {currentStep.stepLabel}
                </span>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup panduan interaktif"
                  className="p-1 rounded-lg text-[#B7C4BC] hover:text-[#F7F4EB] hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Concise Title & Explanation */}
              <h3 className="text-sm font-extrabold text-[#F7F4EB] leading-snug mt-1">
                {currentStep.title}
              </h3>
              <p className="text-xs text-[#EAE3D2]/95 leading-relaxed mt-1">
                {currentStep.conciseText}
              </p>

              {/* Bottom Controls: Step Indicators & Prev/Next Actions */}
              <div className="mt-3.5 pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {SERANU_TOUR_STEPS.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setStepIndex(idx)}
                      aria-label={`Langkah ${idx + 1}`}
                      className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                        idx === stepIndex
                          ? 'w-5 bg-[#D4AF37]'
                          : 'w-1.5 bg-white/25 hover:bg-[#D4AF37]/60'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  {stepIndex > 0 ? (
                    <button
                      type="button"
                      onClick={handlePrev}
                      className="min-h-[32px] px-2.5 py-1 rounded-xl bg-[#10362A] hover:bg-[#154636] text-[11px] font-semibold text-[#EAE3D2] flex items-center gap-0.5 cursor-pointer transition-colors"
                    >
                      <ChevronLeft className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>Kembali</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onClose}
                      className="min-h-[32px] px-2.5 py-1 rounded-xl text-[11px] font-semibold text-[#B7C4BC] hover:text-[#F7F4EB] cursor-pointer transition-colors"
                    >
                      Lewati
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleNext}
                    className="min-h-[32px] px-3 py-1 rounded-xl bg-gradient-to-br from-[#DFBE58] via-[#D4AF37] to-[#B89225] hover:brightness-105 text-[#061A14] text-[11px] font-extrabold flex items-center gap-0.5 cursor-pointer shadow-sm transition-all"
                  >
                    <span>{stepIndex === totalSteps - 1 ? 'Selesai' : 'Lanjut'}</span>
                    {stepIndex < totalSteps - 1 && <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />}
                  </button>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
