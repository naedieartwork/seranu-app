import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Lock, Sparkles, LogIn } from 'lucide-react';

interface GuestGateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProceedToAuth: () => void;
}

export const GuestGateModal: React.FC<GuestGateModalProps> = ({
  isOpen,
  onClose,
  onProceedToAuth
}) => {
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center px-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="guest-gate-modal-title"
          aria-describedby="guest-gate-modal-desc"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#04120E]/82 backdrop-blur-sm"
          />

          {/* Compact Dark-Gold Soft-Gate Dialog */}
          <motion.div
            initial={
              shouldReduceMotion
                ? { opacity: 1, scale: 1, y: 0 }
                : { opacity: 0, scale: 0.94, y: 12 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: 8 }
            }
            transition={{
              duration: shouldReduceMotion ? 0 : 0.22,
              ease: [0.22, 1, 0.36, 1]
            }}
            onClick={e => e.stopPropagation()}
            className="relative z-10 w-full max-w-[340px] rounded-3xl bg-gradient-to-b from-[#10362A] via-[#0B2920] to-[#082018] border border-[#D4AF37]/25 px-6 pt-7 pb-6 text-center shadow-[0_24px_60px_rgba(0,0,0,0.55)]"
          >
            {/* Soft Gold Lock & Star Emblem */}
            <div className="relative mx-auto mb-4 w-14 h-14 rounded-2xl bg-[#D4AF37]/12 flex items-center justify-center text-[#D4AF37]">
              <Lock className="w-6 h-6 stroke-[1.9]" />
              <Sparkles
                aria-hidden="true"
                className="w-3.5 h-3.5 text-[#E5C76B] absolute -top-1 -right-1"
              />
            </div>

            {/* Title & Friendly Copy */}
            <h2
              id="guest-gate-modal-title"
              className="text-base sm:text-lg font-extrabold text-[#F7F4EB] tracking-tight leading-snug"
            >
              Fitur Khusus Pengguna Terdaftar
            </h2>

            <p
              id="guest-gate-modal-desc"
              className="mt-2.5 text-xs sm:text-[13px] text-[#EAE3D2]/80 leading-relaxed"
            >
              Masuk atau daftar akun gratis untuk menyimpan catatan ibadah, progres bacaan, dan personalisasi pengaturan Anda.
            </p>

            {/* Primary & Secondary Actions */}
            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                onClick={onProceedToAuth}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#DFBE58] via-[#D4AF37] to-[#C29B27] hover:brightness-105 active:scale-[0.99] text-[#061A14] text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg"
              >
                <LogIn className="w-4 h-4 shrink-0 stroke-[2.2]" />
                <span>Masuk / Daftar Sekarang</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium text-[#B7C4BC]/85 hover:text-[#EAE3D2] transition-colors cursor-pointer"
              >
                Nanti Saja
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
