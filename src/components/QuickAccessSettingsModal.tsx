import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  Settings2,
  X
} from 'lucide-react';
import { SlideUpModal } from './SlideUpModal';
import {
  getDefaultQuickAccessIds,
  QUICK_ACCESS_MAX_SLOTS,
  QUICK_ACCESS_MIN_SLOTS,
  QuickAccessId
} from '../utils/quickAccessPrefs';

export interface QuickAccessItemView {
  id: QuickAccessId;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface QuickAccessSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  catalogItems: QuickAccessItemView[];
  selectedIds: QuickAccessId[];
  isGuest?: boolean;
  isSaving?: boolean;
  saveError?: string | null;
  onSave: (nextIds: QuickAccessId[]) => void;
}

export const QuickAccessSettingsModal: React.FC<QuickAccessSettingsModalProps> = React.memo(({
  isOpen,
  onClose,
  catalogItems,
  selectedIds,
  isGuest = false,
  isSaving = false,
  saveError = null,
  onSave
}) => {
  // State lokal terisolasi selama pengguna mengatur susunan di dalam modal
  const [draftIds, setDraftIds] = useState<QuickAccessId[]>(() => [...selectedIds]);
  const latestSelectedIdsRef = useRef<QuickAccessId[]>(selectedIds);
  latestSelectedIdsRef.current = selectedIds;
  const wasOpenRef = useRef<boolean>(false);

  // Salin susunan aktif HANYA saat modal baru dibuka (transisi false -> true),
  // sehingga re-render berkala dari induk (seperti jam hitung mundur salat) tidak mereset draftIds.
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setDraftIds([...latestSelectedIdsRef.current]);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen]);

  const itemById = useMemo(
    () => new Map<QuickAccessId, QuickAccessItemView>(catalogItems.map(item => [item.id, item])),
    [catalogItems]
  );

  const installedItems = useMemo(
    () =>
      draftIds
        .map(id => itemById.get(id))
        .filter((item): item is QuickAccessItemView => Boolean(item)),
    [draftIds, itemById]
  );

  const availableItems = useMemo(
    () => catalogItems.filter(item => !draftIds.includes(item.id)),
    [catalogItems, draftIds]
  );

  const isFull = installedItems.length >= QUICK_ACCESS_MAX_SLOTS;
  const isAtMin = installedItems.length <= QUICK_ACCESS_MIN_SLOTS;

  const handleMoveUp = (index: number) => {
    if (index <= 0) return;
    setDraftIds(prev => {
      if (index <= 0 || index >= prev.length) return prev;
      const next = [...prev];
      const temp = next[index - 1];
      next[index - 1] = next[index];
      next[index] = temp;
      return next;
    });
  };

  const handleMoveDown = (index: number) => {
    setDraftIds(prev => {
      if (index < 0 || index >= prev.length - 1) return prev;
      const next = [...prev];
      const temp = next[index + 1];
      next[index + 1] = next[index];
      next[index] = temp;
      return next;
    });
  };

  const handleRemove = (id: QuickAccessId) => {
    setDraftIds(prev => {
      if (prev.length <= QUICK_ACCESS_MIN_SLOTS) return prev;
      return prev.filter(itemId => itemId !== id);
    });
  };

  const handleAdd = (id: QuickAccessId) => {
    setDraftIds(prev => {
      if (prev.length >= QUICK_ACCESS_MAX_SLOTS || prev.includes(id)) return prev;
      return [...prev, id];
    });
  };

  const handleResetDefault = () => {
    const defaults = getDefaultQuickAccessIds(isGuest).filter(id => itemById.has(id));
    setDraftIds(defaults);
  };

  const handleSubmit = () => {
    const validDraft = draftIds.filter(id => itemById.has(id)).slice(0, QUICK_ACCESS_MAX_SLOTS);
    if (validDraft.length < QUICK_ACCESS_MIN_SLOTS) return;
    onSave(validDraft);
  };

  return (
    <SlideUpModal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel="Atur Akses Cepat Halaman"
      panelClassName="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#0B2920] border-t sm:border border-[#D4AF37]/40 px-5 sm:px-6 pt-3 pb-6 max-h-[90vh] flex flex-col shadow-2xl"
    >
      <div className="w-11 h-1.5 bg-[#1B4A39] rounded-full mx-auto mb-3 shrink-0" />

      {/* Header Modal */}
      <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-[#1B4A39] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#134233] border border-[#D4AF37]/40 text-[#D4AF37] flex items-center justify-center shrink-0">
            <Settings2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-extrabold text-[#F7F4EB] leading-snug">
              Atur Akses Cepat Halaman
            </h3>
            <p className="text-xs text-[#B7C4BC] mt-0.5">
              Pilih dan urutkan hingga 7 ikon favorit untuk Beranda
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pengaturan akses cepat"
          className="min-h-[38px] min-w-[38px] p-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37] text-[#EAE3D2] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Konten Scrollable */}
      <div className="flex-1 overflow-y-auto py-4 space-y-5 pr-0.5">
        {saveError && (
          <div
            role="alert"
            className="rounded-2xl bg-rose-500/15 border border-rose-400/35 px-3.5 py-2.5 flex items-center gap-2 text-xs text-rose-200"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-300" />
            <span>{saveError}</span>
          </div>
        )}

        {/* BAGIAN ATAS: Menu Terpasang — Maksimal 7 */}
        <section aria-label="Menu Terpasang" className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#D4AF37]">
              Menu Terpasang — Maksimal 7
            </h4>
            <span className="text-xs font-mono-tabular font-bold px-2.5 py-0.5 rounded-lg bg-[#123D2F] border border-[#D4AF37]/40 text-[#FFE57F]">
              {installedItems.length}/{QUICK_ACCESS_MAX_SLOTS}
            </span>
          </div>

          <div className="space-y-2">
            {installedItems.map((item, idx) => {
              const IconComp = item.icon;
              const isFirst = idx === 0;
              const isLast = idx === installedItems.length - 1;

              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-[#10362A]/90 border border-[#D4AF37]/30 px-3 py-2.5 flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="w-5 text-center text-[11px] font-mono-tabular font-bold text-[#D4AF37]/80 shrink-0">
                      {idx + 1}
                    </span>
                    <div className="w-9 h-9 rounded-xl bg-[#08221A] border border-[#D4AF37]/35 text-[#D4AF37] flex items-center justify-center shrink-0">
                      <IconComp className="w-4 h-4 stroke-[1.9]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[#F7F4EB] truncate">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-[#B7C4BC] truncate">
                        {item.description}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleMoveUp(idx)}
                      disabled={isFirst}
                      aria-label={`Naikkan urutan ${item.label}`}
                      title="Geser ke atas"
                      className="w-8 h-8 rounded-lg bg-[#08221A] border border-[#1B4A39] hover:border-[#D4AF37]/60 disabled:opacity-30 disabled:cursor-not-allowed text-[#EAE3D2] hover:text-[#FFE57F] flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <ChevronUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveDown(idx)}
                      disabled={isLast}
                      aria-label={`Turunkan urutan ${item.label}`}
                      title="Geser ke bawah"
                      className="w-8 h-8 rounded-lg bg-[#08221A] border border-[#1B4A39] hover:border-[#D4AF37]/60 disabled:opacity-30 disabled:cursor-not-allowed text-[#EAE3D2] hover:text-[#FFE57F] flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemove(item.id)}
                      disabled={isAtMin}
                      aria-label={`Lepas ${item.label} dari Beranda`}
                      title={
                        isAtMin
                          ? 'Minimal 1 menu harus terpasang'
                          : `Lepas ${item.label} dari Beranda`
                      }
                      className="w-8 h-8 rounded-lg bg-rose-500/15 border border-rose-400/35 hover:bg-rose-500/25 disabled:opacity-30 disabled:cursor-not-allowed text-rose-300 flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {isAtMin && (
            <p className="text-[11px] text-[#B7C4BC]">
              Minimal 1 menu harus tetap terpasang pada kisi Akses Cepat Beranda.
            </p>
          )}
        </section>

        {/* BAGIAN BAWAH: Tambah ke Akses Cepat */}
        <section aria-label="Tambah ke Akses Cepat" className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#D4AF37]">
              Tambah ke Akses Cepat
            </h4>
            <span className="text-[11px] text-[#B7C4BC]">
              {availableItems.length} fitur tersedia
            </span>
          </div>

          {isFull && (
            <div className="rounded-2xl bg-[#D4AF37]/12 border border-[#D4AF37]/40 px-3.5 py-2.5 text-xs font-medium text-[#FFE57F]">
              Slot penuh (7/7), lepas salah satu menu di atas untuk mengganti
            </div>
          )}

          {availableItems.length === 0 ? (
            <div className="rounded-2xl bg-[#08221A] border border-[#1B4A39] px-4 py-4 text-center text-xs text-[#B7C4BC]">
              Semua fitur yang tersedia sudah terpasang di Beranda.
            </div>
          ) : (
            <div className="space-y-2">
              {availableItems.map(item => {
                const IconComp = item.icon;
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl bg-[#08221A] border border-[#1B4A39] px-3 py-2.5 flex items-center justify-between gap-2.5 transition-opacity ${
                      isFull ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-xl bg-[#0E3126] border border-[#1B4A39] text-[#D4AF37] flex items-center justify-center shrink-0">
                        <IconComp className="w-4 h-4 stroke-[1.9]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-[#F7F4EB] truncate">
                          {item.label}
                        </div>
                        <div className="text-[11px] text-[#B7C4BC] truncate">
                          {item.description}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isFull}
                      onClick={() => handleAdd(item.id)}
                      aria-label={`Tambahkan ${item.label} ke Akses Cepat`}
                      className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#144434] hover:bg-[#1B5843] border border-[#D4AF37]/45 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold text-[#FFE57F] inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Footer Modal */}
      <div className="pt-3.5 border-t border-[#1B4A39] flex items-center justify-between gap-2.5 shrink-0">
        <button
          type="button"
          onClick={handleResetDefault}
          disabled={isSaving}
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#08221A] hover:bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37]/45 disabled:opacity-50 text-xs font-bold text-[#EAE3D2] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span>Reset Default</span>
        </button>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={isSaving || installedItems.length < QUICK_ACCESS_MIN_SLOTS}
          className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#DFBE58] via-[#D4AF37] to-[#C29B2B] hover:brightness-105 disabled:opacity-60 text-[#061A14] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-md transition-all"
        >
          {isSaving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Menyimpan...</span>
            </>
          ) : (
            <>
              <Check className="w-4 h-4 stroke-[2.6]" />
              <span>Simpan Susunan</span>
            </>
          )}
        </button>
      </div>
    </SlideUpModal>
  );
});

QuickAccessSettingsModal.displayName = 'QuickAccessSettingsModal';
