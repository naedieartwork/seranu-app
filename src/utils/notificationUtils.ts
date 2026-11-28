import {
  AdzanSoundId,
  HISAB_METHODS,
  HisabMethodId,
  IndonesianCity,
  PrayerScheduleItem
} from '../types/islamic';
import { playAdzanSound, playGentleReminderChime, unlockAdzanAudio } from './adzanAudio';

export type PrayerKey = PrayerScheduleItem['key'];

export type PrayerReminderSettings = Record<PrayerKey, boolean>;

export interface ActiveReminderAlert {
  id: string;
  prayerKey: PrayerKey;
  prayerLabel: string;
  arabicLabel: string;
  prayerTime: string;
  title: string;
  message: string;
  hisabMethodName: string;
  adzanSound: AdzanSoundId;
  browserNotifSent: boolean;
  deliveryChannel: 'service-worker' | 'web-notification' | 'in-app';
}

export interface PwaBackgroundPushStatus {
  swReady: boolean;
  permission: NotificationPermission | 'unsupported';
  scheduledCount: number;
  supportsTriggers: boolean;
  periodicSyncRegistered: boolean;
  isStandalone: boolean;
  lastSyncedAt: number | null;
}

const REMINDERS_STORAGE_KEY = 'seranu_prayer_reminders_v1';
const LEAD_TIME_STORAGE_KEY = 'seranu_reminder_lead_minutes_v1';

export const DEFAULT_REMINDER_SETTINGS: PrayerReminderSettings = {
  Imsak: false,
  Fajr: true,
  Sunrise: false,
  Dhuha: false,
  Dhuhr: true,
  Asr: true,
  Maghrib: true,
  Isha: true
};

