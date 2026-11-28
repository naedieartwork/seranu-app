import {
  CalendarDayItem,
  HijriDateInfo,
  IndonesianCity,
  PasaranJawa,
  PrayerScheduleItem,
  PrayerTimingsData
} from '../types/islamic';

const KAABA_LAT = 21.422487;
const KAABA_LNG = 39.826206;

export const HIJRI_MONTHS_ID: Record<number, string> = {
  1: 'Muharram',
  2: 'Safar',
  3: 'Rabiul Awal',
  4: 'Rabiul Akhir',
  5: 'Jumadil Awal',
  6: 'Jumadil Akhir',
  7: 'Rajab',
  8: 'Sya\'ban',
  9: 'Ramadhan',
  10: 'Syawal',
  11: 'Dzulqa\'dah',
  12: 'Dzulhijjah'
};

export const GREGORIAN_MONTHS_ID: string[] = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
];

const WEEKDAYS_ID: string[] = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu'
];

/**
 * Menghitung Hari Pasaran Jawa (Pancawara: Legi, Pahing, Pon, Wage, Kliwon)
 * secara akurat dengan titik referensi 1 Januari 1970 = Kamis Wage.
 * Siklus urutan tradisional: Wage -> Kliwon -> Legi -> Pahing -> Pon.
 */
export function getPasaranJawa(date: Date = new Date()): PasaranJawa {
  const PASARAN_CYCLE: PasaranJawa[] = ['Wage', 'Kliwon', 'Legi', 'Pahing', 'Pon'];
  const utcTarget = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const utcEpoch = Date.UTC(1970, 0, 1); // 1 Januari 1970 = Kamis Wage (index 0)
  const diffDays = Math.round((utcTarget - utcEpoch) / 86400000);
  const idx = ((diffDays % 5) + 5) % 5;
  return PASARAN_CYCLE[idx];
}

export function formatIndonesianGregorianDate(
  date: Date = new Date(),
  includePasaran: boolean = true
): string {
  const weekday = WEEKDAYS_ID[date.getDay()];
  const day = date.getDate();
  const month = GREGORIAN_MONTHS_ID[date.getMonth()];
  const year = date.getFullYear();

  if (includePasaran) {
    const pasaran = getPasaranJawa(date);
    return `${weekday} ${pasaran}, ${day} ${month} ${year}`;
  }

  return `${weekday}, ${day} ${month} ${year}`;
}

export function getFallbackHijriDate(date: Date = new Date()): HijriDateInfo {
  try {
    const parts = new Intl.DateTimeFormat('id-TN-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric'
    }).formatToParts(date);

    const day = parts.find(p => p.type === 'day')?.value || '1';
    const monthNum = parseInt(parts.find(p => p.type === 'month')?.value || '1', 10);
    const yearRaw = parts.find(p => p.type === 'year')?.value || '1447';
    const year = yearRaw.replace(/\D/g, '') || '1447';
    const monthNameId = HIJRI_MONTHS_ID[monthNum] || 'Ramadhan';

    return {
      day,
      monthNameId,
      monthNumber: monthNum,
      year,
      fullFormatted: `${day} ${monthNameId} ${year} H`
    };
  } catch {
    return {
      day: '12',
      monthNameId: 'Jumadil Akhir',
      monthNumber: 6,
      year: '1448',
      fullFormatted: '12 Jumadil Akhir 1448 H'
    };
  }
}

export function cleanTimeFormat(rawTime: string): string {
  if (!rawTime) return '00:00';
  // Strip timezone annotations like "04:21 (WIB)"
  const match = rawTime.match(/(\d{1,2}:\d{2})/);
  return match ? match[1].padStart(5, '0') : '00:00';
}

