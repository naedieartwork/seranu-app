import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { SlideUpModal } from './SlideUpModal';
import {
  MapPin,
  Compass,
  Clock,
  ChevronDown,
  ChevronRight,
  Navigation,
  Check,
  Search,
  BookOpen,
  Bell,
  BellOff,
  X,
  Calendar,
  LayoutGrid,
  Users,
  Calculator,
  FileSpreadsheet,
  ClipboardCheck,
  Settings2
} from 'lucide-react';
import {
  AppSettings,
  IndonesianCity,
  PanduanArticle,
  PrayerScheduleItem,
  PrayerTimingsData,
  TabId
} from '../types/islamic';
import { INDONESIAN_CITIES } from '../data/cities';
import { fetchPublishedArticles } from '../services/supabaseData';
import { RippleButton } from './RippleButton';
import {
  buildOrderedScheduleList,
  computeActiveAndNextPrayer,
  fetchAladhanPrayerTimes,
  formatIndonesianGregorianDate,
  getFallbackHijriDate,
  getFallbackTimingsForCity
} from '../utils/islamicUtils';
import {
  PrayerKey,
  PrayerReminderSettings
} from '../utils/notificationUtils';
import { PrayingHandsIcon } from './PrayingHandsIcon';
import { MajelisPartnerSlot } from './MajelisPartnerSlot';
import { PartnerGroupCarousel } from './PartnerGroupCarousel';
import { ArticleThumbnail } from './ArticleThumbnail';
import { VoiceSearchBar } from './VoiceSearchBar';
import {
  ActiveUserSession,
  fetchUserQuickAccessPrefs,
  saveUserQuickAccessPrefs
} from '../utils/authStorage';
import {
  getDefaultQuickAccessIds,
  loadLocalQuickAccessPrefs,
  QUICK_ACCESS_MASTER_CATALOG,
  QuickAccessId,
  sanitizeQuickAccessIds,
  saveLocalQuickAccessPrefs
} from '../utils/quickAccessPrefs';
import {
  QuickAccessItemView,
  QuickAccessSettingsModal
} from './QuickAccessSettingsModal';
import { UserAvatar } from './UserAvatar';
import pesantrenHeaderImg from '../assets/images/pesantren_emerald_header_1795493584229.jpg';

const MosqueMinimalIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {/* Crescent / Finial on top of dome */}
    <path d="M12 2.5v2" />
    {/* Main Mosque Dome */}
    <path d="M6 12c0-3.5 2.7-6 6-6s6 2.5 6 6" />
    {/* Mosque Base Building */}
    <path d="M4 12h16v8H4z" />
    {/* Center Arch Doorway */}
    <path d="M10 20v-4a2 2 0 0 1 4 0v4" />
    {/* Ground Line */}
    <path d="M2 20h20" />
  </svg>
);

const TasbihSparklesIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {/* Crescent Moon */}
    <path d="M15.5 14.5A6.5 6.5 0 0 1 9.5 5a6.5 6.5 0 1 0 9.5 9.5 6.4 6.4 0 0 1-3.5 0Z" />
    {/* Sparkle Stars */}
    <path d="M17.5 3.5v3" />
    <path d="M16 5h3" />
    <path d="M20.5 8.5v2" />
    <path d="M19.5 9.5h2" />
  </svg>
);

interface BerandaTabProps {
  selectedCity: IndonesianCity;
  onSelectCity: (city: IndonesianCity) => void;
  onNavigateTab: (tab: TabId) => void;
  onOpenKalkulator: () => void;
  onOpenAmaliyahSubTab: (subTab: 'donasi' | 'laporan') => void;
  onOpenArticle: (articleId: string) => void;
  settings: AppSettings;
  reminders: PrayerReminderSettings;
  onTogglePrayerReminder: (key: PrayerKey, label: string) => void;
  onToggleAllReminders: () => void;
  hasUnreadMajelis?: boolean;
  activeUser?: ActiveUserSession | null;
  onQuickAccessPrefsUpdated?: (prefs: QuickAccessId[]) => void;
  onOpenSettings?: () => void;
  articlesSyncVersion?: number;
  majelisSyncVersion?: number;
}

