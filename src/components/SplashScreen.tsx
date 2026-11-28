import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import seranuEmblem from '../assets/seranu-emblem.png';

interface SplashScreenProps {
  /** True once initial auth session & core app state have finished hydrating */
  isReady: boolean;
  /** Minimum display duration in milliseconds before starting the 400ms fade-out */
  minDurationMs?: number;
  /** Optional callback invoked once the 400ms exit transition finishes */
  onComplete?: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  isReady,
  minDurationMs = 1600,
  onComplete
}) => {
  const [minElapsed, setMinElapsed] = useState<boolean>(false);
  const [isVisible, setIsVisible] = useState<boolean>(true);
  const [progress, setProgress] = useState<number>(0.08);

  useEffect(() => {
    const minTimer = window.setTimeout(() => {
      setMinElapsed(true);
    }, minDurationMs);

    // Smooth staged progress progression synced with the splash window
    const step1 = window.setTimeout(() => setProgress(0.42), 160);
    const step2 = window.setTimeout(() => setProgress(0.76), 680);
    const step3 = window.setTimeout(() => setProgress(0.92), 1180);

    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(step1);
      window.clearTimeout(step2);
      window.clearTimeout(step3);
    };
  }, [minDurationMs]);

  useEffect(() => {
    if (!isReady || !minElapsed) return;
    setProgress(1);
    const fadeTimer = window.setTimeout(() => {
      setIsVisible(false);
    }, 120);

    return () => window.clearTimeout(fadeTimer);
  }, [isReady, minElapsed]);

  return (
    <AnimatePresence onExitComplete={onComplete}>
      {isVisible && (
        <motion.div
          key="seranu-splash-screen"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden bg-[#022c22] select-none"
          role="status"
          aria-live="polite"
          aria-label="Memuat aplikasi SERANU"
        >
          {/* Ambient radial depth layer — edges seamlessly stay #022c22 */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 44%, rgba(6, 78, 59, 0.42) 0%, rgba(2, 44, 34, 0.92) 58%, #022c22 100%)'
            }}
          />

          {/* Subtle Islamic-Nusantara Geometric Ornament (4% opacity with soft radial edge mask) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.04]"
            style={{
              WebkitMaskImage:
                'radial-gradient(circle at 50% 46%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.65) 42%, rgba(0,0,0,0) 80%)',
              maskImage:
                'radial-gradient(circle at 50% 46%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.65) 42%, rgba(0,0,0,0) 80%)'
            }}
          >
            <svg
              className="h-full w-full text-[#D4AF37]"
              xmlns="http://www.w3.org/2000/svg"
              width="100%"
              height="100%"
            >
              <defs>
                <pattern
                  id="seranu-nusantara-geo"
                  width="96"
                  height="96"
                  patternUnits="userSpaceOnUse"
                >
                  {/* 8-Point Islamic Star (Rub el Hizb) */}
                  <rect
                    x="26"
                    y="26"
                    width="44"
                    height="44"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="0.9"
                  />
                  <rect
                    x="26"
                    y="26"
                    width="44"
                    height="44"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="0.9"
                    transform="rotate(45 48 48)"
                  />
                  {/* Nusantara Kawung-inspired inner petal & corner lattice */}
                  <circle
                    cx="48"
                    cy="48"
                    r="11"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="0.7"
                  />
                  <path
                    d="M48 0 L54 14 L48 20 L42 14 Z M48 96 L54 82 L48 76 L42 82 Z M0 48 L14 42 L20 48 L14 54 Z M96 48 L82 42 L76 48 L82 54 Z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="0.75"
                  />
                  <path
                    d="M0 0 L18 18 M96 0 L78 18 M0 96 L18 78 M96 96 L78 78"
                    stroke="currentColor"
                    strokeWidth="0.6"
                  />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#seranu-nusantara-geo)" />
            </svg>
          </div>

          {/* Center Brand Lockup: Seamless Metallic Gold Emblem + Radial Glow + Typography */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex flex-col items-center px-6 -mt-8"
          >
            {/* Emblem Stage (Zero square box — pure transparent gold emblem + soft golden aura) */}
            <div className="relative flex items-center justify-center w-44 h-44 sm:w-48 sm:h-48">
              {/* Soft radial gold glow behind the emblem */}
              <motion.div
                aria-hidden="true"
                initial={{ opacity: 0.55, scale: 0.92 }}
                animate={{ opacity: [0.65, 0.95, 0.65], scale: [0.96, 1.04, 0.96] }}
                transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-none absolute -inset-8 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, rgba(212,175,55,0.28) 0%, rgba(212,175,55,0.11) 38%, rgba(2,44,34,0) 70%)'
                }}
              />

              {/* Subtle fine outer halo ring */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-3 rounded-full border border-[#D4AF37]/12"
              />

              <img
                src={seranuEmblem}
                alt="Logo SERANU — Kubah Bulan Sabit dan Dua Figur"
                className="relative z-10 w-36 h-36 sm:w-40 sm:h-40 object-contain drop-shadow-[0_6px_26px_rgba(212,175,55,0.32)]"
                draggable={false}
              />
            </div>

            {/* Brand Title & Subtitle */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              className="mt-4 flex flex-col items-center text-center"
            >
              <h1 className="text-[28px] sm:text-[32px] font-bold uppercase tracking-[0.28em] pl-[0.28em] leading-none bg-gradient-to-b from-[#FFF8E1] via-[#F4DF9F] to-[#D4AF37] bg-clip-text text-transparent">
                SERANU
              </h1>

              <div
                aria-hidden="true"
                className="my-3 h-px w-12 bg-gradient-to-r from-transparent via-[#D4AF37]/60 to-transparent"
              />

              <p className="text-xs sm:text-[13px] font-medium tracking-[0.16em] pl-[0.16em] text-[#D4AF37]/80">
                Serambi Nusantara
              </p>
            </motion.div>
          </motion.div>

          {/* Minimalist Bottom Loading Indicator */}
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-10 inset-x-0 z-10 flex flex-col items-center gap-3 px-8"
          >
            <div className="w-44 sm:w-52 h-[2px] rounded-full bg-[#D4AF37]/15 overflow-hidden">
              <motion.div
                className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#9E741A] via-[#F2D57E] to-[#D4AF37]"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: progress }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>

            <p className="text-[11px] font-medium tracking-[0.08em] text-[#F7F4EB]/65">
              Menyiapkan Ruang Ibadah...
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
