import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  CloudCheck,
  Loader2,
  Lock,
  Sparkles
} from 'lucide-react';
import { fetchTodayAmaliyahLog, saveTodayAmaliyahLog } from '../services/supabaseData';

export interface DailyIbadahItem {
  id: string;
  label: string;
  group: 'wajib' | 'sunnah';
  hint: string;
}

export const DAILY_IBADAH_ITEMS: readonly DailyIbadahItem[] = [
  {
    id: 'salat_subuh',
    label: 'Salat Subuh Berjamaah / Tepat Waktu',
    group: 'wajib',
    hint: 'Awali pagi dengan keberkahan salat fajar'
  },
  {
    id: 'salat_dzuhur',
    label: 'Salat Dzuhur',
    group: 'wajib',
    hint: 'Jeda sejenak di tengah aktivitas harian'
  },
  {
    id: 'salat_ashar',
    label: 'Salat Ashar',
    group: 'wajib',
    hint: 'Jaga salat wustha tepat pada waktunya'
  },
  {
    id: 'salat_maghrib',
    label: 'Salat Maghrib',
    group: 'wajib',
    hint: 'Sambut petang dengan sujud syukur'
  },
  {
    id: 'salat_isya',
    label: 'Salat Isya',
    group: 'wajib',
    hint: 'Sempurnakan kewajiban lima waktu hari ini'
  },
  {
    id: 'salat_dhuha',
    label: 'Salat Sunnah Dhuha',
    group: 'sunnah',
    hint: 'Minimal 2 rakaat sebagai sedekah persendian'
  },
  {
    id: 'tilawah_quran',
    label: "Tilawah Al-Qur'an Harian",
    group: 'sunnah',
    hint: 'Istiqamah membaca walau satu halaman'
  },
  {
    id: 'dzikir_pagi_petang',
    label: 'Dzikir Pagi & Petang',
    group: 'sunnah',
    hint: 'Benteng hati dan ketenangan jiwa'
  },
  {
    id: 'sedekah_subuh',
    label: 'Sedekah Subuh / Amaliyah Harian',
    group: 'sunnah',
    hint: 'Berbagi kebaikan sesuai kelapangan rezeki'
  }
] as const;

interface MutabaahPageProps {
  userId?: string;
  isGuest?: boolean;
  onRequireAuth?: () => void;
  onOpenDzikir?: () => void;
}