export function shiftTimeHHMM(baseHHMM: string, offsetMin: number): string {
  if (!baseHHMM) return '00:00';
  const [h, m] = baseHHMM.split(':').map(Number);
  const total = ((h || 0) * 60 + (m || 0) + offsetMin + 1440) % 1440;
  const nh = Math.floor(total / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
}

export function getFallbackTimingsForCity(city: IndonesianCity): PrayerTimingsData {
  // Base Cirebon Kemenag timings with subtle longitudinal adjustment
  const lngDiffMinutes = Math.round((108.5523 - city.longitude) * 4);

  // Adjust for WITA (+60m clock) and WIT (+120m clock)
  let tzClockBonus = 0;
  if (city.longitude >= 114 && city.longitude < 130) tzClockBonus = 60;
  if (city.longitude >= 130) tzClockBonus = 120;
  const totalShift = lngDiffMinutes + tzClockBonus;

  return {
    timings: {
      Imsak: shiftTimeHHMM('04:12', totalShift),
      Fajr: shiftTimeHHMM('04:22', totalShift),
      Sunrise: shiftTimeHHMM('05:38', totalShift),
      Dhuhr: shiftTimeHHMM('11:51', totalShift),
      Asr: shiftTimeHHMM('15:12', totalShift),
      Maghrib: shiftTimeHHMM('17:58', totalShift),
      Isha: shiftTimeHHMM('19:10', totalShift)
    },
    gregorianFormatted: formatIndonesianGregorianDate(),
    hijri: getFallbackHijriDate(),
    source: 'fallback-calculation'
  };
}

export async function fetchAladhanPrayerTimes(
  city: IndonesianCity,
  simulateError: boolean = false,
  hisabMethod: number = 20
): Promise<PrayerTimingsData> {
  if (simulateError) {
    throw new Error('Koneksi ke server jadwal salat Aladhan terputus. Silakan periksa jaringan internet Anda.');
  }

  const url = `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(
    city.apiCityName
  )}&country=Indonesia&method=${hisabMethod}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      throw new Error(`Gagal memuat jadwal salat (HTTP ${response.status})`);
    }

    const json = await response.json();
    const data = json?.data;
    if (!data || !data.timings) {
      throw new Error('Format data jadwal salat tidak valid.');
    }

    const rawTimings = data.timings;
    const hijriApi = data.date?.hijri;
    const monthNumber = Number(hijriApi?.month?.number) || 1;
    const monthNameId = HIJRI_MONTHS_ID[monthNumber] || hijriApi?.month?.en || 'Muharram';
    const hijriDay = String(hijriApi?.day || '1');
    const hijriYear = String(hijriApi?.year || '1447');

    return {
      timings: {
        Imsak: cleanTimeFormat(rawTimings.Imsak),
        Fajr: cleanTimeFormat(rawTimings.Fajr),
        Sunrise: cleanTimeFormat(rawTimings.Sunrise),
        Dhuhr: cleanTimeFormat(rawTimings.Dhuhr),
        Asr: cleanTimeFormat(rawTimings.Asr),
        Maghrib: cleanTimeFormat(rawTimings.Maghrib),
        Isha: cleanTimeFormat(rawTimings.Isha)
      },
      gregorianFormatted: formatIndonesianGregorianDate(),
      hijri: {
        day: hijriDay,
        monthNameId,
        monthNumber,
        year: hijriYear,
        fullFormatted: `${hijriDay} ${monthNameId} ${hijriYear} H`
      },
      source: 'live-api'
    };
  } catch (err) {
    clearTimeout(timeout);
    throw err;
  }
}

export function buildOrderedScheduleList(
  timings: Record<string, string>,
  manualTimeOffset: number = 0
): PrayerScheduleItem[] {
  const applyOffset = (timeStr: string) =>
    manualTimeOffset === 0 ? timeStr : shiftTimeHHMM(timeStr, manualTimeOffset);

  const rawSunrise = cleanTimeFormat(timings.Sunrise || '05:38');
  const rawDhuha = timings.Dhuha
    ? cleanTimeFormat(timings.Dhuha)
    : shiftTimeHHMM(rawSunrise, 20);

  return [
    { key: 'Imsak', label: 'Imsak', arabicLabel: 'الإمساك', time: applyOffset(timings.Imsak || '04:12'), isPrayer: false },
    { key: 'Fajr', label: 'Subuh', arabicLabel: 'الصبح', time: applyOffset(timings.Fajr || '04:22'), isPrayer: true },
    { key: 'Sunrise', label: 'Terbit', arabicLabel: 'الشروق', time: applyOffset(rawSunrise), isPrayer: false },
    { key: 'Dhuha', label: 'Dhuha', arabicLabel: 'الضحى', time: applyOffset(rawDhuha), isPrayer: true },
    { key: 'Dhuhr', label: 'Dzuhur', arabicLabel: 'الظهر', time: applyOffset(timings.Dhuhr || '11:51'), isPrayer: true },
    { key: 'Asr', label: 'Ashar', arabicLabel: 'العصر', time: applyOffset(timings.Asr || '15:12'), isPrayer: true },
    { key: 'Maghrib', label: 'Maghrib', arabicLabel: 'المغرب', time: applyOffset(timings.Maghrib || '17:58'), isPrayer: true },
    { key: 'Isha', label: 'Isya', arabicLabel: 'العشاء', time: applyOffset(timings.Isha || '19:10'), isPrayer: true }
  ];
}

export interface ActiveAndNextPrayer {
  activeKey: PrayerScheduleItem['key'];
  nextItem: PrayerScheduleItem;
  countdownFormatted: string;
  remainingSeconds: number;
}

export function computeActiveAndNextPrayer(
  schedule: PrayerScheduleItem[],
  now: Date = new Date()
): ActiveAndNextPrayer {
  const nowSeconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();

  const itemsWithSec = schedule.map(item => {
    const [hh, mm] = item.time.split(':').map(Number);
    return {
      ...item,
      seconds: (hh || 0) * 3600 + (mm || 0) * 60
    };
  });

  // Determine next schedule item
  let nextIdx = itemsWithSec.findIndex(item => item.seconds > nowSeconds);
  let activeIdx = 0;
  let remainingSeconds = 0;

  if (nextIdx === -1) {
    // Passed Isha, so active is Isha and next is tomorrow's Imsak
    activeIdx = itemsWithSec.length - 1;
    nextIdx = 0;
    remainingSeconds = 86400 - nowSeconds + itemsWithSec[0].seconds;
  } else if (nextIdx === 0) {
    // Before Imsak, active is previous night's Isha
    activeIdx = itemsWithSec.length - 1;
    remainingSeconds = itemsWithSec[0].seconds - nowSeconds;
  } else {
    activeIdx = nextIdx - 1;
    remainingSeconds = itemsWithSec[nextIdx].seconds - nowSeconds;
  }

  const hrs = Math.floor(remainingSeconds / 3600);
  const mins = Math.floor((remainingSeconds % 3600) / 60);
  const secs = remainingSeconds % 60;

  const countdownFormatted = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(
    2,
    '0'
  )}:${String(secs).padStart(2, '0')}`;

  return {
    activeKey: itemsWithSec[activeIdx].key,
    nextItem: itemsWithSec[nextIdx],
    countdownFormatted,
    remainingSeconds
  };
}

export interface NightThemeWindow {
  isNightTime: boolean; // True when current time is >= Maghrib OR < Fajr
  maghribTime: string;
  fajrTime: string;
  currentTimeFormatted: string;
}

/**
 * Sistem deteksi waktu otomatis untuk mengaktifkan tema 'Malam Syahdu'
 * saat waktu telah memasuki Maghrib hingga menjelang waktu Subuh (Fajr),
 * dan kembali ke mode normal saat memasuki waktu Fajr.
 */
export function computeNightThemeWindow(
  schedule: PrayerScheduleItem[],
  now: Date = new Date()
): NightThemeWindow {
  const fajrItem = schedule.find(s => s.key === 'Fajr');
  const maghribItem = schedule.find(s => s.key === 'Maghrib');

  const fajrTime = fajrItem?.time || '04:22';
  const maghribTime = maghribItem?.time || '17:58';

  const [fH, fM] = fajrTime.split(':').map(Number);
  const [mH, mM] = maghribTime.split(':').map(Number);

  const fajrMinutes = (fH || 4) * 60 + (fM || 22);
  const maghribMinutes = (mH || 17) * 60 + (mM || 58);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const isNightTime = nowMinutes >= maghribMinutes || nowMinutes < fajrMinutes;
  const currentTimeFormatted = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;

  return {
    isNightTime,
    maghribTime,
    fajrTime,
    currentTimeFormatted
  };
}

/**
 * Calculates exact Qibla compass bearing in degrees [0, 360) from North (clockwise)
 * using Great Circle Spherical Trigonometry to Makkah (21.422487° N, 39.826206° E).
 */
export function calculateQiblaBearing(lat: number, lng: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;

  const phi1 = toRad(lat);
  const phi2 = toRad(KAABA_LAT);
  const deltaLambda = toRad(KAABA_LNG - lng);

  const y = Math.sin(deltaLambda);
  const x = Math.cos(phi1) * Math.tan(phi2) - Math.sin(phi1) * Math.cos(deltaLambda);
  const theta = Math.atan2(y, x);

  return (toDeg(theta) + 360) % 360;
}

/**
 * Calculates distance in kilometers from user coordinates to Ka'bah in Makkah
 */
export function calculateDistanceToKaabaKm(lat: number, lng: number): number {
  const R = 6371; // Earth radius in km
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(KAABA_LAT - lat);
  const dLng = toRad(KAABA_LNG - lng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat)) * Math.cos(toRad(KAABA_LAT)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Evaluates Islamic holidays & sunnah fasting recommendations for a given Hijri date and weekday.
 */
export function evaluateIslamicDayAnnotations(
  hijriDay: number,
  hijriMonthNumber: number,
  weekdayIndex: number // 0 = Minggu, 1 = Senin, ..., 4 = Kamis, 5 = Jumat
): {
  isAyyamulBidh: boolean;
  isMondayThursdayFasting: boolean;
  islamicEvents: string[];
  fastingRecommendations: string[];
} {
  const islamicEvents: string[] = [];
  const fastingRecommendations: string[] = [];

  const isForbiddenFastingDay =
    (hijriMonthNumber === 10 && hijriDay === 1) || // Idul Fitri
    (hijriMonthNumber === 12 && hijriDay >= 10 && hijriDay <= 13); // Idul Adha & Hari Tasyriq

  // Major Islamic Dates
  if (hijriMonthNumber === 1 && hijriDay === 1) {
    islamicEvents.push('Tahun Baru Islam 1 Muharram');
  }
  if (hijriMonthNumber === 1 && hijriDay === 9) {
    islamicEvents.push('Hari Tasu\'a (9 Muharram)');
    fastingRecommendations.push('Puasa Sunnah Tasu\'a (9 Muharram)');
  }
  if (hijriMonthNumber === 1 && hijriDay === 10) {
    islamicEvents.push('Hari Asyura (10 Muharram)');
    fastingRecommendations.push('Puasa Sunnah Asyura (10 Muharram)');
  }
  if (hijriMonthNumber === 3 && hijriDay === 12) {
    islamicEvents.push('Maulid Nabi Muhammad ﷺ (12 Rabiul Awal)');
  }
  if (hijriMonthNumber === 7 && hijriDay === 27) {
    islamicEvents.push('Isra\' Mi\'raj Nabi Muhammad ﷺ (27 Rajab)');
  }
  if (hijriMonthNumber === 8 && hijriDay === 15) {
    islamicEvents.push('Malam & Hari Nisfu Sya\'ban (15 Sya\'ban)');
  }
  if (hijriMonthNumber === 9 && hijriDay === 1) {
    islamicEvents.push('Awal Bulan Suci Ramadhan');
  }
  if (hijriMonthNumber === 9 && hijriDay === 17) {
    islamicEvents.push('Peringatan Nuzulul Qur\'an (17 Ramadhan)');
  }
  if (hijriMonthNumber === 10 && hijriDay === 1) {
    islamicEvents.push('Hari Raya Idul Fitri (1 Syawal) — Haram Berpuasa');
  }
  if (hijriMonthNumber === 12 && hijriDay === 9) {
    islamicEvents.push('Hari Wuquf di Arafah (9 Dzulhijjah)');
    fastingRecommendations.push('Puasa Sunnah Arafah bagi yang tidak berhaji');
  }
  if (hijriMonthNumber === 12 && hijriDay === 10) {
    islamicEvents.push('Hari Raya Idul Adha (10 Dzulhijjah) — Haram Berpuasa');
  }
  if (hijriMonthNumber === 12 && (hijriDay === 11 || hijriDay === 12 || hijriDay === 13)) {
    islamicEvents.push(`Hari Tasyriq (${hijriDay} Dzulhijjah) — Haram Berpuasa`);
  }

  // Ramadhan Fasting
  if (hijriMonthNumber === 9) {
    fastingRecommendations.push('Puasa Fardhu Bulan Suci Ramadhan');
  }

  // Ayyamul Bidh (13, 14, 15 Hijriah, except 13 Dzulhijjah and Ramadhan)
  const isAyyamulBidh =
    (hijriDay === 13 || hijriDay === 14 || hijriDay === 15) &&
    hijriMonthNumber !== 9 &&
    !(hijriMonthNumber === 12 && hijriDay === 13);

  if (isAyyamulBidh) {
    fastingRecommendations.push(
      `Puasa Sunnah Ayyamul Bidh (Tanggal ${hijriDay} ${HIJRI_MONTHS_ID[hijriMonthNumber]})`
    );
  }

  // Senin & Kamis Fasting
  const isMondayThursdayFasting =
    (weekdayIndex === 1 || weekdayIndex === 4) &&
    hijriMonthNumber !== 9 &&
    !isForbiddenFastingDay;

  if (isMondayThursdayFasting) {
    fastingRecommendations.push(
      `Puasa Sunnah Hari ${weekdayIndex === 1 ? 'Senin' : 'Kamis'}`
    );
  }

  // Friday Amaliyah
  if (weekdayIndex === 5) {
    islamicEvents.push('Sayyidul Ayyam (Hari Jumat): Sunnah Membaca Surah Al-Kahf & Memperbanyak Shalawat');
  }

  return {
    isAyyamulBidh,
    isMondayThursdayFasting,
    islamicEvents,
    fastingRecommendations
  };
}

export function buildFallbackMonthlyHijriCalendar(
  month: number, // 1..12
  year: number
): CalendarDayItem[] {
  const daysInMonth = new Date(year, month, 0).getDate();
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate()
  ).padStart(2, '0')}`;

  const items: CalendarDayItem[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const gDate = new Date(year, month - 1, d);
    const hInfo = getFallbackHijriDate(gDate);
    const hijriDayNum = parseInt(hInfo.day, 10) || 1;
    const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const weekdayIdx = gDate.getDay();

    const annotations = evaluateIslamicDayAnnotations(
      hijriDayNum,
      hInfo.monthNumber,
      weekdayIdx
    );

    items.push({
      dateKey,
      gregorianDate: gDate,
      gregorianDay: d,
      gregorianMonth: month,
      gregorianYear: year,
      weekdayNameId: WEEKDAYS_ID[weekdayIdx],
      pasaran: getPasaranJawa(gDate),
      hijriDay: hijriDayNum,
      hijriMonthNumber: hInfo.monthNumber,
      hijriMonthNameId: hInfo.monthNameId,
      hijriYear: hInfo.year,
      isToday: dateKey === todayKey,
      ...annotations
    });
  }

  return items;
}

/**
 * Fetches full monthly Gregorian-to-Hijri calendar from Aladhan Calendar API
 * (`https://api.aladhan.com/v1/gToHCalendar/{month}/{year}`) with fallback support.
 */
export async function fetchAladhanMonthlyHijriCalendar(
  month: number, // 1..12
  year: number
): Promise<{ days: CalendarDayItem[]; source: 'live-api' | 'fallback' }> {
  const url = `https://api.aladhan.com/v1/gToHCalendar/${month}/${year}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7500);

  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const json = await res.json();
    if (!Array.isArray(json?.data) || json.data.length === 0) {
      throw new Error('Data kalender kosong');
    }

    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(today.getDate()).padStart(2, '0')}`;

    const days: CalendarDayItem[] = json.data.map((entry: any, idx: number) => {
      const gDay = parseInt(entry?.gregorian?.day, 10) || idx + 1;
      const gDate = new Date(year, month - 1, gDay);
      const weekdayIdx = gDate.getDay();
      const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(gDay).padStart(2, '0')}`;

      const hDay = parseInt(entry?.hijri?.day, 10) || 1;
      const hMonthNum = Number(entry?.hijri?.month?.number) || 1;
      const hMonthNameId =
        HIJRI_MONTHS_ID[hMonthNum] || entry?.hijri?.month?.en || 'Muharram';
      const hYear = String(entry?.hijri?.year || '1447');

      const annotations = evaluateIslamicDayAnnotations(hDay, hMonthNum, weekdayIdx);

      return {
        dateKey,
        gregorianDate: gDate,
        gregorianDay: gDay,
        gregorianMonth: month,
        gregorianYear: year,
        weekdayNameId: WEEKDAYS_ID[weekdayIdx],
        pasaran: getPasaranJawa(gDate),
        hijriDay: hDay,
        hijriMonthNumber: hMonthNum,
        hijriMonthNameId: hMonthNameId,
        hijriYear: hYear,
        isToday: dateKey === todayKey,
        ...annotations
      };
    });

    return { days, source: 'live-api' };
  } catch {
    clearTimeout(timeout);
    return {
      days: buildFallbackMonthlyHijriCalendar(month, year),
      source: 'fallback'
    };
  }
}

