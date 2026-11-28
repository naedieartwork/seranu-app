import React, { useEffect, useRef, useState } from 'react';
import {
  Sun,
  Moon,
  RotateCcw,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { fetchTodayAmaliyahLog, saveTodayAmaliyahLog } from '../services/supabaseData';

export type DzikirTimeMode = 'pagi' | 'petang';

export interface DzikirItem {
  id: string;
  title: string;
  timeMode: 'both' | 'pagi' | 'petang';
  targetCount: number;
  arabic: string;
  latin: string;
  translation: string;
  virtue: string;
}

export const DZIKIR_ITEMS: DzikirItem[] = [
  {
    id: 'dzikir-waktu-pagi',
    title: 'Dzikir Memasuki Waktu Pagi',
    timeMode: 'pagi',
    targetCount: 1,
    arabic:
      'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلّٰهِ، وَالْحَمْدُ لِلّٰهِ، لَا إِلٰهَ إِلَّا اللّٰهُ وَحْدَهُ لَا شَرِيْكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيْرٌ',
    latin:
      'Ashbahnâ wa ashbahal mulku lillâh, walhamdulillâh, lâ ilâha illallâhu wahdahû lâ syarîka lah, lahul mulku wa lahul hamdu wa Huwa ‘alâ kulli syai’in qadîr.',
    translation:
      'Kami telah memasuki waktu pagi dan kerajaan hanya milik Allah, segala puji bagi Allah. Tiada Tuhan yang berhak disembah selain Allah semata, tiada sekutu bagi-Nya.',
    virtue: 'HR. Muslim · Dibaca 1x saat memasuki pagi hari'
  },
  {
    id: 'dzikir-waktu-petang',
    title: 'Dzikir Memasuki Waktu Petang',
    timeMode: 'petang',
    targetCount: 1,
    arabic:
      'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلّٰهِ، وَالْحَمْدُ لِلّٰهِ، لَا إِلٰهَ إِلَّا اللّٰهُ وَحْدَهُ لَا شَرِيْكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيْرٌ',
    latin:
      'Amsainâ wa amsal mulku lillâh, walhamdulillâh, lâ ilâha illallâhu wahdahû lâ syarîka lah, lahul mulku wa lahul hamdu wa Huwa ‘alâ kulli syai’in qadîr.',
    translation:
      'Kami telah memasuki waktu petang dan kerajaan hanya milik Allah, segala puji bagi Allah. Tiada Tuhan yang berhak disembah selain Allah semata, tiada sekutu bagi-Nya.',
    virtue: 'HR. Muslim · Dibaca 1x saat memasuki petang hari'
  },
  {
    id: 'sayyidul-istighfar',
    title: 'Sayyidul Istighfar',
    timeMode: 'both',
    targetCount: 1,
    arabic:
      'اَللّٰهُمَّ أَنْتَ رَبِّيْ لَا إِلٰهَ إِلَّا أَنْتَ خَلَقْتَنِيْ وَأَنَا عَبْدُكَ وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوْذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوْءُ لَكَ بِنِعْمَتِكَ عَلَيَّ وَأَبُوْءُ بِذَنْبِيْ فَاغْفِرْ لِيْ فَإِنَّهُ لَا يَغْفِرُ الذُّنُوْبَ إِلَّا أَنْتَ',
    latin:
      'Allâhumma anta Rabbî lâ ilâha illâ anta khalaqtanî wa anâ ‘abduka wa anâ ‘alâ ‘ahdika wa wa‘dika mastatha‘tu. A‘ûdzu bika min syarri mâ shana‘tu, abû’u laka bini‘matika ‘alayya wa abû’u bidzanbî faghfirlî fa’innahu lâ yaghfirudz dzunûba illâ anta.',
    translation:
      'Ya Allah, Engkau adalah Tuhanku, tiada Tuhan selain Engkau. Engkau yang menciptakanku dan aku adalah hamba-Mu. Aku mengakui nikmat-Mu kepadaku dan aku mengakui dosaku, maka ampunilah aku.',
    virtue: 'HR. Al-Bukhari · Barangsiapa membacanya dengan yakin, ia termasuk ahli surga'
  },
  {
    id: 'perlindungan-mudharat',
    title: 'Dzikir Perlindungan dari Segala Mudharat',
    timeMode: 'both',
    targetCount: 3,
    arabic:
      'بِسْمِ اللّٰهِ الَّذِيْ لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيْعُ الْعَلِيْمُ',
    latin:
      'Bismillâhil ladzî lâ yadhurru ma‘asmihî syai’un fil ardhi wa lâ fis samâ’i wa Huwas Samî‘ul ‘Alîm.',
    translation:
      'Dengan menyebut nama Allah yang bersama nama-Nya tidak ada sesuatu pun di bumi maupun di langit yang dapat membahayakan, dan Dia Maha Mendengar lagi Maha Mengetahui.',
    virtue: 'HR. Abu Dawud & At-Tirmidzi · Dibaca 3x pagi dan petang'
  },
  {
    id: 'ikrarridha',
    title: 'Dzikir Ikrar Ridha',
    timeMode: 'both',
    targetCount: 3,
    arabic:
      'رَضِيْتُ بِاللّٰهِ رَبًّا، وَبِالْإِسْلَامِ دِيْنًا، وَبِمُحَمَّدٍ صَلَّى اللّٰهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا',
    latin:
      'Radhîtu billâhi Rabban, wa bil-Islâmi dînan, wa bi-Muhammadin shallallâhu ‘alaihi wa sallama nabiyyâ.',
    translation:
      'Aku ridha Allah sebagai Rabbku, Islam sebagai agamaku, dan Nabi Muhammad ﷺ sebagai nabiku.',
    virtue: 'HR. Ahmad & Abu Dawud · Wajib baginya keridhaan Allah pada hari kiamat'
  },
  {
    id: 'hasbiyallah',
    title: 'Dzikir Kecukupan & Tawakkal',
    timeMode: 'both',
    targetCount: 7,
    arabic:
      'حَسْبِيَ اللّٰهُ لَا إِلٰهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيْمِ',
    latin:
      'Hasbiyallâhu lâ ilâha illâ Huwa, ‘alaihi tawakkaltu wa Huwa Rabbul ‘Arsyil ‘Azhîm.',
    translation:
      'Cukuplah Allah bagiku, tiada Tuhan selain Dia. Hanya kepada-Nya aku bertawakkal, dan Dia adalah Tuhan pemilik ‘Arsy yang agung.',
    virtue: 'HR. Abu Dawud · Allah cukupkan segala urusan dunia dan akhiratnya (7x)'
  },
  {
    id: 'tasbih-tahmid',
    title: 'Tasbih & Tahmid Penyucian Diri',
    timeMode: 'both',
    targetCount: 33,
    arabic: 'سُبْحَانَ اللّٰهِ وَبِحَمْدِهِ',
    latin: 'Subhânallâhi wa bihamdih.',
    translation: 'Mahasuci Allah dan segala puji bagi-Nya.',
    virtue: 'HR. Muslim · Menghapus dosa-dosa meskipun sebanyak buih di lautan'
  },
  {
    id: 'shalawat-nabi',
    title: 'Shalawat Nabi ﷺ Pagi & Petang',
    timeMode: 'both',
    targetCount: 10,
    arabic: 'اَللّٰهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ',
    latin: 'Allâhumma shalli wa sallim ‘alâ Nabiyyinâ Muhammad.',
    translation: 'Ya Allah, limpahkanlah shalawat dan salam kepada Nabi kami Muhammad.',
    virtue: 'HR. Ath-Thabrani · Mendapatkan syafaat Rasulullah ﷺ di hari kiamat (10x)'
  }
];

const DZIKIR_STORAGE_KEY = 'seranu_dzikir_counts_v1';

interface DzikirWidgetProps {
  userId?: string;
  isGuest?: boolean;
  onRequireAuth?: () => void;
  initialTimeMode?: DzikirTimeMode;
  onTimeModeChange?: (mode: DzikirTimeMode) => void;
  initialActiveIndex?: number;
  onActiveIndexChange?: (index: number) => void;
  persistedCounts?: Record<string, number> | null;
  onPersistedCountsChange?: (counts: Record<string, number>) => void;
}

export const DzikirWidget: React.FC<DzikirWidgetProps> = ({
  userId,
  isGuest = false,
  onRequireAuth,
  initialTimeMode,
  onTimeModeChange,
  initialActiveIndex = 0,
  onActiveIndexChange,
  persistedCounts = null,
  onPersistedCountsChange
}) => {
  const [timeMode, setTimeMode] = useState<DzikirTimeMode>(() => {
    if (initialTimeMode) return initialTimeMode;
    const hour = new Date().getHours();
    return hour >= 3 && hour < 15 ? 'pagi' : 'petang';
  });

  const [activeIndex, setActiveIndex] = useState<number>(initialActiveIndex);
  const [isLoadingCloud, setIsLoadingCloud] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const hasLoadedCloudRef = useRef<boolean>(persistedCounts !== null);
  const syncTimerRef = useRef<number | null>(null);
  const pendingCloudSyncCountsRef = useRef<Record<string, number> | null>(null);

  const [counts, setCounts] = useState<Record<string, number>>(() => {
    if (persistedCounts !== null) return persistedCounts;
    try {
      const raw = localStorage.getItem(DZIKIR_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    onTimeModeChange?.(timeMode);
  }, [timeMode, onTimeModeChange]);

  useEffect(() => {
    onActiveIndexChange?.(activeIndex);
  }, [activeIndex, onActiveIndexChange]);

  // Load today's dzikir counts from Supabase amaliyah_logs for registered users (skip if already hydrated in parent)
  useEffect(() => {
    if (isGuest || !userId) {
      hasLoadedCloudRef.current = false;
      return;
    }

    if (hasLoadedCloudRef.current) {
      return;
    }

    let active = true;
    setIsLoadingCloud(true);
    setSyncError(null);

    fetchTodayAmaliyahLog(userId, 'dzikir')
      .then(({ payload, error }) => {
        if (!active) return;
        if (error) {
          setSyncError(error);
        } else if (payload && typeof payload.counts === 'object' && payload.counts !== null) {
          const remoteCounts: Record<string, number> = {};
          for (const [k, v] of Object.entries(payload.counts as Record<string, unknown>)) {
            if (typeof v === 'number' && Number.isFinite(v)) {
              remoteCounts[k] = v;
            }
          }
          setCounts(remoteCounts);
          onPersistedCountsChange?.(remoteCounts);
        }
        hasLoadedCloudRef.current = true;
      })
      .finally(() => {
        if (active) setIsLoadingCloud(false);
      });

    return () => {
      active = false;
    };
  }, [userId, isGuest, onPersistedCountsChange]);

  useEffect(() => {
    if (isGuest) return;
    onPersistedCountsChange?.(counts);
    try {
      localStorage.setItem(DZIKIR_STORAGE_KEY, JSON.stringify(counts));
    } catch {
      // Ignore storage errors
    }

    if (!userId || !hasLoadedCloudRef.current) return;

    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
    }

    pendingCloudSyncCountsRef.current = counts;

    syncTimerRef.current = window.setTimeout(() => {
      pendingCloudSyncCountsRef.current = null;
      const totalCount = Object.values(counts).reduce((acc, val) => acc + (val || 0), 0);
      void saveTodayAmaliyahLog(
        userId,
        'dzikir',
        { counts, updatedAt: new Date().toISOString() },
        { count: totalCount }
      ).then(res => {
        if (!res.ok && res.error) {
          setSyncError(res.error);
        } else {
          setSyncError(null);
        }
      });
    }, 550);

    return () => {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
    };
  }, [counts, isGuest, userId, onPersistedCountsChange]);

  // Flush pending cloud sync if user switches sub-tab before debounce finishes
  useEffect(() => {
    return () => {
      if (!isGuest && userId && pendingCloudSyncCountsRef.current) {
        const toFlush = pendingCloudSyncCountsRef.current;
        pendingCloudSyncCountsRef.current = null;
        const totalCount = Object.values(toFlush).reduce((acc, val) => acc + (val || 0), 0);
        void saveTodayAmaliyahLog(
          userId,
          'dzikir',
          { counts: toFlush, updatedAt: new Date().toISOString() },
          { count: totalCount }
        );
      }
    };
  }, [isGuest, userId]);

  const effectiveCounts: Record<string, number> = isGuest ? {} : counts;

  const filteredDzikir = DZIKIR_ITEMS.filter(
    item => item.timeMode === 'both' || item.timeMode === timeMode
  );

  const safeIndex = Math.min(activeIndex, Math.max(0, filteredDzikir.length - 1));
  const currentDzikir = filteredDzikir[safeIndex];
  const countKey = `${timeMode}_${currentDzikir.id}`;
  const currentCount = effectiveCounts[countKey] || 0;
  const isCompleted = currentCount >= currentDzikir.targetCount;
  const progressPct = Math.min(
    100,
    Math.round((currentCount / currentDzikir.targetCount) * 100)
  );

  // Total completed dzikir items in current mode
  const completedItemsCount = filteredDzikir.filter(
    item => (effectiveCounts[`${timeMode}_${item.id}`] || 0) >= item.targetCount
  ).length;

  const handleIncrement = () => {
    if (isGuest) {
      onRequireAuth?.();
      return;
    }
    setCounts(prev => ({
      ...prev,
      [countKey]: (prev[countKey] || 0) + 1
    }));
  };

  const handleResetCurrent = () => {
    if (isGuest) {
      onRequireAuth?.();
      return;
    }
    setCounts(prev => ({
      ...prev,
      [countKey]: 0
    }));
  };

  const handleResetAllMode = () => {
    if (isGuest) {
      onRequireAuth?.();
      return;
    }
    setCounts(prev => {
      const next = { ...prev };
      for (const item of filteredDzikir) {
        next[`${timeMode}_${item.id}`] = 0;
      }
      return next;
    });
  };

  return (
    <section
      aria-label="Widget Dzikir Pagi dan Petang"
      className="rounded-3xl bg-[#0B2920] border border-[#D4AF37]/30 p-6 sm:p-7 shadow-xl space-y-6"
    >
      {/* Top Header & Time Mode Switcher (Dzikir Pagi vs Dzikir Petang) */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-[#1B4A39]">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#D4AF37] mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Amaliyah Al-Ma&apos;tsurat &amp; Al-Adzkar</span>
            <span aria-hidden="true">·</span>
            <span>
              {completedItemsCount}/{filteredDzikir.length} Dzikir Selesai
            </span>
            {isLoadingCloud && (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" aria-label="Memuat dzikir" />
            )}
          </div>
          {syncError && (
            <div className="mb-2 rounded-xl bg-rose-950/50 border border-rose-500/40 px-3 py-1.5 text-[11px] text-rose-100 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>{syncError}</span>
            </div>
          )}
          <h2 className="text-xl sm:text-2xl font-bold text-[#F7F4EB]">
            Widget Dzikir Pagi &amp; Petang
          </h2>
          <p className="text-xs sm:text-sm text-[#B7C4BC] mt-0.5">
            Ketuk tombol hitung tasbih di bawah untuk menghitung bacaan dzikir pilihan secara berurutan.
          </p>
        </div>

        {/* Mode Switcher: Dzikir Pagi / Dzikir Petang */}
        <div className="flex items-center gap-2 self-start md:self-center">
          <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#061A14] border border-[#1B4A39]">
            <button
              type="button"
              onClick={() => {
                setTimeMode('pagi');
                setActiveIndex(0);
              }}
              className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                timeMode === 'pagi'
                  ? 'bg-[#D4AF37] text-[#061A14] shadow-sm'
                  : 'text-[#B7C4BC] hover:text-[#F7F4EB]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Dzikir Pagi</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTimeMode('petang');
                setActiveIndex(0);
              }}
              className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                timeMode === 'petang'
                  ? 'bg-[#D4AF37] text-[#061A14] shadow-sm'
                  : 'text-[#B7C4BC] hover:text-[#F7F4EB]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Dzikir Petang</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleResetAllMode}
            title="Ulangi seluruh hitungan dzikir pada waktu ini"
            className="min-h-[42px] px-3 py-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37]/50 text-xs font-medium text-[#B7C4BC] hover:text-[#F7F4EB] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span className="hidden sm:inline">Reset Semua</span>
          </button>
        </div>
      </div>

      {/* Stepper Indikator Angka Berurutan (1 — 2 — ... — 7) & Baris Informasi Aktif */}
      <div className="space-y-3">
        <nav
          aria-label="Navigasi urutan bacaan dzikir"
          className="w-full flex items-center justify-between px-0.5 py-1"
        >
          {filteredDzikir.map((item, idx) => {
            const itemCount = effectiveCounts[`${timeMode}_${item.id}`] || 0;
            const itemDone = itemCount >= item.targetCount;
            const isCurrent = idx === safeIndex;
            const isLast = idx === filteredDzikir.length - 1;

            return (
              <React.Fragment key={item.id}>
                <button
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-current={isCurrent ? 'step' : undefined}
                  aria-label={`Bacaan ${idx + 1}: ${item.title} (${itemCount}/${item.targetCount}x)${
                    itemDone ? ', selesai' : ''
                  }`}
                  title={`${idx + 1}. ${item.title} (${itemCount}/${item.targetCount}x)`}
                  className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full shrink-0 flex items-center justify-center font-mono-tabular text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                    isCurrent
                      ? 'bg-[#D4AF37] text-[#061A14] border-2 border-[#FFE57F] shadow-[0_0_0_3px_rgba(212,175,55,0.22)] scale-105'
                      : itemDone
                      ? 'bg-emerald-500/25 border border-emerald-400 text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.28)] hover:bg-emerald-500/35'
                      : 'bg-[#071D16] border border-[#1B4A39] text-[#8DA398] hover:border-[#D4AF37]/45 hover:text-[#EAE3D2]'
                  }`}
                >
                  {!isCurrent && itemDone ? (
                    <Check className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
                  ) : (
                    <span>{idx + 1}</span>
                  )}
                </button>

                {!isLast && (
                  <div
                    aria-hidden="true"
                    className={`flex-1 h-[2px] mx-1 sm:mx-1.5 rounded-full transition-colors ${
                      itemDone
                        ? 'bg-emerald-400/55'
                        : idx < safeIndex
                        ? 'bg-[#D4AF37]/45'
                        : 'bg-[#1B4A39]'
                    }`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </nav>

        {/* Baris Informasi Bacaan Aktif */}
        <div
          aria-live="polite"
          className={`rounded-xl px-3.5 py-2.5 border flex items-center justify-between gap-2.5 transition-colors ${
            isCompleted
              ? 'bg-emerald-950/45 border-emerald-400/40'
              : 'bg-[#082018] border-[#D4AF37]/35'
          }`}
        >
          <div className="min-w-0 flex-1 text-xs sm:text-sm font-semibold text-[#F7F4EB] leading-snug">
            <span className="font-mono-tabular text-[#D4AF37] font-bold">
              {safeIndex + 1}.
            </span>{' '}
            <span>{currentDzikir.title}</span>{' '}
            <span
              className={`font-mono-tabular text-xs font-bold whitespace-nowrap ${
                isCompleted ? 'text-emerald-300' : 'text-[#FFE57F]'
              }`}
            >
              ({currentCount}/{currentDzikir.targetCount}x)
            </span>
          </div>
          {isCompleted && (
            <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300">
              <Check className="w-3.5 h-3.5 stroke-[2.75]" />
              <span>Selesai</span>
            </span>
          )}
        </div>
      </div>

      {/* Main Dzikir Content & Interactive Counter Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Dzikir Arabic, Latin & Translation (8 cols on desktop) */}
        <div className="lg:col-span-8 rounded-2xl bg-[#10362A]/90 border border-[#1B4A39] p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#1B4A39]">
              <div>
                <span className="text-xs font-medium text-[#D4AF37]">
                  Bacaan ke-{safeIndex + 1} dari {filteredDzikir.length} · Target{' '}
                  {currentDzikir.targetCount}x
                </span>
                <h3 className="text-lg font-bold text-[#F7F4EB] mt-0.5">
                  {currentDzikir.title}
                </h3>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setActiveIndex(prev =>
                      prev > 0 ? prev - 1 : filteredDzikir.length - 1
                    )
                  }
                  aria-label="Dzikir Sebelumnya"
                  className="min-h-[38px] min-w-[38px] p-2 rounded-xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37] text-[#D4AF37] flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveIndex(prev =>
                      prev < filteredDzikir.length - 1 ? prev + 1 : 0
                    )
                  }
                  aria-label="Dzikir Berikutnya"
                  className="min-h-[38px] min-w-[38px] p-2 rounded-xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37] text-[#D4AF37] flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Arabic Text */}
            <p
              dir="rtl"
              lang="ar"
              className="font-arabic text-2xl sm:text-3xl text-[#F7F4EB] text-right leading-[2.25] select-text py-1"
            >
              {currentDzikir.arabic}
            </p>

            {/* Latin */}
            <p className="text-xs sm:text-sm text-[#D4AF37] italic leading-relaxed">
              {currentDzikir.latin}
            </p>

            {/* Translation */}
            <p className="text-xs sm:text-sm text-[#EAE3D2] leading-relaxed">
              Artinya: &ldquo;{currentDzikir.translation}&rdquo;
            </p>
          </div>

          <div className="pt-3 border-t border-[#1B4A39] text-xs text-[#B7C4BC]">
            <span>Keutamaan &amp; Rujukan: {currentDzikir.virtue}</span>
          </div>
        </div>

        {/* Right: Simple Interactive Tasbih Counter Card (4 cols on desktop) */}
        <div className="lg:col-span-4 rounded-2xl bg-gradient-to-b from-[#134232] to-[#082018] border border-[#D4AF37]/40 p-5 sm:p-6 flex flex-col items-center justify-between text-center shadow-lg">
          <div className="w-full flex items-center justify-between text-xs text-[#B7C4BC]">
            <span>Penghitung Dzikir</span>
            <button
              type="button"
              onClick={handleResetCurrent}
              disabled={currentCount === 0}
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37] text-[#EAE3D2] disabled:opacity-40 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3 text-[#D4AF37]" />
              <span>Ulangi (0)</span>
            </button>
          </div>

          {/* Digital Counter Display & Progress Bar */}
          <div className="my-5 w-full space-y-3">
            <div className="inline-flex flex-col items-center justify-center w-32 h-32 rounded-full bg-[#061A14]/80 border-2 border-[#D4AF37] shadow-inner">
              <span className="text-4xl font-bold font-mono-tabular text-[#D4AF37]">
                {currentCount}
              </span>
              <span className="text-xs font-mono-tabular text-[#B7C4BC] mt-1">
                dari {currentDzikir.targetCount}x
              </span>
            </div>

            {/* Linear Progress Bar */}
            <div className="w-full max-w-[220px] mx-auto">
              <div className="h-2 rounded-full bg-[#061A14] overflow-hidden border border-[#1B4A39]">
                <div
                  className="h-full bg-[#D4AF37] transition-all duration-150"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="text-xs text-[#EAE3D2] mt-1.5 font-medium">
                {isCompleted ? (
                  <span className="text-[#D4AF37] inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Target Tercapai ({currentDzikir.targetCount}x)</span>
                  </span>
                ) : (
                  <span>
                    Kurang{' '}
                    <strong className="font-mono-tabular text-[#D4AF37]">
                      {Math.max(0, currentDzikir.targetCount - currentCount)}x
                    </strong>{' '}
                    bacaan lagi
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Primary Tap Counter Button + Next Dzikir Shortcut */}
          <div className="w-full space-y-2.5">
            <button
              type="button"
              onClick={handleIncrement}
              className="w-full min-h-[54px] px-5 py-3.5 rounded-2xl bg-[#D4AF37] hover:bg-[#E5C76B] active:scale-[0.97] text-[#061A14] font-bold text-sm sm:text-base shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <span>+ Tambah Hitungan Dzikir</span>
            </button>

            {isCompleted && safeIndex < filteredDzikir.length - 1 && (
              <button
                type="button"
                onClick={() => setActiveIndex(safeIndex + 1)}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#10362A] border border-[#D4AF37]/50 hover:border-[#D4AF37] text-xs font-semibold text-[#D4AF37] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <span>Lanjut ke Dzikir Berikutnya</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
