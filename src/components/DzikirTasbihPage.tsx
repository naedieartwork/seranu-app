import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Fingerprint,
  RotateCcw,
  Sparkles,
  Vibrate,
  VolumeX
} from 'lucide-react';
import { DzikirTimeMode, DzikirWidget } from './DzikirWidget';
import { getTodayIsoDate } from '../services/supabaseData';

interface DzikirTasbihPageProps {
  userId?: string;
  isGuest?: boolean;
  onRequireAuth?: () => void;
}

type DzikirSubTab = 'dzikir' | 'tasbih';
type TasbihTarget = 33 | 99 | 100 | 0; // 0 = Bebas

interface TasbihPreset {
  id: string;
  label: string;
  arabic: string;
  latin: string;
}

const TASBIH_PRESETS: TasbihPreset[] = [
  {
    id: 'subhanallah',
    label: 'Tasbih',
    arabic: 'سُبْحَانَ اللّٰهِ',
    latin: 'Subhânallâh'
  },
  {
    id: 'alhamdulillah',
    label: 'Tahmid',
    arabic: 'اَلْحَمْدُ لِلّٰهِ',
    latin: 'Alhamdulillâh'
  },
  {
    id: 'allahuakbar',
    label: 'Takbir',
    arabic: 'اَللّٰهُ أَكْبَرُ',
    latin: 'Allâhu Akbar'
  },
  {
    id: 'istighfar',
    label: 'Istighfar',
    arabic: 'أَسْتَغْفِرُ اللّٰهَ الْعَظِيْمَ',
    latin: 'Astaghfirullâhal ‘Azhîm'
  },
  {
    id: 'tahlil',
    label: 'Tahlil',
    arabic: 'لَا إِلٰهَ إِلَّا اللّٰهُ',
    latin: 'Lâ ilâha illallâh'
  },
  {
    id: 'shalawat',
    label: 'Shalawat',
    arabic: 'اَللّٰهُمَّ صَلِّ عَلَى مُحَمَّدٍ',
    latin: 'Allâhumma shalli ‘alâ Muhammad'
  }
];

const TARGET_OPTIONS: { value: TasbihTarget; label: string }[] = [
  { value: 33, label: '33x' },
  { value: 99, label: '99x' },
  { value: 100, label: '100x' },
  { value: 0, label: 'Bebas' }
];

const TASBIH_STORAGE_KEY = 'seranu_tasbih_digital_v1';

interface StoredTasbihState {
  date: string;
  count: number;
  totalCycles: number;
  target: TasbihTarget;
  presetId: string;
  hapticEnabled: boolean;
}

