export type QuickAccessId =
  | 'mutabaah'
  | 'dzikir'
  | 'jadwal-sholat'
  | 'kiblat'
  | 'kalkulator'
  | 'majelis'
  | 'kalender'
  | 'cari-masjid'
  | 'laporan-infaq'
  | 'quran'
  | 'doa';

export interface QuickAccessCatalogMeta {
  id: QuickAccessId;
  label: string;
  description: string;
  guestHidden?: boolean;
}

export const QUICK_ACCESS_MAX_SLOTS = 7;
export const QUICK_ACCESS_MIN_SLOTS = 1;
export const QUICK_ACCESS_STORAGE_KEY = 'seranu_quick_access_prefs_v1';

/**
 * Katalog Master terpusat berisi seluruh 11 fitur Akses Cepat SERANU v1.0.
 */
export const QUICK_ACCESS_MASTER_CATALOG: readonly QuickAccessCatalogMeta[] = [
  {
    id: 'mutabaah',
    label: "Mutaba'ah",
    description: 'Checklist target ibadah harian 0/9'
  },
  {
    id: 'dzikir',
    label: 'Dzikir',
    description: 'Dzikir Pagi, Petang & Tasbih Digital'
  },
  {
    id: 'jadwal-sholat',
    label: 'Jadwal Sholat',
    description: '8 waktu ibadah & metode hisab'
  },
  {
    id: 'kiblat',
    label: 'Kiblat',
    description: 'Kompas penunjuk arah Ka’bah presisi'
  },
  {
    id: 'kalkulator',
    label: 'Zakat & Fidyah',
    description: 'Kalkulator zakat maal, fitrah & fidyah',
    guestHidden: true
  },
  {
    id: 'majelis',
    label: 'Majelis',
    description: 'Jadwal kajian & direktori mitra majelis',
    guestHidden: true
  },
  {
    id: 'kalender',
    label: 'Kalender Hijriah',
    description: 'Penanggalan Islam, Pasaran & hari besar'
  },
  {
    id: 'cari-masjid',
    label: 'Cari Masjid',
    description: 'Peta masjid & mushola terdekat'
  },
  {
    id: 'laporan-infaq',
    label: 'Rekap Infaq',
    description: 'Laporan transparansi & riwayat donasi'
  },
  {
    id: 'quran',
    label: "Al-Qur'an",
    description: 'Mushaf 30 juz, terjemah & murottal'
  },
  {
    id: 'doa',
    label: 'Doa Harian',
    description: 'Kumpulan doa harian & adab pesantren'
  }
] as const;

/**
 * Susunan bawaan (default) 7 ikon pertama pada kisi Akses Cepat Beranda.
 */
export const DEFAULT_QUICK_ACCESS_IDS: readonly QuickAccessId[] = [
  'mutabaah',
  'dzikir',
  'majelis',
  'kiblat',
  'kalender',
  'cari-masjid',
  'kalkulator'
] as const;

const VALID_ID_SET = new Set<string>(QUICK_ACCESS_MASTER_CATALOG.map(item => item.id));
const GUEST_HIDDEN_SET = new Set<string>(
  QUICK_ACCESS_MASTER_CATALOG.filter(item => item.guestHidden).map(item => item.id)
);

export function getDefaultQuickAccessIds(isGuest = false): QuickAccessId[] {
  if (!isGuest) {
    return [...DEFAULT_QUICK_ACCESS_IDS];
  }
  const base = DEFAULT_QUICK_ACCESS_IDS.filter(id => !GUEST_HIDDEN_SET.has(id));
  const extras = QUICK_ACCESS_MASTER_CATALOG.map(item => item.id).filter(
    id => !GUEST_HIDDEN_SET.has(id) && !base.includes(id)
  );
  return [...base, ...extras].slice(0, QUICK_ACCESS_MAX_SLOTS);
}

export function sanitizeQuickAccessIds(
  raw: unknown,
  isGuest = false
): QuickAccessId[] | null {
  if (!Array.isArray(raw)) return null;

  const unique: QuickAccessId[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    if (!VALID_ID_SET.has(entry)) continue;
    if (isGuest && GUEST_HIDDEN_SET.has(entry)) continue;
    const typedId = entry as QuickAccessId;
    if (!unique.includes(typedId)) {
      unique.push(typedId);
    }
    if (unique.length >= QUICK_ACCESS_MAX_SLOTS) break;
  }

  return unique.length >= QUICK_ACCESS_MIN_SLOTS ? unique : null;
}

export function loadLocalQuickAccessPrefs(isGuest = false): QuickAccessId[] {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(QUICK_ACCESS_STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        const sanitized = sanitizeQuickAccessIds(parsed, isGuest);
        if (sanitized) return sanitized;
      }
    } catch {
      // Fall back to default
    }
  }
  return getDefaultQuickAccessIds(isGuest);
}

export function saveLocalQuickAccessPrefs(ids: QuickAccessId[]): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = sanitizeQuickAccessIds(ids, false);
    if (!clean) return;
    window.localStorage.setItem(QUICK_ACCESS_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage errors
  }
}
