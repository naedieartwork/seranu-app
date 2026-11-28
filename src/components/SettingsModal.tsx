import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { SlideUpModal } from './SlideUpModal';
import {
  X,
  Sliders,
  User,
  BookOpen,
  Clock,
  Volume2,
  Handshake,
  RotateCcw,
  Check,
  Send,
  Mail,
  Bell,
  BellOff,
  BellRing,
  Moon,
  Sun,
  Sparkles,
  VolumeX,
  Radio,
  ShieldCheck,
  ChevronDown,
  MapPin,
  LogIn,
  LogOut,
  Power,
  Lock,
  Phone,
  Loader2,
  AlertCircle,
  Save,
  Camera,
  Trash2
} from 'lucide-react';

const WhatsAppIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2zm5.82 14.01c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.14.11-1.84-.11-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.29-5.06-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.6-.37.8-.37.2 0 .4 0 .58.01.19.01.44-.07.69.53.25.6.86 2.09.94 2.24.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.17-.32.39-.45.52-.15.15-.31.31-.13.61.18.3.79 1.3 1.7 2.11 1.17 1.04 2.15 1.37 2.45 1.52.3.15.48.13.66-.08.18-.2.76-.89.96-1.19.2-.3.4-.25.68-.15.28.1 1.77.83 2.07.98.3.15.5.22.58.35.08.13.08.74-.16 1.42z" />
  </svg>
);
import {
  ADZAN_SOUND_OPTIONS,
  AdzanSoundId,
  AppSettings,
  ArabicFontSize,
  DEFAULT_APP_SETTINGS,
  HISAB_METHODS,
  HisabMethodId,
  QARI_OPTIONS,
  QariKey,
  ThemeMode
} from '../types/islamic';
import { NightThemeWindow } from '../utils/islamicUtils';
import {
  AdzanPlaybackState,
  playAdzanSound,
  stopAdzanSound,
  unlockAdzanAudio
} from '../utils/adzanAudio';
import {
  getBrowserNotificationPermission,
  PrayerKey,
  PrayerReminderSettings,
  PwaBackgroundPushStatus,
  requestBrowserNotificationPermission
} from '../utils/notificationUtils';
import { TajwidArabicText, TajwidLegend } from './TajwidArabicText';
import { PWAInstallButton } from './PWAInstallButton';
import { UserAvatar } from './UserAvatar';
import { AvatarCropperModal } from './AvatarCropperModal';
import {
  ActiveUserSession,
  removeUserAvatar,
  uploadAndSaveCroppedAvatarBlob,
  validateAvatarFile
} from '../utils/authStorage';