function loadTodayTasbihState(): StoredTasbihState {
  const today = getTodayIsoDate();
  const fallback: StoredTasbihState = {
    date: today,
    count: 0,
    totalCycles: 0,
    target: 33,
    presetId: 'subhanallah',
    hapticEnabled: true
  };

  try {
    const raw = localStorage.getItem(TASBIH_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredTasbihState>;
    const validTarget: TasbihTarget =
      parsed.target === 33 || parsed.target === 99 || parsed.target === 100 || parsed.target === 0
        ? parsed.target
        : 33;
    if (parsed.date !== today) {
      return {
        ...fallback,
        target: validTarget,
        presetId: typeof parsed.presetId === 'string' ? parsed.presetId : 'subhanallah',
        hapticEnabled: parsed.hapticEnabled !== false
      };
    }
    return {
      date: today,
      count: typeof parsed.count === 'number' && parsed.count >= 0 ? parsed.count : 0,
      totalCycles:
        typeof parsed.totalCycles === 'number' && parsed.totalCycles >= 0 ? parsed.totalCycles : 0,
      target: validTarget,
      presetId: typeof parsed.presetId === 'string' ? parsed.presetId : 'subhanallah',
      hapticEnabled: parsed.hapticEnabled !== false
    };
  } catch {
    return fallback;
  }
}

export const DzikirTasbihPage: React.FC<DzikirTasbihPageProps> = ({
  userId,
  isGuest = false,
  onRequireAuth
}) => {
  const [activeSubTab, setActiveSubTab] = useState<DzikirSubTab>('dzikir');
  const [dzikirTimeMode, setDzikirTimeMode] = useState<DzikirTimeMode>(() => {
    const hour = new Date().getHours();
    return hour >= 3 && hour < 15 ? 'pagi' : 'petang';
  });
  const [dzikirActiveIndex, setDzikirActiveIndex] = useState<number>(0);
  const [persistedDzikirCounts, setPersistedDzikirCounts] =
    useState<Record<string, number> | null>(null);

  const initial = loadTodayTasbihState();
  const [count, setCount] = useState<number>(initial.count);
  const [totalCycles, setTotalCycles] = useState<number>(initial.totalCycles);
  const [target, setTarget] = useState<TasbihTarget>(initial.target);
  const [presetId, setPresetId] = useState<string>(initial.presetId);
  const [hapticEnabled, setHapticEnabled] = useState<boolean>(initial.hapticEnabled);
  const [isConfirmingReset, setIsConfirmingReset] = useState<boolean>(false);
  const [milestoneNotice, setMilestoneNotice] = useState<string | null>(null);
  const [isTapPulse, setIsTapPulse] = useState<boolean>(false);

  const milestoneTimerRef = useRef<number | null>(null);
  const tapTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const payload: StoredTasbihState = {
        date: getTodayIsoDate(),
        count,
        totalCycles,
        target,
        presetId,
        hapticEnabled
      };
      localStorage.setItem(TASBIH_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }, [count, totalCycles, target, presetId, hapticEnabled]);

  useEffect(() => {
    return () => {
      if (milestoneTimerRef.current !== null) {
        window.clearTimeout(milestoneTimerRef.current);
      }
      if (tapTimerRef.current !== null) {
        window.clearTimeout(tapTimerRef.current);
      }
    };
  }, []);

  const activePreset =
    TASBIH_PRESETS.find(preset => preset.id === presetId) || TASBIH_PRESETS[0];

  const triggerVibrate = (pattern: number | number[]) => {
    if (!hapticEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore unsupported vibrate errors
      }
    }
  };

  const handleTapTasbih = () => {
    setIsConfirmingReset(false);
    setIsTapPulse(true);
    if (tapTimerRef.current !== null) {
      window.clearTimeout(tapTimerRef.current);
    }
    tapTimerRef.current = window.setTimeout(() => setIsTapPulse(false), 140);

    const nextCount = count + 1;
    setCount(nextCount);

    if (target > 0 && nextCount % target === 0) {
      const completedCycleNumber = Math.floor(nextCount / target);
      setTotalCycles(completedCycleNumber);
      triggerVibrate([45, 55, 95]);
      setMilestoneNotice(
        `Alhamdulillah, target ${target}x tercapai (Putaran ke-${completedCycleNumber}).`
      );
      if (milestoneTimerRef.current !== null) {
        window.clearTimeout(milestoneTimerRef.current);
      }
      milestoneTimerRef.current = window.setTimeout(() => {
        setMilestoneNotice(null);
      }, 3600);
    } else {
      triggerVibrate(14);
    }
  };

  const handleChangeTarget = (nextTarget: TasbihTarget) => {
    setTarget(nextTarget);
    setTotalCycles(nextTarget > 0 ? Math.floor(count / nextTarget) : 0);
    setMilestoneNotice(null);
    setIsConfirmingReset(false);
  };

  const handleConfirmReset = () => {
    setCount(0);
    setTotalCycles(0);
    setMilestoneNotice(null);
    setIsConfirmingReset(false);
    triggerVibrate(20);
  };

  const currentCycleCount =
    target > 0 ? (count > 0 && count % target === 0 ? target : count % target) : count;

  const progressRatio = target > 0 ? Math.min(1, currentCycleCount / target) : 0;
  const ringRadius = 74;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - progressRatio);

  return (
    <div className="space-y-5 pb-8">
      {/* Pemilih Sub-Tab Utama: Dzikir Pagi & Petang vs Tasbih Digital */}
      <div
        role="tablist"
        aria-label="Pilihan Fitur Dzikir dan Tasbih"
        className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#0B2920] border border-[#1B4A39] shadow-inner"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'dzikir'}
          onClick={() => setActiveSubTab('dzikir')}
          className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-all ${
            activeSubTab === 'dzikir'
              ? 'bg-gradient-to-r from-[#DFBE58] via-[#D4AF37] to-[#C29B2B] text-[#061A14] font-extrabold border border-[#F5E1A4]/60 shadow-md'
              : 'bg-transparent text-[#B7C4BC] hover:text-[#F7F4EB] hover:bg-[#10362A]/60 font-semibold border border-transparent'
          }`}
        >
          <Sparkles
            className={`w-4 h-4 shrink-0 ${
              activeSubTab === 'dzikir' ? 'text-[#061A14]' : 'text-[#D4AF37]/80'
            }`}
          />
          <span className="truncate">Dzikir Pagi &amp; Petang</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'tasbih'}
          onClick={() => setActiveSubTab('tasbih')}
          className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-all ${
            activeSubTab === 'tasbih'
              ? 'bg-gradient-to-r from-[#DFBE58] via-[#D4AF37] to-[#C29B2B] text-[#061A14] font-extrabold border border-[#F5E1A4]/60 shadow-md'
              : 'bg-transparent text-[#B7C4BC] hover:text-[#F7F4EB] hover:bg-[#10362A]/60 font-semibold border border-transparent'
          }`}
        >
          <Fingerprint
            className={`w-4 h-4 shrink-0 ${
              activeSubTab === 'tasbih' ? 'text-[#061A14]' : 'text-[#D4AF37]/80'
            }`}
          />
          <span className="truncate">Tasbih Digital</span>
        </button>
      </div>

      {/* SUB-TAB 1: WIDGET DZIKIR PAGI & PETANG */}
      {activeSubTab === 'dzikir' && (
        <div role="tabpanel" aria-label="Dzikir Pagi dan Petang">
          <DzikirWidget
            userId={userId}
            isGuest={isGuest}
            onRequireAuth={onRequireAuth}
            initialTimeMode={dzikirTimeMode}
            onTimeModeChange={setDzikirTimeMode}
            initialActiveIndex={dzikirActiveIndex}
            onActiveIndexChange={setDzikirActiveIndex}
            persistedCounts={persistedDzikirCounts}
            onPersistedCountsChange={setPersistedDzikirCounts}
          />
        </div>
      )}

      {/* SUB-TAB 2: PENGHITUNG WIRID HARIAN — TASBIH DIGITAL */}
      {activeSubTab === 'tasbih' && (
        <section
          role="tabpanel"
          aria-label="Penghitung Wirid Harian — Tasbih Digital"
          className="rounded-3xl bg-gradient-to-b from-[#0E3327] via-[#0B2920] to-[#082018] border border-[#D4AF37]/35 p-5 sm:p-6 shadow-xl space-y-5"
        >
        {/* Header Tasbih Digital */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#144434] border border-[#D4AF37]/40 text-[#D4AF37] flex items-center justify-center shrink-0">
              <Fingerprint className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                Penghitung Wirid Harian
              </p>
              <h2 className="text-base sm:text-lg font-extrabold text-[#F7F4EB] leading-snug">
                Tasbih Digital
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setHapticEnabled(prev => !prev)}
            aria-pressed={hapticEnabled}
            title={hapticEnabled ? 'Getar Haptik Aktif' : 'Getar Haptik Nonaktif'}
            className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
              hapticEnabled
                ? 'bg-[#154636] border-[#D4AF37]/50 text-[#FFE57F]'
                : 'bg-[#071F18] border-[#1B4A39] text-[#B7C4BC]'
            }`}
          >
            {hapticEnabled ? (
              <Vibrate className="w-3.5 h-3.5 text-[#D4AF37]" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
            <span>{hapticEnabled ? 'Getar Aktif' : 'Senyap'}</span>
          </button>
        </div>

        {/* Pemilih Bacaan Tasbih */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
          {TASBIH_PRESETS.map(preset => {
            const isSelected = preset.id === activePreset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setPresetId(preset.id)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-[#D4AF37] border-[#D4AF37] text-[#061A14] shadow-sm'
                    : 'bg-[#08221A] border-[#1B4A39] text-[#EAE3D2] hover:border-[#D4AF37]/45'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Pemilih Target Hitungan (33x / 99x / 100x / Bebas) */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#071F18] border border-[#1B4A39] px-3.5 py-2.5">
          <span className="text-xs font-semibold text-[#B7C4BC]">Target Putaran:</span>
          <div className="flex items-center gap-1.5">
            {TARGET_OPTIONS.map(option => {
              const active = target === option.value;
              return (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => handleChangeTarget(option.value)}
                  className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                    active
                      ? 'bg-[#174D3B] border border-[#D4AF37] text-[#FFE57F]'
                      : 'bg-[#0B2920] border border-[#1B4A39] text-[#B7C4BC] hover:text-[#F7F4EB]'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Lafadz Dzikir Terpilih */}
        <div className="text-center px-3 pt-1">
          <p
            dir="rtl"
            lang="ar"
            className="font-arabic text-2xl sm:text-3xl text-[#FFE57F] leading-relaxed"
          >
            {activePreset.arabic}
          </p>
          <p className="text-xs sm:text-sm font-medium text-[#EAE3D2]/85 italic mt-1">
            {activePreset.latin}
          </p>
        </div>

        {/* Notifikasi Capaian Target */}
        {milestoneNotice && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-2xl bg-emerald-500/15 border border-[#D4AF37]/60 px-4 py-2.5 flex items-center justify-center gap-2 text-xs font-semibold text-[#FFE57F]"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>{milestoneNotice}</span>
          </div>
        )}

        {/* Area Ketuk Tasbih Digital Besar & Responsif */}
        <div className="flex flex-col items-center gap-4">
          <button
            type="button"
            onClick={handleTapTasbih}
            aria-label={`Tambah hitungan tasbih ${activePreset.label}, saat ini ${count}`}
            className={`relative w-full max-w-[300px] aspect-square max-h-[260px] rounded-[2rem] bg-gradient-to-b from-[#134233] via-[#0D3025] to-[#08221A] border-2 border-[#D4AF37]/55 hover:border-[#D4AF37] active:scale-[0.97] shadow-2xl flex flex-col items-center justify-center gap-1 select-none cursor-pointer transition-transform duration-150 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/70 ${
              isTapPulse ? 'scale-[0.98] border-[#FFE57F]' : ''
            }`}
          >
            {/* Ring Progres SVG */}
            <svg
              viewBox="0 0 180 180"
              className="w-44 h-44 sm:w-48 sm:h-48 -rotate-90 pointer-events-none"
              aria-hidden="true"
            >
              <circle
                cx="90"
                cy="90"
                r={ringRadius}
                fill="none"
                stroke="#184737"
                strokeWidth="8"
              />
              {target > 0 ? (
                <circle
                  cx="90"
                  cy="90"
                  r={ringRadius}
                  fill="none"
                  stroke="#D4AF37"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                  className="transition-all duration-200"
                />
              ) : (
                <circle
                  cx="90"
                  cy="90"
                  r={ringRadius}
                  fill="none"
                  stroke="#D4AF37"
                  strokeWidth="4"
                  strokeDasharray="6 8"
                  strokeOpacity="0.65"
                />
              )}
            </svg>

            {/* Angka Hitungan Besar di Tengah Ring */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-5xl sm:text-6xl font-mono-tabular font-extrabold text-[#F7F4EB] tracking-tight leading-none">
                {target > 0 ? currentCycleCount : count}
              </span>
              <span className="text-xs font-mono-tabular font-bold text-[#D4AF37] mt-2">
                {target > 0 ? `dari ${target}` : 'Mode Bebas'}
              </span>
              <span className="text-[11px] font-medium text-[#B7C4BC] mt-1">
                Ketuk di sini
              </span>
            </div>
          </button>

          {/* Statistik Total & Kontrol Reset dengan Konfirmasi Ringkas */}
          <div className="w-full flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#071F18] border border-[#1B4A39] px-4 py-3">
            <div className="flex items-center gap-4">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#B7C4BC]">
                  Total Hari Ini
                </div>
                <div className="text-base font-mono-tabular font-extrabold text-[#FFE57F]">
                  {count}x
                </div>
              </div>
              {target > 0 && (
                <div className="pl-4 border-l border-[#1B4A39]">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#B7C4BC]">
                    Putaran Selesai
                  </div>
                  <div className="text-base font-mono-tabular font-extrabold text-emerald-300">
                    {totalCycles}
                  </div>
                </div>
              )}
            </div>

            {isConfirmingReset ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsConfirmingReset(false)}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#0B2920] border border-[#1B4A39] text-xs font-semibold text-[#EAE3D2] cursor-pointer hover:border-[#D4AF37]/45 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/50 text-xs font-bold text-rose-200 cursor-pointer hover:bg-rose-500/30 transition-colors"
                >
                  Ya, Reset
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={count === 0}
                onClick={() => setIsConfirmingReset(true)}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37]/45 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-[#EAE3D2] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </section>
      )}
    </div>
  );
};
