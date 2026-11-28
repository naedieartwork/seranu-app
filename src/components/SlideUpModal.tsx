import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';

/**
 * Kurva easing cubic-bezier ease-out (260ms) untuk animasi transisi sliding up
 * yang halus, responsif, dan konsisten di seluruh jendela modal informasi SERANU.
 */
export const SLIDE_UP_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const SLIDE_UP_DURATION = 0.26;
export const SLIDE_UP_BACKDROP_DURATION = 0.22;

export const SLIDE_UP_BACKDROP_PROPS = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: SLIDE_UP_BACKDROP_DURATION, ease: SLIDE_UP_EASE }
};

export const SLIDE_UP_PANEL_PROPS = {
  initial: { y: '100%', opacity: 0.92 },
  animate: { y: 0, opacity: 1 },
  exit: { y: '100%', opacity: 0.92 },
  transition: { duration: SLIDE_UP_DURATION, ease: SLIDE_UP_EASE }
};

interface SlideUpModalProps {
  isOpen: boolean;
  onClose: () => void;
  ariaLabel: string;
  panelClassName: string;
  backdropClassName?: string;
  children: React.ReactNode;
}

export const SlideUpModal: React.FC<SlideUpModalProps> = ({
  isOpen,
  onClose,
  ariaLabel,
  panelClassName,
  backdropClassName = 'fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden',
  children
}) => {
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
        <motion.div
          key="slide-up-modal-backdrop"
          {...SLIDE_UP_BACKDROP_PROPS}
          className={backdropClassName}
          onClick={onClose}
        >
          <motion.div
            key="slide-up-modal-panel"
            {...SLIDE_UP_PANEL_PROPS}
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            className={`will-change-transform ${panelClassName}`}
            onClick={e => e.stopPropagation()}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
