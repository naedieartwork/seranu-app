import React, { useState } from 'react';
import { X, Copy, Check, Code2 } from 'lucide-react';
import { KOTLIN_COMPOSE_FILES } from '../data/kotlinSourceCode';
import { SlideUpModal } from './SlideUpModal';

interface KotlinCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const KotlinCodeModal: React.FC<KotlinCodeModalProps> = ({ isOpen, onClose }) => {
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);

  const activeFile = KOTLIN_COMPOSE_FILES[selectedIdx];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <SlideUpModal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel="Kode Sumber Android Native"
      backdropClassName="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden"
      panelClassName="w-full max-w-4xl rounded-t-3xl sm:rounded-3xl bg-[#0B2920] border-t sm:border border-[#D4AF37]/40 shadow-2xl max-h-[88vh] flex flex-col overflow-hidden"
    >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[#1B4A39] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#10362A] border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
              <Code2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#F7F4EB]">
                Kode Sumber Android Native (Kotlin &amp; Jetpack Compose Material 3)
              </h2>
              <p className="text-xs text-[#B7C4BC]">
                Paket lengkap untuk Android Studio dengan Retrofit, Media3 ExoPlayer, dan Kompas Kiblat
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-[#10362A] text-[#EAE3D2] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* File Tabs & Copy Button */}
        <div className="px-6 py-3 bg-[#082018] border-b border-[#1B4A39] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto">
            {KOTLIN_COMPOSE_FILES.map((file, idx) => (
              <button
                key={file.filename}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-mono-tabular font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedIdx === idx
                    ? 'bg-[#D4AF37] text-[#061A14]'
                    : 'bg-[#10362A] text-[#EAE3D2] hover:border-[#D4AF37]'
                }`}
              >
                {file.filename}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#10362A] border border-[#D4AF37]/40 hover:border-[#D4AF37] text-xs font-semibold text-[#D4AF37] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Salin Kode Kotlin</span>
              </>
            )}
          </button>
        </div>

        {/* File Description & Code Viewer */}
        <div className="p-6 overflow-y-auto flex-1 space-y-3 bg-[#061A14]">
          <div className="text-xs text-[#B7C4BC]">
            <strong className="text-[#D4AF37]">{activeFile.title}:</strong> {activeFile.description}
          </div>
          <pre className="p-4 rounded-2xl bg-[#09221A] border border-[#1B4A39] text-xs font-mono-tabular text-[#EAE3D2] overflow-x-auto leading-relaxed">
            <code>{activeFile.code}</code>
          </pre>
        </div>
    </SlideUpModal>
  );
};