export function loadPrayerReminderSettings(): PrayerReminderSettings {
  try {
    const raw = localStorage.getItem(REMINDERS_STORAGE_KEY);
    if (!raw) return DEFAULT_REMINDER_SETTINGS;
    return { ...DEFAULT_REMINDER_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_REMINDER_SETTINGS;
  }
}

export function savePrayerReminderSettings(settings: PrayerReminderSettings): void {
  try {
    localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadReminderLeadMinutes(): number {
  try {
    const raw = localStorage.getItem(LEAD_TIME_STORAGE_KEY);
    if (raw === null) return 0;
    const parsed = Number(raw);
    return [0, 5, 10, 15].includes(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveReminderLeadMinutes(minutes: number): void {
  try {
    localStorage.setItem(LEAD_TIME_STORAGE_KEY, String(minutes));
  } catch {
    // Ignore storage errors
  }
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.permission;
}

export function isRunningAsStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function getHisabMethodName(methodId: HisabMethodId): string {
  return HISAB_METHODS.find(m => m.id === methodId)?.name || 'Kemenag RI / MABIMS';
}

export async function getActiveServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing) return existing;
    // Wait briefly for SW readiness without hanging indefinitely
    const readyPromise = navigator.serviceWorker.ready;
    const timeoutPromise = new Promise<null>(resolve => setTimeout(() => resolve(null), 2000));
    return await Promise.race([readyPromise, timeoutPromise]);
  } catch {
    return null;
  }
}

export async function registerPeriodicPrayerSync(
  reg: ServiceWorkerRegistration | null
): Promise<boolean> {
  if (!reg) return false;
  const regWithPeriodic = reg as ServiceWorkerRegistration & {
    periodicSync?: {
      register: (tag: string, options: { minInterval: number }) => Promise<void>;
    };
  };
  if (!regWithPeriodic.periodicSync) return false;

  try {
    await regWithPeriodic.periodicSync.register('seranu-prayer-check', {
      minInterval: 15 * 60 * 1000 // Every 15 minutes when browser allows background wake-up
    });
    return true;
  } catch {
    return false;
  }
}

export async function requestBrowserNotificationPermission(): Promise<{
  permission: NotificationPermission | 'unsupported';
  message: string;
}> {
  unlockAdzanAudio();

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      permission: 'unsupported',
      message:
        'Peramban ini tidak mendukung Web Notification API. Pengingat & suara Adzan tetap aktif di dalam aplikasi.'
    };
  }

  try {
    const result = await window.Notification.requestPermission();
    if (result === 'granted') {
      const reg = await getActiveServiceWorkerRegistration();
      await registerPeriodicPrayerSync(reg);
      return {
        permission: 'granted',
        message:
          'Izin Notifikasi Push Lokal aktif! Jadwal salat & pengingat suara Adzan telah disinkronkan ke Service Worker untuk berjalan di latar belakang (PWA).'
      };
    }
    if (result === 'denied') {
      return {
        permission: 'denied',
        message:
          'Izin notifikasi sistem diblokir oleh peramban. Aktifkan izin notifikasi di pengaturan situs agar push latar belakang dapat muncul.'
      };
    }
    return {
      permission: 'default',
      message:
        'Permintaan izin notifikasi belum disetujui (atau dibatasi oleh mode pratinjau). Pengingat & suara Adzan dalam aplikasi tetap aktif.'
    };
  } catch {
    return {
      permission: window.Notification.permission || 'default',
      message:
        'Mode pratinjau membatasi popup sistem, namun pengingat visual & suara Adzan di dalam aplikasi telah diaktifkan.'
    };
  }
}

export interface SyncScheduleParams {
  scheduleList: PrayerScheduleItem[];
  city: IndonesianCity;
  hisabMethodId: HisabMethodId;
  manualTimeOffset: number;
  reminders: PrayerReminderSettings;
  leadMinutes: number;
  adzanSound: AdzanSoundId;
}

/**
 * Synchronizes the calculated daily prayer schedule (reflecting the chosen Hisab method,
 * Ikhtiyat offset, city, active bells, lead time, and Adzan audio choice) into the PWA
 * Service Worker's IndexedDB & local Notification Triggers for reliable background alerts.
 */
export async function syncPrayerScheduleToServiceWorker(
  params: SyncScheduleParams
): Promise<PwaBackgroundPushStatus> {
  const permission = getBrowserNotificationPermission();
  const isStandalone = isRunningAsStandalonePwa();
  const enabledCount = params.scheduleList.filter(item => params.reminders[item.key]).length;
  const reg = await getActiveServiceWorkerRegistration();
  const supportsTriggers =
    typeof window !== 'undefined' && 'TimestampTrigger' in window;

  if (!reg) {
    return {
      swReady: false,
      permission,
      scheduledCount: enabledCount,
      supportsTriggers,
      periodicSyncRegistered: false,
      isStandalone,
      lastSyncedAt: Date.now()
    };
  }

  const periodicSyncRegistered = await registerPeriodicPrayerSync(reg);
  const targetWorker = reg.active || reg.waiting || reg.installing || navigator.serviceWorker.controller;

  if (targetWorker) {
    targetWorker.postMessage({
      type: 'SYNC_PRAYER_SCHEDULE',
      payload: {
        cityId: params.city.id,
        cityName: params.city.name,
        province: params.city.province,
        hisabMethodId: params.hisabMethodId,
        hisabMethodName: getHisabMethodName(params.hisabMethodId),
        manualTimeOffset: params.manualTimeOffset,
        reminders: params.reminders,
        leadMinutes: params.leadMinutes,
        adzanSound: params.adzanSound,
        scheduleList: params.scheduleList
      }
    });
  }

  return {
    swReady: Boolean(targetWorker),
    permission,
    scheduledCount: enabledCount,
    supportsTriggers,
    periodicSyncRegistered,
    isStandalone,
    lastSyncedAt: Date.now()
  };
}

export { playGentleReminderChime };

export interface DispatchPrayerOptions {
  isTest?: boolean;
  hisabMethodId?: HisabMethodId;
  adzanSound?: AdzanSoundId;
  markFiredKey?: string;
  skipAudio?: boolean;
  skipSystemNotification?: boolean;
}

/**
 * Fires a PWA local push notification (preferring ServiceWorkerRegistration.showNotification
 * so it works in installed standalone PWA & mobile background mode, with fallback to
 * window.Notification), triggers the selected Adzan sound, and returns an ActiveReminderAlert
 * for the global in-app Adzan banner.
 */
export function dispatchPrayerNotification(
  item: PrayerScheduleItem,
  city: IndonesianCity,
  leadMinutes: number,
  isTestOrOptions: boolean | DispatchPrayerOptions = false
): ActiveReminderAlert {
  const opts: DispatchPrayerOptions =
    typeof isTestOrOptions === 'boolean' ? { isTest: isTestOrOptions } : isTestOrOptions;

  const isTest = Boolean(opts.isTest);
  const hisabMethodName = getHisabMethodName(opts.hisabMethodId ?? 20);
  const adzanSound: AdzanSoundId = opts.adzanSound ?? 'adzan-makkah';

  const prefix = isTest ? '[Uji Adzan PWA] ' : '';
  const leadText =
    leadMinutes > 0
      ? `${leadMinutes} menit menuju waktu ${item.label} (${item.time} WIB)`
      : `Telah masuk waktu ${item.label} (${item.time} WIB)`;

  const title = `${prefix}Waktu ${item.label} · ${city.name}`;
  const message =
    item.key === 'Imsak'
      ? `${leadText} (${hisabMethodName}). Mari bersiap menyelesaikan sahur sebelum azan Subuh.`
      : item.key === 'Sunrise'
      ? `${leadText} (${hisabMethodName}). Matahari telah terbit di wilayah ${city.name}.`
      : item.key === 'Dhuha'
      ? `${leadText} (${hisabMethodName}). Waktu utama menunaikan salat sunnah Dhuha.`
      : `${leadText} (${hisabMethodName}) untuk wilayah ${city.name}, ${city.province}. Mari bersiap berwudhu dan menunaikan salat berjamaah.`;

  let browserNotifSent = false;
  let deliveryChannel: 'service-worker' | 'web-notification' | 'in-app' = 'in-app';

  if (
    !opts.skipSystemNotification &&
    typeof window !== 'undefined' &&
    'Notification' in window &&
    window.Notification.permission === 'granted'
  ) {
    const swController =
      'serviceWorker' in navigator ? navigator.serviceWorker.controller : null;

    if (swController) {
      try {
        swController.postMessage({
          type: 'SHOW_LOCAL_NOTIFICATION',
          payload: {
            item,
            isTest,
            markFiredKey: opts.markFiredKey,
            scheduleMeta: {
              cityId: city.id,
              cityName: city.name,
              hisabMethodName,
              leadMinutes,
              adzanSound
            }
          }
        });
        browserNotifSent = true;
        deliveryChannel = 'service-worker';
      } catch {
        browserNotifSent = false;
      }
    }

    if (!browserNotifSent) {
      try {
        new window.Notification(title, {
          body: message,
          icon: './pwa-192x192.png',
          badge: './pwa-192x192.png',
          tag: `seranu-prayer-${item.key}-${isTest ? 'test' : 'live'}`,
          silent: false
        });
        browserNotifSent = true;
        deliveryChannel = 'web-notification';
      } catch {
        browserNotifSent = false;
      }
    }
  }

  if (!opts.skipAudio) {
    void playAdzanSound(adzanSound, item.key, item.label, isTest);
  }

  return {
    id: `${item.key}-${Date.now()}`,
    prayerKey: item.key,
    prayerLabel: item.label,
    arabicLabel: item.arabicLabel,
    prayerTime: item.time,
    title,
    message,
    hisabMethodName,
    adzanSound,
    browserNotifSent,
    deliveryChannel
  };
}
