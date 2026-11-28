/* eslint-disable no-restricted-globals */
/**
 * SERANU PWA Background Local Push Notification & Adzan Scheduler
 * Imported by Workbox Service Worker via importScripts('/sw-adzan-push.js').
 *
 * Menjaga penjadwalan notifikasi waktu salat tepat waktu sesuai metode hisab
 * yang dipilih pengguna, bahkan saat aplikasi berjalan di latar belakang (PWA mode).
 */

const DB_NAME = 'seranu_adzan_push_db';
const DB_VERSION = 1;
const STORE_NAME = 'schedule_store';
const SCHEDULE_RECORD_KEY = 'active_schedule';
const FIRED_RECORD_KEY = 'fired_notifications';

let swCheckIntervalId = null;

function openScheduleDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(key) {
  try {
    const db = await openScheduleDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbSet(key, value) {
  try {
    const db = await openScheduleDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(value, key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return false;
  }
}

function getLocalDateStamp(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function buildNotificationCopy(item, payload, isTest) {
  const leadMinutes = Number(payload.leadMinutes || 0);
  const cityName = payload.cityName || 'Indonesia';
  const hisabName = payload.hisabMethodName || 'Kemenag RI / MABIMS';
  const prefix = isTest ? '[Uji Adzan PWA] ' : '';

  const leadText =
    leadMinutes > 0
      ? `${leadMinutes} menit menuju waktu ${item.label} (${item.time} WIB)`
      : `Telah masuk waktu ${item.label} (${item.time} WIB)`;

  const title = `${prefix}Waktu ${item.label} · ${cityName}`;
  let body = `${leadText} (${hisabName}). Mari bersiap berwudhu dan menunaikan salat.`;

  if (item.key === 'Imsak') {
    body = `${leadText} (${hisabName}). Mari bersiap menyelesaikan sahur sebelum azan Subuh.`;
  } else if (item.key === 'Sunrise') {
    body = `${leadText} (${hisabName}). Matahari telah terbit untuk wilayah ${cityName}.`;
  } else if (item.key === 'Dhuha') {
    body = `${leadText} (${hisabName}). Waktu utama menunaikan salat sunnah Dhuha.`;
  }

  return { title, body };
}

async function showAdzanSystemNotification(item, payload, options = {}) {
  const isTest = Boolean(options.isTest);
  const triggerTimestamp = options.triggerTimestamp || null;
  const { title, body } = buildNotificationCopy(item, payload, isTest);

  const notifOptions = {
    body,
    icon: './pwa-192x192.png',
    badge: './pwa-192x192.png',
    tag: `seranu-prayer-${item.key}-${isTest ? 'test' : payload.dateStamp || getLocalDateStamp(new Date())}`,
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: [240, 120, 240, 120, 420],
    data: {
      prayerKey: item.key,
      prayerLabel: item.label,
      arabicLabel: item.arabicLabel || '',
      prayerTime: item.time,
      cityName: payload.cityName || '',
      hisabMethodName: payload.hisabMethodName || 'Kemenag RI / MABIMS',
      adzanSound: payload.adzanSound || 'adzan-makkah',
      leadMinutes: Number(payload.leadMinutes || 0),
      isTest,
      url: `./?adzan=${encodeURIComponent(item.key)}&time=${encodeURIComponent(item.time)}&sound=${encodeURIComponent(payload.adzanSound || 'adzan-makkah')}`
    },
    actions: [
      { action: 'play-adzan', title: 'Putar Suara Adzan' },
      { action: 'dismiss', title: 'Tutup' }
    ]
  };

  // Use Notification Triggers API (TimestampTrigger) when supported for future scheduled push
  if (triggerTimestamp && typeof self.TimestampTrigger === 'function') {
    notifOptions.showTrigger = new self.TimestampTrigger(triggerTimestamp);
  }

  await self.registration.showNotification(title, notifOptions);
}

/**
 * Schedules future notifications via Notification Triggers API (if supported)
 * and persists the schedule for background wake-up & timer checks.
 */
async function scheduleWithTimestampTriggers(payload) {
  if (!payload || !Array.isArray(payload.scheduleList)) return 0;

  const supportsTriggers = typeof self.TimestampTrigger === 'function';
  const now = new Date();
  const nowMs = now.getTime();
  const leadMinutes = Number(payload.leadMinutes || 0);
  let scheduledCount = 0;

  // Cancel stale scheduled notifications if supported
  if (supportsTriggers && typeof self.registration.getNotifications === 'function') {
    try {
      const existing = await self.registration.getNotifications({ includeTriggered: true });
      for (const n of existing) {
        if (n.tag && n.tag.startsWith('seranu-prayer-')) {
          n.close();
        }
      }
    } catch {
      // Ignore unsupported includeTriggered flag
    }
  }

  for (const item of payload.scheduleList) {
    if (!payload.reminders || !payload.reminders[item.key]) continue;
    const parts = String(item.time || '').split(':').map(Number);
    if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) continue;

    const triggerDate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      parts[0],
      parts[1],
      0,
      0
    );
    triggerDate.setMinutes(triggerDate.getMinutes() - leadMinutes);

    // If already passed today, schedule for tomorrow at the same time
    if (triggerDate.getTime() <= nowMs + 15000) {
      triggerDate.setDate(triggerDate.getDate() + 1);
    }

    scheduledCount += 1;

    if (supportsTriggers) {
      try {
        await showAdzanSystemNotification(item, {
          ...payload,
          dateStamp: getLocalDateStamp(triggerDate)
        }, {
          isTest: false,
          triggerTimestamp: triggerDate.getTime()
        });
      } catch {
        // Fallback to interval/periodic check
      }
    }
  }

  return scheduledCount;
}

/**
 * Evaluates persisted prayer schedule against current clock in the Service Worker.
 * Fires local push notification & notifies open clients to play Adzan audio.
 */
async function checkAndDispatchDuePrayers() {
  const payload = await idbGet(SCHEDULE_RECORD_KEY);
  if (!payload || !Array.isArray(payload.scheduleList) || !payload.reminders) return;

  const now = new Date();
  const todayStamp = getLocalDateStamp(now);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const leadMinutes = Number(payload.leadMinutes || 0);

  let firedMap = (await idbGet(FIRED_RECORD_KEY)) || {};
  // Prune old date stamps to keep storage tiny
  const cleanedMap = {};
  for (const [k, v] of Object.entries(firedMap)) {
    if (k.startsWith(todayStamp)) {
      cleanedMap[k] = v;
    }
  }
  firedMap = cleanedMap;

  let changed = false;

  for (const item of payload.scheduleList) {
    if (!payload.reminders[item.key]) continue;
    const parts = String(item.time || '').split(':').map(Number);
    if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) continue;

    const prayerMinutes = parts[0] * 60 + parts[1];
    const triggerMinute = (prayerMinutes - leadMinutes + 1440) % 1440;
    const uniqueKey = `${todayStamp}-${payload.cityId || 'city'}-${payload.hisabMethodId || 20}-${item.key}-lead${leadMinutes}`;

    // Allow a 2-minute catch-up window in case SW just woke from background sleep
    const minuteDiff = currentMinutes - triggerMinute;
    if (minuteDiff >= 0 && minuteDiff <= 2 && !firedMap[uniqueKey]) {
      firedMap[uniqueKey] = Date.now();
      changed = true;

      try {
        await showAdzanSystemNotification(item, { ...payload, dateStamp: todayStamp }, { isTest: false });
      } catch {
        // Permission may not be granted yet
      }

      // Broadcast to any open PWA windows so Adzan audio plays immediately
      try {
        const allClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        for (const client of allClients) {
          client.postMessage({
            type: 'PRAYER_DUE_FROM_SW',
            payload: {
              item,
              cityId: payload.cityId,
              cityName: payload.cityName,
              hisabMethodName: payload.hisabMethodName,
              adzanSound: payload.adzanSound || 'adzan-makkah',
              leadMinutes,
              uniqueKey
            }
          });
        }
      } catch {
        // Ignore client messaging errors
      }
    }
  }

  if (changed) {
    await idbSet(FIRED_RECORD_KEY, firedMap);
  }
}

function ensureBackgroundCheckLoop() {
  if (swCheckIntervalId) return;
  swCheckIntervalId = setInterval(() => {
    checkAndDispatchDuePrayers();
  }, 20000);
}

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      ensureBackgroundCheckLoop();
      await checkAndDispatchDuePrayers();
    })()
  );
});

