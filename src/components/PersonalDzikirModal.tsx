import React, { useEffect, useState } from 'react';
import { Minus, Plus, Save, Sparkles, X } from 'lucide-react';
import { SlideUpModal } from './SlideUpModal';

export interface PersonalDzikirItem {
  id: string;
  title: string;
  arabic: string;
  latin: string;
  meaning: string;
  target: number;
  createdAt: string;
}

export interface PersonalDzikirDraft {
  title: string;
  arabic: string;
  latin: string;
  meaning: string;
  target: number;
}

interface PersonalDzikirModalProps {
  isOpen: boolean;
  editingItem?: PersonalDzikirItem | null;
  onClose: () => void;
  onSave: (draft: PersonalDzikirDraft) => void;
}

const QUICK_TARGETS = [1, 3, 7, 11, 33, 99, 100];

export const PersonalDzikirModal: React.FC<PersonalDzikirModalProps> = ({
  isOpen,
  editingItem = null,
  onClose,
  onSave
}) => {
  const [title, setTitle] = useState<string>('');
  const [arabic, setArabic] = useState<string>('');
  const [latin, setLatin] = useState<string>('');
  const [meaning, setMeaning] = useState<string>('');
  const [targetInput, setTargetInput] = useState<string>('33');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingItem) {
      setTitle(editingItem.title);
      setArabic(editingItem.arabic);
      setLatin(editingItem.latin);
      setMeaning(editingItem.meaning);
      setTargetInput(String(editingItem.target));
    } else {
      setTitle('');
      setArabic('');
      setLatin('');
      setMeaning('');
      setTargetInput('33');
    }
    setErrorMessage(null);
  }, [isOpen, editingItem]);

  const parsedTarget = (() => {
    const num = Number.parseInt(targetInput, 10);
    if (!Number.isFinite(num) || num < 1) return 1;
    return Math.min(10000, num);
  })();

  const handleAdjustTarget = (delta: number) => {
    const next = Math.max(1, Math.min(10000, parsedTarget + delta));
    setTargetInput(String(next));
    setErrorMessage(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanArabic = arabic.trim();
    const cleanLatin = latin.trim();
    const cleanMeaning = meaning.trim();

    if (!cleanTitle) {
      setErrorMessage('Mohon isi nama atau judul dzikir.');
      return;
    }

    if (!cleanArabic && !cleanLatin) {
      setErrorMessage('Mohon isi minimal teks bacaan Latin atau teks Arab.');
      return;
    }

    const rawNum = Number.parseInt(targetInput, 10);
    if (!Number.isFinite(rawNum) || rawNum < 1 || rawNum > 10000) {
      setErrorMessage('Target hitungan harus berupa angka antara 1 hingga 10.000.');
      return;
    }

    onSave({
      title: cleanTitle,
      arabic: cleanArabic,
      latin: cleanLatin,
      meaning: cleanMeaning,
      target: rawNum
    });
  };

  return (
    <SlideUpModal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel={editingItem ? 'Ubah Dzikir Personal' : 'Tambah Dzikir Personal'}
      panelClassName="w-full sm:max-w-lg max-h-[90vh] rounded-t-3xl sm:rounded-3xl bg-[#0B2920] border border-[#D4AF37]/35 shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#1B4A39] bg-[#082018] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#144434] border border-[#D4AF37]/40 text-[#D4AF37] flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-[#F7F4EB] truncate">
              {editingItem ? 'Ubah Dzikir Personal' : 'Tambah Dzikir Personal'}
            </h2>
            <p className="text-[11px] text-[#B7C4BC] truncate">
              Tulis bacaan wirid sendiri &amp; atur target hitungannya
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup form dzikir personal"
          className="min-h-[40px] min-w-[40px] rounded-xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37]/50 text-[#B7C4BC] hover:text-[#F7F4EB] flex items-center justify-center cursor-pointer transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Form Body */}
      <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl bg-rose-950/50 border border-rose-400/45 px-3.5 py-2.5 text-xs text-rose-200"
          >
            {errorMessage}
          </div>
        )}

        {/* Judul Dzikir */}
        <div className="space-y-1.5">
          <label
            htmlFor="personal-dzikir-title"
            className="block text-xs font-semibold text-[#EAE3D2]"
          >
            Nama / Judul Dzikir <span className="text-[#D4AF37]">*</span>
          </label>
          <input
            id="personal-dzikir-title"
            type="text"
            maxLength={60}
            value={title}
            onChange={e => {
              setTitle(e.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder="Contoh: Shalawat Jibril, Istighfar Pagi..."
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#061A14] border border-[#1B4A39] focus:border-[#D4AF37] text-sm text-[#F7F4EB] placeholder-[#B7C4BC]/55 outline-none transition-colors"
          />
        </div>

        {/* Teks Arab (Opsional) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="personal-dzikir-arabic"
              className="block text-xs font-semibold text-[#EAE3D2]"
            >
              Teks Arab <span className="text-[#B7C4BC] font-normal">(opsional)</span>
            </label>
            <span className="text-[10px] text-[#B7C4BC]/80">Rata kanan (RTL)</span>
          </div>
          <textarea
            id="personal-dzikir-arabic"
            rows={2}
            dir="rtl"
            lang="ar"
            maxLength={400}
            value={arabic}
            onChange={e => {
              setArabic(e.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder="صَلَّى اللّٰهُ عَلَى مُحَمَّدٍ"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#061A14] border border-[#1B4A39] focus:border-[#D4AF37] font-arabic text-xl text-[#FFE57F] placeholder-[#B7C4BC]/40 outline-none transition-colors resize-none"
          />
        </div>

        {/* Teks Dzikir / Bacaan Latin */}
        <div className="space-y-1.5">
          <label
            htmlFor="personal-dzikir-latin"
            className="block text-xs font-semibold text-[#EAE3D2]"
          >
            Teks Bacaan / Latin <span className="text-[#D4AF37]">*</span>
          </label>
          <textarea
            id="personal-dzikir-latin"
            rows={2}
            maxLength={400}
            value={latin}
            onChange={e => {
              setLatin(e.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder="Contoh: Shallallâhu ‘alâ Muhammad"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#061A14] border border-[#1B4A39] focus:border-[#D4AF37] text-sm text-[#F7F4EB] placeholder-[#B7C4BC]/55 outline-none transition-colors resize-none"
          />
        </div>

        {/* Arti / Catatan Singkat */}
        <div className="space-y-1.5">
          <label
            htmlFor="personal-dzikir-meaning"
            className="block text-xs font-semibold text-[#EAE3D2]"
          >
            Arti atau Catatan <span className="text-[#B7C4BC] font-normal">(opsional)</span>
          </label>
          <input
            id="personal-dzikir-meaning"
            type="text"
            maxLength={200}
            value={meaning}
            onChange={e => setMeaning(e.target.value)}
            placeholder="Contoh: Dibaca setelah salat Subuh & Maghrib"
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#061A14] border border-[#1B4A39] focus:border-[#D4AF37] text-xs sm:text-sm text-[#EAE3D2] placeholder-[#B7C4BC]/55 outline-none transition-colors"
          />
        </div>

        {/* Pengaturan Target Hitungan per Butir */}
        <div className="rounded-2xl bg-[#071F18] border border-[#1B4A39] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="personal-dzikir-target"
              className="text-xs font-semibold text-[#EAE3D2]"
            >
              Target Hitungan
            </label>
            <span className="text-[11px] font-mono-tabular font-semibold text-[#D4AF37]">
              {parsedTarget}x per hari
            </span>
          </div>

          {/* Preset Cepat */}
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_TARGETS.map(presetValue => {
              const isSelected = parsedTarget === presetValue && targetInput === String(presetValue);
              return (
                <button
                  key={presetValue}
                  type="button"
                  onClick={() => {
                    setTargetInput(String(presetValue));
                    if (errorMessage) setErrorMessage(null);
                  }}
                  className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-mono-tabular font-bold cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-[#D4AF37] text-[#061A14] border border-[#F5E1A4]/70'
                      : 'bg-[#0B2920] text-[#B7C4BC] hover:text-[#F7F4EB] border border-[#1B4A39] hover:border-[#D4AF37]/45'
                  }`}
                >
                  {presetValue}x
                </button>
              );
            })}
          </div>

          {/* Input Angka Kustom + Stepper */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleAdjustTarget(-1)}
              disabled={parsedTarget <= 1}
              aria-label="Kurangi target hitungan"
              className="min-h-[42px] min-w-[42px] rounded-xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37]/50 disabled:opacity-40 text-[#EAE3D2] flex items-center justify-center cursor-pointer transition-colors"
            >
              <Minus className="w-4 h-4" />
            </button>

            <input
              id="personal-dzikir-target"
              type="number"
              inputMode="numeric"
              min={1}
              max={10000}
              value={targetInput}
              onChange={e => {
                setTargetInput(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-[#061A14] border border-[#1B4A39] focus:border-[#D4AF37] text-center font-mono-tabular text-sm font-bold text-[#FFE57F] outline-none transition-colors"
            />

            <button
              type="button"
              onClick={() => handleAdjustTarget(1)}
              disabled={parsedTarget >= 10000}
              aria-label="Tambah target hitungan"
              className="min-h-[42px] min-w-[42px] rounded-xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37]/50 disabled:opacity-40 text-[#EAE3D2] flex items-center justify-center cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="pt-2 pb-2 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#071F18] border border-[#1B4A39] hover:border-[#D4AF37]/45 text-xs font-semibold text-[#EAE3D2] cursor-pointer transition-colors"
          >
            Batal
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2 rounded-xl bg-gradient-to-r from-[#DFBE58] via-[#D4AF37] to-[#C29B2B] hover:brightness-105 text-[#061A14] text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all shadow-md"
          >
            <Save className="w-4 h-4" />
            <span>{editingItem ? 'Simpan Perubahan' : 'Simpan Dzikir'}</span>
          </button>
        </div>
      </form>
    </SlideUpModal>
  );
};
