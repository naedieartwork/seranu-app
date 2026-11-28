import React from 'react';

interface PrayingHandsIconProps {
  className?: string;
}

/**
 * Custom SVG icon depicting open palms raised in Islamic supplication (menengadahkan tangan berdoa).
 */
export const PrayingHandsIcon: React.FC<PrayingHandsIconProps> = ({ className = 'w-4 h-4' }) => {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Left open palm raised in dua */}
      <path d="M11 19v-6.5a2.5 2.5 0 0 0-2.5-2.5H8a2 2 0 0 1-2-2V5.5a1.5 1.5 0 0 0-3 0V12a6 6 0 0 0 6 6h2Z" />
      <path d="M6 8.5V4.5a1.2 1.2 0 0 1 2.4 0V8" />
      {/* Right open palm raised in dua */}
      <path d="M13 19v-6.5a2.5 2.5 0 0 1 2.5-2.5H16a2 2 0 0 0 2-2V5.5a1.5 1.5 0 0 1 3 0V12a6 6 0 0 1-6 6h-2Z" />
      <path d="M18 8.5V4.5a1.2 1.2 0 0 0-2.4 0V8" />
      {/* Subtle wrist base */}
      <path d="M8 21h8" />
    </svg>
  );
};