export type SettingsSectionId =
  | 'tema'
  | 'pengguna'
  | 'quran'
  | 'hisab'
  | 'adzan'
  | 'qori'
  | 'tentang';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSection?: SettingsSectionId | null;
  settings: AppSettings;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onResetSettings: () => void;
  reminders: PrayerReminderSettings;
  onTogglePrayerReminder: (key: PrayerKey, label: string) => void;
  onToggleAllReminders: () => void;
  leadMinutes: number;
  onChangeLeadMinutes: (minutes: number) => void;
  onTestReminder: () => void;
  onResyncPwaPush?: () => Promise<void>;
  pwaPushStatus?: PwaBackgroundPushStatus;
  adzanPlayback?: AdzanPlaybackState;
  activeHisabMethodName?: string;
  nightThemeWindow?: NightThemeWindow;
  isMalamSyahduActive?: boolean;
  cityName?: string;
  activeUser?: ActiveUserSession | null;
  onUpdateNickname?: (nickname: string) => void;
  onUpdateProfile?: (updates: {
    full_name: string;
    phone?: string;
    city_name?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onAvatarUpdated?: (avatarUrl: string | null) => void;
  onLogout?: () => void;
  onExitApp?: () => void;
  onRequireAuth?: () => void;
}

const FONT_SIZE_OPTIONS: { id: ArabicFontSize; label: string; stepIndex: number; previewClass: string }[] = [
  { id: 'kecil', label: 'Kecil', stepIndex: 0, previewClass: 'text-2xl leading-[2.1]' },
  { id: 'sedang', label: 'Sedang', stepIndex: 1, previewClass: 'text-3xl leading-[2.25]' },
  { id: 'besar', label: 'Besar', stepIndex: 2, previewClass: 'text-4xl leading-[2.4]' }
];

const PRAYER_REMINDER_LABELS: { key: PrayerKey; label: string }[] = [
  { key: 'Imsak', label: 'Imsak' },
  { key: 'Fajr', label: 'Subuh' },
  { key: 'Sunrise', label: 'Terbit' },
  { key: 'Dhuha', label: 'Dhuha' },
  { key: 'Dhuhr', label: 'Dzuhur' },
  { key: 'Asr', label: 'Ashar' },
  { key: 'Maghrib', label: 'Maghrib' },
  { key: 'Isha', label: 'Isya' }
];

interface AccordionItemProps {
  id: SettingsSectionId;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  isExpanded: boolean;
  onToggle: (id: SettingsSectionId) => void;
  sectionRef?: React.RefObject<HTMLElement | null>;
  highlightGold?: boolean;
  children: React.ReactNode;
}

const AccordionSection: React.FC<AccordionItemProps> = ({
  id,
  title,
  subtitle,
  icon: Icon,
  isExpanded,
  onToggle,
  sectionRef,
  highlightGold = false,
  children
}) => {
  const panelId = `settings-accordion-panel-${id}`;
  const headerId = `settings-accordion-header-${id}`;

  return (
    <section
      ref={sectionRef}
      id={`settings-section-${id}`}
      className={`rounded-2xl bg-[#10362A]/85 transition-colors overflow-hidden ${
        highlightGold || isExpanded
          ? 'border border-[#D4AF37]/55 shadow-[0_6px_22px_rgba(0,0,0,0.2)]'
          : 'border border-[#1B4A39] hover:border-[#D4AF37]/35'
      }`}
    >
      <button
        id={headerId}
        type="button"
        aria-expanded={isExpanded}
        aria-controls={panelId}
        onClick={() => onToggle(id)}
        className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#154636]/45 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/60"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
              isExpanded
                ? 'bg-[#D4AF37] text-[#061A14] border-[#D4AF37]'
                : 'bg-[#0B2920] text-[#D4AF37] border-[#1B4A39]'
            }`}
          >
            <Icon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[#F7F4EB] leading-snug truncate">
              {title}
            </h3>
            <p className="text-[11px] text-[#B7C4BC] truncate mt-0.5">{subtitle}</p>
          </div>
        </div>

        <ChevronDown
          className={`w-4 h-4 text-[#D4AF37] shrink-0 transition-transform duration-200 ${
            isExpanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            id={panelId}
            role="region"
            aria-labelledby={headerId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="px-4 sm:px-5 pb-5 pt-3 border-t border-[#1B4A39]/80 space-y-4">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  initialSection = null,
  settings,
  onUpdateSettings,
  onResetSettings,
  reminders,
  onTogglePrayerReminder,
  onToggleAllReminders,
  leadMinutes,
  onChangeLeadMinutes,
  onTestReminder,
  onResyncPwaPush,
  pwaPushStatus,
  adzanPlayback,
  activeHisabMethodName = 'Kemenag RI / MABIMS',
  nightThemeWindow,
  isMalamSyahduActive = false,
  cityName = 'Cirebon',
  activeUser = null,
  onUpdateNickname,
  onUpdateProfile,
  onAvatarUpdated,
  onLogout,
  onExitApp,
  onRequireAuth
}) => {
  const isGuest = Boolean(activeUser?.isGuest);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs: Record<SettingsSectionId, React.RefObject<HTMLElement | null>> = {
    tema: useRef<HTMLElement | null>(null),
    pengguna: useRef<HTMLElement | null>(null),
    quran: useRef<HTMLElement | null>(null),
    hisab: useRef<HTMLElement | null>(null),
    adzan: useRef<HTMLElement | null>(null),
    qori: useRef<HTMLElement | null>(null),
    tentang: useRef<HTMLElement | null>(null)
  };

  const [activeSection, setActiveSection] = useState<SettingsSectionId | null>(null);

  const [isSponsorFormOpen, setIsSponsorFormOpen] = useState<boolean>(false);
  const [orgName, setOrgName] = useState<string>('');
  const [contactInfo, setContactInfo] = useState<string>('');
  const [sponsorMessage, setSponsorMessage] = useState<string>('');
  const [sponsorSubmitted, setSponsorSubmitted] = useState<boolean>(false);
  const [copiedEmail, setCopiedEmail] = useState<boolean>(false);

  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(
    () => getBrowserNotificationPermission()
  );
  const [notifStatusBanner, setNotifStatusBanner] = useState<string | null>(null);
  const [nicknameDraft, setNicknameDraft] = useState<string>(
    activeUser?.nickname || settings.userName || 'Sahabat'
  );
  const [phoneDraft, setPhoneDraft] = useState<string>(activeUser?.phone || '');
  const [cityDraft, setCityDraft] = useState<string>(activeUser?.cityName || cityName);
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);
  const [profileSaveFeedback, setProfileSaveFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState<boolean>(false);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState<boolean>(false);
  const [isRemovingAvatar, setIsRemovingAvatar] = useState<boolean>(false);
  const [pendingCropFile, setPendingCropFile] = useState<File | null>(null);
  const [cropError, setCropError] = useState<string | null>(null);
  const [avatarFeedback, setAvatarFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const toggleSection = (id: SettingsSectionId) => {
    setActiveSection(prev => (prev === id ? null : id));
  };

  useEffect(() => {
    if (!isOpen) {
      setPendingCropFile(null);
      setCropError(null);
      return;
    }

    setNicknameDraft(activeUser?.nickname || settings.userName || 'Sahabat');
    setPhoneDraft(activeUser?.phone || '');
    setCityDraft(activeUser?.cityName || cityName);
    setProfileSaveFeedback(null);
    setAvatarFeedback(null);
    setPendingCropFile(null);
    setCropError(null);
    setIsLogoutConfirmOpen(false);

    // Semua kategori tertutup saat dibuka dari tombol Pengaturan biasa;
    // buka langsung bagian Profil jika dibuka dari ketukan Avatar di Beranda.
    setActiveSection(initialSection === 'pengguna' ? 'pengguna' : null);

    const scrollToTargetSection = () => {
      const container = scrollContainerRef.current;
      if (!container) return;

      const targetRef = initialSection ? sectionRefs[initialSection]?.current : null;
      if (targetRef) {
        const containerRect = container.getBoundingClientRect();
        const targetRect = targetRef.getBoundingClientRect();
        const relativeTop = targetRect.top - containerRect.top + container.scrollTop - 16;
        container.scrollTop = Math.max(0, relativeTop);
      } else {
        container.scrollTop = 0;
      }
    };

    const rafId = window.requestAnimationFrame(scrollToTargetSection);
    const timeoutId = window.setTimeout(scrollToTargetSection, 120);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
    };
  }, [isOpen, initialSection]);

  const currentFontStep =
    FONT_SIZE_OPTIONS.find(f => f.id === settings.arabicFontSize)?.stepIndex ?? 1;
  const currentPreviewClass =
    FONT_SIZE_OPTIONS.find(f => f.id === settings.arabicFontSize)?.previewClass ??
    'text-3xl leading-[2.25]';

  const activeReminderCount = Object.values(reminders).filter(Boolean).length;
  const activeAdzanOption =
    ADZAN_SOUND_OPTIONS.find(o => o.id === (settings.adzanSound || 'adzan-makkah')) ||
    ADZAN_SOUND_OPTIONS[0];
  const displayUserName =
    activeUser?.nickname?.trim() || settings.userName?.trim() || 'Naedie';
  const displayUsername = activeUser?.username || 'pengguna';
  const displayAccountIdentifier = activeUser?.email
    ? activeUser.email
    : displayUsername.includes('@')
      ? displayUsername
      : `@${displayUsername}`;
  const userInitial = displayUserName.charAt(0).toUpperCase() || 'S';

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest || isSavingProfile) return;
    const trimmedName = nicknameDraft.trim();
    if (trimmedName.length < 2) {
      setProfileSaveFeedback({
        type: 'error',
        message: 'Nama lengkap minimal terdiri dari 2 karakter.'
      });
      return;
    }

    setIsSavingProfile(true);
    setProfileSaveFeedback(null);
    try {
      if (onUpdateProfile) {
        const res = await onUpdateProfile({
          full_name: trimmedName,
          phone: phoneDraft.trim(),
          city_name: cityDraft.trim() || cityName
        });
        if (!res.ok) {
          setProfileSaveFeedback({
            type: 'error',
            message: res.error || 'Gagal menyimpan profil ke server.'
          });
        } else {
          setProfileSaveFeedback({
            type: 'success',
            message: 'Profil Anda berhasil disimpan dan disinkronkan.'
          });
        }
      } else {
        onUpdateNickname?.(trimmedName);
        onUpdateSettings({ userName: trimmedName });
        setProfileSaveFeedback({
          type: 'success',
          message: 'Profil diperbarui.'
        });
      }
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSelectAvatarFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    e.target.value = '';
    if (!selectedFile || isGuest || !activeUser?.id || isUploadingAvatar) return;

    const validationError = validateAvatarFile(selectedFile);
    if (validationError) {
      setAvatarFeedback({
        type: 'error',
        message: validationError
      });
      return;
    }

    setAvatarFeedback(null);
    setCropError(null);
    setPendingCropFile(selectedFile);
  };

  const handleCancelAvatarCrop = () => {
    if (isUploadingAvatar) return;
    setPendingCropFile(null);
    setCropError(null);
  };

  const handleConfirmCroppedAvatar = async (croppedBlob: Blob) => {
    if (isGuest || !activeUser?.id || isUploadingAvatar) return;

    setIsUploadingAvatar(true);
    setCropError(null);
    setAvatarFeedback(null);
    try {
      const res = await uploadAndSaveCroppedAvatarBlob(
        activeUser.id,
        croppedBlob,
        activeUser.email || (activeUser.username.includes('@') ? activeUser.username : undefined)
      );
      if (!res.ok) {
        setCropError(res.error);
      } else {
        onAvatarUpdated?.(res.avatarUrl);
        setPendingCropFile(null);
        setCropError(null);
        setAvatarFeedback({
          type: 'success',
          message: 'Foto profil berhasil dipotong dan disimpan.'
        });
      }
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (isGuest || !activeUser?.id || isRemovingAvatar || isUploadingAvatar) return;

    setIsRemovingAvatar(true);
    setAvatarFeedback(null);
    try {
      const res = await removeUserAvatar(activeUser.id);
      if (!res.ok) {
        setAvatarFeedback({
          type: 'error',
          message: res.error
        });
      } else {
        onAvatarUpdated?.(null);
        setAvatarFeedback({
          type: 'success',
          message: 'Foto profil telah dihapus.'
        });
      }
    } finally {
      setIsRemovingAvatar(false);
    }
  };

  const handleSliderFontChange = (step: number) => {
    const found = FONT_SIZE_OPTIONS.find(f => f.stepIndex === step);
    if (found) {
      onUpdateSettings({ arabicFontSize: found.id });
    }
  };

  const handleRequestPermission = async () => {
    if (isGuest) {
      onRequireAuth?.();
      return;
    }
    const res = await requestBrowserNotificationPermission();
    setNotifPermission(res.permission);
    setNotifStatusBanner(res.message);
    if (onResyncPwaPush) {
      await onResyncPwaPush();
    }
  };

  const handlePreviewAdzan = (soundId: AdzanSoundId) => {
    unlockAdzanAudio();
    if (adzanPlayback?.isPlaying && adzanPlayback.soundId === soundId) {
      stopAdzanSound();
      return;
    }
    void playAdzanSound(soundId, 'Maghrib', 'Pratinjau Adzan', true);
  };

  const handleSponsorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgName.trim()) return;
    setSponsorSubmitted(true);
    setTimeout(() => {
      setOrgName('');
      setContactInfo('');
      setSponsorMessage('');
    }, 300);
  };

  const handleCopyPartnerEmail = async () => {
    try {
      await navigator.clipboard.writeText('kemitraan@seranu.id');
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      setCopiedEmail(false);
    }
  };

  return (
    <>
      <SlideUpModal
        isOpen={isOpen}
        onClose={pendingCropFile ? () => {} : onClose}
        ariaLabel="Pengaturan SERANU V1.0"
        panelClassName="w-full max-w-2xl rounded-t-3xl sm:rounded-3xl bg-[#0B2920] border-t sm:border border-[#D4AF37]/40 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden"
      >
      {/* Modal Header with Drag Handle */}
      <div className="px-6 pt-3 pb-4 bg-[#082018]/95 border-b border-[#1B4A39]">
        <div className="w-11 h-1.5 bg-[#1B4A39] rounded-full mx-auto mb-3" />
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#10362A] border border-[#D4AF37]/35 flex items-center justify-center text-[#D4AF37] shrink-0">
              <Sliders className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#F7F4EB] truncate">
                Pengaturan SERANU V1.0 — Serambi Nusantara
              </h2>
              <p className="text-xs text-[#B7C4BC] line-clamp-1">
                Ketuk setiap kategori di bawah untuk memperluas atau menciutkan pengaturan
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Pengaturan"
            className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37] text-[#EAE3D2] hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Accordion Settings Body */}
      <div ref={scrollContainerRef} className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-3">
        {/* 0. PENGATURAN TEMA APLIKASI */}
        <AccordionSection
          id="tema"
          title="Pengaturan Tema Aplikasi"
          subtitle={`Model: ${
            (settings.themeMode || 'otomatis') === 'otomatis'
              ? 'Otomatis Waktu'
              : settings.themeMode === 'malam-syahdu'
              ? 'Malam Syahdu'
              : 'Mode Normal'
          } · ${isMalamSyahduActive ? 'Malam Syahdu Aktif' : 'Hijau Zamrud'}`}
          icon={Moon}
          isExpanded={activeSection === 'tema'}
          onToggle={toggleSection}
          sectionRef={sectionRefs.tema}
          highlightGold={activeSection === 'tema'}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#EAE3D2]">
              Pilih Model Tema Tampilan Aplikasi:
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${
                isMalamSyahduActive
                  ? 'bg-[#D4AF37]/20 border-[#D4AF37]/60 text-[#E5C65C]'
                  : 'bg-[#0B2920] border-[#1B4A39] text-[#B7C4BC]'
              }`}
            >
              {isMalamSyahduActive ? 'Malam Syahdu Aktif' : 'Mode Normal (Zamrud)'}
            </span>
          </div>

          <p className="text-xs text-[#B7C4BC] leading-relaxed">
            Dalam model <strong className="text-[#EAE3D2]">Otomatis Waktu</strong>, aplikasi mendeteksi jadwal salat wilayah <strong className="text-[#EAE3D2]">{cityName}</strong> dan mengaktifkan palet warna <strong className="text-[#D4AF37]">Malam Syahdu</strong> saat memasuki waktu <strong className="text-[#EAE3D2]">Maghrib ({nightThemeWindow?.maghribTime || '17:58'})</strong> hingga <strong className="text-[#EAE3D2]">Subuh ({nightThemeWindow?.fajrTime || '04:22'})</strong>.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(
              [
                {
                  id: 'otomatis' as ThemeMode,
                  title: 'Otomatis Waktu',
                  subtitle: `Maghrib ${nightThemeWindow?.maghribTime || '17:58'} – Subuh ${
                    nightThemeWindow?.fajrTime || '04:22'
                  }`,
                  icon: Sparkles
                },
                {
                  id: 'normal' as ThemeMode,
                  title: 'Mode Normal',
                  subtitle: 'Hijau Zamrud Nusantara',
                  icon: Sun
                },
                {
                  id: 'malam-syahdu' as ThemeMode,
                  title: 'Malam Syahdu',
                  subtitle: 'Redup & Hangat Sepanjang Waktu',
                  icon: Moon
                }
              ] as const
            ).map(opt => {
              const Icon = opt.icon;
              const currentMode = settings.themeMode || 'otomatis';
              const isSelected = currentMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ themeMode: opt.id })}
                  className={`p-3.5 rounded-xl text-left border transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                    isSelected
                      ? 'bg-[#154636] border-[#D4AF37] shadow-md'
                      : 'bg-[#0B2920] border-[#1B4A39] hover:border-[#D4AF37]/45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#F7F4EB] flex items-center gap-1.5">
                      <Icon className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                      <span>{opt.title}</span>
                    </span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />}
                  </div>
                  <span className="text-[11px] text-[#B7C4BC] leading-snug">
                    {opt.subtitle}
                  </span>
                </button>
              );
            })}
          </div>

          {nightThemeWindow && (
            <div className="rounded-xl bg-[#061A14]/75 border border-[#1B4A39] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#B7C4BC]">
              <span>
                Waktu Perangkat Saat Ini:{' '}
                <strong className="font-mono-tabular text-[#EAE3D2]">
                  {nightThemeWindow.currentTimeFormatted}
                </strong>
              </span>
              <span>
                Status Waktu:{' '}
                <strong className="text-[#D4AF37]">
                  {nightThemeWindow.isNightTime
                    ? 'Waktu Malam (Antara Maghrib & Subuh)'
                    : 'Waktu Siang (Antara Subuh & Maghrib)'}
                </strong>
              </span>
            </div>
          )}
        </AccordionSection>

        {/* 1. PROFIL & AKUN JAMAAH */}
        <AccordionSection
          id="pengguna"
          title="Profil & Akun Jamaah"
          subtitle={
            activeUser?.isGuest
              ? `Mode Tamu · Wilayah: ${cityName}`
              : `${displayUserName} · Wilayah: ${activeUser?.cityName || cityName}`
          }
          icon={User}
          isExpanded={activeSection === 'pengguna'}
          onToggle={toggleSection}
          sectionRef={sectionRefs.pengguna}
        >
          {isGuest ? (
            <>
              {/* Lencana Mode Tamu & Akses Cepat Masuk / Daftar */}
              <div className="rounded-xl bg-[#061A14]/75 border border-[#D4AF37]/30 px-4 py-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/45 text-[11px] font-bold text-[#D4AF37]">
                    <Lock className="w-3 h-3 shrink-0" />
                    <span>Mode Tamu</span>
                  </span>
                  <span className="text-[11px] font-medium text-[#B7C4BC]">
                    Akses Bacaan &amp; Utilitas
                  </span>
                </div>
                <p className="text-xs text-[#EAE3D2]/85 leading-relaxed">
                  Anda sedang menggunakan SERANU dalam mode tamu. Masuk atau daftar akun gratis untuk mempersonalisasi profil, menyimpan catatan ibadah, serta mengaktifkan pengingat adzan khusus.
                </p>
              </div>

              {/* Tombol Profil Terkunci (Memicu Soft-Gate jika Tamu mencoba mengubah nama) */}
              <button
                type="button"
                onClick={() => onRequireAuth?.()}
                className="w-full rounded-xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37]/45 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-left transition-colors cursor-pointer"
              >
                <span className="text-[#B7C4BC]">Nama Panggilan Profil</span>
                <span className="inline-flex items-center gap-1.5 text-[#D4AF37] font-semibold">
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>Khusus Akun</span>
                </span>
              </button>

              {/* Wilayah Aktif Ringkas */}
              <div className="rounded-xl bg-[#0B2920] border border-[#1B4A39] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                <span className="text-[#B7C4BC] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                  <span>Wilayah Ibadah Terpilih</span>
                </span>
                <strong className="text-[#F7F4EB]">{cityName}</strong>
              </div>

              {/* Tombol Emas Langsung: Masuk / Daftar Akun & Opsi Keluar Aplikasi */}
              {(onLogout || onExitApp) && (
                <div className="pt-1 space-y-2.5">
                  {onLogout && (
                    <button
                      type="button"
                      onClick={onLogout}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#DFBE58] via-[#D4AF37] to-[#C29B27] hover:brightness-105 text-[#061A14] text-xs font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
                    >
                      <LogIn className="w-4 h-4 shrink-0 stroke-[2.2]" />
                      <span>Masuk / Daftar Akun</span>
                    </button>
                  )}
                  {onExitApp && (
                    <button
                      type="button"
                      onClick={onExitApp}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0B2920] hover:bg-[#10362A] border border-[#D4AF37]/40 hover:border-[#D4AF37]/70 text-[#F7F4EB] text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <Power className="w-4 h-4 shrink-0 text-[#D4AF37]" />
                      <span>Keluar Aplikasi</span>
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              {/* Profil & Akun Jamaah: Pratinjau Avatar 80x80 px + Unggah / Hapus Foto */}
              <div className="rounded-2xl bg-[#061A14]/80 border border-[#D4AF37]/35 p-4 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="relative self-center sm:self-auto shrink-0">
                    <UserAvatar
                      src={activeUser?.avatarUrl}
                      name={displayUserName}
                      size="lg"
                    />
                    {(isUploadingAvatar || isRemovingAvatar) && (
                      <div className="absolute inset-0 rounded-full bg-[#061A14]/75 flex items-center justify-center">
                        <Loader2 className="w-6 h-6 animate-spin text-[#D4AF37]" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 text-center sm:text-left">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                      Profil &amp; Akun Jamaah
                    </div>
                    <div className="text-base font-extrabold text-[#F7F4EB] truncate mt-0.5">
                      {displayUserName}
                    </div>
                    <div className="text-xs font-mono text-[#D4AF37]/85 truncate">
                      {displayAccountIdentifier}
                    </div>

                    <input
                      ref={avatarFileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={e => void handleSelectAvatarFile(e)}
                      className="hidden"
                      aria-label="Pilih file foto profil"
                    />

                    <div className="mt-3 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <button
                        type="button"
                        disabled={isUploadingAvatar || isRemovingAvatar}
                        onClick={() => avatarFileInputRef.current?.click()}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#144434] hover:bg-[#1B5843] border border-[#D4AF37]/50 disabled:opacity-55 text-xs font-bold text-[#FFE57F] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        {isUploadingAvatar ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Mengunggah...</span>
                          </>
                        ) : (
                          <>
                            <Camera className="w-3.5 h-3.5 text-[#D4AF37]" />
                            <span>Pilih / Ganti Foto Profil</span>
                          </>
                        )}
                      </button>

                      {activeUser?.avatarUrl && (
                        <button
                          type="button"
                          disabled={isUploadingAvatar || isRemovingAvatar}
                          onClick={() => void handleRemoveAvatar()}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 disabled:opacity-55 text-xs font-semibold text-rose-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          {isRemovingAvatar ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                          <span>Hapus Foto</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {avatarFeedback && (
                  <div
                    role={avatarFeedback.type === 'error' ? 'alert' : 'status'}
                    className={`rounded-xl px-3.5 py-2 text-xs flex items-center gap-2 ${
                      avatarFeedback.type === 'error'
                        ? 'bg-rose-950/55 border border-rose-500/45 text-rose-100'
                        : 'bg-emerald-950/65 border border-emerald-400/45 text-emerald-100'
                    }`}
                  >
                    {avatarFeedback.type === 'error' ? (
                      <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
                    ) : (
                      <Check className="w-4 h-4 text-emerald-300 shrink-0" />
                    )}
                    <span>{avatarFeedback.message}</span>
                  </div>
                )}
              </div>

              {/* Form Pembaruan Profil Supabase (full_name, phone, city_name) */}
              <form onSubmit={handleSaveProfile} className="space-y-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="settings-user-name-input"
                    className="text-xs font-semibold text-[#EAE3D2] block"
                  >
                    Nama Lengkap:
                  </label>
                  <input
                    id="settings-user-name-input"
                    type="text"
                    value={nicknameDraft}
                    onChange={e => {
                      setNicknameDraft(e.target.value);
                      if (profileSaveFeedback) setProfileSaveFeedback(null);
                    }}
                    placeholder="Masukkan nama lengkap"
                    maxLength={60}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#0B2920] border border-[#D4AF37]/40 focus:border-[#D4AF37] text-sm font-semibold text-[#F7F4EB] placeholder-[#B7C4BC]/55 outline-none transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="settings-user-phone-input"
                    className="text-xs font-semibold text-[#EAE3D2] flex items-center gap-1.5"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>Nomor Telepon / WhatsApp:</span>
                  </label>
                  <input
                    id="settings-user-phone-input"
                    type="tel"
                    inputMode="tel"
                    value={phoneDraft}
                    onChange={e => {
                      setPhoneDraft(e.target.value);
                      if (profileSaveFeedback) setProfileSaveFeedback(null);
                    }}
                    placeholder="Contoh: 081234567890"
                    maxLength={24}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#0B2920] border border-[#1B4A39] focus:border-[#D4AF37] text-sm text-[#F7F4EB] placeholder-[#B7C4BC]/55 outline-none transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="settings-user-city-input"
                    className="text-xs font-semibold text-[#EAE3D2] flex items-center gap-1.5"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>Kota / Wilayah Ibadah:</span>
                  </label>
                  <input
                    id="settings-user-city-input"
                    type="text"
                    value={cityDraft}
                    onChange={e => {
                      setCityDraft(e.target.value);
                      if (profileSaveFeedback) setProfileSaveFeedback(null);
                    }}
                    placeholder="Contoh: Cirebon, Jakarta Pusat, Surabaya"
                    maxLength={50}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#0B2920] border border-[#1B4A39] focus:border-[#D4AF37] text-sm text-[#F7F4EB] placeholder-[#B7C4BC]/55 outline-none transition-colors"
                  />
                </div>

                {profileSaveFeedback && (
                  <div
                    role={profileSaveFeedback.type === 'error' ? 'alert' : 'status'}
                    className={`rounded-xl px-3.5 py-2.5 text-xs flex items-start gap-2 ${
                      profileSaveFeedback.type === 'error'
                        ? 'bg-rose-950/55 border border-rose-500/45 text-rose-100'
                        : 'bg-emerald-950/65 border border-emerald-400/45 text-emerald-100'
                    }`}
                  >
                    {profileSaveFeedback.type === 'error' ? (
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    ) : (
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    )}
                    <span>{profileSaveFeedback.message}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#DFBE58] via-[#D4AF37] to-[#C29B27] hover:brightness-105 disabled:opacity-65 text-[#061A14] text-xs font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
                >
                  {isSavingProfile ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Menyimpan Profil...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>Simpan Perubahan Profil</span>
                    </>
                  )}
                </button>
              </form>

              {/* Opsi Terpisah: Keluar Aplikasi (sesi tersimpan) vs Keluar Akun / Logout */}
              {(onExitApp || onLogout) && (
                <div className="pt-3 border-t border-[#1B4A39]/80 space-y-2.5">
                  {onExitApp && (
                    <button
                      type="button"
                      onClick={onExitApp}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0B2920] hover:bg-[#10362A] border border-[#D4AF37]/40 hover:border-[#D4AF37]/75 text-[#F7F4EB] text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <Power className="w-4 h-4 shrink-0 text-[#D4AF37]" />
                      <span>Keluar Aplikasi</span>
                    </button>
                  )}

                  {onLogout && (
                    !isLogoutConfirmOpen ? (
                      <button
                        type="button"
                        onClick={() => setIsLogoutConfirmOpen(true)}
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-950/40 hover:bg-rose-900/50 border border-rose-400/35 hover:border-rose-400/60 text-rose-200 hover:text-rose-100 text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <LogOut className="w-4 h-4 shrink-0" />
                        <span>Keluar Akun (Logout)</span>
                      </button>
                    ) : (
                      <div className="rounded-xl bg-rose-950/45 border border-rose-400/45 p-3.5 space-y-3">
                        <p className="text-xs text-rose-100 leading-relaxed">
                          Keluar dari akun <strong className="text-white">{displayAccountIdentifier}</strong>? Sesi login akan dihapus dan Anda kembali ke layar masuk.
                        </p>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setIsLogoutConfirmOpen(false)}
                            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37]/50 text-xs font-semibold text-[#EAE3D2] transition-colors cursor-pointer"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsLogoutConfirmOpen(false);
                              onLogout();
                            }}
                            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>Ya, Keluar Akun</span>
                          </button>
                        </div>
                      </div>
                    )
                  )}
                </div>
              )}
            </>
          )}
        </AccordionSection>

        {/* 2. PENGATURAN TAMPILAN AL-QUR'AN */}
        <AccordionSection
          id="quran"
          title="Pengaturan Tampilan Al-Qur'an"
          subtitle={`Ukuran Arab: ${settings.arabicFontSize} · ${
            settings.showTajwidColors ? 'Tajwid Warna Aktif' : 'Mushaf Standar'
          }`}
          icon={BookOpen}
          isExpanded={activeSection === 'quran'}
          onToggle={toggleSection}
          sectionRef={sectionRefs.quran}
        >
          {/* Arabic Font Size Slider & Segmented Buttons */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#EAE3D2] font-medium">Ukuran Huruf Arab:</span>
              <span className="text-[#D4AF37] font-semibold capitalize">
                {settings.arabicFontSize}
              </span>
            </div>

            <input
              type="range"
              min={0}
              max={2}
              step={1}
              value={currentFontStep}
              onChange={e => handleSliderFontChange(Number(e.target.value))}
              aria-label="Penggeser Ukuran Font Arab"
              className="w-full accent-[#D4AF37] bg-[#061A14] h-2 rounded-lg cursor-pointer"
            />

            <div className="grid grid-cols-3 gap-2">
              {FONT_SIZE_OPTIONS.map(opt => {
                const isSelected = settings.arabicFontSize === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ arabicFontSize: opt.id })}
                    className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-[#D4AF37] text-[#061A14] shadow-sm'
                        : 'bg-[#0B2920] text-[#EAE3D2] border border-[#1B4A39] hover:border-[#D4AF37]/50'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Toggle Teks Latin & Terjemahan Indonesia */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-[#0B2920] border border-[#1B4A39]">
              <div>
                <div className="text-xs sm:text-sm font-semibold text-[#F7F4EB]">
                  Tampilkan Transliterasi Latin
                </div>
                <div className="text-xs text-[#B7C4BC]">
                  Panduan bacaan aksara Latin di bawah setiap ayat
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.showLatin}
                onClick={() => onUpdateSettings({ showLatin: !settings.showLatin })}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  settings.showLatin
                    ? 'bg-[#D4AF37] text-[#061A14] border-[#D4AF37]'
                    : 'bg-[#10362A] text-[#B7C4BC] border-[#1B4A39]'
                }`}
              >
                {settings.showLatin ? 'Ditampilkan' : 'Disembunyikan'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-[#0B2920] border border-[#1B4A39]">
              <div>
                <div className="text-xs sm:text-sm font-semibold text-[#F7F4EB]">
                  Tampilkan Terjemahan Indonesia
                </div>
                <div className="text-xs text-[#B7C4BC]">
                  Terjemahan resmi Kemenag RI pada setiap ayat
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.showTranslation}
                onClick={() =>
                  onUpdateSettings({ showTranslation: !settings.showTranslation })
                }
                className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  settings.showTranslation
                    ? 'bg-[#D4AF37] text-[#061A14] border-[#D4AF37]'
                    : 'bg-[#10362A] text-[#B7C4BC] border-[#1B4A39]'
                }`}
              >
                {settings.showTranslation ? 'Ditampilkan' : 'Disembunyikan'}
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#0B2920] border border-[#1B4A39] space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs sm:text-sm font-semibold text-[#F7F4EB]">
                      Tampilkan Tajwid Warna
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[10px] font-bold text-[#D4AF37]">
                      Opsional
                    </span>
                  </div>
                  <div className="text-xs text-[#B7C4BC] mt-0.5">
                    Kode warna pada teks Arab untuk mengenali hukum bacaan Mad, Ikhfa, Idgham, Ghunnah &amp; Qalqalah
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(settings.showTajwidColors)}
                  onClick={() =>
                    onUpdateSettings({ showTajwidColors: !settings.showTajwidColors })
                  }
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    settings.showTajwidColors
                      ? 'bg-[#D4AF37] text-[#061A14] border-[#D4AF37]'
                      : 'bg-[#10362A] text-[#B7C4BC] border-[#1B4A39]'
                  }`}
                >
                  {settings.showTajwidColors ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>

              <TajwidLegend />
            </div>
          </div>

          {/* Live Preview Box */}
          <div className="rounded-xl bg-[#061A14]/80 border border-[#D4AF37]/30 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#B7C4BC]">Pratinjau Tampilan Ayat:</span>
              {settings.showTajwidColors && (
                <span className="text-[10px] font-semibold text-[#D4AF37]">
                  Tajwid Warna Aktif
                </span>
              )}
            </div>
            <p
              dir="rtl"
              lang="ar"
              className={`font-arabic text-[#F7F4EB] text-right ${currentPreviewClass}`}
            >
              <TajwidArabicText
                text="بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ ۝ إِنَّ اللّٰهَ مَعَ الصَّابِرِيْنَ"
                enabled={Boolean(settings.showTajwidColors)}
              />
            </p>
            {settings.showLatin && (
              <p className="text-xs text-[#D4AF37] italic">
                Bismillāhir-raḥmānir-raḥīm(i) · Innallāha ma‘aṣ-ṣābirīn(a).
              </p>
            )}
            {settings.showTranslation && (
              <p className="text-xs text-[#EAE3D2]">
                Dengan nama Allah Yang Maha Pengasih, Maha Penyayang. Sesungguhnya Allah bersama orang-orang yang sabar.
              </p>
            )}
          </div>
        </AccordionSection>

        {/* 3. METODE HISAB & PENANGGALAN */}
        <AccordionSection
          id="hisab"
          title="Metode Hisab & Penanggalan"
          subtitle={`${activeHisabMethodName} · Ikhtiyat ${
            settings.manualTimeOffset > 0
              ? `+${settings.manualTimeOffset}`
              : settings.manualTimeOffset
          } mnt`}
          icon={Clock}
          isExpanded={activeSection === 'hisab'}
          onToggle={toggleSection}
          sectionRef={sectionRefs.hisab}
          highlightGold={initialSection === 'hisab'}
        >
          {/* Pilihan Standar Metode Hisab */}
          <div className="space-y-2.5">
            <label className="text-xs font-medium text-[#EAE3D2] block">
              Standar Perhitungan Jadwal Salat:
            </label>
            <div className="space-y-2">
              {HISAB_METHODS.map(m => {
                const isSelected = settings.hisabMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onUpdateSettings({ hisabMethod: m.id as HisabMethodId })}
                    className={`w-full p-3.5 rounded-xl text-left border flex items-center justify-between gap-3 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#154636] border-[#D4AF37]'
                        : 'bg-[#0B2920] border-[#1B4A39] hover:border-[#D4AF37]/40'
                    }`}
                  >
                    <div>
                      <div className="text-xs sm:text-sm font-semibold text-[#F7F4EB]">
                        {m.name}
                      </div>
                      <div className="text-xs text-[#B7C4BC] mt-0.5">{m.detail}</div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-[#D4AF37] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Koreksi Waktu Manual (-5 hingga +5 menit) */}
          <div className="space-y-3 pt-2 border-t border-[#1B4A39]">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#EAE3D2] font-medium">
                Koreksi Waktu Manual (Ikhtiyat):
              </span>
              <span className="font-mono-tabular font-bold text-sm text-[#D4AF37]">
                {settings.manualTimeOffset > 0
                  ? `+${settings.manualTimeOffset} Menit`
                  : settings.manualTimeOffset < 0
                  ? `${settings.manualTimeOffset} Menit`
                  : '0 Menit (Standar)'}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    manualTimeOffset: Math.max(-5, settings.manualTimeOffset - 1)
                  })
                }
                disabled={settings.manualTimeOffset <= -5}
                className="min-h-[38px] min-w-[38px] rounded-xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37] text-sm font-bold text-[#D4AF37] disabled:opacity-40 cursor-pointer"
              >
                -
              </button>

              <input
                type="range"
                min={-5}
                max={5}
                step={1}
                value={settings.manualTimeOffset}
                onChange={e =>
                  onUpdateSettings({ manualTimeOffset: Number(e.target.value) })
                }
                aria-label="Koreksi Waktu Manual -5 hingga +5 menit"
                className="flex-1 accent-[#D4AF37] bg-[#061A14] h-2 rounded-lg cursor-pointer"
              />

              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    manualTimeOffset: Math.min(5, settings.manualTimeOffset + 1)
                  })
                }
                disabled={settings.manualTimeOffset >= 5}
                className="min-h-[38px] min-w-[38px] rounded-xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37] text-sm font-bold text-[#D4AF37] disabled:opacity-40 cursor-pointer"
              >
                +
              </button>
            </div>

            <div className="flex justify-between text-[11px] font-mono-tabular text-[#B7C4BC]">
              <span>-5 mnt</span>
              <span>0 mnt</span>
              <span>+5 mnt</span>
            </div>
          </div>

          {/* Toggle Tampilkan Pasaran Jawa */}
          <div className="pt-3 border-t border-[#1B4A39]">
            <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-[#0B2920] border border-[#1B4A39]">
              <div>
                <div className="text-xs sm:text-sm font-semibold text-[#F7F4EB]">
                  Tampilkan Pasaran Jawa
                </div>
                <div className="text-xs text-[#B7C4BC]">
                  Menampilkan siklus Pancawara (Legi, Pahing, Pon, Wage, Kliwon) pada Beranda &amp; Kalender Hijriah
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.showPasaranJawa}
                onClick={() =>
                  onUpdateSettings({ showPasaranJawa: !settings.showPasaranJawa })
                }
                className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  settings.showPasaranJawa
                    ? 'bg-[#D4AF37] text-[#061A14] border-[#D4AF37]'
                    : 'bg-[#10362A] text-[#B7C4BC] border-[#1B4A39]'
                }`}
              >
                {settings.showPasaranJawa ? 'Ditampilkan' : 'Disembunyikan'}
              </button>
            </div>
          </div>
        </AccordionSection>

        {/* 4. NOTIFIKASI PUSH LOKAL & SUARA ADZAN PWA */}
        <AccordionSection
          id="adzan"
          title="Notifikasi Push Lokal & Suara Adzan PWA"
          subtitle={`${activeReminderCount}/8 Pengingat Aktif · ${activeAdzanOption.label}`}
          icon={Bell}
          isExpanded={activeSection === 'adzan'}
          onToggle={toggleSection}
          sectionRef={sectionRefs.adzan}
        >
          <p className="text-xs text-[#B7C4BC] leading-relaxed">
            Jadwal salat disinkronkan secara otomatis ke <strong className="text-[#EAE3D2]">Service Worker PWA</strong> sesuai metode perhitungan hisab <strong className="text-[#D4AF37]">{activeHisabMethodName}</strong> ({cityName}) untuk mengirimkan notifikasi push lokal &amp; panggilan suara Adzan tepat waktu, bahkan saat aplikasi berjalan di latar belakang.
          </p>

          {/* Ringkasan Sinkronisasi Layanan Latar Belakang PWA */}
          <div className="rounded-xl bg-[#061A14]/75 border border-[#D4AF37]/30 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#F7F4EB] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#D4AF37] shrink-0" />
                <span>Sinkronisasi Latar Belakang PWA</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                  notifPermission === 'granted' && pwaPushStatus?.swReady
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37]/60 text-[#E5C65C]'
                    : 'bg-[#0B2920] border-[#1B4A39] text-[#B7C4BC]'
                }`}
              >
                {notifPermission === 'granted' && pwaPushStatus?.swReady
                  ? 'Aktif di Latar Belakang'
                  : notifPermission === 'granted'
                  ? 'Izin Aktif · Menyiapkan SW'
                  : 'Menunggu Izin Push'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-[#B7C4BC]">
              <div>
                Metode Tersinkron:{' '}
                <strong className="text-[#EAE3D2]">{activeHisabMethodName}</strong>
              </div>
              <div>
                Koreksi Ikhtiyat:{' '}
                <strong className="font-mono-tabular text-[#D4AF37]">
                  {settings.manualTimeOffset > 0
                    ? `+${settings.manualTimeOffset} mnt`
                    : settings.manualTimeOffset < 0
                    ? `${settings.manualTimeOffset} mnt`
                    : '0 mnt (Standar)'}
                </strong>
              </div>
              <div>
                Jadwal Terdaftar:{' '}
                <strong className="text-[#EAE3D2]">
                  {pwaPushStatus?.scheduledCount ?? activeReminderCount} waktu ibadah ({cityName})
                </strong>
              </div>
              <div>
                Mode Aplikasi:{' '}
                <strong className="text-[#EAE3D2]">
                  {pwaPushStatus?.isStandalone ? 'PWA Mandiri (Terpasang)' : 'Peramban Web'}
                </strong>
              </div>
            </div>
          </div>

          {/* Pilihan Suara Adzan / Muadzin */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#EAE3D2] font-medium flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Pilihan Suara Adzan &amp; Peringatan:</span>
              </span>
              {adzanPlayback?.isPlaying && (
                <button
                  type="button"
                  onClick={() => stopAdzanSound()}
                  className="text-[11px] font-semibold text-[#D4AF37] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <VolumeX className="w-3.5 h-3.5" />
                  <span>Hentikan Suara</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ADZAN_SOUND_OPTIONS.map(opt => {
                const selectedSound = settings.adzanSound || 'adzan-makkah';
                const isSelected = selectedSound === opt.id;
                const isThisPlaying =
                  Boolean(adzanPlayback?.isPlaying) && adzanPlayback?.soundId === opt.id;

                return (
                  <div
                    key={opt.id}
                    className={`p-3 rounded-xl border transition-all flex items-start justify-between gap-2.5 ${
                      isSelected
                        ? 'bg-[#154636] border-[#D4AF37]'
                        : 'bg-[#0B2920] border-[#1B4A39] hover:border-[#D4AF37]/40'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (isGuest) {
                          onRequireAuth?.();
                          return;
                        }
                        onUpdateSettings({ adzanSound: opt.id });
                      }}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <div className="text-xs font-bold text-[#F7F4EB] flex items-center gap-1.5">
                        <span>{opt.label}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />}
                      </div>
                      <div className="text-[11px] text-[#B7C4BC] leading-snug mt-0.5">
                        {opt.subtitle}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handlePreviewAdzan(opt.id)}
                      aria-label={isThisPlaying ? `Hentikan ${opt.label}` : `Pratinjau ${opt.label}`}
                      title={isThisPlaying ? 'Hentikan pratinjau' : 'Dengarkan pratinjau suara'}
                      className={`min-h-[34px] min-w-[34px] p-1.5 rounded-lg border flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                        isThisPlaying
                          ? 'bg-[#D4AF37] border-[#D4AF37] text-[#061A14]'
                          : 'bg-[#10362A] border-[#1B4A39] hover:border-[#D4AF37] text-[#D4AF37]'
                      }`}
                    >
                      {isThisPlaying ? (
                        <VolumeX className="w-3.5 h-3.5" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pilihan Waktu Munculnya Pengingat */}
          <div className="space-y-2 pt-2 border-t border-[#1B4A39]">
            <span className="text-xs text-[#EAE3D2] font-medium block">
              Waktu Munculnya Pengingat:
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { min: 0, label: 'Tepat Waktu' },
                { min: 5, label: '5 Menit Sblm' },
                { min: 10, label: '10 Menit Sblm' },
                { min: 15, label: '15 Menit Sblm' }
              ].map(opt => (
                <button
                  key={opt.min}
                  type="button"
                  onClick={() => {
                    if (isGuest) {
                      onRequireAuth?.();
                      return;
                    }
                    onChangeLeadMinutes(opt.min);
                    setNotifStatusBanner(
                      `Waktu pengingat disinkronkan menjadi: ${
                        opt.min === 0
                          ? 'Tepat pada waktu salat'
                          : `${opt.min} menit sebelum waktu salat`
                      }.`
                    );
                  }}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    leadMinutes === opt.min
                      ? 'bg-[#D4AF37] text-[#061A14]'
                      : 'bg-[#0B2920] text-[#B7C4BC] border border-[#1B4A39] hover:border-[#D4AF37]/40 hover:text-[#F7F4EB]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Toggle Per Waktu Salat */}
          <div className="space-y-2 pt-2 border-t border-[#1B4A39]">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#EAE3D2] font-medium">
                Daftar Waktu Pengingat Aktif:
              </span>
              <button
                type="button"
                onClick={() => {
                  if (isGuest) {
                    onRequireAuth?.();
                    return;
                  }
                  onToggleAllReminders();
                }}
                className="text-xs font-semibold text-[#D4AF37] hover:underline cursor-pointer"
              >
                {Object.values(reminders).every(Boolean)
                  ? 'Matikan Semua'
                  : 'Aktifkan Semua'}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              {PRAYER_REMINDER_LABELS.map(p => {
                const isOn = reminders[p.key];
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => {
                      if (isGuest) {
                        onRequireAuth?.();
                        return;
                      }
                      onTogglePrayerReminder(p.key, p.label);
                    }}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 transition-all cursor-pointer ${
                      isOn
                        ? 'bg-[#154636] border-[#D4AF37] text-[#F7F4EB]'
                        : 'bg-[#0B2920] border-[#1B4A39] text-[#B7C4BC]'
                    }`}
                  >
                    <span>{p.label}</span>
                    {isOn ? (
                      <Bell className="w-3.5 h-3.5 text-[#D4AF37] fill-current shrink-0" />
                    ) : (
                      <BellOff className="w-3.5 h-3.5 text-[#B7C4BC] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Izin Browser, Pasang PWA & Uji Push Adzan */}
          <div className="pt-2 flex flex-wrap items-center gap-2.5">
            {notifPermission !== 'granted' && (
              <button
                type="button"
                onClick={handleRequestPermission}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0B2920] border border-[#D4AF37]/45 hover:border-[#D4AF37] text-xs font-semibold text-[#D4AF37] flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Aktifkan Push Latar Belakang</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (isGuest) {
                  onRequireAuth?.();
                  return;
                }
                onTestReminder();
                setNotifStatusBanner(
                  `Notifikasi push lokal & suara Adzan (${activeHisabMethodName}) telah dikirimkan.`
                );
              }}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D4AF37] text-[#061A14] hover:bg-[#E5C76B] text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>Uji Push &amp; Suara Adzan</span>
            </button>

            {adzanPlayback?.isPlaying && (
              <button
                type="button"
                onClick={() => stopAdzanSound()}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B2920] border border-[#D4AF37] text-xs font-semibold text-[#D4AF37] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <VolumeX className="w-3.5 h-3.5" />
                <span>Hentikan Suara</span>
              </button>
            )}

            <PWAInstallButton />
          </div>

          {notifStatusBanner && (
            <div className="rounded-xl bg-[#061A14]/70 border border-[#1B4A39] p-3 text-xs text-[#EAE3D2] leading-relaxed">
              {notifStatusBanner}
            </div>
          )}
        </AccordionSection>

        {/* 5. PILIHAN QORI MUROTTAL STREAMING */}
        <AccordionSection
          id="qori"
          title="Pilihan Qori Murottal Streaming"
          subtitle={`Qori aktif: Syaikh ${QARI_OPTIONS[settings.selectedQariKey]}`}
          icon={Volume2}
          isExpanded={activeSection === 'qori'}
          onToggle={toggleSection}
          sectionRef={sectionRefs.qori}
        >
          <div className="space-y-2">
            <label
              htmlFor="settings-qari-select"
              className="text-xs font-medium text-[#EAE3D2] block"
            >
              Qari Utama untuk Pemutaran Surah &amp; Ayat:
            </label>
            <select
              id="settings-qari-select"
              value={settings.selectedQariKey}
              onChange={e => {
                if (isGuest) {
                  onRequireAuth?.();
                  return;
                }
                onUpdateSettings({ selectedQariKey: e.target.value as QariKey });
              }}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0B2920] border border-[#D4AF37]/40 focus:border-[#D4AF37] text-sm font-medium text-[#F7F4EB] outline-none cursor-pointer"
            >
              {Object.entries(QARI_OPTIONS).map(([key, name]) => (
                <option key={key} value={key} className="bg-[#061A14] text-[#F7F4EB]">
                  Syaikh {name}
                </option>
              ))}
            </select>
            <p className="text-xs text-[#B7C4BC]">
              Audio diputar langsung secara streaming dari jaringan CDN EQuran.id tanpa membebani memori penyimpanan perangkat.
            </p>
          </div>
        </AccordionSection>

        {/* 6. TENTANG SERANU */}
        <AccordionSection
          id="tentang"
          title="Tentang Seranu"
          subtitle="SERANU V1.0 — Serambi Nusantara & Kemitraan"
          icon={Handshake}
          isExpanded={activeSection === 'tentang'}
          onToggle={toggleSection}
          sectionRef={sectionRefs.tentang}
        >
          <p className="text-xs sm:text-sm text-[#EAE3D2] leading-relaxed">
            <strong>SERANU V1.0 — Serambi Nusantara</strong> adalah aplikasi pendamping ibadah harian dan literasi pesantren Nusantara yang menyajikan jadwal salat akurat, mushaf Al-Qur&apos;an 30 Juz, kompas Kiblat geodetik, serta pustaka fiqih mu&apos;tabarah. Aplikasi ini berkomitmen menjaga kenyamanan beribadah tanpa gangguan iklan pop-up.
          </p>

          <div className="rounded-xl bg-[#0B2920] border border-[#1B4A39] divide-y divide-[#1B4A39]/80 text-xs">
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#B7C4BC]">Versi Aplikasi</span>
              <span className="font-bold text-[#D4AF37]">SERANU V1.0</span>
            </div>
            <div className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <span className="text-[#B7C4BC]">Pengembang</span>
              <span className="font-semibold text-[#EAE3D2]">
                Seranu v1.0 &mdash; Developed. Naedie
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                setIsSponsorFormOpen(prev => !prev);
                setSponsorSubmitted(false);
              }}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#061A14] hover:bg-[#E5C76B] text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Mail className="w-4 h-4" />
              <span>Hubungi Untuk Kemitraan</span>
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyPartnerEmail}
                aria-label={
                  copiedEmail
                    ? 'Email kemitraan@seranu.id tersalin'
                    : 'Salin email kemitraan@seranu.id'
                }
                title={
                  copiedEmail
                    ? 'kemitraan@seranu.id Tersalin'
                    : 'Email: kemitraan@seranu.id (Ketuk untuk salin)'
                }
                className="min-h-[44px] min-w-[44px] w-[44px] h-[44px] rounded-xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37] text-[#D4AF37] flex items-center justify-center transition-all cursor-pointer shrink-0"
              >
                {copiedEmail ? (
                  <Check className="w-4 h-4 text-[#D4AF37]" />
                ) : (
                  <Mail className="w-4 h-4 text-[#D4AF37]" />
                )}
              </button>

              <a
                href={`https://wa.me/6281234501001?text=${encodeURIComponent(
                  "Assalamu'alaikum, saya ingin menghubungi tim kemitraan SERANU V1.0 — Serambi Nusantara."
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Hubungi Kemitraan via WhatsApp"
                title="Hubungi Kemitraan via WhatsApp"
                className="min-h-[44px] min-w-[44px] w-[44px] h-[44px] rounded-xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37] text-[#D4AF37] flex items-center justify-center transition-all cursor-pointer shrink-0"
              >
                <WhatsAppIcon className="w-4 h-4 text-[#D4AF37]" />
              </a>
            </div>
          </div>

          {/* Interactive Sponsorship Inquiry Form inside Settings */}
          {isSponsorFormOpen && (
            <div className="mt-3 pt-4 border-t border-[#1B4A39]">
              {sponsorSubmitted ? (
                <div className="rounded-xl bg-[#0B2920] border border-[#D4AF37] p-4 text-xs text-[#EAE3D2] space-y-2">
                  <div className="font-bold text-[#D4AF37] text-sm flex items-center gap-1.5">
                    <Check className="w-4 h-4" />
                    <span>Permohonan Kemitraan Diterima</span>
                  </div>
                  <p>
                    Terima kasih atas minat kolaborasi bersama SERANU V1.0 — Serambi Nusantara. Tim Koperasi Ekonomi Pesantren kami akan menghubungi kontak Anda untuk penempatan slot banner statis &ldquo;Mitra Resmi&rdquo;.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSponsorSubmit} className="space-y-3">
                  <div className="text-xs font-semibold text-[#D4AF37]">
                    Formulir Pengajuan Mitra Resmi (Travel Umrah, Usaha Pesantren &amp; Produk Halal)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      value={orgName}
                      onChange={e => setOrgName(e.target.value)}
                      placeholder="Nama Lembaga / Usaha..."
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#061A14] border border-[#1B4A39] focus:border-[#D4AF37] text-xs text-[#F7F4EB] placeholder-[#B7C4BC]/60 outline-none"
                    />
                    <input
                      type="text"
                      required
                      value={contactInfo}
                      onChange={e => setContactInfo(e.target.value)}
                      placeholder="Nomor WhatsApp / Email..."
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#061A14] border border-[#1B4A39] focus:border-[#D4AF37] text-xs text-[#F7F4EB] placeholder-[#B7C4BC]/60 outline-none"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={sponsorMessage}
                    onChange={e => setSponsorMessage(e.target.value)}
                    placeholder="Rencana kolaborasi atau produk yang ingin ditampilkan pada slot Mitra Resmi..."
                    className="w-full p-3 rounded-xl bg-[#061A14] border border-[#1B4A39] focus:border-[#D4AF37] text-xs text-[#F7F4EB] placeholder-[#B7C4BC]/60 outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsSponsorFormOpen(false)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0B2920] text-xs text-[#B7C4BC] hover:text-white cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#D4AF37] text-[#061A14] font-semibold text-xs flex items-center gap-1.5 hover:bg-[#E5C76B] cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Kirim Pengajuan</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </AccordionSection>

        {/* Akses Cepat Terpisah: Keluar Aplikasi vs Keluar Akun (Logout) */}
        {(onExitApp || (onLogout && !isGuest)) && (
          <div className="rounded-2xl bg-[#08221A] border border-[#1B4A39] p-4 space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B7C4BC]">
              Keluar &amp; Sesi
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {onExitApp && (
                <button
                  type="button"
                  onClick={onExitApp}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0B2920] hover:bg-[#10362A] border border-[#D4AF37]/40 hover:border-[#D4AF37]/75 text-left flex items-center gap-2.5 transition-all cursor-pointer"
                >
                  <Power className="w-4 h-4 shrink-0 text-[#D4AF37]" />
                  <div className="min-w-0">
                    <span className="block text-xs font-semibold text-[#F7F4EB]">
                      Keluar Aplikasi
                    </span>
                    <span className="block text-[10px] text-[#B7C4BC]">
                      Sesi login tetap tersimpan
                    </span>
                  </div>
                </button>
              )}

              {onLogout && !isGuest && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveSection('pengguna');
                    setIsLogoutConfirmOpen(true);
                    window.setTimeout(() => {
                      sectionRefs.pengguna.current?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start'
                      });
                    }, 80);
                  }}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl bg-rose-950/35 hover:bg-rose-900/45 border border-rose-400/35 hover:border-rose-400/60 text-left flex items-center gap-2.5 transition-all cursor-pointer"
                >
                  <LogOut className="w-4 h-4 shrink-0 text-rose-300" />
                  <div className="min-w-0">
                    <span className="block text-xs font-semibold text-rose-200">
                      Keluar Akun (Logout)
                    </span>
                    <span className="block text-[10px] text-rose-200/75">
                      Hapus sesi &amp; kembali login
                    </span>
                  </div>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modal Footer */}
      <div className="px-6 pt-4 pb-8 sm:pb-5 bg-[#082018]/95 border-t border-[#1B4A39] flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onResetSettings}
          disabled={
            JSON.stringify(settings) === JSON.stringify(DEFAULT_APP_SETTINGS)
          }
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37]/40 text-xs font-medium text-[#B7C4BC] hover:text-[#F7F4EB] disabled:opacity-40 flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span>Kembalikan Standar Awal</span>
        </button>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] px-6 py-2 rounded-xl bg-[#D4AF37] text-[#061A14] font-semibold text-xs hover:bg-[#E5C76B] transition-colors cursor-pointer"
        >
          Simpan &amp; Tutup
        </button>
      </div>
      </SlideUpModal>

      <AvatarCropperModal
        isOpen={Boolean(pendingCropFile)}
        file={pendingCropFile}
        isSaving={isUploadingAvatar}
        error={cropError}
        onCancel={handleCancelAvatarCrop}
        onConfirmCrop={handleConfirmCroppedAvatar}
      />
    </>
  );
};
