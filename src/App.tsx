/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Home,
  BookOpen,
  HeartHandshake,
  Newspaper,
  Settings,
  HelpCircle,
  BellRing,
  Volume2,
  VolumeX,
  X,
  LogOut,
  Power,
  CheckCircle2
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AppSettings,
  AudioPlayerState,
  DEFAULT_APP_SETTINGS,
  IndonesianCity,
  PrayerTimingsData,
  QARI_OPTIONS,
  TabId
} from './types/islamic';
import {
  buildOrderedScheduleList,
  computeNightThemeWindow,
  fetchAladhanPrayerTimes,
  getFallbackTimingsForCity
} from './utils/islamicUtils';
import { DEFAULT_CITY, INDONESIAN_CITIES } from './data/cities';
import { BerandaTab } from './components/BerandaTab';
import { QuranTab } from './components/QuranTab';
import { AmaliyahDonationPrefill, AmaliyahSubTab, AmaliyahTab } from './components/AmaliyahTab';
import { KiblatTab } from './components/KiblatTab';
import { MajelisTab } from './components/MajelisTab';
import { DoaTab } from './components/DoaTab';
import { ArtikelTab } from './components/ArtikelTab';
import { JadwalSholatPage } from './components/JadwalSholatPage';
import { MutabaahPage } from './components/MutabaahPage';
import { DzikirTasbihPage } from './components/DzikirTasbihPage';
import { HijriCalendarModal } from './components/HijriCalendarModal';
import { NearbyMosqueMapModal } from './components/NearbyMosqueMapModal';
import { SubPageTopBar } from './components/SubPageTopBar';
import { PrayingHandsIcon } from './components/PrayingHandsIcon';
import { MiniAudioPlayer } from './components/MiniAudioPlayer';
import { SettingsModal, SettingsSectionId } from './components/SettingsModal';
import { GuestGateModal } from './components/GuestGateModal';
import { InteractiveTourOverlay } from './components/InteractiveTourOverlay';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { SplashScreen } from './components/SplashScreen';
import {
  AdzanPlaybackState,
  playAdzanSound,
  stopAdzanSound,
  subscribeAdzanPlayback,
  unlockAdzanAudio
} from './utils/adzanAudio';
import {
  ActiveReminderAlert,
  dispatchPrayerNotification,
  getBrowserNotificationPermission,
  getHisabMethodName,
  isRunningAsStandalonePwa,
  loadPrayerReminderSettings,
  loadReminderLeadMinutes,
  PrayerKey,
  PrayerReminderSettings,
  PwaBackgroundPushStatus,
  requestBrowserNotificationPermission,
  savePrayerReminderSettings,
  saveReminderLeadMinutes,
  syncPrayerScheduleToServiceWorker
} from './utils/notificationUtils';
import {
  hasUnreadArtikelContent,
  hasUnreadMajelisContent,
  markAllArtikelSeen,
  markAllMajelisSeenForCity
} from './utils/unreadBadgeUtils';
import { AuthScreen } from './components/AuthScreen';
import { supabase } from './lib/supabase';
import {
  ActiveUserSession,
  buildSessionFromSupabaseUser,
  clearGuestSession,
  fetchUserProfile,
  loadGuestSession,
  signOutFromSupabase,
  updateUserProfile
} from './utils/authStorage';
import { useUserLiveSync } from './hooks/useUserLiveSync';
import {
  QuickAccessId,
  sanitizeQuickAccessIds,
  saveLocalQuickAccessPrefs
} from './utils/quickAccessPrefs';

const SETTINGS_STORAGE_KEY = 'seranu_app_settings_v1';

const INITIAL_AUDIO_STATE: AudioPlayerState = {
  isPlaying: false,
  isLoading: false,
  surahNomor: null,
  surahNameLatin: '',
  surahNameArab: '',
  ayatNomor: null,
  qariName: 'Misyari Rasyid Al-Afasi',
  audioUrl: null,
  progress: 0,
  duration: 0,
  currentTime: 0,
  error: null
};

