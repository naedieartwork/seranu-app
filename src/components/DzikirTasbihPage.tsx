import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Fingerprint,
  ListChecks,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Vibrate,
  VolumeX
} from 'lucide-react';
import { DzikirTimeMode, DzikirWidget } from './DzikirWidget';
import {
  PersonalDzikirDraft,
  PersonalDzikirItem,
  PersonalDzikirModal
} from './PersonalDzikirModal';
import { getTodayIsoDate } from '../services/supabaseData';

interface DzikirTasbihPageProps {
  userId?: string;
  isGuest?: boolean;
  onRequireAuth?: () => void;
}

type DzikirSubTab = 'dzikir' | 'personal' | 'tasbih';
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

const PERSONAL_DZIKIR_TEMPLATES: PersonalDzikirDraft[] = [
  {
    title: 'Shalawat Jibril',
    arabic: 'صَلَّى اللّٰهُ عَلَى مُحَمَّدٍ',
    latin: 'Shallallâhu ‘alâ Muhammad',
    meaning: 'Semoga Allah melimpahkan rahmat kepada Nabi Muhammad.',
    target: 100
  },
  {
    title: 'Hasbunallah',
    arabic: 'حَسْبُنَا اللّٰهُ وَنِعْمَ الْوَكِيْلُ',
    latin: 'Hasbunallâhu wa ni‘mal wakîl',
    meaning: 'Cukuplah Allah menjadi penolong kami dan sebaik-baik pelindung.',
    target: 33
  },
  {
    title: 'Subhanallah wa Bihamdihi',
    arabic: 'سُبْحَانَ اللّٰهِ وَبِحَمْدِهِ',
    latin: 'Subhânallâhi wa bihamdihî',
    meaning: 'Maha Suci Allah dan segala puji bagi-Nya.',
    target: 100
  }
];

const TARGET_OPTIONS: { value: TasbihTarget; label: string }[] = [
  { value: 33, label: '33x' },
  { value: 99, label: '99x' },
  { value: 100, label: '100x' },
  { value: 0, label: 'Bebas' }
];

const TASBIH_STORAGE_KEY = 'seranu_tasbih_digital_v1';
const PERSONAL_ITEMS_KEY_PREFIX = 'seranu_personal_dzikir_items_v1_';
const PERSONAL_COUNTS_KEY_PREFIX = 'seranu_personal_dzikir_counts_v1_';

interface StoredTasbihState {
  date: string;
  count: number;
  totalCycles: number;
  target: TasbihTarget;
  presetId: string;
  hapticEnabled: boolean;
}

interface StoredPersonalCounts {
  date: string;
  counts: Record<string, number>;
}

function getPersonalScopeKey(userId?: string): string {
  return userId && userId.trim() ? userId.trim() : 'local';
}

