import React, { useEffect, useState } from 'react';
import { Bell, BellOff, Clock, MapPin, RefreshCw, Sliders } from 'lucide-react';
import {
  AppSettings,
  HISAB_METHODS,
  IndonesianCity,
  PrayerScheduleItem,
  PrayerTimingsData
} from '../types/islamic';
import { INDONESIAN_CITIES } from '../data/cities';
import {
  buildOrderedScheduleList,
  computeActiveAndNextPrayer,
  fetchAladhanPrayerTimes,
  formatIndonesianGregorianDate,
  getFallbackHijriDate,
  getFallbackTimingsForCity
} from '../utils/islamicUtils';
import { PrayerKey, PrayerReminderSettings } from '../utils/notificationUtils';
import { ErrorFallbackCard } from './ErrorFallbackCard';
import { MajelisPartnerSlot } from './MajelisPartnerSlot';

interface JadwalSholatPageProps {
  selectedCity: IndonesianCity;
  onSelectCity: (city: IndonesianCity) => void;
  settings: AppSettings;
  reminders: PrayerReminderSettings;
  onTogglePrayerReminder: (key: PrayerKey, label: string) => void;
  onToggleAllReminders: () => void;
  onOpenSettings?: () => void;
}

export const JadwalSholatPage: React.FC<JadwalSholatPageProps> = ({
  selectedCity,
  onSelectCity,
  settings,
  reminders,
  onTogglePrayerReminder,
  onToggleAllReminders,
  onOpenSettings
}) => {
  const [prayerData, setPrayerData] = useState<PrayerTimingsData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());

  const loadSchedule = async (
    city: IndonesianCity,
    methodId: number = settings.hisabMethod
  ) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const result = await fetchAladhanPrayerTimes(city, false, methodId);
      setPrayerData(result);
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          'Gagal terhubung ke server Aladhan. Pastikan koneksi internet Anda stabil.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadSchedule(selectedCity, settings.hisabMethod);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCity, settings.hisabMethod]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const scheduleList: PrayerScheduleItem[] = prayerData
    ? buildOrderedScheduleList(prayerData.timings, settings.manualTimeOffset)
    : buildOrderedScheduleList(
        getFallbackTimingsForCity(selectedCity).timings,
        settings.manualTimeOffset
      );

  const activeHisabName =
    HISAB_METHODS.find(m => m.id === settings.hisabMethod)?.name || 'Kemenag RI / MABIMS';
  const activeHisabDetail =
    HISAB_METHODS.find(m => m.id === settings.hisabMethod)?.detail ||
    'Standar Resmi Indonesia & Asia Tenggara (Subuh 20°, Isya 18°)';

  const { activeKey, nextItem, countdownFormatted } = computeActiveAndNextPrayer(scheduleList, now);
  const gregorianToday = formatIndonesianGregorianDate(now, settings.showPasaranJawa);
  const hijriToday = prayerData?.hijri?.fullFormatted || getFallbackHijriDate(now).fullFormatted;

  return (
    <div className="space-y-5 pb-10">
      {/* Slot Banner Mitra Dinamis dari Supabase majelis_partners (page: jadwal_sholat) */}
      <MajelisPartnerSlot
        page="jadwal_sholat"
        model="auto"
        preferredModel="tunggal"
        frameless
      />

      {/* Kartu Hero Utama Jadwal Salat (Padding atas lega & bebas terpotong) */}
      <section className="rounded-3xl bg-gradient-to-br from-[#123D2F] via-[#0B2920] to-[#081F18] border border-[#D4AF37]/30 px-5 py-6 sm:px-7 sm:py-7 shadow-xl space-y-5">
        <div className="w-full min-w-0 space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37] whitespace-nowrap">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>8 Waktu Ibadah · {activeHisabName}</span>
          </div>
          <h2 className="text-[clamp(1.0625rem,4.6vw,1.5rem)] font-extrabold text-[#F7F4EB] leading-snug tracking-tight whitespace-nowrap">
            Jadwal Salat &amp; Pengingat Adzan
          </h2>
          <p className="text-[clamp(10px,2.75vw,14px)] text-[#B7C4BC] leading-snug tracking-[-0.01em] whitespace-nowrap">
            {gregorianToday} · <span className="text-[#D4AF37] font-semibold">{hijriToday}</span>
          </p>
        </div>

        {/* Ringkasan Waktu Berikutnya + Pemilih Kota */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div className="rounded-2xl bg-[#061A14]/70 border border-[#D4AF37]/35 px-4 py-3.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] text-[#B7C4BC] font-medium">
                Menuju Waktu {nextItem.label} ({nextItem.time} WIB)
              </div>
              <div className="text-xl sm:text-2xl font-mono-tabular font-extrabold text-[#D4AF37] mt-0.5">
                {countdownFormatted}
              </div>
            </div>
            <span className="font-arabic text-2xl text-[#D4AF37]/90 shrink-0">
              {nextItem.arabicLabel}
            </span>
          </div>

          <div className="rounded-2xl bg-[#061A14]/70 border border-[#1B4A39] px-4 py-3 flex flex-col justify-center gap-1.5">
            <label
              htmlFor="jadwal-sholat-city-select"
              className="text-[11px] text-[#B7C4BC] font-medium flex items-center gap-1.5"
            >
              <MapPin className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Wilayah Perhitungan Jadwal:</span>
            </label>
            <select
              id="jadwal-sholat-city-select"
              value={selectedCity.id}
              onChange={e => {
                const found = INDONESIAN_CITIES.find(c => c.id === e.target.value);
                if (found) onSelectCity(found);
              }}
              className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B2920] border border-[#1B4A39] focus:border-[#D4AF37] text-xs sm:text-sm font-semibold text-[#F7F4EB] outline-none cursor-pointer"
            >
              {INDONESIAN_CITIES.map(c => (
                <option key={c.id} value={c.id} className="bg-[#061A14] text-[#F7F4EB]">
                  {c.name}, {c.province}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Kontrol Pengingat & Muat Ulang */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-1">
        <span className="text-xs sm:text-sm text-[#EAE3D2] font-medium">
          Ketuk ikon lonceng untuk mengaktifkan notifikasi push &amp; suara Adzan:
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleAllReminders}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#10362A] border border-[#D4AF37]/40 hover:border-[#D4AF37] text-xs font-semibold text-[#D4AF37] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>
              {Object.values(reminders).every(Boolean) ? 'Matikan Semua' : 'Aktifkan Semua'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void loadSchedule(selectedCity, settings.hisabMethod)}
            disabled={isLoading}
            className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37]/50 text-[#D4AF37] flex items-center justify-center transition-colors cursor-pointer"
            title="Muat ulang jadwal salat"
            aria-label="Muat ulang jadwal salat"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div
          className="grid grid-cols-2 md:grid-cols-4 gap-3"
          aria-live="polite"
          aria-busy="true"
          aria-label="Memuat Jadwal Salat"
        >
          {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
            <div
              key={i}
              className="rounded-2xl bg-[#0E2F24]/80 border border-[#1B4A39] p-4 flex flex-col justify-between min-h-[96px]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1.5">
                  <div className="h-4 w-16 rounded-md seranu-skeleton" />
                  <div className="h-2.5 w-12 rounded-md seranu-skeleton" />
                </div>
                <div className="w-8 h-8 rounded-xl seranu-skeleton shrink-0" />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <div className="h-6 w-20 rounded-md seranu-skeleton" />
                <div className="h-3.5 w-8 rounded-md seranu-skeleton" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!isLoading && errorMsg && (
        <ErrorFallbackCard
          title="Gagal Memuat Jadwal Salat"
          message={errorMsg}
          onRetry={() => {
            void loadSchedule(selectedCity, settings.hisabMethod);
          }}
          onUseOfflineFallback={() => {
            setErrorMsg(null);
            setPrayerData(getFallbackTimingsForCity(selectedCity));
          }}
          offlineLabel="Tampilkan Jadwal Offline Kemenag"
        />
      )}

      {/* 8 Waktu Salat Grid */}
      {!isLoading && !errorMsg && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          {scheduleList.map(item => {
            const isCurrentActive = item.key === activeKey;
            const isNextUpcoming = item.key === nextItem.key;
            const isReminderOn = reminders[item.key];

            return (
              <div
                key={item.key}
                className={`relative rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[100px] transition-all ${
                  isCurrentActive
                    ? 'bg-[#154636] border-2 border-[#D4AF37] shadow-[0_0_16px_rgba(212,175,55,0.22)]'
                    : isNextUpcoming
                    ? 'bg-[#10362A] border border-[#D4AF37]/65 shadow-[0_0_10px_rgba(212,175,55,0.12)]'
                    : 'bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37]/30'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span
                      className={`text-sm sm:text-base font-bold block truncate ${
                        isCurrentActive ? 'text-[#D4AF37]' : 'text-[#EAE3D2]'
                      }`}
                    >
                      {item.label}
                    </span>
                    {isCurrentActive && (
                      <span className="text-[11px] font-medium text-[#D4AF37] block mt-0.5">
                        Sedang Berjalan
                      </span>
                    )}
                    {!isCurrentActive && isNextUpcoming && (
                      <span className="text-[11px] font-medium text-[#D4AF37]/85 block mt-0.5">
                        Berikutnya
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onTogglePrayerReminder(item.key, item.label)}
                    aria-pressed={isReminderOn}
                    title={
                      isReminderOn
                        ? `Nonaktifkan pengingat waktu ${item.label}`
                        : `Aktifkan pengingat waktu ${item.label}`
                    }
                    className={`w-8 h-8 rounded-xl border flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                      isReminderOn
                        ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37] hover:bg-[#D4AF37]/30'
                        : 'bg-[#061A14]/70 border-[#1B4A39] text-[#B7C4BC]/70 hover:border-[#D4AF37]/40 hover:text-[#F7F4EB]'
                    }`}
                  >
                    {isReminderOn ? (
                      <Bell className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <BellOff className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                <div className="mt-3 flex items-baseline justify-between gap-1.5">
                  <div className="flex items-baseline gap-1.5">
                    <span
                      className={`text-xl sm:text-2xl font-mono-tabular font-bold tracking-tight ${
                        isCurrentActive ? 'text-[#D4AF37]' : 'text-[#F7F4EB]'
                      }`}
                    >
                      {item.time}
                    </span>
                    <span className="text-xs font-medium text-[#B7C4BC]">WIB</span>
                  </div>
                  <span className="font-arabic text-sm text-[#D4AF37]/80">
                    {item.arabicLabel}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Rincian Metode Perhitungan Hisab & Wilayah */}
      <section className="rounded-3xl bg-[#0B2920] border border-[#1B4A39] p-5 sm:p-6 space-y-3.5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#1B4A39]">
          <div className="font-bold text-[#D4AF37] uppercase tracking-wider text-xs">
            Rincian Metode Perhitungan &amp; Wilayah
          </div>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#10362A] border border-[#D4AF37]/40 hover:border-[#D4AF37] text-xs font-semibold text-[#D4AF37] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Ubah Metode Hisab &amp; Adzan</span>
            </button>
          )}
        </div>

        <div className="space-y-2 text-xs sm:text-sm text-[#EAE3D2]">
          <div className="flex items-start justify-between gap-3">
            <span className="text-[#B7C4BC]">Metode Hisab:</span>
            <span className="font-semibold text-right text-[#F7F4EB]">{activeHisabName}</span>
          </div>
          <div className="flex items-start justify-between gap-3">
            <span className="text-[#B7C4BC]">Parameter Sudut:</span>
            <span className="text-right text-[#EAE3D2]">{activeHisabDetail}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[#B7C4BC]">Koreksi Waktu (Ikhtiyat):</span>
            <span className="font-mono-tabular font-semibold text-[#D4AF37]">
              {settings.manualTimeOffset > 0
                ? `+${settings.manualTimeOffset} Menit`
                : settings.manualTimeOffset < 0
                ? `${settings.manualTimeOffset} Menit`
                : '0 Menit (Standar)'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[#B7C4BC]">Koordinat Wilayah:</span>
            <span className="font-mono-tabular text-[#EAE3D2]">
              {selectedCity.latitude.toFixed(4)}°, {selectedCity.longitude.toFixed(4)}°
            </span>
          </div>
          {selectedCity.pesantrenNote && (
            <div className="flex items-start justify-between gap-3 pt-2 border-t border-[#1B4A39]">
              <span className="text-[#B7C4BC]">Kawasan Pesantren:</span>
              <span className="font-medium text-right text-[#D4AF37]">
                {selectedCity.pesantrenNote}
              </span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
