import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { RippleButton } from './RippleButton';

interface SubPageTopBarProps {
  title: string;
  subtitle: string;
  onBack: () => void;
}

/**
 * Top Bar khusus halaman penuh (Full-Page View) untuk seluruh sub-menu Akses Cepat.
 * Menggantikan header utama SERANU di bagian paling atas layar tanpa ruang kosong berlebih.
 */
export const SubPageTopBar: React.FC<SubPageTopBarProps> = ({
  title,
  subtitle,
  onBack
}) => {
  return (
    <header
      aria-label={`Navigasi Halaman ${title}`}
      className="sticky top-0 z-30 w-full bg-[#061A14]/95 backdrop-blur-md border-b border-[#1B4A39]"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-3">
        <RippleButton
          type="button"
          onClick={onBack}
          aria-label="Kembali ke Beranda"
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#10362A] border border-[#D4AF37]/45 hover:border-[#D4AF37] text-[#F7F4EB] hover:text-[#D4AF37] text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 shadow-sm"
        >
          <ArrowLeft className="w-4 h-4 text-[#D4AF37] shrink-0" />
          <span>Kembali</span>
        </RippleButton>

        <div className="min-w-0 text-right">
          <h1 className="text-sm sm:text-base font-extrabold text-[#F7F4EB] leading-tight truncate">
            {title}
          </h1>
          <p className="text-[11px] sm:text-xs font-medium text-[#D4AF37] leading-tight truncate mt-0.5">
            {subtitle}
          </p>
        </div>
      </div>
    </header>
  );
};
