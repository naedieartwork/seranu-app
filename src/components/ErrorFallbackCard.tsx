import React from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';

interface ErrorFallbackCardProps {
  title: string;
  message: string;
  onRetry: () => void;
  onUseOfflineFallback?: () => void;
  offlineLabel?: string;
}

export const ErrorFallbackCard: React.FC<ErrorFallbackCardProps> = ({
  title,
  message,
  onRetry,
  onUseOfflineFallback,
  offlineLabel = 'Gunakan Data Tersimpan'
}) => {
  return (
    <div className="rounded-3xl bg-[#0B2920] border border-[#D4AF37]/25 p-8 text-center max-w-xl mx-auto my-4 shadow-xl">
      {/* Custom Islamic Arch & Lantern SVG Illustration */}
      <div className="mx-auto mb-5 w-24 h-24 rounded-full bg-[#10362A] border border-[#D4AF37]/30 flex items-center justify-center relative">
        <svg
          viewBox="0 0 96 96"
          className="w-16 h-16 text-[#D4AF37]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Arch frame */}
          <path
            d="M20 78V44C20 26 48 14 48 14C48 14 76 26 76 44V78"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {/* Hanging lantern */}
          <line x1="48" y1="14" x2="48" y2="28" stroke="currentColor" strokeWidth="2" />
          <path
            d="M40 28H56L60 40L48 54L36 40L40 28Z"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Crescent moon inside arch */}
          <path
            d="M53 64C48.5 64 45 60.5 45 56C45 53.5 46.1 51.3 47.9 49.9C44.1 50.5 41.2 53.8 41.2 57.8C41.2 62.2 44.8 65.8 49.2 65.8C51.6 65.8 53.8 64.7 55.2 63C54.5 63.6 53.8 64 53 64Z"
            fill="currentColor"
          />
          <line x1="16" y1="78" x2="80" y2="78" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <span className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#061A14] border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37]">
          <WifiOff className="w-4 h-4" />
        </span>
      </div>

      <h3 className="text-lg font-semibold text-[#F7F4EB] mb-2">{title}</h3>
      <p className="text-sm text-[#B7C4BC] leading-relaxed mb-6 max-w-md mx-auto">
        {message}
      </p>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onRetry}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#061A14] font-semibold text-sm flex items-center gap-2 hover:bg-[#E5C76B] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Muat Ulang</span>
        </button>

        {onUseOfflineFallback && (
          <button
            type="button"
            onClick={onUseOfflineFallback}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#10362A] text-[#F7F4EB] border border-[#D4AF37]/30 font-medium text-sm hover:border-[#D4AF37] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            {offlineLabel}
          </button>
        )}
      </div>
    </div>
  );
};