function loadPersonalDzikirItems(scopeKey: string): PersonalDzikirItem[] {
  try {
    const raw = localStorage.getItem(`${PERSONAL_ITEMS_KEY_PREFIX}${scopeKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is PersonalDzikirItem =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          typeof item.target === 'number' &&
          item.target >= 1
      )
      .map(item => ({
        id: item.id,
        title: item.title,
        arabic: typeof item.arabic === 'string' ? item.arabic : '',
        latin: typeof item.latin === 'string' ? item.latin : '',
        meaning: typeof item.meaning === 'string' ? item.meaning : '',
        target: Math.max(1, Math.min(10000, Math.round(item.target))),
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString()
      }));
  } catch {
    return [];
  }
}

function loadTodayPersonalCounts(scopeKey: string): Record<string, number> {
  const today = getTodayIsoDate();
  try {
    const raw = localStorage.getItem(`${PERSONAL_COUNTS_KEY_PREFIX}${scopeKey}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<StoredPersonalCounts>;
    if (parsed.date !== today || !parsed.counts || typeof parsed.counts !== 'object') {
      return {};
    }
    const clean: Record<string, number> = {};
    Object.entries(parsed.counts).forEach(([key, val]) => {
      if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
        clean[key] = Math.floor(val);
      }
    });
    return clean;
  } catch {
    return {};
  }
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
  const scopeKey = getPersonalScopeKey(userId);

  const [activeSubTab, setActiveSubTab] = useState<DzikirSubTab>('dzikir');
  const [dzikirTimeMode, setDzikirTimeMode] = useState<DzikirTimeMode>(() => {
    const hour = new Date().getHours();
    return hour >= 3 && hour < 15 ? 'pagi' : 'petang';
  });
  const [dzikirActiveIndex, setDzikirActiveIndex] = useState<number>(0);
  const [persistedDzikirCounts, setPersistedDzikirCounts] =
    useState<Record<string, number> | null>(null);

  // Personal Dzikir List & Daily Counts
  const [personalItems, setPersonalItems] = useState<PersonalDzikirItem[]>(() =>
    loadPersonalDzikirItems(scopeKey)
  );
  const [personalCounts, setPersonalCounts] = useState<Record<string, number>>(() =>
    loadTodayPersonalCounts(scopeKey)
  );
  const [isPersonalModalOpen, setIsPersonalModalOpen] = useState<boolean>(false);
  const [editingPersonalItem, setEditingPersonalItem] = useState<PersonalDzikirItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isConfirmingResetPersonalAll, setIsConfirmingResetPersonalAll] = useState<boolean>(false);
  const [personalMilestoneNotice, setPersonalMilestoneNotice] = useState<string | null>(null);

  // Tasbih Digital State
  const initial = loadTodayTasbihState();
  const [count, setCount] = useState<number>(initial.count);
  const [totalCycles, setTotalCycles] = useState<number>(initial.totalCycles);
  const [target, setTarget] = useState<TasbihTarget>(initial.target);
  const [presetId, setPresetId] = useState<string>(initial.presetId);
  const [activePersonalTasbihId, setActivePersonalTasbihId] = useState<string | null>(null);
  const [hapticEnabled, setHapticEnabled] = useState<boolean>(initial.hapticEnabled);
  const [isConfirmingReset, setIsConfirmingReset] = useState<boolean>(false);
  const [milestoneNotice, setMilestoneNotice] = useState<string | null>(null);
  const [isTapPulse, setIsTapPulse] = useState<boolean>(false);

  const milestoneTimerRef = useRef<number | null>(null);
  const personalNoticeTimerRef = useRef<number | null>(null);
  const tapTimerRef = useRef<number | null>(null);

  // Reload personal list when account scope changes
  useEffect(() => {
    setPersonalItems(loadPersonalDzikirItems(scopeKey));
    setPersonalCounts(loadTodayPersonalCounts(scopeKey));
    setActivePersonalTasbihId(null);
  }, [scopeKey]);

  // Persist personal items
  useEffect(() => {
    try {
      localStorage.setItem(
        `${PERSONAL_ITEMS_KEY_PREFIX}${scopeKey}`,
        JSON.stringify(personalItems)
      );
    } catch {
      // Ignore storage errors
    }
  }, [personalItems, scopeKey]);

  // Persist today's personal counts
  useEffect(() => {
    try {
      const payload: StoredPersonalCounts = {
        date: getTodayIsoDate(),
        counts: personalCounts
      };
      localStorage.setItem(
        `${PERSONAL_COUNTS_KEY_PREFIX}${scopeKey}`,
        JSON.stringify(payload)
      );
    } catch {
      // Ignore storage errors
    }
  }, [personalCounts, scopeKey]);

  // Persist Tasbih Digital preset state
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
      if (personalNoticeTimerRef.current !== null) {
        window.clearTimeout(personalNoticeTimerRef.current);
      }
      if (tapTimerRef.current !== null) {
        window.clearTimeout(tapTimerRef.current);
      }
    };
  }, []);

  const activePersonalTasbihItem = useMemo(
    () =>
      activePersonalTasbihId
        ? personalItems.find(item => item.id === activePersonalTasbihId) || null
        : null,
    [activePersonalTasbihId, personalItems]
  );

  // If the selected personal item was deleted, fall back cleanly to built-in preset
  useEffect(() => {
    if (activePersonalTasbihId && !activePersonalTasbihItem) {
      setActivePersonalTasbihId(null);
    }
  }, [activePersonalTasbihId, activePersonalTasbihItem]);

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

  const showPersonalMilestone = (message: string) => {
    setPersonalMilestoneNotice(message);
    if (personalNoticeTimerRef.current !== null) {
      window.clearTimeout(personalNoticeTimerRef.current);
    }
    personalNoticeTimerRef.current = window.setTimeout(() => {
      setPersonalMilestoneNotice(null);
    }, 3400);
  };

  const showTasbihMilestone = (message: string) => {
    setMilestoneNotice(message);
    if (milestoneTimerRef.current !== null) {
      window.clearTimeout(milestoneTimerRef.current);
    }
    milestoneTimerRef.current = window.setTimeout(() => {
      setMilestoneNotice(null);
    }, 3600);
  };

  // --- Personal Dzikir CRUD & Counting Handlers ---

  const handleOpenAddPersonal = () => {
    setEditingPersonalItem(null);
    setIsPersonalModalOpen(true);
  };

  const handleOpenEditPersonal = (item: PersonalDzikirItem) => {
    setEditingPersonalItem(item);
    setConfirmDeleteId(null);
    setIsPersonalModalOpen(true);
  };

  const handleSavePersonalItem = (draft: PersonalDzikirDraft) => {
    if (editingPersonalItem) {
      setPersonalItems(prev =>
        prev.map(item =>
          item.id === editingPersonalItem.id
            ? {
                ...item,
                title: draft.title,
                arabic: draft.arabic,
                latin: draft.latin,
                meaning: draft.meaning,
                target: draft.target
              }
            : item
        )
      );
      showPersonalMilestone(`Dzikir "${draft.title}" berhasil diperbarui (target ${draft.target}x).`);
    } else {
      const newItem: PersonalDzikirItem = {
        id: `pd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        title: draft.title,
        arabic: draft.arabic,
        latin: draft.latin,
        meaning: draft.meaning,
        target: draft.target,
        createdAt: new Date().toISOString()
      };
      setPersonalItems(prev => [...prev, newItem]);
      if (activeSubTab === 'tasbih') {
        setActivePersonalTasbihId(newItem.id);
        setMilestoneNotice(null);
      } else {
        showPersonalMilestone(`Dzikir "${draft.title}" ditambahkan dengan target ${draft.target}x.`);
      }
    }
    setIsPersonalModalOpen(false);
    setEditingPersonalItem(null);
  };

  const handleAddTemplate = (template: PersonalDzikirDraft) => {
    const newItem: PersonalDzikirItem = {
      id: `pd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ...template,
      createdAt: new Date().toISOString()
    };
    setPersonalItems(prev => [...prev, newItem]);
    triggerVibrate(16);
    showPersonalMilestone(`"${template.title}" ditambahkan ke daftar dzikir personal.`);
  };

  const handleDeletePersonalItem = (id: string) => {
    setPersonalItems(prev => prev.filter(item => item.id !== id));
    setPersonalCounts(prev => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (activePersonalTasbihId === id) {
      setActivePersonalTasbihId(null);
    }
    setConfirmDeleteId(null);
    triggerVibrate(18);
  };

  const handleMovePersonalItem = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= personalItems.length) return;
    setPersonalItems(prev => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, moved);
      return copy;
    });
  };

  const handleIncrementPersonalItem = (item: PersonalDzikirItem) => {
    setConfirmDeleteId(null);
    setIsConfirmingResetPersonalAll(false);
    const currentVal = personalCounts[item.id] ?? 0;
    const nextVal = currentVal + 1;
    setPersonalCounts(prev => ({
      ...prev,
      [item.id]: nextVal
    }));

    if (nextVal === item.target) {
      triggerVibrate([45, 55, 95]);
      showPersonalMilestone(`Alhamdulillah, target "${item.title}" (${item.target}x) telah tercapai.`);
    } else if (nextVal > item.target && nextVal % item.target === 0) {
      const cycles = Math.floor(nextVal / item.target);
      triggerVibrate([45, 55, 95]);
      showPersonalMilestone(`"${item.title}" mencapai putaran ke-${cycles} (${nextVal}x).`);
    } else {
      triggerVibrate(14);
    }
  };

  const handleResetSinglePersonalCount = (id: string) => {
    setPersonalCounts(prev => ({
      ...prev,
      [id]: 0
    }));
    triggerVibrate(18);
  };

  const handleResetAllPersonalCounts = () => {
    setPersonalCounts({});
    setIsConfirmingResetPersonalAll(false);
    setPersonalMilestoneNotice(null);
    triggerVibrate(20);
  };

  const handleOpenPersonalInTasbih = (item: PersonalDzikirItem) => {
    setActivePersonalTasbihId(item.id);
    setIsConfirmingReset(false);
    setMilestoneNotice(null);
    setActiveSubTab('tasbih');
  };

  // Personal summary metrics
  const personalSummary = useMemo(() => {
    const totalItems = personalItems.length;
    let completedItems = 0;
    let totalTapsToday = 0;

    personalItems.forEach(item => {
      const c = personalCounts[item.id] ?? 0;
      totalTapsToday += c;
      if (c >= item.target) {
        completedItems += 1;
      }
    });

    return { totalItems, completedItems, totalTapsToday };
  }, [personalItems, personalCounts]);

  // --- Tasbih Digital Active Values (Preset vs Personal Item) ---

  const effectiveTasbihCount = activePersonalTasbihItem
    ? personalCounts[activePersonalTasbihItem.id] ?? 0
    : count;

  const effectiveTasbihTarget = activePersonalTasbihItem
    ? activePersonalTasbihItem.target
    : target;

  const effectiveTasbihCycles = activePersonalTasbihItem
    ? Math.floor(effectiveTasbihCount / activePersonalTasbihItem.target)
    : totalCycles;

  const handleTapTasbih = () => {
    setIsConfirmingReset(false);
    setIsTapPulse(true);
    if (tapTimerRef.current !== null) {
      window.clearTimeout(tapTimerRef.current);
    }
    tapTimerRef.current = window.setTimeout(() => setIsTapPulse(false), 140);

    if (activePersonalTasbihItem) {
      const nextVal = effectiveTasbihCount + 1;
      setPersonalCounts(prev => ({
        ...prev,
        [activePersonalTasbihItem.id]: nextVal
      }));

      if (nextVal % activePersonalTasbihItem.target === 0) {
        const completedCycleNumber = Math.floor(nextVal / activePersonalTasbihItem.target);
        triggerVibrate([45, 55, 95]);
        showTasbihMilestone(
          `Alhamdulillah, target "${activePersonalTasbihItem.title}" ${activePersonalTasbihItem.target}x tercapai (Putaran ke-${completedCycleNumber}).`
        );
      } else {
        triggerVibrate(14);
      }
      return;
    }

    const nextCount = count + 1;
    setCount(nextCount);

    if (target > 0 && nextCount % target === 0) {
      const completedCycleNumber = Math.floor(nextCount / target);
      setTotalCycles(completedCycleNumber);
      triggerVibrate([45, 55, 95]);
      showTasbihMilestone(
        `Alhamdulillah, target ${target}x tercapai (Putaran ke-${completedCycleNumber}).`
      );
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
    if (activePersonalTasbihItem) {
      setPersonalCounts(prev => ({
        ...prev,
        [activePersonalTasbihItem.id]: 0
      }));
    } else {
      setCount(0);
      setTotalCycles(0);
    }
    setMilestoneNotice(null);
    setIsConfirmingReset(false);
    triggerVibrate(20);
  };

  const currentCycleCount =
    effectiveTasbihTarget > 0
      ? effectiveTasbihCount > 0 && effectiveTasbihCount % effectiveTasbihTarget === 0
        ? effectiveTasbihTarget
        : effectiveTasbihCount % effectiveTasbihTarget
      : effectiveTasbihCount;

  const progressRatio =
    effectiveTasbihTarget > 0 ? Math.min(1, currentCycleCount / effectiveTasbihTarget) : 0;
  const ringRadius = 74;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - progressRatio);

  return (
    <div className="space-y-5 pb-8">
      {/* Pemilih Sub-Tab Utama: Pagi & Petang · Dzikir Personal · Tasbih Digital */}
      <div
        role="tablist"
        aria-label="Pilihan Fitur Dzikir dan Tasbih"
        className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-[#0B2920] border border-[#1B4A39] shadow-inner"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'dzikir'}
          onClick={() => setActiveSubTab('dzikir')}
          className={`min-h-[44px] px-2 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
            activeSubTab === 'dzikir'
              ? 'bg-gradient-to-r from-[#DFBE58] via-[#D4AF37] to-[#C29B2B] text-[#061A14] font-extrabold border border-[#F5E1A4]/60 shadow-md'
              : 'bg-transparent text-[#B7C4BC] hover:text-[#F7F4EB] hover:bg-[#10362A]/60 font-semibold border border-transparent'
          }`}
        >
          <Sparkles
            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
              activeSubTab === 'dzikir' ? 'text-[#061A14]' : 'text-[#D4AF37]/80'
            }`}
          />
          <span className="truncate">Pagi &amp; Petang</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'personal'}
          onClick={() => setActiveSubTab('personal')}
          className={`min-h-[44px] px-2 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
            activeSubTab === 'personal'
              ? 'bg-gradient-to-r from-[#DFBE58] via-[#D4AF37] to-[#C29B2B] text-[#061A14] font-extrabold border border-[#F5E1A4]/60 shadow-md'
              : 'bg-transparent text-[#B7C4BC] hover:text-[#F7F4EB] hover:bg-[#10362A]/60 font-semibold border border-transparent'
          }`}
        >
          <ListChecks
            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
              activeSubTab === 'personal' ? 'text-[#061A14]' : 'text-[#D4AF37]/80'
            }`}
          />
          <span className="truncate">Dzikir Personal</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'tasbih'}
          onClick={() => setActiveSubTab('tasbih')}
          className={`min-h-[44px] px-2 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
            activeSubTab === 'tasbih'
              ? 'bg-gradient-to-r from-[#DFBE58] via-[#D4AF37] to-[#C29B2B] text-[#061A14] font-extrabold border border-[#F5E1A4]/60 shadow-md'
              : 'bg-transparent text-[#B7C4BC] hover:text-[#F7F4EB] hover:bg-[#10362A]/60 font-semibold border border-transparent'
          }`}
        >
          <Fingerprint
            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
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

      {/* SUB-TAB 2: DAFTAR DZIKIR PERSONAL */}
      {activeSubTab === 'personal' && (
        <section
          role="tabpanel"
          aria-label="Daftar Dzikir Personal"
          className="rounded-3xl bg-gradient-to-b from-[#0E3327] via-[#0B2920] to-[#082018] border border-[#D4AF37]/35 p-5 sm:p-6 shadow-xl space-y-5"
        >
          {/* Header Dzikir Personal */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[#144434] border border-[#D4AF37]/40 text-[#D4AF37] flex items-center justify-center shrink-0">
                <BookmarkPlus className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  Wirid Pilihan Pribadi
                </p>
                <h2 className="text-base sm:text-lg font-extrabold text-[#F7F4EB] leading-snug">
                  Dzikir Personal
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={handleOpenAddPersonal}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#DFBE58] via-[#D4AF37] to-[#C29B2B] hover:brightness-105 text-[#061A14] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all shadow-md shrink-0 whitespace-nowrap"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Tambah Dzikir</span>
            </button>
          </div>

          {/* Ringkasan Progres Harian (tampil jika sudah ada daftar dzikir) */}
          {personalItems.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#071F18] border border-[#1B4A39] px-4 py-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#B7C4BC]">
                <span className="font-mono-tabular font-bold text-[#FFE57F]">
                  {personalSummary.completedItems}/{personalSummary.totalItems} selesai
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {personalSummary.totalTapsToday} hitungan hari ini
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setHapticEnabled(prev => !prev)}
                  aria-pressed={hapticEnabled}
                  className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    hapticEnabled
                      ? 'bg-[#154636] border-[#D4AF37]/45 text-[#FFE57F]'
                      : 'bg-[#0B2920] border-[#1B4A39] text-[#B7C4BC]'
                  }`}
                >
                  {hapticEnabled ? (
                    <Vibrate className="w-3.5 h-3.5 text-[#D4AF37]" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" />
                  )}
                  <span>{hapticEnabled ? 'Getar' : 'Senyap'}</span>
                </button>

                {personalSummary.totalTapsToday > 0 &&
                  (isConfirmingResetPersonalAll ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsConfirmingResetPersonalAll(false)}
                        className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[#0B2920] border border-[#1B4A39] text-[11px] font-semibold text-[#EAE3D2] cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={handleResetAllPersonalCounts}
                        className="min-h-[34px] px-2.5 py-1 rounded-xl bg-rose-500/20 border border-rose-400/50 text-[11px] font-bold text-rose-200 cursor-pointer"
                      >
                        Reset Semua
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsConfirmingResetPersonalAll(true)}
                      className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37]/45 text-[11px] font-semibold text-[#EAE3D2] inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <RotateCcw className="w-3 h-3 text-[#D4AF37]" />
                      <span>Reset Hari Ini</span>
                    </button>
                  ))}
              </div>
            </div>
          )}

          {/* Notifikasi Capaian / Status Dzikir Personal */}
          {personalMilestoneNotice && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl bg-emerald-500/15 border border-[#D4AF37]/60 px-4 py-2.5 flex items-center gap-2 text-xs font-semibold text-[#FFE57F]"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>{personalMilestoneNotice}</span>
            </div>
          )}

          {/* Daftar Butir Dzikir Personal atau Empty State */}
          {personalItems.length === 0 ? (
            <div className="rounded-2xl bg-[#071F18]/90 border border-[#1B4A39] p-6 text-center space-y-5">
              <div className="space-y-1.5 max-w-md mx-auto">
                <h3 className="text-sm sm:text-base font-bold text-[#F7F4EB]">
                  Belum Ada Daftar Dzikir Personal
                </h3>
                <p className="text-xs text-[#B7C4BC] leading-relaxed">
                  Susun rangkaian wirid harian Anda sendiri lengkap dengan teks bacaan Arab maupun Latin serta target hitungan khusus untuk tiap butirnya.
                </p>
              </div>

              <div>
                <button
                  type="button"
                  onClick={handleOpenAddPersonal}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C76B] text-[#061A14] text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors shadow-md"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Buat Dzikir Pertama</span>
                </button>
              </div>

              {/* Saran Cepat 1-Ketuk */}
              <div className="pt-4 border-t border-[#1B4A39]/80 space-y-2.5 text-left">
                <p className="text-[11px] font-semibold text-[#D4AF37] text-center">
                  Atau tambahkan dari contoh wirid berikut:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {PERSONAL_DZIKIR_TEMPLATES.map(template => (
                    <button
                      key={template.title}
                      type="button"
                      onClick={() => handleAddTemplate(template)}
                      className="rounded-xl bg-[#0B2920] hover:bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37]/50 p-3 text-left flex flex-col justify-between gap-2 cursor-pointer transition-all"
                    >
                      <div>
                        <p className="text-xs font-bold text-[#F7F4EB]">{template.title}</p>
                        <p
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-base text-[#FFE57F] mt-1 leading-relaxed"
                        >
                          {template.arabic}
                        </p>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#B7C4BC] pt-1 border-t border-[#1B4A39]/60">
                        <span className="font-mono-tabular font-semibold text-[#D4AF37]">
                          Target {template.target}x
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#EAE3D2] font-semibold">
                          <Plus className="w-3 h-3 text-[#D4AF37]" />
                          Tambah
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {personalItems.map((item, idx) => {
                const currentCount = personalCounts[item.id] ?? 0;
                const isDone = currentCount >= item.target;
                const pct = Math.min(100, Math.round((currentCount / item.target) * 100));
                const isConfirmingDelete = confirmDeleteId === item.id;

                return (
                  <article
                    key={item.id}
                    className={`rounded-2xl border p-4 sm:p-5 transition-colors space-y-3.5 ${
                      isDone
                        ? 'bg-[#0C2F24] border-[#D4AF37]/55'
                        : 'bg-[#071F18] border-[#1B4A39] hover:border-[#D4AF37]/35'
                    }`}
                  >
                    {/* Top Row: Title, Target Metadata & Reorder/Edit/Delete Actions */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm sm:text-base font-bold text-[#F7F4EB] truncate">
                            {item.title}
                          </h3>
                          {isDone && (
                            <CheckCircle2
                              className="w-4 h-4 text-emerald-300 shrink-0"
                              aria-label="Target tercapai"
                            />
                          )}
                        </div>
                        <p className="text-[11px] text-[#B7C4BC] font-mono-tabular">
                          Target {item.target}x · {pct}% tercapai
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {personalItems.length > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleMovePersonalItem(idx, -1)}
                              disabled={idx === 0}
                              aria-label={`Pindahkan ${item.title} ke atas`}
                              title="Geser ke atas"
                              className="min-h-[36px] min-w-[32px] rounded-lg bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37]/45 disabled:opacity-30 text-[#B7C4BC] hover:text-[#F7F4EB] flex items-center justify-center cursor-pointer transition-colors"
                            >
                              <ChevronUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMovePersonalItem(idx, 1)}
                              disabled={idx === personalItems.length - 1}
                              aria-label={`Pindahkan ${item.title} ke bawah`}
                              title="Geser ke bawah"
                              className="min-h-[36px] min-w-[32px] rounded-lg bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37]/45 disabled:opacity-30 text-[#B7C4BC] hover:text-[#F7F4EB] flex items-center justify-center cursor-pointer transition-colors"
                            >
                              <ChevronDown className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => handleOpenEditPersonal(item)}
                          aria-label={`Ubah ${item.title}`}
                          title="Ubah bacaan & target"
                          className="min-h-[36px] min-w-[36px] rounded-lg bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37]/50 text-[#D4AF37] flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDeleteId(prev => (prev === item.id ? null : item.id))
                          }
                          aria-label={`Hapus ${item.title}`}
                          title="Hapus butir dzikir"
                          className="min-h-[36px] min-w-[36px] rounded-lg bg-[#0B2920] border border-[#1B4A39] hover:border-rose-400/50 text-[#B7C4BC] hover:text-rose-300 flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Inline Delete Confirmation */}
                    {isConfirmingDelete && (
                      <div className="rounded-xl bg-rose-950/45 border border-rose-400/45 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-rose-100">
                          Hapus <strong>{item.title}</strong> dari daftar dzikir personal?
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-[#0B2920] border border-[#1B4A39] text-xs font-semibold text-[#EAE3D2] cursor-pointer"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePersonalItem(item.id)}
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-rose-600/90 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer"
                          >
                            Ya, Hapus
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Teks Dzikir (Arab, Latin & Arti) */}
                    <div className="space-y-1.5">
                      {item.arabic && (
                        <p
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-xl sm:text-2xl text-[#FFE57F] leading-relaxed text-right"
                        >
                          {item.arabic}
                        </p>
                      )}
                      {item.latin && (
                        <p className="text-sm font-medium text-[#F7F4EB]/90 leading-relaxed">
                          {item.latin}
                        </p>
                      )}
                      {item.meaning && (
                        <p className="text-xs text-[#B7C4BC] leading-relaxed">
                          {item.meaning}
                        </p>
                      )}
                    </div>

                    {/* Progress Bar Tipis */}
                    <div className="h-1.5 w-full rounded-full bg-[#10362A] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${
                          isDone
                            ? 'bg-gradient-to-r from-emerald-400 to-[#D4AF37]'
                            : 'bg-gradient-to-r from-[#A67C1E] to-[#E5C76B]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    {/* Footer Controls: Tap +1, Open in Tasbih & Reset */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => handleIncrementPersonalItem(item)}
                        className={`flex-1 min-w-[160px] min-h-[44px] px-4 py-2 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center justify-between gap-3 cursor-pointer active:scale-[0.98] transition-all ${
                          isDone
                            ? 'bg-emerald-500/20 hover:bg-emerald-500/25 border border-emerald-400/50 text-emerald-100'
                            : 'bg-[#134233] hover:bg-[#174D3B] border border-[#D4AF37]/50 text-[#F7F4EB]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Plus className="w-4 h-4 text-[#D4AF37]" />
                          <span>{isDone ? 'Tambah Lagi' : 'Ketuk Hitung'}</span>
                        </span>
                        <span className="font-mono-tabular font-extrabold text-[#FFE57F]">
                          {currentCount} / {item.target}x
                        </span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenPersonalInTasbih(item)}
                          title="Buka di layar Tasbih Digital"
                          className="min-h-[44px] px-3 py-2 rounded-xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37]/50 text-xs font-semibold text-[#D4AF37] inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                        >
                          <Fingerprint className="w-4 h-4 shrink-0" />
                          <span>Tasbih</span>
                        </button>

                        <button
                          type="button"
                          disabled={currentCount === 0}
                          onClick={() => handleResetSinglePersonalCount(item.id)}
                          aria-label={`Reset hitungan ${item.title}`}
                          title="Reset hitungan butir ini"
                          className="min-h-[44px] min-w-[44px] rounded-xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37]/45 disabled:opacity-35 disabled:cursor-not-allowed text-[#B7C4BC] hover:text-[#F7F4EB] flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* SUB-TAB 3: PENGHITUNG WIRID HARIAN — TASBIH DIGITAL */}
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

          {/* Pemilih Bacaan Tasbih (Preset Bawaan + Dzikir Personal) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
            {TASBIH_PRESETS.map(preset => {
              const isSelected = !activePersonalTasbihItem && preset.id === activePreset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setActivePersonalTasbihId(null);
                    setPresetId(preset.id);
                    setMilestoneNotice(null);
                    setIsConfirmingReset(false);
                  }}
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

            {personalItems.map(item => {
              const isSelected = activePersonalTasbihItem?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActivePersonalTasbihId(item.id);
                    setMilestoneNotice(null);
                    setIsConfirmingReset(false);
                  }}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all inline-flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-[#D4AF37] border-[#D4AF37] text-[#061A14] shadow-sm'
                      : 'bg-[#0D3025] border-[#D4AF37]/35 text-[#FFE57F] hover:border-[#D4AF37]'
                  }`}
                >
                  <span>{item.title}</span>
                  <span
                    className={`font-mono-tabular text-[10px] ${
                      isSelected ? 'text-[#061A14]/80' : 'text-[#D4AF37]/80'
                    }`}
                  >
                    {item.target}x
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={handleOpenAddPersonal}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-dashed border-[#D4AF37]/50 hover:border-[#D4AF37] bg-[#071F18] text-xs font-semibold text-[#D4AF37] whitespace-nowrap shrink-0 inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Dzikir Baru</span>
            </button>
          </div>

          {/* Pemilih Target Hitungan (Preset vs Target Khusus Dzikir Personal) */}
          {activePersonalTasbihItem ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#071F18] border border-[#D4AF37]/35 px-3.5 py-2.5">
              <div className="text-xs text-[#EAE3D2]">
                <span className="text-[#B7C4BC]">Dzikir Personal · Target: </span>
                <strong className="font-mono-tabular text-[#FFE57F]">
                  {activePersonalTasbihItem.target}x
                </strong>
              </div>
              <button
                type="button"
                onClick={() => handleOpenEditPersonal(activePersonalTasbihItem)}
                className="min-h-[34px] px-3 py-1 rounded-xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37]/50 text-xs font-semibold text-[#D4AF37] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Ubah Target / Teks</span>
              </button>
            </div>
          ) : (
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
          )}

          {/* Lafadz Dzikir Terpilih */}
          <div className="text-center px-3 pt-1 space-y-1">
            {activePersonalTasbihItem ? (
              <>
                {activePersonalTasbihItem.arabic && (
                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-arabic text-2xl sm:text-3xl text-[#FFE57F] leading-relaxed"
                  >
                    {activePersonalTasbihItem.arabic}
                  </p>
                )}
                {activePersonalTasbihItem.latin && (
                  <p
                    className={`${
                      activePersonalTasbihItem.arabic
                        ? 'text-xs sm:text-sm italic text-[#EAE3D2]/85'
                        : 'text-base sm:text-lg font-bold text-[#FFE57F]'
                    }`}
                  >
                    {activePersonalTasbihItem.latin}
                  </p>
                )}
                {activePersonalTasbihItem.meaning && (
                  <p className="text-[11px] text-[#B7C4BC] max-w-md mx-auto leading-relaxed">
                    {activePersonalTasbihItem.meaning}
                  </p>
                )}
              </>
            ) : (
              <>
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
              </>
            )}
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
              aria-label={`Tambah hitungan tasbih ${
                activePersonalTasbihItem ? activePersonalTasbihItem.title : activePreset.label
              }, saat ini ${effectiveTasbihCount}`}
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
                {effectiveTasbihTarget > 0 ? (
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
                  {effectiveTasbihTarget > 0 ? currentCycleCount : effectiveTasbihCount}
                </span>
                <span className="text-xs font-mono-tabular font-bold text-[#D4AF37] mt-2">
                  {effectiveTasbihTarget > 0 ? `dari ${effectiveTasbihTarget}` : 'Mode Bebas'}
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
                    {effectiveTasbihCount}x
                  </div>
                </div>
                {effectiveTasbihTarget > 0 && (
                  <div className="pl-4 border-l border-[#1B4A39]">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#B7C4BC]">
                      Putaran Selesai
                    </div>
                    <div className="text-base font-mono-tabular font-extrabold text-emerald-300">
                      {effectiveTasbihCycles}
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
                  disabled={effectiveTasbihCount === 0}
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

      {/* Modal Tambah / Ubah Dzikir Personal */}
      <PersonalDzikirModal
        isOpen={isPersonalModalOpen}
        editingItem={editingPersonalItem}
        onClose={() => {
          setIsPersonalModalOpen(false);
          setEditingPersonalItem(null);
        }}
        onSave={handleSavePersonalItem}
      />
    </div>
  );
};