export const MutabaahPage: React.FC<MutabaahPageProps> = ({
  userId,
  isGuest = false,
  onRequireAuth,
  onOpenDzikir
}) => {
  const [checklistState, setChecklistState] = useState<Record<string, boolean>>({});
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isGuest || !userId) {
      setChecklistState({});
      setIsLoading(false);
      setError(null);
      return;
    }

    let mounted = true;
    setIsLoading(true);
    setError(null);

    void fetchTodayAmaliyahLog(userId, 'checklist_ibadah').then(res => {
      if (!mounted) return;
      if (res.error) {
        setError(res.error);
      } else if (res.payload && typeof res.payload.items === 'object' && res.payload.items) {
        const loaded: Record<string, boolean> = {};
        for (const [k, v] of Object.entries(res.payload.items as Record<string, unknown>)) {
          loaded[k] = Boolean(v);
        }
        setChecklistState(loaded);
      }
      setIsLoading(false);
    });

    return () => {
      mounted = false;
    };
  }, [isGuest, userId]);

  const handleToggleItem = async (itemId: string) => {
    if (isGuest || !userId) {
      onRequireAuth?.();
      return;
    }

    const nextState = {
      ...checklistState,
      [itemId]: !checklistState[itemId]
    };
    setChecklistState(nextState);
    setIsSaving(true);
    setError(null);

    const completedCount = DAILY_IBADAH_ITEMS.filter(item => nextState[item.id]).length;
    const res = await saveTodayAmaliyahLog(
      userId,
      'checklist_ibadah',
      { items: nextState, updatedAt: new Date().toISOString() },
      { count: completedCount, is_completed: completedCount === DAILY_IBADAH_ITEMS.length }
    );

    setIsSaving(false);
    if (!res.ok && res.error) {
      setError(res.error);
    }
  };

  const completedCount = DAILY_IBADAH_ITEMS.filter(item => checklistState[item.id]).length;
  const totalCount = DAILY_IBADAH_ITEMS.length;
  const progressPercent = Math.round((completedCount / totalCount) * 100);
  const isAllDone = completedCount === totalCount;

  const wajibItems = DAILY_IBADAH_ITEMS.filter(item => item.group === 'wajib');
  const sunnahItems = DAILY_IBADAH_ITEMS.filter(item => item.group === 'sunnah');

  const todayFormatted = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(new Date());

  return (
    <div className="space-y-5 pb-6">
      {/* Header Progres Mutaba'ah Yaumiyah */}
      <section aria-label="Ringkasan Target Ibadah Harian" className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-[#144434] border border-[#D4AF37]/45 text-[#D4AF37] flex items-center justify-center shrink-0 shadow-inner">
              <ClipboardCheck className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                Target Ibadah Harian
              </p>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#F7F4EB] leading-snug mt-0.5">
                Checklist Ibadah Harian
              </h2>
              <p className="text-xs text-[#B7C4BC] mt-0.5">{todayFormatted}</p>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-xl sm:text-2xl font-mono-tabular font-extrabold text-[#FFE57F] leading-none">
              {completedCount}
              <span className="text-sm text-[#D4AF37]/75 font-semibold">/{totalCount}</span>
            </div>
            <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#B7C4BC]">
              {isGuest ? (
                <>
                  <Lock className="w-3 h-3 text-[#D4AF37]" />
                  <span>Mode Tamu</span>
                </>
              ) : isSaving ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin text-[#D4AF37]" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <>
                  <CloudCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Tersinkron</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Bilah Progres Emas */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#EAE3D2] font-medium">
              {isAllDone
                ? 'MasyaAllah, seluruh target ibadah hari ini tercapai!'
                : completedCount > 0
                ? 'Terus istiqamah menyempurnakan amaliyah hari ini.'
                : 'Tandai setiap ibadah yang telah Anda tunaikan hari ini.'}
            </span>
            <span className="font-mono-tabular font-bold text-[#D4AF37] shrink-0 ml-2">
              {progressPercent}%
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-white/10 border border-emerald-700/45 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#B89226] via-[#D4AF37] to-[#FFE57F] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {isGuest && (
          <div className="rounded-2xl bg-[#061A14]/75 border border-[#D4AF37]/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-[#EAE3D2] leading-relaxed">
              Masuk dengan akun SERANU Anda untuk mencatat dan menyinkronkan progres Mutaba&apos;ah
              harian secara otomatis.
            </p>
            <button
              type="button"
              onClick={() => onRequireAuth?.()}
              className="min-h-[38px] px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C76B] text-[#061A14] text-xs font-bold shrink-0 cursor-pointer transition-colors"
            >
              Masuk / Daftar
            </button>
          </div>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-500/15 border border-rose-400/35 px-4 py-3 flex items-center gap-2.5 text-xs text-rose-200"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-300" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <div className="rounded-3xl bg-[#0B2920] border border-[#1B4A39] py-12 flex flex-col items-center justify-center gap-2.5 text-xs text-[#B7C4BC]">
          <Loader2 className="w-5 h-5 animate-spin text-[#D4AF37]" />
          <span>Memuat catatan Mutaba&apos;ah hari ini...</span>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Kelompok 1: Salat Wajib 5 Waktu */}
          <section
            aria-label="Salat Wajib Lima Waktu"
            className="rounded-3xl bg-[#0B2920] border border-[#1B4A39] p-5 shadow-lg space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
                Salat Wajib Lima Waktu
              </h3>
              <span className="text-xs font-mono-tabular font-semibold text-[#EAE3D2]/80">
                {wajibItems.filter(item => checklistState[item.id]).length}/{wajibItems.length}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {wajibItems.map(item => {
                const checked = Boolean(checklistState[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleToggleItem(item.id)}
                    aria-pressed={checked}
                    className={`min-h-[58px] px-4 py-3 rounded-2xl border text-left flex items-center gap-3.5 transition-all cursor-pointer ${
                      checked
                        ? 'bg-[#154636] border-[#D4AF37]/80 shadow-md'
                        : 'bg-[#08221A] border-[#1B4A39] hover:border-[#D4AF37]/45'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                        checked
                          ? 'bg-[#D4AF37] border-[#D4AF37] text-[#061A14]'
                          : 'bg-[#061A14] border-[#1F5441]'
                      }`}
                    >
                      {checked && <Check className="w-4 h-4 stroke-[2.8]" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm font-bold leading-snug ${
                          checked ? 'text-[#FFE57F]' : 'text-[#F7F4EB]'
                        }`}
                      >
                        {item.label}
                      </div>
                      <div className="text-[11px] text-[#B7C4BC] leading-snug mt-0.5">
                        {item.hint}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Kelompok 2: Sunnah, Tilawah, Dzikir & Sedekah */}
          <section
            aria-label="Ibadah Sunnah dan Amaliyah Harian"
            className="rounded-3xl bg-[#0B2920] border border-[#1B4A39] p-5 shadow-lg space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
                Dhuha, Tilawah, Dzikir &amp; Sedekah
              </h3>
              <span className="text-xs font-mono-tabular font-semibold text-[#EAE3D2]/80">
                {sunnahItems.filter(item => checklistState[item.id]).length}/{sunnahItems.length}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {sunnahItems.map(item => {
                const checked = Boolean(checklistState[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleToggleItem(item.id)}
                    aria-pressed={checked}
                    className={`min-h-[58px] px-4 py-3 rounded-2xl border text-left flex items-center gap-3.5 transition-all cursor-pointer ${
                      checked
                        ? 'bg-[#154636] border-[#D4AF37]/80 shadow-md'
                        : 'bg-[#08221A] border-[#1B4A39] hover:border-[#D4AF37]/45'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                        checked
                          ? 'bg-[#D4AF37] border-[#D4AF37] text-[#061A14]'
                          : 'bg-[#061A14] border-[#1F5441]'
                      }`}
                    >
                      {checked && <Check className="w-4 h-4 stroke-[2.8]" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm font-bold leading-snug ${
                          checked ? 'text-[#FFE57F]' : 'text-[#F7F4EB]'
                        }`}
                      >
                        {item.label}
                      </div>
                      <div className="text-[11px] text-[#B7C4BC] leading-snug mt-0.5">
                        {item.hint}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Kartu Akses Lanjutan ke Dzikir & Tasbih */}
          {onOpenDzikir && (
            <section className="rounded-2xl bg-[#0B2920] border border-[#D4AF37]/25 px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#10362A] border border-[#D4AF37]/35 text-[#D4AF37] flex items-center justify-center shrink-0">
                  {isAllDone ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-300" />
                  ) : (
                    <Sparkles className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#F7F4EB]">
                    Lanjutkan Wirid Dzikir &amp; Tasbih
                  </p>
                  <p className="text-[11px] text-[#B7C4BC] truncate">
                    Buka bacaan Dzikir Pagi &amp; Petang serta Tasbih Digital
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenDzikir}
                className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#10362A] hover:bg-[#174D3B] border border-[#D4AF37]/45 text-[#FFE57F] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
              >
                <span>Buka Dzikir</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
