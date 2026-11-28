export type TabId =
  | 'beranda'
  | 'quran'
  | 'amaliyah'
  | 'doa'
  | 'artikel'
  | 'kiblat'
  | 'majelis'
  | 'kalender'
  | 'masjid'
  | 'jadwal-sholat'
  | 'kalkulator'
  | 'mutabaah'
  | 'dzikir';

export interface IndonesianCity {
  id: string;
  name: string;
  apiCityName: string;
  province: string;
  latitude: number;
  longitude: number;
  pesantrenNote?: string;
}

export interface PrayerScheduleItem {
  key: 'Imsak' | 'Fajr' | 'Sunrise' | 'Dhuha' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';
  label: string;
  arabicLabel: string;
  time: string; // HH:mm
  isPrayer: boolean; // True for obligatory/sunnah prayers + Imsak/Terbit display
}

export interface HijriDateInfo {
  day: string;
  monthNameId: string;
  monthNumber: number;
  year: string;
  fullFormatted: string;
}

export interface PrayerTimingsData {
  timings: Record<string, string>;
  gregorianFormatted: string;
  hijri: HijriDateInfo;
  source: 'live-api' | 'fallback-calculation';
}

export interface SurahSummary {
  nomor: number;
  nama: string;
  namaLatin: string;
  jumlahAyat: number;
  tempatTurun: string;
  arti: string;
  deskripsi: string;
  audioFull: Record<string, string>;
}

export interface AyatItem {
  nomorAyat: number;
  teksArab: string;
  teksLatin: string;
  teksIndonesia: string;
  audio: Record<string, string>;
}

export interface SurahDetail extends SurahSummary {
  ayat: AyatItem[];
  suratSelanjutnya: { nomor: number; nama: string; namaLatin: string; jumlahAyat: number } | false;
  suratSebelumnya: { nomor: number; nama: string; namaLatin: string; jumlahAyat: number } | false;
}

export interface FavoriteAyatItem {
  id: string; // e.g., "1-1" (surahNomor-nomorAyat)
  surahNomor: number;
  surahNamaLatin: string;
  surahNamaArab: string;
  surahArti: string;
  nomorAyat: number;
  teksArab: string;
  teksLatin: string;
  teksIndonesia: string;
  audio: Record<string, string>;
  savedAt: string; // ISO date string
}

export interface AudioPlayerState {
  isPlaying: boolean;
  isLoading: boolean;
  surahNomor: number | null;
  surahNameLatin: string;
  surahNameArab: string;
  ayatNomor: number | null; // null means full surah streaming
  qariName: string;
  audioUrl: string | null;
  progress: number;
  duration: number;
  currentTime: number;
  error: string | null;
}

export type PanduanCategory = 'Semua' | 'Artikel' | 'Doa' | 'Panduan';

export interface PanduanSection {
  heading: string;
  body: string;
  arabic?: string;
  latin?: string;
  translation?: string;
  bulletPoints?: string[];
}

export interface PanduanArticle {
  id: string;
  title: string;
  subtitle: string;
  category: Exclude<PanduanCategory, 'Semua'>;
  readTime: string;
  kitabReference: string;
  summary: string;
  cover_url?: string | null;
  sections: PanduanSection[];
}

export type DoaHarianCategory =
  | 'Semua'
  | 'Makan & Minum'
  | 'Tidur & Bangun'
  | 'Rumah & Perjalanan'
  | 'Masjid & Thaharah'
  | 'Ilmu & Keberkahan';

export interface DoaHarianItem {
  id: string;
  title: string;
  category: Exclude<DoaHarianCategory, 'Semua'>;
  arabic: string;
  latin: string;
  translation: string;
  source: string;
  adabNote: string;
}

export type ArabicFontSize = 'kecil' | 'sedang' | 'besar';

export type HisabMethodId = 20 | 3 | 4;

export type QariKey = '01' | '02' | '03' | '04' | '05';