export default function App() {
  const [activeUser, setActiveUser] = useState<ActiveUserSession | null>(() => loadGuestSession());
  const [isAuthInitializing, setIsAuthInitializing] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<TabId>('beranda');
  const [selectedCity, setSelectedCity] = useState<IndonesianCity>(DEFAULT_CITY);
  const [audioState, setAudioState] = useState<AudioPlayerState>(INITIAL_AUDIO_STATE);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState<boolean>(false);
  const [settingsInitialSection, setSettingsInitialSection] = useState<SettingsSectionId | null>(null);
  const [isExitConfirmOpen, setIsExitConfirmOpen] = useState<boolean>(false);
  const [isCloseAppConfirmOpen, setIsCloseAppConfirmOpen] = useState<boolean>(false);
  const [isAppClosedScreenOpen, setIsAppClosedScreenOpen] = useState<boolean>(false);
  const [isGuestGateOpen, setIsGuestGateOpen] = useState<boolean>(false);
  const exitBackTimerRef = useRef<number | null>(null);

  const isGuest = Boolean(activeUser?.isGuest);
  const authenticatedUserId = !isGuest && activeUser ? activeUser.id : undefined;
  const authenticatedUserName = !isGuest && activeUser ? activeUser.nickname : undefined;

  const {
    donationsSyncVersion,
    articlesSyncVersion,
    majelisSyncVersion,
    liveDonationUpdates,
    verifiedToast,
    dismissVerifiedToast
  } = useUserLiveSync(authenticatedUserId);

  const openGuestGate = () => {
    setIsGuestGateOpen(true);
  };

  const openSettingsModal = (section: SettingsSectionId | null = null) => {
    if (isGuest) {
      setIsSettingsModalOpen(false);
      openGuestGate();
      return;
    }
    setSettingsInitialSection(section);
    setIsSettingsModalOpen(true);
  };
  const [isTourOpen, setIsTourOpen] = useState<boolean>(false);
  const [amaliyahInitialSubTab, setAmaliyahInitialSubTab] = useState<AmaliyahSubTab | null>(null);
  const [amaliyahDonationPrefill, setAmaliyahDonationPrefill] =
    useState<AmaliyahDonationPrefill | null>(null);
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);
  const [isReadingFocusMode, setIsReadingFocusMode] = useState<boolean>(false);
  const [hasUnreadArtikel, setHasUnreadArtikel] = useState<boolean>(() =>
    hasUnreadArtikelContent()
  );
  const [hasUnreadMajelis, setHasUnreadMajelis] = useState<boolean>(() =>
    hasUnreadMajelisContent(DEFAULT_CITY)
  );

  const [subPageReturnTab, setSubPageReturnTab] = useState<TabId>('beranda');

  const handleNavigateTab = (tab: TabId) => {
    if (isGuest && (tab === 'amaliyah' || tab === 'majelis' || tab === 'kalkulator')) {
      openGuestGate();
      return;
    }
    if (tab === 'mutabaah' || tab === 'dzikir') {
      if (activeTab === 'beranda' || activeTab === 'amaliyah') {
        setSubPageReturnTab(activeTab);
      }
    }
    setActiveTab(tab);
  };

  const handleOpenKalkulatorFromBeranda = () => {
    if (isGuest) {
      openGuestGate();
      return;
    }
    setActiveTab('kalkulator');
  };

  const handleOpenAmaliyahSubTabFromBeranda = (subTab: 'donasi' | 'laporan') => {
    if (isGuest) {
      openGuestGate();
      return;
    }
    setAmaliyahInitialSubTab(subTab);
    setActiveTab('amaliyah');
  };

  const handleProceedFromKalkulatorToDonation = (prefill: AmaliyahDonationPrefill) => {
    if (isGuest) {
      openGuestGate();
      return;
    }
    setAmaliyahDonationPrefill(prefill);
    setAmaliyahInitialSubTab('donasi');
    setActiveTab('amaliyah');
  };

  const handleStartInteractiveTour = () => {
    if (activeTab !== 'beranda') {
      setActiveTab('beranda');
    }
    setIsTourOpen(true);
  };

  const handleOpenArticleFromBeranda = (articleId: string) => {
    setSelectedArticleId(articleId);
    setActiveTab('artikel');
  };

  // Shared Prayer Notification Reminder States (used in Beranda schedule bells & SettingsModal)
  const [reminders, setReminders] = useState<PrayerReminderSettings>(() =>
    loadPrayerReminderSettings()
  );
  const [leadMinutes, setLeadMinutes] = useState<number>(() =>
    loadReminderLeadMinutes()
  );
  const [activeAlert, setActiveAlert] = useState<ActiveReminderAlert | null>(null);
  const [adzanPlayback, setAdzanPlayback] = useState<AdzanPlaybackState>({
    isPlaying: false,
    soundId: null,
    prayerLabel: null,
    sourceMode: null
  });
  const [pwaPushStatus, setPwaPushStatus] = useState<PwaBackgroundPushStatus>(() => ({
    swReady: false,
    permission: getBrowserNotificationPermission(),
    scheduledCount: 0,
    supportsTriggers: typeof window !== 'undefined' && 'TimestampTrigger' in window,
    periodicSyncRegistered: false,
    isStandalone: isRunningAsStandalonePwa(),
    lastSyncedAt: null
  }));
  const triggeredKeysRef = useRef<Set<string>>(new Set());

  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return DEFAULT_APP_SETTINGS;
      return { ...DEFAULT_APP_SETTINGS, ...JSON.parse(raw) };
    } catch {
      return DEFAULT_APP_SETTINGS;
    }
  });

  useEffect(() => {
    if (
      isGuest &&
      (activeTab === 'amaliyah' || activeTab === 'majelis' || activeTab === 'kalkulator')
    ) {
      setActiveTab('beranda');
      setIsGuestGateOpen(true);
      return;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (activeTab !== 'quran') {
      setIsReadingFocusMode(false);
    }
  }, [activeTab, isGuest]);

  useEffect(() => {
    if (activeTab === 'artikel') {
      markAllArtikelSeen();
      setHasUnreadArtikel(false);
    }
    if (activeTab === 'majelis') {
      markAllMajelisSeenForCity(selectedCity);
      setHasUnreadMajelis(false);
    } else {
      setHasUnreadMajelis(hasUnreadMajelisContent(selectedCity));
    }
  }, [activeTab, selectedCity]);

  useEffect(() => {
    if (!isReadingFocusMode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsReadingFocusMode(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isReadingFocusMode]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  }, [settings]);

  useEffect(() => {
    savePrayerReminderSettings(reminders);
  }, [reminders]);

  useEffect(() => {
    saveReminderLeadMinutes(leadMinutes);
  }, [leadMinutes]);

  const handleUpdateSettings = (partial: Partial<AppSettings>) => {
    setSettings(prev => ({ ...prev, ...partial }));
  };

  const handleResetSettings = () => {
    setSettings({
      ...DEFAULT_APP_SETTINGS,
      userName:
        (!activeUser?.isGuest && activeUser?.nickname) ||
        DEFAULT_APP_SETTINGS.userName
    });
  };

  const syncCityFromProfileName = useCallback((cityName?: string | null) => {
    const trimmed = (cityName || '').trim().toLowerCase();
    if (!trimmed) return;
    const matched = INDONESIAN_CITIES.find(
      c => c.name.toLowerCase() === trimmed || c.name.toLowerCase().includes(trimmed)
    );
    if (matched) {
      setSelectedCity(matched);
    }
  }, []);

  // Initialize Supabase Auth session & listen to auth state changes
  useEffect(() => {
    let mounted = true;

    const hydrateSession = async () => {
      try {
        const {
          data: { session }
        } = await supabase.auth.getSession();

        if (!mounted) return;

        if (session?.user) {
          clearGuestSession();
          const profile = await fetchUserProfile(session.user.id);
          if (!mounted) return;
          const userSession = buildSessionFromSupabaseUser(session.user, profile);
          setActiveUser(userSession);
          const remotePrefs = sanitizeQuickAccessIds(userSession.quickAccessPrefs, false);
          if (remotePrefs) {
            saveLocalQuickAccessPrefs(remotePrefs);
          }
          if (userSession.nickname.trim()) {
            setSettings(prev => ({ ...prev, userName: userSession.nickname }));
          }
          syncCityFromProfileName(userSession.cityName);
        } else {
          setActiveUser(loadGuestSession());
        }
      } catch {
        if (mounted) {
          setActiveUser(loadGuestSession());
        }
      } finally {
        if (mounted) {
          setIsAuthInitializing(false);
        }
      }
    };

    void hydrateSession();

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;

      if (session?.user && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED')) {
        clearGuestSession();
        void fetchUserProfile(session.user.id).then(profile => {
          if (!mounted) return;
          const userSession = buildSessionFromSupabaseUser(session.user, profile);
          setActiveUser(prev => {
            const sameUser = prev && !prev.isGuest && prev.id === userSession.id;
            const preservedPrefs =
              sameUser && prev.quickAccessPrefs && prev.quickAccessPrefs.length > 0
                ? prev.quickAccessPrefs
                : userSession.quickAccessPrefs;
            const preservedAvatar =
              userSession.avatarUrl || (sameUser ? prev.avatarUrl : undefined);
            return {
              ...userSession,
              avatarUrl: preservedAvatar,
              quickAccessPrefs: preservedPrefs
            };
          });
          if (event === 'SIGNED_IN') {
            const remotePrefs = sanitizeQuickAccessIds(userSession.quickAccessPrefs, false);
            if (remotePrefs) {
              saveLocalQuickAccessPrefs(remotePrefs);
            }
          }
          if (userSession.nickname.trim()) {
            setSettings(prev => ({ ...prev, userName: userSession.nickname }));
          }
          syncCityFromProfileName(userSession.cityName);
        });
      } else if (event === 'SIGNED_OUT') {
        const guestFallback = loadGuestSession();
        setActiveUser(guestFallback);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [syncCityFromProfileName]);

  const handleAuthSuccess = (session: ActiveUserSession) => {
    setActiveUser(session);
    if (!session.isGuest) {
      const remotePrefs = sanitizeQuickAccessIds(session.quickAccessPrefs, false);
      if (remotePrefs) {
        saveLocalQuickAccessPrefs(remotePrefs);
      }
      if (session.nickname.trim()) {
        setSettings(prev => ({ ...prev, userName: session.nickname }));
      }
      syncCityFromProfileName(session.cityName);
    }
    setActiveTab('beranda');
  };

  const handleQuickAccessPrefsUpdated = (prefs: QuickAccessId[]) => {
    setActiveUser(prev =>
      prev && !prev.isGuest
        ? {
            ...prev,
            quickAccessPrefs: prefs
          }
        : prev
    );
  };

  const handleAvatarUpdated = (avatarUrl: string | null) => {
    setActiveUser(prev =>
      prev && !prev.isGuest
        ? {
            ...prev,
            avatarUrl: avatarUrl || undefined
          }
        : prev
    );
  };

  const handleUpdateProfile = async (updates: {
    full_name: string;
    phone?: string;
    city_name?: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (!activeUser || activeUser.isGuest) {
      return { ok: false, error: 'Silakan masuk terlebih dahulu untuk memperbarui profil.' };
    }
    const res = await updateUserProfile(activeUser.id, {
      ...updates,
      email: activeUser.email || (activeUser.username.includes('@') ? activeUser.username : undefined)
    });
    if (!res.ok) {
      return { ok: false, error: res.error };
    }

    const updatedSession: ActiveUserSession = {
      ...activeUser,
      nickname: res.profile.full_name?.trim() || updates.full_name.trim(),
      phone: res.profile.phone?.trim() || undefined,
      cityName: res.profile.city_name?.trim() || undefined
    };
    setActiveUser(updatedSession);
    setSettings(prev => ({ ...prev, userName: updatedSession.nickname }));
    syncCityFromProfileName(updatedSession.cityName);
    return { ok: true };
  };

  const handleUpdateNickname = (nextNickname: string) => {
    if (!activeUser || activeUser.isGuest) return;
    void handleUpdateProfile({
      full_name: nextNickname,
      phone: activeUser.phone,
      city_name: activeUser.cityName
    });
  };

  const resetActiveSessionUi = () => {
    void signOutFromSupabase();
    stopAdzanSound();
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.src = '';
    }
    setAudioState(INITIAL_AUDIO_STATE);
    setIsSettingsModalOpen(false);
    setSettingsInitialSection(null);
    setIsExitConfirmOpen(false);
    setIsGuestGateOpen(false);
    setIsTourOpen(false);
    setActiveAlert(null);
    setActiveTab('beranda');
    setActiveUser(null);
  };

  const handleLogout = () => {
    resetActiveSessionUi();
  };

  const handleRequestCloseApp = useCallback(() => {
    setIsSettingsModalOpen(false);
    setIsExitConfirmOpen(false);
    setIsCloseAppConfirmOpen(true);
  }, []);

  // Menutup jendela aplikasi Android TWA / PWA TANPA menghapus sesi login Supabase maupun localStorage
  const exitApplication = useCallback(() => {
    setIsCloseAppConfirmOpen(false);
    setIsSettingsModalOpen(false);
    setIsExitConfirmOpen(false);

    // Hentikan audio yang sedang diputar di memori agar tidak terus berbunyi saat aplikasi ditutup
    stopAdzanSound();
    const audio = audioRef.current;
    if (audio) {
      try {
        audio.pause();
      } catch {
        // Ignore audio pause errors
      }
    }

    // 1. Kosongkan tumpukan riwayat navigasi agar tombol back/tutup langsung keluar dari TWA
    try {
      if (window.history.length > 1) {
        window.history.go(-(window.history.length - 1));
      }
    } catch {
      // Ignore history navigation errors
    }

    // 2. Tutup jendela aktivitas Android TWA / PWA
    try {
      window.close();
    } catch {
      // Ignore window.close restrictions
    }

    // 3. Cadangan apabila sistem Android menahan window.close(): tampilkan layar penutup & picu history.back() setelah 150ms
    setIsAppClosedScreenOpen(true);
    if (exitBackTimerRef.current !== null) {
      window.clearTimeout(exitBackTimerRef.current);
    }
    exitBackTimerRef.current = window.setTimeout(() => {
      exitBackTimerRef.current = null;
      try {
        window.history.back();
      } catch {
        // Ignore history.back errors
      }
    }, 150);
  }, []);

  useEffect(() => {
    return () => {
      if (exitBackTimerRef.current !== null) {
        window.clearTimeout(exitBackTimerRef.current);
      }
    };
  }, []);

  const handleProceedToAuthFromGate = () => {
    resetActiveSessionUi();
  };

  // Automatic Maghrib-to-Fajr Time Detection for 'Malam Syahdu' Theme
  const [globalPrayerTimings, setGlobalPrayerTimings] = useState<PrayerTimingsData>(() =>
    getFallbackTimingsForCity(selectedCity)
  );
  const [currentClock, setCurrentClock] = useState<Date>(() => new Date());

  useEffect(() => {
    let isMounted = true;
    setGlobalPrayerTimings(getFallbackTimingsForCity(selectedCity));

    fetchAladhanPrayerTimes(selectedCity, false, settings.hisabMethod)
      .then(res => {
        if (isMounted) {
          setGlobalPrayerTimings(res);
        }
      })
      .catch(() => {
        // Fallback timings already set
      });

    return () => {
      isMounted = false;
    };
  }, [selectedCity, settings.hisabMethod]);

  // 15-second clock ticker to check Maghrib & Fajr boundaries automatically
  useEffect(() => {
    const timer = window.setInterval(() => {
      setCurrentClock(new Date());
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  const orderedGlobalSchedule = useMemo(
    () => buildOrderedScheduleList(globalPrayerTimings.timings, settings.manualTimeOffset),
    [globalPrayerTimings, settings.manualTimeOffset]
  );

  const nightThemeWindow = useMemo(
    () => computeNightThemeWindow(orderedGlobalSchedule, currentClock),
    [orderedGlobalSchedule, currentClock]
  );

  const isMalamSyahduActive =
    (settings.themeMode || 'otomatis') === 'malam-syahdu' ||
    ((settings.themeMode || 'otomatis') === 'otomatis' && nightThemeWindow.isNightTime);

  useEffect(() => {
    const rootEl = document.documentElement;
    if (isMalamSyahduActive) {
      rootEl.classList.add('theme-malam-syahdu');
    } else {
      rootEl.classList.remove('theme-malam-syahdu');
    }
  }, [isMalamSyahduActive]);

  // Subscribe to Adzan Audio Engine playback state
  useEffect(() => {
    return subscribeAdzanPlayback(setAdzanPlayback);
  }, []);

  // Sync calculated daily prayer schedule (reflecting selected Hisab method & Ikhtiyat) to PWA Service Worker
  const resyncScheduleToPwa = useCallback(async () => {
    const status = await syncPrayerScheduleToServiceWorker({
      scheduleList: orderedGlobalSchedule,
      city: selectedCity,
      hisabMethodId: settings.hisabMethod,
      manualTimeOffset: settings.manualTimeOffset,
      reminders,
      leadMinutes,
      adzanSound: settings.adzanSound || 'adzan-makkah'
    });
    setPwaPushStatus(status);
  }, [
    orderedGlobalSchedule,
    selectedCity,
    settings.hisabMethod,
    settings.manualTimeOffset,
    settings.adzanSound,
    reminders,
    leadMinutes
  ]);

  useEffect(() => {
    void resyncScheduleToPwa();
  }, [resyncScheduleToPwa]);

  // Global real-time prayer notification monitor (active on ALL tabs & catch-up on PWA wake-up)
  const evaluateDuePrayers = useCallback(() => {
    const now = new Date();
    const currentTotalMinutes = now.getHours() * 60 + now.getMinutes();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const dateStamp = `${y}-${m}-${d}`;

    for (const item of orderedGlobalSchedule) {
      if (!reminders[item.key]) continue;
      const [hh, mm] = item.time.split(':').map(Number);
      const prayerTotalMinutes = (hh || 0) * 60 + (mm || 0);
      const triggerMinute = (prayerTotalMinutes - leadMinutes + 1440) % 1440;
      const uniqueEventKey = `${dateStamp}-${selectedCity.id}-${settings.hisabMethod}-${item.key}-lead${leadMinutes}`;

      // Exact minute or 1-minute catch-up window after tab suspension
      const diff = currentTotalMinutes - triggerMinute;
      if (diff >= 0 && diff <= 1 && !triggeredKeysRef.current.has(uniqueEventKey)) {
        triggeredKeysRef.current.add(uniqueEventKey);
        const alertObj = dispatchPrayerNotification(item, selectedCity, leadMinutes, {
          isTest: false,
          hisabMethodId: settings.hisabMethod,
          adzanSound: settings.adzanSound || 'adzan-makkah',
          markFiredKey: uniqueEventKey
        });
        setActiveAlert(alertObj);
      }
    }
  }, [
    orderedGlobalSchedule,
    reminders,
    leadMinutes,
    selectedCity,
    settings.hisabMethod,
    settings.adzanSound
  ]);

  useEffect(() => {
    const timer = window.setInterval(evaluateDuePrayers, 1000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        evaluateDuePrayers();
        void resyncScheduleToPwa();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [evaluateDuePrayers, resyncScheduleToPwa]);

  // Listen to Service Worker messages (background due prayers & notificationclick Adzan launch)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

    const handleSwMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'PRAYER_SCHEDULE_SYNCED' && data.payload) {
        setPwaPushStatus(prev => ({
          ...prev,
          swReady: true,
          permission: getBrowserNotificationPermission(),
          scheduledCount: Number(data.payload.scheduledCount ?? prev.scheduledCount),
          supportsTriggers: Boolean(data.payload.supportsTriggers),
          lastSyncedAt: data.payload.syncedAt || Date.now()
        }));
      } else if (data.type === 'PRAYER_DUE_FROM_SW' && data.payload?.item) {
        const { item, uniqueKey, adzanSound } = data.payload;
        if (uniqueKey && triggeredKeysRef.current.has(uniqueKey)) return;
        if (uniqueKey) triggeredKeysRef.current.add(uniqueKey);

        const alertObj = dispatchPrayerNotification(item, selectedCity, leadMinutes, {
          isTest: false,
          hisabMethodId: settings.hisabMethod,
          adzanSound: adzanSound || settings.adzanSound || 'adzan-makkah',
          skipSystemNotification: true
        });
        setActiveAlert({ ...alertObj, browserNotifSent: true, deliveryChannel: 'service-worker' });
      } else if (data.type === 'PLAY_ADZAN_FROM_SW' && data.payload) {
        const { prayerKey, prayerLabel, arabicLabel, prayerTime, adzanSound } = data.payload;
        const matched = orderedGlobalSchedule.find(p => p.key === prayerKey) || {
          key: (prayerKey || 'Maghrib') as PrayerKey,
          label: prayerLabel || 'Salat',
          arabicLabel: arabicLabel || 'الصلاة',
          time: prayerTime || '--:--',
          isPrayer: true
        };
        const chosenSound = adzanSound || settings.adzanSound || 'adzan-makkah';
        const alertObj = dispatchPrayerNotification(matched, selectedCity, leadMinutes, {
          isTest: false,
          hisabMethodId: settings.hisabMethod,
          adzanSound: chosenSound,
          skipSystemNotification: true
        });
        setActiveAlert({ ...alertObj, browserNotifSent: true, deliveryChannel: 'service-worker' });
      }
    };

    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, [orderedGlobalSchedule, selectedCity, leadMinutes, settings.hisabMethod, settings.adzanSound]);

  // Handle cold launch from tapping a background PWA notification (/?adzan=Maghrib&time=18:00)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const adzanKey = params.get('adzan') as PrayerKey | null;
    if (!adzanKey) return;

    const timeParam = params.get('time') || '';
    const matched = orderedGlobalSchedule.find(p => p.key === adzanKey) || {
      key: adzanKey,
      label: adzanKey,
      arabicLabel: 'الأذان',
      time: timeParam || '--:--',
      isPrayer: true
    };
    const alertObj = dispatchPrayerNotification(matched, selectedCity, leadMinutes, {
      isTest: false,
      hisabMethodId: settings.hisabMethod,
      adzanSound: settings.adzanSound || 'adzan-makkah',
      skipSystemNotification: true
    });
    setActiveAlert({ ...alertObj, browserNotifSent: true, deliveryChannel: 'service-worker' });

    // Clean query string without page reload
    const cleanUrl = window.location.pathname + window.location.hash;
    window.history.replaceState({}, '', cleanUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTogglePrayerReminder = (key: PrayerKey) => {
    if (isGuest) {
      openGuestGate();
      return;
    }
    unlockAdzanAudio();
    const willEnable = !reminders[key];
    if (willEnable && getBrowserNotificationPermission() === 'default') {
      void requestBrowserNotificationPermission().then(() => resyncScheduleToPwa());
    }
    setReminders(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const handleToggleAllReminders = () => {
    if (isGuest) {
      openGuestGate();
      return;
    }
    unlockAdzanAudio();
    const allEnabled = Object.values(reminders).every(Boolean);
    const nextState = !allEnabled;
    if (nextState && getBrowserNotificationPermission() === 'default') {
      void requestBrowserNotificationPermission().then(() => resyncScheduleToPwa());
    }
    setReminders({
      Imsak: nextState,
      Fajr: nextState,
      Sunrise: nextState,
      Dhuha: nextState,
      Dhuhr: nextState,
      Asr: nextState,
      Maghrib: nextState,
      Isha: nextState
    });
  };

  const handleTestReminder = () => {
    unlockAdzanAudio();
    if (getBrowserNotificationPermission() === 'default') {
      void requestBrowserNotificationPermission().then(() => resyncScheduleToPwa());
    }

    // Use the actual calculated Maghrib time from the selected Hisab method for realistic testing
    const maghribItem = orderedGlobalSchedule.find(p => p.key === 'Maghrib') || {
      key: 'Maghrib' as PrayerKey,
      label: 'Maghrib',
      arabicLabel: 'المغرب',
      time: '18:00',
      isPrayer: true
    };

    const alertPayload = dispatchPrayerNotification(maghribItem, selectedCity, leadMinutes, {
      isTest: true,
      hisabMethodId: settings.hisabMethod,
      adzanSound: settings.adzanSound || 'adzan-makkah'
    });
    setActiveAlert(alertPayload);
  };

  const handleDismissActiveAlert = () => {
    stopAdzanSound();
    setActiveAlert(null);
  };

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    audioRef.current = audio;

    const handleLoadStart = () => {
      setAudioState(prev => ({ ...prev, isLoading: true, error: null }));
    };

    const handleCanPlay = () => {
      setAudioState(prev => ({
        ...prev,
        isLoading: false,
        duration: audio.duration || 0
      }));
    };

    const handleTimeUpdate = () => {
      const dur = audio.duration || 0;
      const cur = audio.currentTime || 0;
      setAudioState(prev => ({
        ...prev,
        currentTime: cur,
        duration: dur,
        progress: dur > 0 ? cur / dur : 0
      }));
    };

    const handleEnded = () => {
      setAudioState(prev => ({
        ...prev,
        isPlaying: false,
        progress: 0,
        currentTime: 0
      }));
    };

    const handleError = () => {
      setAudioState(prev => ({
        ...prev,
        isLoading: false,
        isPlaying: false,
        error: 'Gagal memuat aliran audio murottal. Periksa koneksi internet Anda.'
      }));
    };

    audio.addEventListener('loadstart', handleLoadStart);
    audio.addEventListener('canplay', handleCanPlay);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);

    return () => {
      audio.pause();
      audio.removeEventListener('loadstart', handleLoadStart);
      audio.removeEventListener('canplay', handleCanPlay);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
    };
  }, []);

  // High-frequency (~16fps / 60ms) audio time tracker while playing for smooth word-by-word karaoke highlighting
  useEffect(() => {
    if (!audioState.isPlaying) return;
    const intervalId = window.setInterval(() => {
      const audio = audioRef.current;
      if (!audio || audio.paused) return;
      const dur = audio.duration || 0;
      const cur = audio.currentTime || 0;
      if (dur > 0) {
        setAudioState(prev => ({
          ...prev,
          currentTime: cur,
          duration: dur,
          progress: cur / dur
        }));
      }
    }, 60);

    return () => window.clearInterval(intervalId);
  }, [audioState.isPlaying]);

  const handlePlayAudio = (params: {
    surahNomor: number;
    surahNameLatin: string;
    surahNameArab: string;
    ayatNomor: number | null;
    audioUrl: string;
    qariName?: string;
  }) => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.pause();
    audio.src = params.audioUrl;
    audio.load();

    setAudioState({
      isPlaying: true,
      isLoading: true,
      surahNomor: params.surahNomor,
      surahNameLatin: params.surahNameLatin,
      surahNameArab: params.surahNameArab,
      ayatNomor: params.ayatNomor,
      qariName: params.qariName || QARI_OPTIONS[settings.selectedQariKey],
      audioUrl: params.audioUrl,
      progress: 0,
      duration: 0,
      currentTime: 0,
      error: null
    });

    audio.play().catch(() => {
      setAudioState(prev => ({
        ...prev,
        isPlaying: false,
        isLoading: false,
        error: 'Pemutaran audio memerlukan interaksi atau koneksi internet aktif.'
      }));
    });
  };

  const handleTogglePlayPause = () => {
    const audio = audioRef.current;
    if (!audio || !audioState.audioUrl) return;

    if (audioState.isPlaying) {
      audio.pause();
      setAudioState(prev => ({ ...prev, isPlaying: false }));
    } else {
      audio
        .play()
        .then(() => {
          setAudioState(prev => ({ ...prev, isPlaying: true, error: null }));
        })
        .catch(() => {
          setAudioState(prev => ({
            ...prev,
            isPlaying: false,
            error: 'Tidak dapat memutar audio murottal saat ini.'
          }));
        });
    }
  };

  const handleSeekAudio = (ratio: number) => {
    const audio = audioRef.current;
    if (!audio || !audio.duration) return;
    const newTime = ratio * audio.duration;
    audio.currentTime = newTime;
    setAudioState(prev => ({
      ...prev,
      currentTime: newTime,
      progress: ratio
    }));
  };

  const handleCloseAudio = () => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.src = '';
    }
    setAudioState(INITIAL_AUDIO_STATE);
  };

  const navItems: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'beranda', label: 'Beranda', icon: Home },
    { id: 'amaliyah', label: 'Amaliyah', icon: HeartHandshake },
    { id: 'quran', label: "Al-Qur'an", icon: BookOpen },
    { id: 'doa', label: 'Doa', icon: PrayingHandsIcon },
    { id: 'artikel', label: 'Artikel', icon: Newspaper }
  ];

  const isQuranFocusActive = activeTab === 'quran' && isReadingFocusMode;

  const subPageHeader: { title: string; subtitle: string } | null = (() => {
    switch (activeTab) {
      case 'kiblat':
        return {
          title: 'Kompas Arah Kiblat',
          subtitle: `Kalibrasi Presisi · ${selectedCity.name}`
        };
      case 'kalender':
        return {
          title: 'Kalender Hijriah & Jawa',
          subtitle: 'Penanggalan Islam, Pasaran & Hari Besar'
        };
      case 'masjid':
        return {
          title: 'Masjid & Mushola Terdekat',
          subtitle: `Peta Sekitar ${selectedCity.name}`
        };
      case 'jadwal-sholat':
        return {
          title: 'Jadwal Salat & Hisab',
          subtitle: `8 Waktu Ibadah · ${selectedCity.name}`
        };
      case 'majelis':
        return {
          title: 'Majelis Ilmu & Kajian',
          subtitle: `Jadwal Taklim · ${selectedCity.name}`
        };
      case 'kalkulator':
        return {
          title: 'Kalkulator Zakat & Fidyah',
          subtitle: 'Hisab Syariah & Penyaluran Amaliyah'
        };
      case 'mutabaah':
        return {
          title: "Mutaba'ah Yaumiyah",
          subtitle: 'Target Ibadah Harian · SERANU'
        };
      case 'dzikir':
        return {
          title: 'Dzikir & Tasbih',
          subtitle: 'Dzikir Pagi, Petang & Tasbih Digital'
        };
      default:
        return null;
    }
  })();

  return (
    <>
      <SplashScreen isReady={!isAuthInitializing} minDurationMs={1600} />

      {isAuthInitializing ? (
        <div className="min-h-screen bg-[#022c22]" aria-hidden="true" />
      ) : !activeUser ? (
        <AuthScreen onAuthSuccess={handleAuthSuccess} />
      ) : (
        <div className="min-h-screen bg-[#061A14] text-[#F7F4EB] flex flex-col">
      {/* Sub-Page Dedicated Top Bar (Replaces Main SERANU Header on All Quick Access Sub-Pages) */}
      {!isQuranFocusActive && subPageHeader && (
        <SubPageTopBar
          title={subPageHeader.title}
          subtitle={subPageHeader.subtitle}
          onBack={() =>
            setActiveTab(
              activeTab === 'mutabaah' || activeTab === 'dzikir'
                ? subPageReturnTab
                : 'beranda'
            )
          }
        />
      )}

      {/* 3-Zone Top Bar Contract (Shown on Main Tabs; Hidden on Focus Mode & Quick Access Sub-Pages) */}
      {!isQuranFocusActive && !subPageHeader && (
        <header className="sticky top-0 z-30 h-16 bg-[#061A14]/90 backdrop-blur-md border-b border-[#1B4A39] px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: App Identity Logo & Brand Title Seranu V1.0 — Serambi Nusantara */}
          <a
            href="#beranda"
            onClick={e => {
              e.preventDefault();
              setActiveTab('beranda');
            }}
            className="flex items-center gap-3 whitespace-nowrap shrink-0 group"
          >
            {/* Seranu Identity Logo */}
            <div className="w-10 h-10 rounded-xl overflow-hidden border border-[#D4AF37]/50 group-hover:border-[#D4AF37] shadow-md shrink-0 transition-all bg-[#0B2920]">
              <img
                src="./assets/aistudio/1795553028362_4fc77eb2.jpg"
                alt="Logo SERANU V1.0 — Serambi Nusantara"
                className="w-full h-full object-cover scale-110"
              />
            </div>

            <div className="flex flex-col justify-center">
              <div className="flex items-baseline gap-1.5">
                <span className="text-base sm:text-lg font-extrabold tracking-[0.12em] text-[#D4AF37] uppercase leading-tight">
                  SERANU{' '}
                  <span className="text-xs sm:text-sm font-bold text-[#E5C65C]/90 tracking-[0.06em]">
                    V1.0
                  </span>
                </span>
                <span className="hidden sm:inline text-xs font-semibold text-[#D4AF37]/70">
                  —
                </span>
                <span className="hidden sm:inline text-xs font-semibold text-[#EAE3D2]/90 tracking-wide">
                  Serambi Nusantara
                </span>
              </div>
              <span className="sm:hidden text-[11px] font-medium text-[#EAE3D2]/80 tracking-wide leading-tight mt-0.5">
                Serambi Nusantara
              </span>
            </div>
          </a>

          {/* Zone 2: 5 concise single-line text navigation links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#B7C4BC]">
            {navItems.map(item => {
              const isCurrent = activeTab === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={e => {
                    e.preventDefault();
                    handleNavigateTab(item.id);
                  }}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                    isCurrent
                      ? 'text-[#D4AF37] underline underline-offset-8 decoration-[#D4AF37] decoration-2'
                      : 'hover:text-[#F7F4EB]'
                  }`}
                >
                  <span>{item.label}</span>
                  {((item.id === 'artikel' && hasUnreadArtikel) ||
                    (item.id === 'majelis' && hasUnreadMajelis)) && (
                    <span
                      aria-label="Konten baru belum dibaca"
                      className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0"
                    />
                  )}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: PWA Install, Interactive Tour, Settings & Exit Icon Buttons */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <PWAInstallButton compact />

            <button
              type="button"
              onClick={handleStartInteractiveTour}
              aria-label="Panduan Interaktif"
              title="Mulai Panduan Interaktif Layar"
              className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-[#0B2920] border border-[#D4AF37]/45 hover:border-[#D4AF37] text-[#D4AF37] hover:text-[#E5C76B] text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
            >
              <HelpCircle className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Panduan</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (isGuest) {
                  openGuestGate();
                  return;
                }
                openSettingsModal(null);
              }}
              aria-label="Pengaturan"
              title="Pengaturan Aplikasi"
              className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37]/60 text-[#D4AF37] hover:text-[#E5C76B] flex items-center justify-center transition-all cursor-pointer shrink-0"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setIsExitConfirmOpen(true)}
              aria-label="Opsi Keluar"
              title="Keluar Aplikasi atau Keluar Akun"
              className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37]/60 text-[#D4AF37] hover:text-[#E5C76B] flex items-center justify-center transition-all cursor-pointer shrink-0"
            >
              <Power className="w-4 h-4" />
            </button>
          </div>
        </header>
      )}

      {/* Main Content Container with Global Adzan Push Alert Banner & Smooth Tab Transitions */}
      <main
        className={`flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 overflow-x-hidden transition-all ${
          isQuranFocusActive ? 'pt-3 pb-16' : subPageHeader ? 'pt-4 pb-28' : 'pt-5 pb-28'
        }`}
      >
        <AnimatePresence>
          {activeAlert && (
            <motion.div
              key={activeAlert.id}
              initial={{ opacity: 0, y: -14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              role="alert"
              className="mb-5 rounded-3xl bg-gradient-to-r from-[#174D3B] via-[#123D2F] to-[#0D2E23] border-2 border-[#D4AF37] p-5 sm:p-6 shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[#D4AF37] text-[#061A14] flex items-center justify-center shrink-0 shadow-md">
                  <BellRing className={`w-6 h-6 ${adzanPlayback.isPlaying ? 'animate-bounce' : ''}`} />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#D4AF37]">
                    <span>Panggilan Waktu Ibadah</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {activeAlert.deliveryChannel === 'service-worker'
                        ? 'Push PWA Latar Belakang'
                        : activeAlert.browserNotifSent
                        ? 'Notifikasi Sistem Terkirim'
                        : 'Pengingat Dalam Aplikasi'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#EAE3D2]">{activeAlert.hisabMethodName}</span>
                  </div>
                  <h3 className="text-lg font-bold text-[#F7F4EB] mt-0.5">
                    {activeAlert.title}{' '}
                    <span className="font-arabic text-xl text-[#D4AF37] ml-1">
                      ({activeAlert.arabicLabel})
                    </span>
                  </h3>
                  <p className="text-sm text-[#EAE3D2] mt-1 leading-relaxed">
                    {activeAlert.message}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-end sm:self-center shrink-0">
                {adzanPlayback.isPlaying ? (
                  <button
                    type="button"
                    onClick={() => stopAdzanSound()}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D4AF37] text-[#061A14] hover:bg-[#E5C76B] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <VolumeX className="w-4 h-4" />
                    <span>Hentikan Adzan</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      void playAdzanSound(
                        activeAlert.adzanSound,
                        activeAlert.prayerKey,
                        activeAlert.prayerLabel,
                        true
                      )
                    }
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D4AF37] text-[#061A14] hover:bg-[#E5C76B] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Putar Suara Adzan</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleDismissActiveAlert}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#061A14]/80 border border-[#D4AF37]/40 hover:border-[#D4AF37] text-xs font-semibold text-[#D4AF37] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <X className="w-4 h-4" />
                  <span>Tutup</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="will-change-[transform,opacity]"
          >
            {activeTab === 'beranda' && (
              <BerandaTab
                selectedCity={selectedCity}
                onSelectCity={setSelectedCity}
                onNavigateTab={handleNavigateTab}
                onOpenKalkulator={handleOpenKalkulatorFromBeranda}
                onOpenAmaliyahSubTab={handleOpenAmaliyahSubTabFromBeranda}
                onOpenArticle={handleOpenArticleFromBeranda}
                settings={settings}
                reminders={reminders}
                onTogglePrayerReminder={handleTogglePrayerReminder}
                onToggleAllReminders={handleToggleAllReminders}
                hasUnreadMajelis={hasUnreadMajelis}
                activeUser={activeUser}
                onQuickAccessPrefsUpdated={handleQuickAccessPrefsUpdated}
                onOpenSettings={() => openSettingsModal('pengguna')}
                articlesSyncVersion={articlesSyncVersion}
                majelisSyncVersion={majelisSyncVersion}
              />
            )}

            {activeTab === 'quran' && (
              <QuranTab
                audioState={audioState}
                settings={settings}
                onUpdateSettings={handleUpdateSettings}
                onOpenSettings={() => openSettingsModal('quran')}
                onPlayAudio={handlePlayAudio}
                onTogglePlayPause={handleTogglePlayPause}
                isReadingFocusMode={isReadingFocusMode}
                onToggleReadingFocusMode={(next?: boolean) =>
                  setIsReadingFocusMode(prev => (typeof next === 'boolean' ? next : !prev))
                }
                userId={authenticatedUserId}
                isGuest={isGuest}
                onRequireAuth={openGuestGate}
              />
            )}

            {activeTab === 'amaliyah' && !isGuest && (
              <AmaliyahTab
                selectedCity={selectedCity}
                userId={authenticatedUserId}
                userName={authenticatedUserName}
                initialSubTab={amaliyahInitialSubTab}
                onConsumeInitialSubTab={() => setAmaliyahInitialSubTab(null)}
                externalPrefill={amaliyahDonationPrefill}
                onConsumeExternalPrefill={() => setAmaliyahDonationPrefill(null)}
                onNavigateTab={handleNavigateTab}
                isGuest={isGuest}
                onRequireAuth={openGuestGate}
                donationsSyncVersion={donationsSyncVersion}
                liveDonationUpdates={liveDonationUpdates}
              />
            )}

            {activeTab === 'mutabaah' && (
              <MutabaahPage
                userId={authenticatedUserId}
                isGuest={isGuest}
                onRequireAuth={openGuestGate}
                onOpenDzikir={() => handleNavigateTab('dzikir')}
              />
            )}

            {activeTab === 'dzikir' && (
              <DzikirTasbihPage
                userId={authenticatedUserId}
                isGuest={isGuest}
                onRequireAuth={openGuestGate}
              />
            )}

            {activeTab === 'kiblat' && (
              <KiblatTab
                selectedCity={selectedCity}
                onSelectCity={setSelectedCity}
                majelisSyncVersion={majelisSyncVersion}
              />
            )}

            {activeTab === 'majelis' && !isGuest && (
              <MajelisTab
                selectedCity={selectedCity}
                userId={authenticatedUserId}
                majelisSyncVersion={majelisSyncVersion}
              />
            )}

            {activeTab === 'kalender' && (
              <HijriCalendarModal
                isOpen={true}
                asPage
                onClose={() => setActiveTab('beranda')}
                showPasaranJawa={settings.showPasaranJawa}
              />
            )}

            {activeTab === 'masjid' && (
              <NearbyMosqueMapModal
                isOpen={true}
                asPage
                initialFilter="masjid"
                selectedCity={selectedCity}
                onSelectCity={setSelectedCity}
                onUpdateUserCoords={(lat, lng) =>
                  setSelectedCity(prev => ({
                    ...prev,
                    latitude: Number(lat.toFixed(4)),
                    longitude: Number(lng.toFixed(4))
                  }))
                }
                onClose={() => setActiveTab('beranda')}
              />
            )}

            {activeTab === 'jadwal-sholat' && (
              <JadwalSholatPage
                selectedCity={selectedCity}
                onSelectCity={setSelectedCity}
                settings={settings}
                reminders={reminders}
                onTogglePrayerReminder={handleTogglePrayerReminder}
                onToggleAllReminders={handleToggleAllReminders}
                onOpenSettings={() => openSettingsModal('hisab')}
              />
            )}

            {activeTab === 'kalkulator' && !isGuest && (
              <AmaliyahTab
                selectedCity={selectedCity}
                userId={authenticatedUserId}
                userName={authenticatedUserName}
                standaloneCalculatorMode
                onExternalProceedToDonation={handleProceedFromKalkulatorToDonation}
                isGuest={isGuest}
                onRequireAuth={openGuestGate}
                donationsSyncVersion={donationsSyncVersion}
                liveDonationUpdates={liveDonationUpdates}
              />
            )}

            {activeTab === 'doa' && (
              <DoaTab
                userId={authenticatedUserId}
                isGuest={isGuest}
                onRequireAuth={openGuestGate}
                articlesSyncVersion={articlesSyncVersion}
                majelisSyncVersion={majelisSyncVersion}
              />
            )}

            {activeTab === 'artikel' && (
              <ArtikelTab
                initialArticleId={selectedArticleId}
                onClearInitialArticle={() => setSelectedArticleId(null)}
                userId={authenticatedUserId}
                isGuest={isGuest}
                onRequireAuth={openGuestGate}
                articlesSyncVersion={articlesSyncVersion}
                majelisSyncVersion={majelisSyncVersion}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Notifikasi Lembut Real-Time saat Pembayaran Zakat/Donasi Diverifikasi Pengurus */}
      <AnimatePresence>
        {verifiedToast && (
          <motion.div
            key={verifiedToast.id}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.97 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[70] w-[calc(100%-2rem)] max-w-md rounded-2xl bg-[#0B2920]/95 backdrop-blur-md border border-[#D4AF37]/65 px-4 py-3.5 shadow-2xl flex items-start gap-3"
          >
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/45 text-emerald-300 flex items-center justify-center shrink-0 mt-0.5">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <p className="text-xs sm:text-sm font-medium text-[#F7F4EB] leading-relaxed flex-1">
              {verifiedToast.message}
            </p>
            <button
              type="button"
              onClick={dismissVerifiedToast}
              aria-label="Tutup notifikasi verifikasi"
              className="p-1.5 rounded-lg text-[#B7C4BC] hover:text-[#F7F4EB] hover:bg-[#154636]/70 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Streaming Audio Mini Player */}
      <MiniAudioPlayer
        audioState={audioState}
        onTogglePlayPause={handleTogglePlayPause}
        onSeek={handleSeekAudio}
        onClose={handleCloseAudio}
      />

      {/* Minimalist Bottom Navigation Bar (5 Uniform Main Tabs with Deep 64px Top Gradient Scrim) */}
      {!isQuranFocusActive && (
        <div className="fixed bottom-0 left-0 right-0 z-40 pt-16 pointer-events-none">
          <div
            aria-hidden="true"
            className="seranu-bottom-nav-scrim absolute inset-0 pointer-events-none"
          />
          <nav
            data-tour="bottom-nav-bar"
            aria-label="Navigasi Utama SERANU V1.0 — Serambi Nusantara"
            className="relative h-16 pointer-events-auto"
          >
            <div className="max-w-xl mx-auto h-full grid grid-cols-5 items-stretch px-1 sm:px-2">
              {navItems.map(item => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigateTab(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className="relative z-10 w-full min-w-0 h-full flex flex-col items-center justify-center pt-1 pb-1.5 px-0.5 transition-colors cursor-pointer group focus:outline-none overflow-hidden"
                  >
                    <div className="relative inline-flex items-center justify-center">
                      <Icon
                        className={`w-5 h-5 shrink-0 transition-colors duration-200 ${
                          isActive
                            ? 'text-[#E5C65C] stroke-[2.2]'
                            : 'text-[#F7F4EB]/55 group-hover:text-[#F7F4EB]/85'
                        }`}
                      />
                      {((item.id === 'artikel' && hasUnreadArtikel) ||
                        (item.id === 'majelis' && hasUnreadMajelis)) && (
                        <span
                          aria-label="Konten baru belum dibaca"
                          className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-[#061A14]"
                        />
                      )}
                    </div>
                    <span
                      className={`max-w-full truncate uppercase text-[10px] sm:text-[11px] tracking-[0.04em] leading-tight mt-1.5 whitespace-nowrap transition-colors duration-200 ${
                        isActive
                          ? 'font-semibold text-[#E5C65C]'
                          : 'font-medium text-[#F7F4EB]/55 group-hover:text-[#F7F4EB]/85'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>
        </div>
      )}

      {/* Panel Modal Pengaturan (Hanya dirender untuk Pengguna Terdaftar) */}
      {!isGuest && (
        <SettingsModal
          isOpen={isSettingsModalOpen}
          initialSection={settingsInitialSection}
          onClose={() => {
            setIsSettingsModalOpen(false);
            setSettingsInitialSection(null);
          }}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onResetSettings={handleResetSettings}
          reminders={reminders}
          onTogglePrayerReminder={handleTogglePrayerReminder}
          onToggleAllReminders={handleToggleAllReminders}
          leadMinutes={leadMinutes}
          onChangeLeadMinutes={setLeadMinutes}
          onTestReminder={handleTestReminder}
          onResyncPwaPush={resyncScheduleToPwa}
          pwaPushStatus={pwaPushStatus}
          adzanPlayback={adzanPlayback}
          activeHisabMethodName={getHisabMethodName(settings.hisabMethod)}
          nightThemeWindow={nightThemeWindow}
          isMalamSyahduActive={isMalamSyahduActive}
          cityName={selectedCity.name}
          activeUser={activeUser}
          onUpdateNickname={handleUpdateNickname}
          onUpdateProfile={handleUpdateProfile}
          onAvatarUpdated={handleAvatarUpdated}
          onLogout={handleLogout}
          onExitApp={handleRequestCloseApp}
          onRequireAuth={openGuestGate}
        />
      )}

      {/* Modal Soft-Gate Khusus Mode Tamu */}
      <GuestGateModal
        isOpen={isGuestGateOpen}
        onClose={() => setIsGuestGateOpen(false)}
        onProceedToAuth={handleProceedToAuthFromGate}
      />

      {/* Indikator Mode Offline PWA */}
      <OfflineIndicator />

      {/* Panduan Interaktif Non-Tekstual (Real-Time Floating Callout & Visual Pointer) */}
      <InteractiveTourOverlay
        isOpen={isTourOpen}
        onClose={() => setIsTourOpen(false)}
      />

      {/* Dialog Pilihan Keluar dari Tombol Sudut Atas (Terpisah antara Keluar Aplikasi & Keluar Akun) */}
      <AnimatePresence>
        {isExitConfirmOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center px-6"
            role="dialog"
            aria-modal="true"
            aria-labelledby="header-exit-options-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setIsExitConfirmOpen(false)}
              className="fixed inset-0 bg-[#04120E]/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 w-full max-w-[350px] rounded-2xl bg-[#0B2920] border border-[#D4AF37]/35 p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#D4AF37] flex items-center justify-center shrink-0">
                    <Power className="w-5 h-5" />
                  </div>
                  <div>
                    <h2
                      id="header-exit-options-title"
                      className="text-sm font-bold text-[#F7F4EB]"
                    >
                      Pilih Tindakan Keluar
                    </h2>
                    <p className="text-xs text-[#EAE3D2]/75 mt-0.5 leading-relaxed">
                      Tutup jendela aplikasi atau akhiri sesi akun Anda.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsExitConfirmOpen(false)}
                  aria-label="Tutup dialog"
                  className="p-1.5 rounded-lg text-[#B7C4BC] hover:text-[#F7F4EB] hover:bg-[#10362A] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5">
                {/* Opsi A: Keluar Aplikasi (netral / emas lembut — sesi login tetap tersimpan) */}
                <button
                  type="button"
                  onClick={handleRequestCloseApp}
                  className="w-full min-h-[52px] px-4 py-3 rounded-xl bg-[#071F18] hover:bg-[#10362A] border border-[#D4AF37]/45 hover:border-[#D4AF37] text-left flex items-center gap-3 transition-all cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[#D4AF37] flex items-center justify-center shrink-0">
                    <Power className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#F7F4EB]">Keluar Aplikasi</p>
                    <p className="text-[11px] text-[#B7C4BC] leading-snug mt-0.5">
                      Tutup SERANU, sesi login tetap tersimpan.
                    </p>
                  </div>
                </button>

                {/* Opsi B: Keluar Akun / Logout (merah lembut — hapus sesi autentikasi Supabase) */}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full min-h-[52px] px-4 py-3 rounded-xl bg-rose-950/40 hover:bg-rose-900/50 border border-rose-400/35 hover:border-rose-400/65 text-left flex items-center gap-3 transition-all cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-lg bg-rose-500/15 border border-rose-400/35 text-rose-300 flex items-center justify-center shrink-0">
                    <LogOut className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-rose-200">
                      {activeUser.isGuest ? 'Keluar Mode Tamu' : 'Keluar Akun (Logout)'}
                    </p>
                    <p className="text-[11px] text-rose-200/75 leading-snug mt-0.5">
                      {activeUser.isGuest
                        ? 'Kembali ke layar masuk / pendaftaran.'
                        : 'Hapus sesi akun & kembali ke layar login.'}
                    </p>
                  </div>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsExitConfirmOpen(false)}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#071F18] border border-[#1B4A39] hover:border-[#D4AF37]/40 text-xs font-semibold text-[#B7C4BC] hover:text-[#F7F4EB] transition-all cursor-pointer"
              >
                Batal
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Dialog Konfirmasi Singkat: Keluar Aplikasi (Sesi Tetap Tersimpan) */}
      <AnimatePresence>
        {isCloseAppConfirmOpen && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center px-6"
            role="dialog"
            aria-modal="true"
            aria-labelledby="close-app-confirm-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setIsCloseAppConfirmOpen(false)}
              className="fixed inset-0 bg-[#04120E]/85 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 w-full max-w-[340px] rounded-2xl bg-[#0B2920] border border-[#D4AF37]/45 p-5 shadow-2xl"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#D4AF37] flex items-center justify-center shrink-0">
                  <Power className="w-5 h-5" />
                </div>
                <div>
                  <h2
                    id="close-app-confirm-title"
                    className="text-sm font-bold text-[#F7F4EB]"
                  >
                    Keluar Aplikasi
                  </h2>
                  <p className="text-xs text-[#EAE3D2]/85 mt-1 leading-relaxed">
                    Tutup aplikasi SERANU sekarang? Sesi akun Anda tetap tersimpan.
                  </p>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsCloseAppConfirmOpen(false)}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-[#071F18] border border-[#1B4A39] hover:border-[#D4AF37]/50 text-xs font-semibold text-[#EAE3D2] transition-all cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={exitApplication}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C76B] text-[#061A14] text-xs font-bold transition-all cursor-pointer"
                >
                  Ya, Tutup Aplikasi
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Layar Penutup Cadangan (Jika sistem Android menahan window.close()) */}
      <AnimatePresence>
        {isAppClosedScreenOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-0 z-[200] bg-gradient-to-b from-[#04120E] via-[#061A14] to-[#020B08] flex flex-col items-center justify-center px-6 text-center"
            role="status"
            aria-live="polite"
          >
            <div className="w-full max-w-sm rounded-3xl bg-[#0B2920]/90 border border-[#D4AF37]/35 p-7 shadow-2xl space-y-5">
              <div className="w-16 h-16 mx-auto rounded-2xl overflow-hidden border border-[#D4AF37]/55 shadow-lg bg-[#061A14]">
                <img
                  src="./assets/aistudio/1795553028362_4fc77eb2.jpg"
                  alt="SERANU"
                  className="w-full h-full object-cover scale-110"
                />
              </div>

              <div className="space-y-2">
                <h2 className="text-lg font-bold text-[#F7F4EB]">
                  Aplikasi Ditutup
                </h2>
                <p className="text-xs text-[#EAE3D2]/85 leading-relaxed">
                  Tekan tombol Back/Home untuk kembali ke layar utama. Sesi akun Anda tetap tersimpan dengan aman.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsAppClosedScreenOpen(false)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#071F18] hover:bg-[#10362A] border border-[#D4AF37]/45 text-xs font-semibold text-[#D4AF37] hover:text-[#E5C76B] transition-all cursor-pointer"
              >
                Buka Kembali SERANU
              </button>
            </div>
          </motion.div>
        )}
        </AnimatePresence>
        </div>
      )}
    </>
  );
}
