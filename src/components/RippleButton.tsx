import React, { useCallback, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

interface RippleItem {
  id: number;
  x: number;
  y: number;
  size: number;
}

interface RippleButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Color of the ripple wave (defaults to soft gold/cream depending on button style) */
  rippleColor?: string;
  /** Scale factor on tap */
  tapScale?: number;
  children: React.ReactNode;
}

export const RippleButton: React.FC<RippleButtonProps> = ({
  rippleColor = 'rgba(212, 175, 55, 0.32)',
  tapScale = 0.98,
  className = '',
  onPointerDown,
  disabled,
  children,
  ...rest
}) => {
  const [ripples, setRipples] = useState<RippleItem[]>([]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!disabled) {
        const rect = e.currentTarget.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height) * 1.35;
        const x = e.clientX - rect.left - size / 2;
        const y = e.clientY - rect.top - size / 2;
        const id = Date.now() + Math.random();

        setRipples(prev => [...prev.slice(-3), { id, x, y, size }]);
      }
      onPointerDown?.(e);
    },
    [disabled, onPointerDown]
  );

  const removeRipple = useCallback((id: number) => {
    setRipples(prev => prev.filter(item => item.id !== id));
  }, []);

  return (
    <motion.button
      whileTap={disabled ? undefined : { scale: tapScale }}
      transition={{ type: 'spring', stiffness: 460, damping: 28 }}
      onPointerDown={handlePointerDown}
      disabled={disabled}
      className={`relative overflow-hidden ${className}`}
      {...(rest as any)}
    >
      {children}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-20"
      >
        <AnimatePresence>
          {ripples.map(ripple => (
            <motion.span
              key={ripple.id}
              initial={{ scale: 0, opacity: 0.55 }}
              animate={{ scale: 2.35, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.58, ease: [0.22, 1, 0.36, 1] }}
              onAnimationComplete={() => removeRipple(ripple.id)}
              style={{
                position: 'absolute',
                left: ripple.x,
                top: ripple.y,
                width: ripple.size,
                height: ripple.size,
                borderRadius: '9999px',
                background: `radial-gradient(circle, ${rippleColor} 0%, transparent 75%)`
              }}
            />
          ))}
        </AnimatePresence>
      </span>
    </motion.button>
  );
};

interface RippleCardProps extends React.HTMLAttributes<HTMLElement> {
  as?: 'div' | 'article';
  rippleColor?: string;
  tapScale?: number;
  children: React.ReactNode;
}

export const RippleCard: React.FC<RippleCardProps> = ({
  as = 'div',
  rippleColor = 'rgba(212, 175, 55, 0.26)',
  tapScale = 0.99,
  className = '',
  onPointerDown,
  children,
  ...rest
}) => {
  const [ripples, setRipples] = useState<RippleItem[]>([]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      // Do not trigger full-card ripple if the user clicked an inner button/select/input
      const target = e.target as HTMLElement;
      const closestInteractive = target.closest('button, select, input, a');
      if (!closestInteractive || closestInteractive === e.currentTarget) {
        const rect = e.currentTarget.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height) * 1.25;
        const x = e.clientX - rect.left - size / 2;
        const y = e.clientY - rect.top - size / 2;
        const id = Date.now() + Math.random();

        setRipples(prev => [...prev.slice(-3), { id, x, y, size }]);
      }
      onPointerDown?.(e);
    },
    [onPointerDown]
  );

  const removeRipple = useCallback((id: number) => {
    setRipples(prev => prev.filter(item => item.id !== id));
  }, []);

  const MotionTag = as === 'article' ? motion.article : motion.div;

  return (
    <MotionTag
      whileTap={{ scale: tapScale }}
      transition={{ type: 'spring', stiffness: 450, damping: 30 }}
      onPointerDown={handlePointerDown}
      className={`relative overflow-hidden ${className}`}
      {...(rest as any)}
    >
      {children}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-20"
      >
        <AnimatePresence>
          {ripples.map(ripple => (
            <motion.span
              key={ripple.id}
              initial={{ scale: 0, opacity: 0.5 }}
              animate={{ scale: 2.3, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
              onAnimationComplete={() => removeRipple(ripple.id)}
              style={{
                position: 'absolute',
                left: ripple.x,
                top: ripple.y,
                width: ripple.size,
                height: ripple.size,
                borderRadius: '9999px',
                background: `radial-gradient(circle, ${rippleColor} 0%, transparent 75%)`
              }}
            />
          ))}
        </AnimatePresence>
      </span>
    </MotionTag>
  );
};