export type PasaranJawa = 'Legi' | 'Pahing' | 'Pon' | 'Wage' | 'Kliwon';

export interface CalendarDayItem {
  dateKey: string; // YYYY-MM-DD
  gregorianDate: Date;
  gregorianDay: number;
  gregorianMonth: number; // 1-12
  gregorianYear: number;
  weekdayNameId: string; // Minggu, Senin, Selasa, ...
  pasaran: PasaranJawa;
  hijriDay: number;
  hijriMonthNumber: number; // 1-12
  hijriMonthNameId: string;
  hijriYear: string;
  isToday: boolean;
  isAyyamulBidh: boolean;
  isMondayThursdayFasting: boolean;
  islamicEvents: string[];
  fastingRecommendations: string[];
}

export type ThemeMode = 'otomatis' | 'normal' | 'malam-syahdu';

export type AdzanSoundId = 'adzan-makkah' | 'adzan-madinah' | 'takbir-nusantara' | 'nada-lembut';

export interface AppSettings {
  userName: string;
  arabicFontSize: ArabicFontSize;
  showLatin: boolean;
  showTranslation: boolean;
  showTajwidColors: boolean;
  hisabMethod: HisabMethodId;
  manualTimeOffset: number; // -5 to +5 minutes
  selectedQariKey: QariKey;
  showPasaranJawa: boolean;
  themeMode: ThemeMode;
  adzanSound: AdzanSoundId;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  userName: 'Naedie',
  arabicFontSize: 'sedang',
  showLatin: true,
  showTranslation: true,
  showTajwidColors: false,
  hisabMethod: 20, // Kemenag RI / MABIMS
  manualTimeOffset: 0,
  selectedQariKey: '05', // Misyari Rasyid Al-Afasi
  showPasaranJawa: true,
  themeMode: 'otomatis',
  adzanSound: 'adzan-makkah'
};

export const ADZAN_SOUND_OPTIONS: {
  id: AdzanSoundId;
  label: string;
  subtitle: string;
  isOfflineSynthesized?: boolean;
}[] = [
  {
    id: 'adzan-makkah',
    label: 'Adzan Makkah',
    subtitle: 'Syaikh Ali Ahmad Mulla (Masjidil Haram) + Cadangan Offline'
  },
  {
    id: 'adzan-madinah',
    label: 'Adzan Madinah',
    subtitle: 'Muadzin Masjid Nabawi + Cadangan Offline'
  },
  {
    id: 'takbir-nusantara',
    label: 'Takbir & Bedug Nusantara',
    subtitle: 'Tabuhan bedug lembut & lantunan nada Maqam Hijaz (100% Offline)',
    isOfflineSynthesized: true
  },
  {
    id: 'nada-lembut',
    label: 'Nada Pengingat Lembut',
    subtitle: 'Harmoni singkat untuk pengingat tenang & waktu Imsak/Dhuha',
    isOfflineSynthesized: true
  }
];

export const QARI_OPTIONS: Record<QariKey, string> = {
  '05': 'Misyari Rasyid Al-Afasi',
  '01': 'Abdullah Al-Juhany',
  '02': 'Abdul Muhsin Al-Qasim',
  '03': 'Abdurrahman As-Sudais',
  '04': 'Ibrahim Al-Dossari'
};

export const HISAB_METHODS: { id: HisabMethodId; name: string; detail: string }[] = [
  {
    id: 20,
    name: 'Kemenag RI / MABIMS',
    detail: 'Standar Resmi Indonesia & Asia Tenggara (Subuh 20°, Isya 18°)'
  },
  {
    id: 3,
    name: 'Muslim World League (MWL)',
    detail: 'Standar Liga Muslim Dunia (Subuh 18°, Isya 17°)'
  },
  {
    id: 4,
    name: 'Umm Al-Qura, Makkah',
    detail: 'Standar Umm Al-Qura Arab Saudi (Subuh 18.5°, Isya 90 mnt bakda Maghrib)'
  }
];



