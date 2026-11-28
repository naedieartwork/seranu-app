import React, { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { SlideUpModal } from './SlideUpModal';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="Pasang Aplikasi PWA SERANU"
        title="Pasang SERANU ke Layar Utama untuk Notifikasi Adzan Latar Belakang"
        className={
          compact
            ? 'min-h-[40px] px-2.5 py-1.5 rounded-xl bg-gradient-to-br from-[#DFBE58] via-[#D4AF37] to-[#B89225] text-[#061A14] hover:brightness-105 text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 shadow-sm'
            : 'min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-br from-[#DFBE58] via-[#D4AF37] to-[#B89225] text-[#061A14] hover:brightness-105 text-xs font-bold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-sm'
        }
      >
        <Download className="w-3.5 h-3.5 stroke-[2.3] shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>Pasang PWA</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Cara Pasang SERANU di iPhone atau iPad"
          className={
            compact
              ? 'min-h-[40px] px-2.5 py-1.5 rounded-xl bg-[#0B2920] border border-[#D4AF37]/45 hover:border-[#D4AF37] text-[#D4AF37] text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shrink-0'
              : 'min-h-[42px] px-4 py-2 rounded-xl bg-[#0B2920] border border-[#D4AF37]/45 hover:border-[#D4AF37] text-[#D4AF37] text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0'
          }
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span className={compact ? 'hidden sm:inline' : ''}>Pasang di iOS</span>
        </button>

        <SlideUpModal
          isOpen={showIOSGuide}
          onClose={() => setShowIOSGuide(false)}
          ariaLabel="Panduan Pemasangan SERANU di iPhone dan iPad"
          panelClassName="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#0B2920] border-t sm:border border-[#D4AF37]/40 px-6 pt-3 pb-8 shadow-2xl space-y-4"
        >
          <div className="w-11 h-1.5 bg-[#1B4A39] rounded-full mx-auto mb-1" />
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#1B4A39]">
            <div>
              <div className="text-xs font-semibold text-[#D4AF37]">Mode Aplikasi PWA iOS</div>
              <h3 className="text-lg font-bold text-[#F7F4EB] mt-0.5">
                Pasang SERANU di Layar Utama
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              aria-label="Tutup panduan iOS"
              className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37] text-[#EAE3D2] flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-[#EAE3D2] leading-relaxed">
            Memasang SERANU ke Layar Utama (Home Screen) di Safari mengaktifkan dukungan
            notifikasi push lokal waktu salat dan akses penuh mode layar mandiri:
          </p>

          <ol className="space-y-2.5 text-xs text-[#EAE3D2] bg-[#10362A] border border-[#1B4A39] rounded-2xl p-4">
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-[#D4AF37] text-[#061A14] font-bold flex items-center justify-center shrink-0 text-[11px]">
                1
              </span>
              <span>
                Ketuk ikon <strong className="text-[#D4AF37] inline-flex items-center gap-1"><Share className="w-3.5 h-3.5 inline" /> Bagikan (Share)</strong> pada bilah bawah Safari.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-[#D4AF37] text-[#061A14] font-bold flex items-center justify-center shrink-0 text-[11px]">
                2
              </span>
              <span>
                Gulir ke bawah lalu pilih <strong className="text-[#D4AF37]">Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-[#D4AF37] text-[#061A14] font-bold flex items-center justify-center shrink-0 text-[11px]">
                3
              </span>
              <span>
                Buka SERANU dari ikon Layar Utama, lalu aktifkan izin notifikasi di Pengaturan.
              </span>
            </li>
          </ol>

          <button
            type="button"
            onClick={() => setShowIOSGuide(false)}
            className="w-full min-h-[46px] rounded-xl bg-[#D4AF37] text-[#061A14] font-semibold text-sm hover:bg-[#E5C76B] transition-colors cursor-pointer"
          >
            Mengerti
          </button>
        </SlideUpModal>
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-4 right-4 sm:right-auto z-40 max-w-sm rounded-2xl bg-[#10362A]/95 backdrop-blur-md border border-[#D4AF37]/60 px-3.5 py-2.5 shadow-xl flex items-center gap-2.5 text-xs text-[#F7F4EB]"
    >
      <WifiOff className="w-4 h-4 text-[#D4AF37] shrink-0" />
      <span>Mode Offline — Jadwal salat &amp; audio cadangan lokal tetap aktif.</span>
    </div>
  );
};