export const BerandaTab: React.FC<BerandaTabProps> = ({
  selectedCity,
  onSelectCity,
  onNavigateTab,
  onOpenKalkulator,
  onOpenAmaliyahSubTab,
  onOpenArticle,
  settings,
  reminders,
  onTogglePrayerReminder,
  hasUnreadMajelis = false,
  activeUser = null,
  onQuickAccessPrefsUpdated,
  onOpenSettings,
  articlesSyncVersion = 0,
  majelisSyncVersion = 0
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [prayerData, setPrayerData] = useState<PrayerTimingsData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [now, setNow] = useState<Date>(new Date());

  const revealEase: [number, number, number, number] = [0.22, 1, 0.36, 1];
  const getScrollRevealProps = (yOffset = 24, delay = 0) =>
    shouldReduceMotion
      ? {
          initial: { opacity: 1, y: 0 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.12 as const },
          transition: { duration: 0 }
        }
      : {
          initial: { opacity: 0, y: yOffset },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.12 as const, margin: '0px 0px -20px 0px' },
          transition: { duration: 0.52, delay, ease: revealEase }
        };

  // City modal state
  const [isCityPickerOpen, setIsCityPickerOpen] = useState<boolean>(false);
  const [citySearch, setCitySearch] = useState<string>('');
  const [isLocatingGps, setIsLocatingGps] = useState<boolean>(false);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);

  // Pencarian Kajian & Artikel Pilihan di Beranda + Muat Artikel Terpublikasi dari Supabase
  const [berandaArticleSearch, setBerandaArticleSearch] = useState<string>('');
  const [featuredArticles, setFeaturedArticles] = useState<PanduanArticle[]>([]);
  const [isLoadingFeaturedArticles, setIsLoadingFeaturedArticles] = useState<boolean>(true);

  useEffect(() => {
    let mounted = true;
    const isSilent = articlesSyncVersion > 0;
    if (!isSilent) {
      setIsLoadingFeaturedArticles(true);
    }
    void fetchPublishedArticles()
      .then(res => {
        if (!mounted || res.error) return;
        setFeaturedArticles(res.articles);
      })
      .finally(() => {
        if (mounted && !isSilent) {
          setIsLoadingFeaturedArticles(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, [articlesSyncVersion]);

  // Dialog "Semua Akses Cepat" & Lembar Pengaturan Kustom Akses Cepat
  const [isAllQuickAccessModalOpen, setIsAllQuickAccessModalOpen] = useState<boolean>(false);
  const [isQuickAccessSettingsOpen, setIsQuickAccessSettingsOpen] = useState<boolean>(false);
  const [quickAccessSaveError, setQuickAccessSaveError] = useState<string | null>(null);

  const isGuestMode = Boolean(activeUser?.isGuest);
  const activeUserId = !isGuestMode && activeUser?.id ? activeUser.id : null;
  const sessionQuickAccessPrefsRef = useRef<string[] | undefined>(activeUser?.quickAccessPrefs);
  sessionQuickAccessPrefsRef.current = activeUser?.quickAccessPrefs;

  const [quickAccessIds, setQuickAccessIds] = useState<QuickAccessId[]>(() =>
    loadLocalQuickAccessPrefs(Boolean(activeUser?.isGuest))
  );

  // Guard untuk mencegah race condition / rebound dari fetch latar belakang setelah user menyimpan
  const hydratedUserIdRef = useRef<string | null>(null);
  const localSaveVersionRef = useRef<number>(0);

  const arePrefsEqual = (a: QuickAccessId[], b: QuickAccessId[]): boolean =>
    a.length === b.length && a.every((item, idx) => item === b[idx]);

  // Muat preferensi dari kolom profiles.quick_access_prefs HANYA SEKALI per akun aktif
  useEffect(() => {
    if (isGuestMode) {
      hydratedUserIdRef.current = null;
      const guestLocal = loadLocalQuickAccessPrefs(true);
      setQuickAccessIds(prev => (arePrefsEqual(prev, guestLocal) ? prev : guestLocal));
      return;
    }

    if (!activeUserId) return;
    if (hydratedUserIdRef.current === activeUserId) return;

    hydratedUserIdRef.current = activeUserId;
    const versionAtStart = localSaveVersionRef.current;

    const fromSession = sanitizeQuickAccessIds(sessionQuickAccessPrefsRef.current, false);
    if (fromSession) {
      setQuickAccessIds(prev => (arePrefsEqual(prev, fromSession) ? prev : fromSession));
      saveLocalQuickAccessPrefs(fromSession);
      return;
    }

    let mounted = true;
    void fetchUserQuickAccessPrefs(activeUserId).then(remotePrefs => {
      // Abaikan jika komponen sudah unmount atau user sudah menyimpan susunan baru
      if (!mounted || localSaveVersionRef.current !== versionAtStart || !remotePrefs) return;
      const sanitized = sanitizeQuickAccessIds(remotePrefs, false);
      if (sanitized) {
        setQuickAccessIds(prev => (arePrefsEqual(prev, sanitized) ? prev : sanitized));
        saveLocalQuickAccessPrefs(sanitized);
      }
    });

    return () => {
      mounted = false;
    };
  }, [isGuestMode, activeUserId]);

  const onQuickAccessPrefsUpdatedRef = useRef(onQuickAccessPrefsUpdated);
  onQuickAccessPrefsUpdatedRef.current = onQuickAccessPrefsUpdated;

  const handleCloseQuickAccessSettings = useCallback(() => {
    setQuickAccessSaveError(null);
    setIsQuickAccessSettingsOpen(false);
  }, []);

  // Penyimpanan terkontrol + Optimistic Update: hanya dipicu saat tombol "Simpan Susunan" diklik
  const handleSaveQuickAccessPrefs = useCallback(
    (nextIds: QuickAccessId[]) => {
      localSaveVersionRef.current += 1;
      const sanitized =
        sanitizeQuickAccessIds(nextIds, isGuestMode) || getDefaultQuickAccessIds(isGuestMode);

      // 1. Optimistic Update langsung pada state Beranda, localStorage & sesi memori
      setQuickAccessIds(sanitized);
      saveLocalQuickAccessPrefs(sanitized);
      onQuickAccessPrefsUpdatedRef.current?.(sanitized);
      setQuickAccessSaveError(null);
      setIsQuickAccessSettingsOpen(false);

      // 2. Sinkronisasi latar belakang ke kolom profiles.quick_access_prefs di Supabase (jika login)
      if (activeUserId) {
        void saveUserQuickAccessPrefs(activeUserId, sanitized).then(res => {
          if (!res.ok) {
            setQuickAccessSaveError(res.error);
          }
        });
      }
    },
    [isGuestMode, activeUserId]
  );

  const loadSchedule = async (
    city: IndonesianCity,
    methodId: number = settings.hisabMethod
  ) => {
    setIsLoading(true);
    try {
      const result = await fetchAladhanPrayerTimes(city, false, methodId);
      setPrayerData(result);
    } catch {
      // Fallback timings automatically used when offline
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSchedule(selectedCity, settings.hisabMethod);
  }, [selectedCity, settings.hisabMethod]);

  const scheduleList: PrayerScheduleItem[] = prayerData
    ? buildOrderedScheduleList(prayerData.timings, settings.manualTimeOffset)
    : buildOrderedScheduleList(
        getFallbackTimingsForCity(selectedCity).timings,
        settings.manualTimeOffset
      );

  const { nextItem, countdownFormatted } = computeActiveAndNextPrayer(scheduleList, now);

  // Real-time 1-second ticker for prayer countdown display (global push alerts managed in App.tsx)
  useEffect(() => {
    const interval = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      setGpsNotice('Perangkat ini tidak mendukung deteksi GPS otomatis.');
      return;
    }
    setIsLocatingGps(true);
    setGpsNotice(null);

    navigator.geolocation.getCurrentPosition(
      pos => {
        const { latitude, longitude } = pos.coords;
        let nearest = INDONESIAN_CITIES[0];
        let minDist = Infinity;
        for (const c of INDONESIAN_CITIES) {
          const d = Math.hypot(c.latitude - latitude, c.longitude - longitude);
          if (d < minDist) {
            minDist = d;
            nearest = c;
          }
        }
        const updatedCity: IndonesianCity = {
          ...nearest,
          latitude: Number(latitude.toFixed(4)),
          longitude: Number(longitude.toFixed(4))
        };
        onSelectCity(updatedCity);
        setGpsNotice(`Lokasi GPS diperbarui ke sekitar ${nearest.name}, ${nearest.province}.`);
        setIsLocatingGps(false);
        setIsCityPickerOpen(false);
      },
      () => {
        setGpsNotice('Izin lokasi ditolak. Menggunakan kota pilihan: ' + selectedCity.name + '.');
        setIsLocatingGps(false);
      },
      { timeout: 6000 }
    );
  };

  const filteredCities = INDONESIAN_CITIES.filter(
    c =>
      c.name.toLowerCase().includes(citySearch.toLowerCase()) ||
      c.province.toLowerCase().includes(citySearch.toLowerCase()) ||
      (c.pesantrenNote && c.pesantrenNote.toLowerCase().includes(citySearch.toLowerCase()))
  );

  const gregorianToday = formatIndonesianGregorianDate(now, settings.showPasaranJawa);
  const hijriToday = prayerData?.hijri?.fullFormatted || getFallbackHijriDate(now).fullFormatted;

  const quickAccessIconMap: Record<
    QuickAccessId,
    React.ComponentType<{ className?: string }>
  > = useMemo(
    () => ({
      mutabaah: ClipboardCheck,
      dzikir: TasbihSparklesIcon,
      'jadwal-sholat': Clock,
      kiblat: Compass,
      kalkulator: Calculator,
      majelis: Users,
      kalender: Calendar,
      'cari-masjid': MosqueMinimalIcon,
      'laporan-infaq': FileSpreadsheet,
      quran: BookOpen,
      doa: PrayingHandsIcon
    }),
    []
  );

  const handleQuickAccessAction = (id: QuickAccessId) => {
    switch (id) {
      case 'mutabaah':
        onNavigateTab('mutabaah');
        break;
      case 'dzikir':
        onNavigateTab('dzikir');
        break;
      case 'jadwal-sholat':
        onNavigateTab('jadwal-sholat');
        break;
      case 'kiblat':
        onNavigateTab('kiblat');
        break;
      case 'kalkulator':
        onOpenKalkulator();
        break;
      case 'majelis':
        onNavigateTab('majelis');
        break;
      case 'kalender':
        onNavigateTab('kalender');
        break;
      case 'cari-masjid':
        onNavigateTab('masjid');
        break;
      case 'laporan-infaq':
        onOpenAmaliyahSubTab('laporan');
        break;
      case 'quran':
        onNavigateTab('quran');
        break;
      case 'doa':
        onNavigateTab('doa');
        break;
    }
  };

  // Katalog Master Akses Cepat yang stabil referensinya (Pada Mode Tamu, sembunyikan Majelis & Zakat/Fidyah)
  const visibleCatalogItems: QuickAccessItemView[] = useMemo(
    () =>
      QUICK_ACCESS_MASTER_CATALOG.filter(item => !(isGuestMode && item.guestHidden)).map(meta => ({
        id: meta.id,
        label: meta.label,
        description: meta.description,
        icon: quickAccessIconMap[meta.id]
      })),
    [isGuestMode, quickAccessIconMap]
  );

  const visibleQuickAccessItems = useMemo(
    () =>
      visibleCatalogItems.map(item => ({
        ...item,
        onClick: () => handleQuickAccessAction(item.id)
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visibleCatalogItems]
  );

  const visibleById = useMemo(
    () =>
      new Map<QuickAccessId, QuickAccessItemView & { onClick: () => void }>(
        visibleQuickAccessItems.map(item => [item.id, item])
      ),
    [visibleQuickAccessItems]
  );

  // Maksimal 7 ikon terpilih milik pengguna + slot ke-8 terkunci sebagai tombol "Semua"
  const berandaQuickAccessItems = useMemo(
    () =>
      quickAccessIds
        .map(id => visibleById.get(id))
        .filter((item): item is QuickAccessItemView & { onClick: () => void } => Boolean(item))
        .slice(0, 7),
    [quickAccessIds, visibleById]
  );

  const activeQuickAccessIds = useMemo(
    () => berandaQuickAccessItems.map(item => item.id),
    [berandaQuickAccessItems]
  );

  return (
    <div className="space-y-6 pb-8">

      {/* SESI 1: Sesi Sapaan Tanpa Bingkai (Borderless Welcome Section) */}
      <motion.section
        {...getScrollRevealProps(14, 0)}
        aria-label="Sapaan dan Wilayah Jadwal Salat"
        className="pt-1 pb-1"
      >
        {/* Baris 1: Avatar Profil & Salam Pembuka + Nama Panggilan Pengguna */}
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => onOpenSettings?.()}
            aria-label="Buka Pengaturan Profil Pengguna"
            title={activeUser?.isGuest ? 'Masuk untuk mengatur profil' : 'Buka Pengaturan Profil'}
            className="rounded-full p-0.5 border border-[#D4AF37]/50 hover:border-[#D4AF37] hover:scale-105 active:scale-95 transition-all cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70"
          >
            <UserAvatar
              src={activeUser?.isGuest ? null : activeUser?.avatarUrl}
              name={
                activeUser?.isGuest
                  ? 'Sahabat Muslim'
                  : activeUser?.nickname?.trim() || settings.userName?.trim() || 'Sahabat'
              }
              size="sm"
            />
          </button>

          <div className="min-w-0 flex-1">
            {activeUser?.isGuest ? (
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#F7F4EB] tracking-tight leading-snug">
                Assalamu&apos;alaikum{' '}
                <span className="text-[#D4AF37]">Sahabat Muslim</span>
              </h1>
            ) : (
              <>
                <p className="text-xs sm:text-sm font-medium text-[#D4AF37] tracking-wide">
                  Assalamu&apos;alaikum Sahabat Muslim
                </p>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#F7F4EB] tracking-tight leading-snug mt-0.5 truncate">
                  {activeUser?.nickname?.trim() || settings.userName?.trim() || 'Sahabat'}
                </h1>
              </>
            )}
          </div>
        </div>

        {/* Baris 2: Tanggal Hijriah & Tanggal Masehi Berdampingan dalam 1 Baris Horizontal */}
        <div className="mt-2.5 flex flex-nowrap items-center gap-2.5 text-xs sm:text-sm text-[#EAE3D2] whitespace-nowrap overflow-x-auto scrollbar-hide">
          <button
            type="button"
            onClick={() => onNavigateTab('kalender')}
            title="Ketuk untuk membuka Kalender Hijriah & Penanggalan Jawa"
            className="inline-flex items-center gap-1.5 font-semibold text-[#D4AF37] hover:text-[#E5C76B] underline decoration-[#D4AF37]/50 hover:decoration-[#D4AF37] underline-offset-4 transition-colors cursor-pointer shrink-0"
          >
            <span>{hijriToday}</span>
          </button>

          <span
            aria-hidden="true"
            className="h-3.5 w-[1.5px] bg-[#D4AF37]/50 rounded-full shrink-0"
          />

          <span className="text-[#EAE3D2] font-medium shrink-0">{gregorianToday}</span>
        </div>

        {/* Baris 3: Pemilih Wilayah Jadwal Salat & Tombol GPS di Bawah Baris Tanggal */}
        <div data-tour="beranda-location" className="mt-3.5 flex items-center gap-2.5 w-full">
          <RippleButton
            type="button"
            onClick={() => setIsCityPickerOpen(true)}
            className="flex-1 min-w-0 min-h-[50px] px-4 py-2.5 rounded-2xl bg-[#0B2920]/90 border border-[#D4AF37]/35 hover:border-[#D4AF37] text-left flex items-center justify-between gap-3 transition-all cursor-pointer group shadow-sm"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] text-[#B7C4BC] truncate">Wilayah Jadwal Salat</div>
                <div className="text-xs sm:text-sm font-semibold text-[#F7F4EB] truncate">
                  {selectedCity.name}, {selectedCity.province}
                </div>
              </div>
            </div>
            <ChevronDown className="w-4 h-4 text-[#D4AF37] shrink-0 group-hover:translate-y-0.5 transition-transform" />
          </RippleButton>

          <RippleButton
            type="button"
            rippleColor="rgba(6, 26, 20, 0.25)"
            tapScale={0.95}
            onClick={handleDetectGps}
            disabled={isLocatingGps}
            aria-label="Deteksi Lokasi GPS Otomatis"
            title="Deteksi Lokasi GPS Otomatis"
            className="min-h-[50px] px-3.5 sm:px-4 py-2.5 rounded-2xl bg-gradient-to-br from-[#DFBE58] via-[#D4AF37] to-[#B89225] border border-[#F5E1A4]/50 hover:brightness-105 text-[#061A14] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0 whitespace-nowrap shadow-md"
          >
            <Navigation
              className={`w-4 h-4 text-[#061A14] stroke-[2.3] shrink-0 ${
                isLocatingGps ? 'animate-spin' : ''
              }`}
            />
            <span>{isLocatingGps ? 'Deteksi...' : 'Deteksi GPS'}</span>
          </RippleButton>
        </div>

        {gpsNotice && (
          <div className="mt-3 text-xs text-[#D4AF37] flex items-center gap-2">
            <span>{gpsNotice}</span>
          </div>
        )}
      </motion.section>

      {/* Main Content Stack */}
      <div className="space-y-6">
        {/* SESI 2: Blok Kesatuan "Akses Cepat Halaman" (Grid 4 Kolom x 2 Baris = Maksimal 8 Ikon) */}
        <motion.section
          {...getScrollRevealProps(20, 0.04)}
          data-tour="beranda-quick-access"
          aria-label="Akses Cepat Halaman"
          className="space-y-3 pt-0.5"
        >
          <div className="flex items-start justify-between gap-3 px-0.5">
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#F7F4EB] tracking-tight leading-snug">
                Akses Cepat Halaman
              </h2>
              <p className="text-xs text-[#B7C4BC] mt-0.5">
                Pilih fitur ibadah, jadwal salat, infak, dan kajian SERANU
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setQuickAccessSaveError(null);
                setIsQuickAccessSettingsOpen(true);
              }}
              aria-label="Atur susunan Akses Cepat Halaman"
              className="min-h-[34px] px-2.5 py-1.5 rounded-xl bg-[#0B2920] hover:bg-[#123D2F] border border-[#D4AF37]/40 hover:border-[#D4AF37] text-[#D4AF37] hover:text-[#FFE57F] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <Settings2 className="w-3.5 h-3.5 shrink-0" />
              <span>Atur</span>
            </button>
          </div>

          <div className="grid grid-cols-4 gap-x-2 gap-y-4 sm:gap-x-4 sm:gap-y-5 pt-0.5">
            {berandaQuickAccessItems.map((item, index) => {
              const IconComponent = item.icon;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  {...getScrollRevealProps(14, Math.min(index * 0.03, 0.21))}
                  onClick={item.onClick}
                  className="min-w-0 flex flex-col items-center justify-start gap-2 py-2 px-1 rounded-2xl text-[#D4AF37] hover:text-[#F0D478] hover:bg-[#10362A]/35 text-center transition-colors active:scale-95 cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/60"
                >
                  <div className="relative inline-flex items-center justify-center">
                    <IconComponent className="w-8 h-8 sm:w-9 sm:h-9 stroke-[1.7] shrink-0 transition-transform duration-200 group-hover:-translate-y-0.5" />
                    {item.id === 'majelis' && hasUnreadMajelis && (
                      <span
                        aria-label="Ada jadwal kajian baru belum dibaca"
                        className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-[#061A14] shadow-sm"
                      />
                    )}
                  </div>
                  <span className="text-[11px] sm:text-xs font-semibold leading-tight tracking-tight line-clamp-2 w-full">
                    {item.label}
                  </span>
                </motion.button>
              );
            })}

            <motion.button
              type="button"
              {...getScrollRevealProps(14, 0.22)}
              onClick={() => setIsAllQuickAccessModalOpen(true)}
              aria-label="Semua Akses Cepat"
              className="min-w-0 flex flex-col items-center justify-start gap-2 py-2 px-1 rounded-2xl text-[#D4AF37] hover:text-[#F0D478] hover:bg-[#10362A]/35 text-center transition-colors active:scale-95 cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/60"
            >
              <LayoutGrid className="w-8 h-8 sm:w-9 sm:h-9 stroke-[1.7] shrink-0 transition-transform duration-200 group-hover:-translate-y-0.5" />
              <span className="text-[11px] sm:text-xs font-semibold leading-tight tracking-tight line-clamp-2 w-full">
                Semua
              </span>
            </motion.button>
          </div>
        </motion.section>

        {/* SESI 3: Waktu Salat Berikutnya & Countdown Real-Time dengan Latar Gambar Masjid Gradasi */}
        <motion.div
          {...getScrollRevealProps(28, 0.02)}
          data-tour="beranda-prayer-card"
          className="rounded-3xl bg-[#0B2920] border border-[#D4AF37]/35 p-6 sm:p-7 shadow-xl relative overflow-hidden"
        >
          {/* Mosque Silhouette Image & Deep Emerald Gradient Backdrop */}
          <div className="absolute inset-0 pointer-events-none">
            <img
              src={pesantrenHeaderImg}
              alt="Siluet Kubah Masjid dan Ornamen Pesantren"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-30"
              onError={e => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-br from-[#123D2F]/85 via-[#0B2920]/85 to-[#061A14]/95" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#061A14] via-[#061A14]/65 to-transparent" />
          </div>

          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="text-xs font-medium text-[#D4AF37] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>Waktu Salat Berikutnya</span>
              </div>
              <span className="text-xs text-[#EAE3D2] font-mono-tabular">
                {now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })} WIB
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-4 my-2">
              <div>
                <h2 className="text-3xl sm:text-4xl font-bold text-[#F7F4EB] tracking-tight drop-shadow-sm">
                  {nextItem.label}
                </h2>
                <p className="text-sm text-[#EAE3D2] mt-1">
                  Pukul <span className="font-mono-tabular font-semibold text-[#F7F4EB]">{nextItem.time}</span> · {selectedCity.name}
                </p>
              </div>
              <div className="text-right">
                <span className="font-arabic text-3xl text-[#D4AF37] block drop-shadow-sm">{nextItem.arabicLabel}</span>
              </div>
            </div>

            {/* Real-time Countdown Box */}
            <div className="mt-6 pt-5 border-t border-[#D4AF37]/25 flex items-center justify-between gap-3">
              <div>
                <span className="text-xs text-[#EAE3D2] block">Hitung Mundur Menuju {nextItem.label}</span>
                <span className="text-2xl sm:text-3xl font-bold font-mono-tabular text-[#D4AF37] tracking-wider mt-0.5 block drop-shadow-sm">
                  -{countdownFormatted}
                </span>
              </div>

              <RippleButton
                type="button"
                onClick={() => onTogglePrayerReminder(nextItem.key, nextItem.label)}
                rippleColor={reminders[nextItem.key] ? 'rgba(6, 26, 20, 0.25)' : 'rgba(212, 175, 55, 0.35)'}
                className={`min-h-[44px] px-4 py-2 rounded-xl font-semibold text-xs flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  reminders[nextItem.key]
                    ? 'bg-[#D4AF37] text-[#061A14] hover:bg-[#E5C76B]'
                    : 'bg-[#10362A]/90 text-[#F7F4EB] border border-[#D4AF37]/45 hover:border-[#D4AF37]'
                }`}
              >
                {reminders[nextItem.key] ? (
                  <>
                    <Bell className="w-4 h-4 fill-current" />
                    <span>Pengingat Aktif</span>
                  </>
                ) : (
                  <>
                    <BellOff className="w-4 h-4" />
                    <span>Ingatkan {nextItem.label}</span>
                  </>
                )}
              </RippleButton>
            </div>

            {/* Tautan Aksi ke Jadwal Salat 5 Waktu Lengkap */}
            <div className="border-t border-emerald-800/40 mt-3 pt-2.5">
              <button
                type="button"
                onClick={() => onNavigateTab('jadwal-sholat')}
                className="w-full flex items-center justify-between gap-1.5 text-[#D4AF37] hover:text-[#FFE57F] text-xs font-medium py-0.5 transition-all active:opacity-75 cursor-pointer group"
              >
                <span>Lihat Jadwal Salat Seluruhnya</span>
                <ChevronRight className="w-4 h-4 shrink-0 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          </div>
        </motion.div>

        {/* SESI 4A: Slot Mitra Resmi model tunggal (jika ada untuk halaman beranda) */}
        <MajelisPartnerSlot
          page="beranda"
          model="tunggal"
          majelisSyncVersion={majelisSyncVersion}
        />

        {/* SESI 4B: Slot Mitra Resmi bergaya group (carousel horizontal) sebelum Kajian & Artikel Pilihan */}
        <PartnerGroupCarousel
          page="beranda"
          majelisSyncVersion={majelisSyncVersion}
        />

        {/* Sesi Kajian & Artikel Pilihan (Elevated Emerald Tint: Lebih Muda & Terang dari Kartu Gelap Lainnya) */}
        <motion.section
          {...getScrollRevealProps(28, 0.04)}
          aria-label="Kajian dan Artikel Pilihan"
          className="space-y-3"
        >
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h2 className="text-sm font-bold text-[#F7F4EB] tracking-tight">
              Kajian &amp; Artikel Pilihan
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('artikel')}
              className="text-xs font-semibold text-[#D4AF37] hover:text-[#E5C76B] transition-colors cursor-pointer shrink-0"
            >
              Lihat Semua &rarr;
            </button>
          </div>

          {/* Kolom Pencarian Kajian & Artikel Pilihan + Pencarian Suara */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#B7C4BC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={berandaArticleSearch}
              onChange={e => setBerandaArticleSearch(e.target.value)}
              placeholder="Cari kajian atau topik fiqih..."
              className="w-full min-h-[42px] pl-10 pr-20 py-2 rounded-xl bg-[#0B2920] border border-[#1B4A39] focus:border-[#D4AF37] text-xs sm:text-sm text-[#F7F4EB] placeholder-[#B7C4BC]/60 outline-none transition-colors"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {berandaArticleSearch && (
                <button
                  type="button"
                  onClick={() => setBerandaArticleSearch('')}
                  aria-label="Bersihkan pencarian kajian"
                  className="p-1 rounded-lg text-[#B7C4BC] hover:text-[#F7F4EB] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <VoiceSearchBar
                value={berandaArticleSearch}
                onChange={setBerandaArticleSearch}
                placeholder="Cari kajian atau topik fiqih..."
                ariaLabel="Cari kajian melalui suara"
              />
            </div>
          </div>

          {isLoading || isLoadingFeaturedArticles ? (
            <div
              className="flex overflow-x-auto snap-x snap-mandatory gap-3 scrollbar-hide pb-1"
              aria-busy="true"
              aria-label="Memuat Kajian dan Artikel Pilihan"
            >
              {[1, 2, 3].map(idx => (
                <div
                  key={idx}
                  className="w-[82%] sm:w-[46%] shrink-0 snap-start rounded-2xl bg-gradient-to-br from-[#18523F] via-[#154837] to-[#113C2E] border border-[#2E7D61]/60 p-3.5 flex flex-col justify-between shadow-lg space-y-3"
                >
                  <div className="h-24 w-full rounded-xl seranu-skeleton" />
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="h-3.5 w-20 rounded-md seranu-skeleton" />
                      <div className="h-3 w-24 rounded-md seranu-skeleton" />
                    </div>
                    <div className="space-y-2">
                      <div className="h-4 w-full rounded-md seranu-skeleton" />
                      <div className="h-4 w-4/5 rounded-md seranu-skeleton" />
                    </div>
                  </div>
                  <div className="pt-2.5 border-t border-[#2E7D61]/45 flex items-center justify-between">
                    <div className="h-3.5 w-20 rounded-md seranu-skeleton" />
                    <div className="h-3.5 w-12 rounded-md seranu-skeleton" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            (() => {
              const q = berandaArticleSearch.trim().toLowerCase();
              const berandaFilteredArticles = q
                ? featuredArticles.filter(
                    a =>
                      a.title.toLowerCase().includes(q) ||
                      a.category.toLowerCase().includes(q) ||
                      a.summary.toLowerCase().includes(q) ||
                      a.kitabReference.toLowerCase().includes(q)
                  )
                : featuredArticles.slice(0, 4);

              if (berandaFilteredArticles.length === 0) {
                return (
                  <div className="rounded-2xl bg-[#0B2920] border border-[#1B4A39] p-4 text-center text-xs text-[#B7C4BC]">
                    {featuredArticles.length === 0
                      ? 'Belum ada artikel, doa, atau panduan yang diterbitkan.'
                      : `Tidak ada bacaan untuk kata kunci "${berandaArticleSearch}".`}
                  </div>
                );
              }

              return (
                <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 scrollbar-hide pb-1">
                  {berandaFilteredArticles.map((article, idx) => (
                    <motion.div
                      key={article.id}
                      {...getScrollRevealProps(22, Math.min(idx * 0.07, 0.28))}
                      className="w-[82%] sm:w-[46%] shrink-0 snap-start flex"
                    >
                      <RippleButton
                        type="button"
                        tapScale={0.985}
                        onClick={() => onOpenArticle(article.id)}
                        className="w-full rounded-2xl bg-gradient-to-br from-[#18523F] via-[#154837] to-[#113C2E] hover:from-[#1C5E48] hover:to-[#144535] border border-[#348B6C]/55 hover:border-[#D4AF37]/70 p-3.5 text-left flex flex-col justify-between transition-all cursor-pointer group shadow-lg"
                      >
                        <div>
                          {/* Gambar Sampul Artikel dari Supabase cover_url */}
                          <ArticleThumbnail
                            coverUrl={article.cover_url}
                            title={article.title}
                            category={article.category}
                            className="w-full aspect-[16/9] mb-3"
                          />

                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="inline-block text-[11px] font-bold text-[#E5C76B] tracking-wide">
                              {article.category}
                            </span>
                            <span className="text-[10px] font-medium text-[#D5E2DA] truncate max-w-[130px]">
                              {article.kitabReference.split('·')[0].trim()}
                            </span>
                          </div>

                          <h3 className="text-sm font-bold text-[#FBF9F3] group-hover:text-[#E5C76B] transition-colors leading-snug line-clamp-2">
                            {article.title}
                          </h3>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-[#348B6C]/40 flex items-center justify-between text-[11px] text-[#E2ECE6]">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <Clock className="w-3.5 h-3.5 text-[#E5C76B]" />
                            <span>{article.readTime}</span>
                          </span>
                          <span className="font-bold text-[#E5C76B] group-hover:translate-x-0.5 transition-transform">
                            Baca &rarr;
                          </span>
                        </div>
                      </RippleButton>
                    </motion.div>
                  ))}
                </div>
              );
            })()
          )}
        </motion.section>
      </div>

      {/* Modal Pilihan Kota di Indonesia (Native Bottom Sheet via SlideUpModal) */}
      <SlideUpModal
        isOpen={isCityPickerOpen}
        onClose={() => setIsCityPickerOpen(false)}
        ariaLabel="Pilih Kota dan Wilayah"
        panelClassName="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#0B2920] border-t sm:border border-[#D4AF37]/35 px-6 pt-3 pb-8 max-h-[90vh] flex flex-col shadow-2xl"
      >
              <div className="w-11 h-1.5 bg-[#1B4A39] rounded-full mx-auto mb-3" />
              <div className="flex items-start justify-between gap-4 mb-4 pb-3 border-b border-[#1B4A39]">
                <div>
                  <h3 className="text-lg font-bold text-[#F7F4EB]">Pilih Kota &amp; Wilayah</h3>
                  <p className="text-xs text-[#B7C4BC]">
                    Menyesuaikan jadwal salat Kemenag RI dan derajat arah Kiblat
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCityPickerOpen(false)}
                  aria-label="Tutup Pilihan Kota"
                  className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37] text-[#EAE3D2] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="relative mb-4">
                <Search className="w-4 h-4 text-[#B7C4BC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={citySearch}
                  onChange={e => setCitySearch(e.target.value)}
                  placeholder="Cari kota, provinsi, atau pondok pesantren..."
                  className="w-full min-h-[44px] pl-10 pr-20 py-2.5 rounded-xl bg-[#061A14] border border-[#1B4A39] focus:border-[#D4AF37] text-sm text-[#F7F4EB] placeholder-[#B7C4BC]/60 outline-none"
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  {citySearch && (
                    <button
                      type="button"
                      onClick={() => setCitySearch('')}
                      aria-label="Bersihkan pencarian kota"
                      className="p-1 rounded-lg text-[#B7C4BC] hover:text-[#F7F4EB] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <VoiceSearchBar
                    value={citySearch}
                    onChange={setCitySearch}
                    placeholder="Cari kota, provinsi, atau pondok pesantren..."
                    ariaLabel="Cari kota melalui suara"
                  />
                </div>
              </div>

              <div className="overflow-y-auto space-y-2 pr-1 flex-1">
                {filteredCities.map(city => {
                  const isSelected = city.id === selectedCity.id;
                  return (
                    <button
                      key={city.id}
                      type="button"
                      onClick={() => {
                        onSelectCity(city);
                        setIsCityPickerOpen(false);
                      }}
                      className={`w-full min-h-[56px] p-3.5 rounded-2xl text-left flex items-center justify-between transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#154636] border border-[#D4AF37]'
                          : 'bg-[#10362A]/70 border border-transparent hover:border-[#1B4A39]'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-[#F7F4EB]">
                          {city.name}, <span className="font-normal text-[#B7C4BC]">{city.province}</span>
                        </div>
                        {city.pesantrenNote && (
                          <div className="text-xs text-[#D4AF37] mt-0.5">{city.pesantrenNote}</div>
                        )}
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-[#D4AF37] shrink-0" />}
                    </button>
                  );
                })}
              </div>
      </SlideUpModal>

      {/* Dialog "Lihat Semua Akses Cepat" (Slide Up Halus dari Bawah) */}
      <SlideUpModal
        isOpen={isAllQuickAccessModalOpen}
        onClose={() => setIsAllQuickAccessModalOpen(false)}
        ariaLabel="Lihat Semua Akses Cepat"
        panelClassName="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#0B2920] border-t sm:border border-[#D4AF37]/35 px-5 sm:px-6 pt-3 pb-8 max-h-[88vh] overflow-y-auto shadow-2xl"
      >
        <div className="w-11 h-1.5 bg-[#1B4A39] rounded-full mx-auto mb-3" />

        <div className="flex items-start justify-between gap-4 mb-5 pb-3.5 border-b border-[#1B4A39]">
          <div>
            <h3 className="text-lg font-bold text-[#F7F4EB]">Semua Akses Cepat</h3>
            <p className="text-xs text-[#B7C4BC] mt-0.5">
              Pilih fitur ibadah, jadwal salat, infak, dan kajian SERANU
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsAllQuickAccessModalOpen(false)}
            aria-label="Tutup Semua Akses Cepat"
            className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37] text-[#EAE3D2] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-x-2 gap-y-5 sm:gap-x-4 sm:gap-y-6 py-1">
          {visibleQuickAccessItems.map(item => {
            const IconComponent = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setIsAllQuickAccessModalOpen(false);
                  item.onClick();
                }}
                className="min-w-0 flex flex-col items-center justify-start gap-2 py-2 px-1 rounded-2xl text-[#D4AF37] hover:text-[#F0D478] hover:bg-[#10362A]/45 text-center transition-all active:scale-95 cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/60"
              >
                <div className="relative inline-flex items-center justify-center">
                  <IconComponent className="w-8 h-8 sm:w-9 sm:h-9 stroke-[1.7] shrink-0 transition-transform duration-200 group-hover:-translate-y-0.5" />
                  {item.id === 'majelis' && hasUnreadMajelis && (
                    <span
                      aria-label="Ada jadwal kajian baru belum dibaca"
                      className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-[#0B2920] shadow-sm"
                    />
                  )}
                </div>
                <span className="text-[11px] sm:text-xs font-semibold leading-tight tracking-tight line-clamp-2 w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </SlideUpModal>

      {/* Modal / Lembar Pengaturan Kustom Akses Cepat Halaman */}
      <QuickAccessSettingsModal
        isOpen={isQuickAccessSettingsOpen}
        onClose={handleCloseQuickAccessSettings}
        catalogItems={visibleCatalogItems}
        selectedIds={activeQuickAccessIds}
        isGuest={isGuestMode}
        saveError={quickAccessSaveError}
        onSave={handleSaveQuickAccessPrefs}
      />
    </div>
  );
};