self.addEventListener('message', event => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'SYNC_PRAYER_SCHEDULE') {
    const payload = {
      ...data.payload,
      syncedAt: Date.now()
    };
    event.waitUntil(
      (async () => {
        await idbSet(SCHEDULE_RECORD_KEY, payload);
        const scheduledCount = await scheduleWithTimestampTriggers(payload);
        ensureBackgroundCheckLoop();
        await checkAndDispatchDuePrayers();

        if (event.source && typeof event.source.postMessage === 'function') {
          event.source.postMessage({
            type: 'PRAYER_SCHEDULE_SYNCED',
            payload: {
              scheduledCount,
              supportsTriggers: typeof self.TimestampTrigger === 'function',
              syncedAt: payload.syncedAt
            }
          });
        }
      })()
    );
  } else if (data.type === 'SHOW_LOCAL_NOTIFICATION') {
    const { item, scheduleMeta, isTest, markFiredKey } = data.payload || {};
    if (!item) return;
    event.waitUntil(
      (async () => {
        if (markFiredKey) {
          const firedMap = (await idbGet(FIRED_RECORD_KEY)) || {};
          firedMap[markFiredKey] = Date.now();
          await idbSet(FIRED_RECORD_KEY, firedMap);
        }
        await showAdzanSystemNotification(item, scheduleMeta || {}, { isTest: Boolean(isTest) });
      })()
    );
  } else if (data.type === 'CHECK_DUE_PRAYERS_NOW') {
    event.waitUntil(checkAndDispatchDuePrayers());
  }
});

// Periodic Background Sync (Chromium Android/Desktop installed PWA)
self.addEventListener('periodicsync', event => {
  if (event.tag === 'seranu-prayer-check') {
    event.waitUntil(checkAndDispatchDuePrayers());
  }
});

// Handle real Web Push events if server push is ever triggered in future
self.addEventListener('push', event => {
  event.waitUntil(
    (async () => {
      try {
        const json = event.data ? event.data.json() : null;
        if (json && json.item) {
          await showAdzanSystemNotification(json.item, json.meta || {}, { isTest: false });
          return;
        }
      } catch {
        // Fall through to local schedule check
      }
      await checkAndDispatchDuePrayers();
    })()
  );
});

// Open or focus PWA window and play Adzan sound when user taps notification
self.addEventListener('notificationclick', event => {
  const notification = event.notification;
  const action = event.action;
  const notifData = notification.data || {};
  notification.close();

  if (action === 'dismiss') {
    return;
  }

  const targetUrl = notifData.url || './';

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true
      });

      for (const client of windowClients) {
        if ('focus' in client) {
          await client.focus();
          client.postMessage({
            type: 'PLAY_ADZAN_FROM_SW',
            payload: notifData
          });
          return;
        }
      }

      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })()
  );
});
