import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Mic, MicOff, X } from 'lucide-react';
import { cleanVoiceTranscript } from '../utils/searchNormalize';

interface VoiceSearchBarProps {
  value: string;
  onChange: (newValue: string) => void;
  placeholder: string;
  ariaLabel?: string;
  className?: string;
  inputClassName?: string;
}

export const VoiceSearchBar: React.FC<VoiceSearchBarProps> = ({
  onChange,
  ariaLabel = 'Pencarian suara',
  className = ''
}) => {
  const [isListening, setIsListening] = useState<boolean>(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);
  const noticeTimeoutRef = useRef<number | null>(null);

  const showTemporaryNotice = (msg: string, durationMs = 4500) => {
    setVoiceNotice(msg);
    if (noticeTimeoutRef.current) {
      window.clearTimeout(noticeTimeoutRef.current);
    }
    noticeTimeoutRef.current = window.setTimeout(() => {
      setVoiceNotice(null);
    }, durationMs);
  };

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (noticeTimeoutRef.current) {
        window.clearTimeout(noticeTimeoutRef.current);
      }
    };
  }, []);

  const handleToggleVoice = () => {
    const SpeechRecognitionAPI =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      showTemporaryNotice(
        'Browser Anda belum mendukung fitur suara secara langsung. Silakan ketik kata kunci pencarian.',
        5000
      );
      return;
    }

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      showTemporaryNotice('Pencarian suara dihentikan.', 2500);
      return;
    }

    try {
      const recognition = new SpeechRecognitionAPI();
      recognition.lang = 'id-ID';
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;

      setIsListening(true);
      setVoiceNotice(
        'Mendengarkan... Silakan mulai berbicara untuk mengisi kata kunci pencarian.'
      );

      recognition.onresult = (event: any) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        const cleaned = cleanVoiceTranscript(transcript);
        if (cleaned) {
          onChange(cleaned);
          setVoiceNotice(`Kata kunci suara terdeteksi: "${cleaned}"`);
        }
      };

      recognition.onerror = (event: any) => {
        setIsListening(false);
        if (event?.error === 'not-allowed') {
          showTemporaryNotice(
            'Izin mikrofon belum diberikan. Izinkan akses mikrofon di browser Anda lalu coba berbicara kembali.'
          );
        } else {
          showTemporaryNotice(
            'Suara belum terdengar jelas. Ketuk ikon mikrofon dan mulai berbicara kembali.'
          );
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        if (noticeTimeoutRef.current) {
          window.clearTimeout(noticeTimeoutRef.current);
        }
        noticeTimeoutRef.current = window.setTimeout(() => {
          setVoiceNotice(null);
        }, 3500);
      };

      recognition.start();
    } catch {
      setIsListening(false);
      showTemporaryNotice(
        'Silakan mulai berbicara untuk mencari... Pastikan mikrofon perangkat Anda aktif.'
      );
    }
  };

  return (
    <div className={className}>
      <button
        type="button"
        onClick={handleToggleVoice}
        aria-label={ariaLabel}
        aria-pressed={isListening}
        title={
          isListening
            ? 'Hentikan pencarian suara'
            : 'Cari menggunakan suara (Speech-to-Text)'
        }
        className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all cursor-pointer shrink-0 ${
          isListening
            ? 'bg-[#D4AF37] text-[#061A14] shadow-[0_0_12px_rgba(212,175,55,0.6)] animate-pulse'
            : 'bg-[#10362A] border border-[#D4AF37]/35 hover:border-[#D4AF37] text-[#D4AF37] hover:text-[#E5C76B]'
        }`}
      >
        {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
      </button>

      {voiceNotice &&
        createPortal(
          <div
            role="status"
            aria-live="polite"
            className="fixed inset-x-0 bottom-20 z-[110] px-4 flex justify-center pointer-events-none"
          >
            <div className="pointer-events-auto w-full max-w-md mx-auto rounded-2xl bg-[#123D2F]/95 backdrop-blur-md border border-[#D4AF37] px-4 py-3 shadow-2xl flex items-start sm:items-center gap-3 text-xs text-[#F7F4EB]">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 mt-1 sm:mt-0 ${
                  isListening ? 'bg-[#D4AF37] animate-ping' : 'bg-[#D4AF37]'
                }`}
              />
              <span className="leading-relaxed flex-1 min-w-0 break-words">
                {voiceNotice}
              </span>
              <button
                type="button"
                onClick={() => setVoiceNotice(null)}
                aria-label="Tutup notifikasi suara"
                className="w-6 h-6 rounded-lg text-[#B7C4BC] hover:text-[#F7F4EB] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
