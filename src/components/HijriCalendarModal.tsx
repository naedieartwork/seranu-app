import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Moon,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  Star,
  X
} from 'lucide-react';
import { CalendarDayItem } from '../types/islamic';
import {
  fetchAladhanMonthlyHijriCalendar,
  GREGORIAN_MONTHS_ID
} from '../utils/islamicUtils';
import { SlideUpModal } from './SlideUpModal';

interface HijriCalendarModalProps {
  isOpen: boolean;
  onClose: () => void;
  showPasaranJawa: boolean;
  asPage?: boolean;
}

const WEEKDAY_HEADERS = ['Aha', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

const ANNUAL_ISLAMIC_HIGHLIGHTS = [
  { hijriDate: '1 Muharram', title: 'Tahun Baru Islam Hijriah' },
  { hijriDate: '9–10 Muharram', title: 'Puasa Sunnah Tasu’a & Asyura' },
  { hijriDate: '12 Rabiul Awal', title: 'Maulid Nabi Muhammad SAW' },
  { hijriDate: '27 Rajab', title: 'Peringatan Isra Mi’raj Nabi Muhammad SAW' },
  { hijriDate: '15 Sya’ban', title: 'Malam Nisfu Sya’ban' },
  { hijriDate: '1–30 Ramadhan', title: 'Bulan Suci Puasa Ramadhan & Nuzulul Qur’an (17 Ramadhan)' },
  { hijriDate: '1 Syawal', title: 'Hari Raya Idul Fitri' },
  { hijriDate: '9 Dzulhijjah', title: 'Puasa Sunnah Arafah' },
  { hijriDate: '10 Dzulhijjah', title: 'Hari Raya Idul Adha & Hari Tasyrik (11–13 Dzulhijjah)' }
];

export const HijriCalendarModal: React.FC<HijriCalendarModalProps> = ({
  isOpen,
  onClose,
  showPasaranJawa,
  asPage = false
}) => {
  const today = new Date();
  const [viewMonth, setViewMonth] = useState<number>(today.getMonth() + 1); // 1..12
  const [viewYear, setViewYear] = useState<number>(today.getFullYear());
  const [days, setDays] = useState<CalendarDayItem[]>([]);
  const [selectedDay, setSelectedDay] = useState<CalendarDayItem | null>(null);
  const [detailModalDay, setDetailModalDay] = useState<CalendarDayItem | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [activeSummarySubTab, setActiveSummarySubTab] = useState<'puasa' | 'hari-besar'>('puasa');

  const loadMonthData = async (m: number, y: number) => {
    setIsLoading(true);
    const result = await fetchAladhanMonthlyHijriCalendar(m, y);
    setDays(result.days);

    const foundToday = result.days.find(d => d.isToday);
    if (foundToday) {
      setSelectedDay(foundToday);
    } else if (result.days.length > 0) {
      setSelectedDay(result.days[0]);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    if (isOpen) {
      loadMonthData(viewMonth, viewYear);
    }
  }, [isOpen, viewMonth, viewYear]);

  if (!isOpen) return null;

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear(prev => prev - 1);
    } else {
      setViewMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear(prev => prev + 1);
    } else {
      setViewMonth(prev => prev + 1);
    }
  };

  const handleJumpToday = () => {
    const now = new Date();
    setViewMonth(now.getMonth() + 1);
    setViewYear(now.getFullYear());
  };

  // Compute leading empty cells for the 1st of the month
  const firstDayOffset = days.length > 0 ? days[0].gregorianDate.getDay() : 0;

  // Compute Hijri month span summary in this Gregorian month
  const uniqueHijriMonths = Array.from(
    new Set(days.map(d => `${d.hijriMonthNameId} ${d.hijriYear} H`))
  );
  const hijriMonthSpanLabel = uniqueHijriMonths.join(' / ');

  // Extract monthly lists for full-page natural vertical scrolling below the calendar grid
  const todayItem = days.find(d => d.isToday) || null;
  const ayyamulBidhDays = days.filter(d => d.isAyyamulBidh);
  const seninKamisDays = days.filter(d => {
    const dow = d.gregorianDate.getDay();
    return dow === 1 || dow === 4;
  });
  const specialEventDays = days.filter(d => d.islamicEvents.length > 0);

  const calendarBody = (
    <div className={asPage ? 'space-y-6 pb-10' : 'max-w-4xl mx-auto px-4 sm:px-6 pt-5 pb-20 space-y-6'}>
      {asPage && (
        <header className="space-y-2.5">
          {/* Badge Hari Ini tepat di atas label tanggal, sejajar rapi dalam 1 baris */}
          <div className="flex flex-col items-start gap-2">
            <button
              type="button"
              onClick={handleJumpToday}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-xl bg-gradient-to-br from-[#DFBE58] via-[#D4AF37] to-[#B89225] text-[#061A14] hover:brightness-105 text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer shadow-sm"
            >
              <CalendarIcon className="w-3.5 h-3.5 shrink-0 stroke-[2.3]" />
              <span>Hari Ini</span>
            </button>

            <div className="text-xs sm:text-sm font-semibold text-[#D4AF37] whitespace-nowrap truncate max-w-full">
              {hijriMonthSpanLabel || 'Penanggalan Hijriah & Pasaran Jawa'}
            </div>
          </div>

          {/* Penamaan Kalender Hijriah & Pasaran Jawa + deskripsi dalam satu kesatuan padat */}
          <p className="text-xs sm:text-sm text-[#B7C4BC] leading-relaxed">
            <strong className="text-base sm:text-lg font-extrabold text-[#F7F4EB] tracking-tight">
              Kalender Hijriah &amp; Pasaran Jawa
            </strong>
            <span className="mx-1.5 text-[#D4AF37]/60" aria-hidden="true">
              —
            </span>
            <span>
              Pantau tanggal Hijriah, siklus pasaran Jawa, jadwal puasa sunnah Ayyamul Bidh, serta hari besar Islam.
            </span>
          </p>
        </header>
      )}

      {/* Kontrol Navigasi Bulan & Keterangan Warna */}
      <section
        aria-label="Navigasi Bulan Kalender"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 bg-[#0B2920] border border-[#1B4A39] rounded-3xl p-4 sm:p-5 shadow-lg"
      >
        <div className="flex items-center justify-between sm:justify-start gap-3">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Bulan Sebelumnya"
            className="min-h-[42px] min-w-[42px] p-2.5 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37] text-[#D4AF37] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="px-2 text-center sm:text-left min-w-0">
            <div className="text-base sm:text-xl font-extrabold text-[#F7F4EB] whitespace-nowrap truncate">
              {GREGORIAN_MONTHS_ID[viewMonth - 1]} {viewYear}
            </div>
            <div className="text-xs text-[#D4AF37] font-medium mt-0.5 whitespace-nowrap truncate">
              {hijriMonthSpanLabel || 'Kalender Hijriah'}
            </div>
          </div>

            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Bulan Berikutnya"
              className="min-h-[42px] min-w-[42px] p-2.5 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37] text-[#D4AF37] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Legenda Warna Kalender */}
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-4 text-xs text-[#EAE3D2] pt-2 sm:pt-0 border-t sm:border-t-0 border-[#1B4A39]">
            <span className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-md bg-[#18523F] border border-[#F7F4EB]" />
              <span>Hari Ini</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-md bg-[#D4AF37]/25 border border-[#D4AF37]" />
              <span>Puasa Ayyamul Bidh (13–15 H)</span>
            </span>
          </div>
        </section>

        {/* 3. Kisi (Grid) Kalender 7 Kolom yang Bersih & Mudah Dibaca (Maksimal 2 Baris per Sel) */}
        <section
          aria-label="Kisi Tanggal Masehi dan Pasaran Jawa"
          className="rounded-3xl bg-[#0B2920] border border-[#D4AF37]/30 p-2.5 sm:p-5 shadow-xl"
        >
          {/* Header Nama Hari */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2 sm:mb-3 text-center">
            {WEEKDAY_HEADERS.map((dayName, idx) => (
              <div
                key={dayName}
                className={`text-[11px] sm:text-sm font-bold py-1.5 sm:py-2 rounded-xl bg-[#061A14]/55 ${
                  idx === 5
                    ? 'text-[#D4AF37]'
                    : idx === 0
                    ? 'text-amber-300'
                    : 'text-[#EAE3D2]'
                }`}
              >
                {dayName}
              </div>
            ))}
          </div>

          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-xs sm:text-sm text-[#B7C4BC]">
              <RefreshCw className="w-7 h-7 text-[#D4AF37] animate-spin" />
              <span>Memuat kalender Hijriah &amp; Pasaran Jawa...</span>
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {/* Sel kosong sebelum tanggal 1 */}
              {Array.from({ length: firstDayOffset }).map((_, emptyIdx) => (
                <div
                  key={`empty-${emptyIdx}`}
                  className="min-h-[58px] sm:min-h-[72px] rounded-xl sm:rounded-2xl bg-[#061A14]/30 border border-transparent"
                />
              ))}

              {/* Sel Tanggal: Maksimal 2 Baris (Baris 1: Angka Tanggal Besar Tebal, Baris 2: Pasaran Jawa Redup) */}
              {days.map(day => {
                const isSelected = selectedDay?.dateKey === day.dateKey;
                const isToday = day.isToday;
                const isAyyamulBidh = day.isAyyamulBidh;
                const hasEvent = day.islamicEvents.length > 0;

                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    onClick={() => {
                      setSelectedDay(day);
                      setDetailModalDay(day);
                    }}
                    title={`${day.weekdayNameId} ${day.pasaran}, ${day.gregorianDay} ${GREGORIAN_MONTHS_ID[day.gregorianMonth - 1]} ${day.gregorianYear} · ${day.hijriDay} ${day.hijriMonthNameId} ${day.hijriYear} H`}
                    aria-label={`${day.weekdayNameId} ${day.pasaran}, ${day.gregorianDay} ${GREGORIAN_MONTHS_ID[day.gregorianMonth - 1]} ${day.gregorianYear}, ${day.hijriDay} ${day.hijriMonthNameId} ${day.hijriYear} Hijriah`}
                    className={`min-h-[58px] sm:min-h-[72px] px-0.5 py-2 sm:px-2 sm:py-2.5 rounded-xl sm:rounded-2xl border text-center flex flex-col items-center justify-center gap-1 transition-all cursor-pointer relative overflow-hidden active:scale-[0.97] ${
                      isSelected
                        ? 'ring-2 ring-[#F7F4EB]/90 bg-[#18523F] border-[#D4AF37] shadow-lg'
                        : isToday
                        ? 'bg-[#154636] border-[#F7F4EB]/85 shadow-md'
                        : isAyyamulBidh
                        ? 'bg-[#D4AF37]/20 border-[#D4AF37]/75 hover:bg-[#D4AF37]/30'
                        : 'bg-[#082018] border-[#1B4A39] hover:border-[#D4AF37]/45 hover:bg-[#10362A]'
                    }`}
                  >
                    {/* Titik indikator mikro untuk Hari Besar / Ayyamul Bidh tanpa menambah baris teks */}
                    {(hasEvent || isAyyamulBidh) && (
                      <span
                        aria-hidden="true"
                        className={`absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full ${
                          hasEvent ? 'bg-[#FFE57F]' : 'bg-[#D4AF37]'
                        }`}
                      />
                    )}

                    {/* Baris 1: Angka Tanggal (Lebih Besar & Tebal) */}
                    <span
                      className={`text-base sm:text-xl font-extrabold font-mono-tabular leading-none ${
                        isToday || isSelected || isAyyamulBidh
                          ? 'text-[#F7F4EB]'
                          : 'text-[#EAE3D2]'
                      }`}
                    >
                      {day.gregorianDay}
                    </span>

                    {/* Baris 2: Khusus Nama Pasaran Jawa (Lebih Kecil & Warna Lebih Redup) */}
                    <span
                      className={`w-full text-[9.5px] sm:text-[11px] font-medium tracking-[-0.02em] sm:tracking-normal leading-tight truncate ${
                        isSelected || isToday
                          ? 'text-[#E5C65C]/90'
                          : isAyyamulBidh
                          ? 'text-[#FFE57F]/80'
                          : 'text-[#B7C4BC]/75'
                      }`}
                    >
                      {day.pasaran}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <p className="mt-3 text-center text-[11px] text-[#B7C4BC]/75">
            Ketuk tanggal untuk melihat konversi Hijriah penuh dan agenda amaliyah.
          </p>
        </section>

        {/* 4. Kartu Ringkasan Hari Ini & Detail Tanggal Terpilih */}
        {(selectedDay || todayItem) && (
          <section
            aria-label="Ringkasan Tanggal Terpilih dan Hari Ini"
            className="rounded-3xl bg-gradient-to-br from-[#123D2F] via-[#0E3125] to-[#092219] border border-[#D4AF37]/45 p-4 sm:p-6 shadow-xl space-y-3.5"
          >
            {(() => {
              const activeDay = selectedDay || todayItem!;
              return (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#D4AF37]/20">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#D4AF37] flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          {activeDay.isToday
                            ? 'Ringkasan Hari Ini'
                            : 'Detail Tanggal yang Dipilih'}
                        </span>
                      </div>
                      <h2 className="text-base sm:text-lg font-bold tracking-tight text-[#F7F4EB] mt-1 leading-snug whitespace-nowrap truncate">
                        {activeDay.weekdayNameId} {activeDay.pasaran}, {activeDay.gregorianDay}{' '}
                        {GREGORIAN_MONTHS_ID[activeDay.gregorianMonth - 1]}{' '}
                        {activeDay.gregorianYear}
                      </h2>
                    </div>

                    <div className="sm:text-right shrink-0">
                      <div className="text-[11px] text-[#B7C4BC]">Penanggalan Hijriah</div>
                      <div className="text-sm sm:text-base font-extrabold text-[#D4AF37]">
                        {activeDay.hijriDay} {activeDay.hijriMonthNameId} {activeDay.hijriYear} H
                      </div>
                    </div>
                  </div>

                  {/* 3 Kotak Informasi Utama: Baris 1 Hijriah Lebar Penuh, Baris 2 Pasaran Jawa & Masehi Sejajar */}
                  <div className="space-y-2.5 text-xs">
                    <div className="rounded-2xl bg-[#061A14]/75 border border-[#1B4A39] p-3">
                      <span className="text-[11px] text-[#B7C4BC] block">Tanggal Hijriah</span>
                      <span className="text-sm sm:text-base font-bold text-[#D4AF37] mt-0.5 block">
                        {activeDay.hijriDay} {activeDay.hijriMonthNameId} {activeDay.hijriYear} H
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-2xl bg-[#061A14]/75 border border-[#1B4A39] p-3 min-w-0">
                        <span className="text-[11px] text-[#B7C4BC] block truncate">
                          Hari &amp; Pasaran Jawa
                        </span>
                        <span className="text-xs sm:text-sm font-bold tracking-tight text-[#F7F4EB] mt-0.5 block whitespace-nowrap truncate">
                          {activeDay.weekdayNameId} {activeDay.pasaran}
                        </span>
                      </div>

                      <div className="rounded-2xl bg-[#061A14]/75 border border-[#1B4A39] p-3 min-w-0">
                        <span className="text-[11px] text-[#B7C4BC] block truncate">
                          Tanggal Masehi
                        </span>
                        <span className="text-xs sm:text-sm font-bold tracking-tight text-[#F7F4EB] mt-0.5 block whitespace-nowrap truncate">
                          {activeDay.gregorianDay}{' '}
                          {GREGORIAN_MONTHS_ID[activeDay.gregorianMonth - 1]}{' '}
                          {activeDay.gregorianYear} M
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Amaliyah & Keterangan pada Tanggal Terpilih */}
                  <div className="rounded-2xl bg-[#0B2920] border border-[#1B4A39] p-4 space-y-2.5">
                    <div className="text-xs sm:text-sm font-bold text-[#D4AF37] flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>Amaliyah Puasa Sunnah &amp; Keterangan Hari</span>
                    </div>

                    {activeDay.fastingRecommendations.length === 0 &&
                    activeDay.islamicEvents.length === 0 ? (
                      <p className="text-xs sm:text-sm text-[#B7C4BC] leading-relaxed">
                        Tidak ada jadwal puasa sunnah khusus (Senin–Kamis / Ayyamul Bidh) atau peringatan Hari Besar Islam pada tanggal ini.
                      </p>
                    ) : (
                      <ul className="space-y-2 text-xs sm:text-sm text-[#EAE3D2]">
                        {activeDay.fastingRecommendations.map((rec, i) => (
                          <li key={`fast-${i}`} className="flex items-start gap-2">
                            <span className="text-[#D4AF37] font-bold">·</span>
                            <span>
                              <strong className="text-[#D4AF37]">Jadwal Puasa:</strong> {rec}
                            </span>
                          </li>
                        ))}
                        {activeDay.islamicEvents.map((ev, i) => (
                          <li key={`ev-${i}`} className="flex items-start gap-2">
                            <span className="text-[#D4AF37] font-bold">·</span>
                            <span>
                              <strong className="text-[#F7F4EB]">Hari Besar / Peristiwa:</strong>{' '}
                              {ev}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              );
            })()}
          </section>
        )}

        {/* 5. Sistem Dua Subtab Interaktif: Jadwal Puasa Sunnah & Daftar Hari Besar Islam */}
        <section
          aria-label="Subtab Jadwal Puasa Sunnah dan Daftar Hari Besar Islam"
          className="rounded-3xl bg-[#0B2920] border border-[#1B4A39] p-4 sm:p-6 shadow-xl space-y-5"
        >
          {/* Kontrol Subtab (2 Tab Sejajar) */}
          <div
            role="tablist"
            aria-label="Pilih Ringkasan Kalender"
            className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#061A14]/80 border border-[#1B4A39]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeSummarySubTab === 'puasa'}
              onClick={() => setActiveSummarySubTab('puasa')}
              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                activeSummarySubTab === 'puasa'
                  ? 'bg-[#D4AF37] text-[#061A14] font-extrabold shadow-sm'
                  : 'text-[#B7C4BC] hover:text-[#F7F4EB] hover:bg-[#10362A]/60 font-semibold'
              }`}
            >
              <Moon className="w-4 h-4 shrink-0" />
              <span className="truncate">Jadwal Puasa</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeSummarySubTab === 'hari-besar'}
              onClick={() => setActiveSummarySubTab('hari-besar')}
              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                activeSummarySubTab === 'hari-besar'
                  ? 'bg-[#D4AF37] text-[#061A14] font-extrabold shadow-sm'
                  : 'text-[#B7C4BC] hover:text-[#F7F4EB] hover:bg-[#10362A]/60 font-semibold'
              }`}
            >
              <Star className="w-4 h-4 shrink-0" />
              <span className="truncate">Hari Besar Islam</span>
            </button>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {activeSummarySubTab === 'puasa' ? (
              <motion.div
                key="subtab-puasa"
                role="tabpanel"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-5"
              >
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#F7F4EB] flex items-center gap-2">
                    <Moon className="w-5 h-5 text-[#D4AF37] shrink-0" />
                    <span>
                      Jadwal Puasa Sunnah · {GREGORIAN_MONTHS_ID[viewMonth - 1]} {viewYear}
                    </span>
                  </h2>
                  <p className="text-xs sm:text-sm text-[#B7C4BC] mt-1">
                    Ketuk salah satu tanggal di bawah untuk menyorotnya pada kisi kalender di atas
                  </p>
                </div>

                {/* A. Puasa Sunnah Ayyamul Bidh (13, 14, 15 Hijriah) */}
                <div className="space-y-3">
                  <h3 className="text-xs sm:text-sm font-bold text-[#D4AF37] uppercase tracking-wider">
                    1. Puasa Ayyamul Bidh (13, 14, 15 Hijriah)
                  </h3>

                  {ayyamulBidhDays.length === 0 ? (
                    <p className="text-xs text-[#B7C4BC]">
                      Memuat jadwal Ayyamul Bidh...
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {ayyamulBidhDays.map(item => {
                        const isCurrentSelected = selectedDay?.dateKey === item.dateKey;
                        return (
                          <button
                            key={`ab-${item.dateKey}`}
                            type="button"
                            onClick={() => {
                              setSelectedDay(item);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className={`rounded-2xl p-3.5 border text-left transition-all cursor-pointer ${
                              isCurrentSelected
                                ? 'bg-[#18523F] border-[#D4AF37] shadow-md'
                                : 'bg-[#10362A]/85 border-[#D4AF37]/40 hover:border-[#D4AF37]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#D4AF37]">
                                {item.hijriDay} {item.hijriMonthNameId} {item.hijriYear} H
                              </span>
                              <Moon className="w-3.5 h-3.5 text-[#D4AF37] fill-current shrink-0" />
                            </div>
                            <div className="text-sm font-extrabold text-[#F7F4EB] mt-1">
                              {item.weekdayNameId} {showPasaranJawa ? item.pasaran : ''},{' '}
                              {item.gregorianDay} {GREGORIAN_MONTHS_ID[item.gregorianMonth - 1]}
                            </div>
                            <div className="text-[11px] text-[#EAE3D2]/85 mt-0.5">
                              Puasa Sunnah Ayyamul Bidh
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* B. Puasa Sunnah Senin & Kamis */}
                <div className="space-y-3 pt-2 border-t border-[#1B4A39]">
                  <h3 className="text-xs sm:text-sm font-bold text-[#D4AF37] uppercase tracking-wider">
                    2. Puasa Sunnah Senin &amp; Kamis ({seninKamisDays.length} Hari)
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {seninKamisDays.map(item => {
                      const isCurrentSelected = selectedDay?.dateKey === item.dateKey;
                      return (
                        <button
                          key={`sk-${item.dateKey}`}
                          type="button"
                          onClick={() => {
                            setSelectedDay(item);
                          }}
                          className={`rounded-2xl px-4 py-3 border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                            isCurrentSelected
                              ? 'bg-[#18523F] border-[#D4AF37]'
                              : 'bg-[#082018] border-[#1B4A39] hover:border-[#D4AF37]/50'
                          }`}
                        >
                          <div>
                            <div className="text-xs sm:text-sm font-bold text-[#F7F4EB]">
                              {item.weekdayNameId} {item.pasaran}, {item.gregorianDay}{' '}
                              {GREGORIAN_MONTHS_ID[item.gregorianMonth - 1]}
                            </div>
                            <div className="text-[11px] text-[#B7C4BC] mt-0.5">
                              {item.hijriDay} {item.hijriMonthNameId} {item.hijriYear} H
                            </div>
                          </div>

                          <span className="px-2.5 py-1 rounded-xl bg-[#10362A] border border-[#D4AF37]/35 text-[11px] font-bold text-[#D4AF37] shrink-0">
                            Puasa {item.weekdayNameId}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="subtab-hari-besar"
                role="tabpanel"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-4"
              >
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#F7F4EB] flex items-center gap-2">
                    <Star className="w-5 h-5 text-[#D4AF37] shrink-0" />
                    <span>Daftar Hari Besar Islam &amp; Amaliyah Tahunan</span>
                  </h2>
                  <p className="text-xs sm:text-sm text-[#B7C4BC] mt-1">
                    Peringatan hari besar pada bulan ini serta panduan tanggal utama dalam kalender Hijriah
                  </p>
                </div>

                {specialEventDays.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-bold text-[#D4AF37] uppercase tracking-wider">
                      Peringatan pada Bulan {GREGORIAN_MONTHS_ID[viewMonth - 1]} {viewYear}
                    </div>
                    <div className="space-y-2">
                      {specialEventDays.map(item => (
                        <div
                          key={`ev-month-${item.dateKey}`}
                          onClick={() => setSelectedDay(item)}
                          className="rounded-2xl bg-[#10362A] border border-[#D4AF37]/50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer"
                        >
                          <div>
                            <div className="text-xs sm:text-sm font-bold text-[#FFE57F]">
                              {item.islamicEvents.join(' · ')}
                            </div>
                            <div className="text-xs text-[#EAE3D2] mt-0.5">
                              {item.weekdayNameId} {item.pasaran}, {item.gregorianDay}{' '}
                              {GREGORIAN_MONTHS_ID[item.gregorianMonth - 1]} {item.gregorianYear}
                            </div>
                          </div>
                          <span className="text-xs font-bold text-[#D4AF37] font-mono-tabular">
                            {item.hijriDay} {item.hijriMonthNameId} {item.hijriYear} H
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2.5 pt-1">
                  <div className="text-xs font-bold text-[#D4AF37] uppercase tracking-wider">
                    Rujukan Hari Besar &amp; Puasa Utama Tahun Hijriah
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {ANNUAL_ISLAMIC_HIGHLIGHTS.map(item => (
                      <div
                        key={item.hijriDate}
                        className="rounded-2xl bg-[#082018] border border-[#1B4A39] p-3.5 flex flex-col justify-between gap-1"
                      >
                        <span className="text-xs font-bold text-[#D4AF37]">
                          {item.hijriDate}
                        </span>
                        <span className="text-xs sm:text-sm font-semibold text-[#F7F4EB]">
                          {item.title}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* Modal Panel Geser ke Atas: Detail Harian Lengkap saat Tanggal Diketuk */}
        <SlideUpModal
          isOpen={Boolean(detailModalDay)}
          onClose={() => setDetailModalDay(null)}
          ariaLabel="Detail Tanggal Hijriah dan Agenda Amaliyah"
          panelClassName="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#0B2920] border-t sm:border border-[#D4AF37]/40 px-5 sm:px-6 pt-3 pb-7 max-h-[88vh] overflow-y-auto shadow-2xl"
        >
          {detailModalDay && (() => {
            const currentIdx = days.findIndex(d => d.dateKey === detailModalDay.dateKey);
            const prevDay = currentIdx > 0 ? days[currentIdx - 1] : null;
            const nextDay = currentIdx >= 0 && currentIdx < days.length - 1 ? days[currentIdx + 1] : null;
            const isFriday = detailModalDay.gregorianDate.getDay() === 5;

            const specialNotes: string[] = [];
            if (detailModalDay.isAyyamulBidh) {
              specialNotes.push(
                'Termasuk hari pertengahan bulan Qamariyah (Ayyamul Bidh) yang sangat dianjurkan untuk berpuasa sunnah.'
              );
            }
            if (isFriday) {
              specialNotes.push(
                'Hari Jumat (Sayyidul Ayyam): dianjurkan membaca Surah Al-Kahfi, memperbanyak shalawat, dan bersedekah.'
              );
            }
            if (detailModalDay.islamicEvents.length > 0) {
              specialNotes.push(
                `Bertepatan dengan momentum ${detailModalDay.islamicEvents.join(', ')}.`
              );
            }
            if (specialNotes.length === 0) {
              specialNotes.push(
                `Hari ${detailModalDay.weekdayNameId} ${detailModalDay.pasaran} (${detailModalDay.hijriDay} ${detailModalDay.hijriMonthNameId} ${detailModalDay.hijriYear} H). Jaga istiqamah dzikir pagi-petang dan salat berjamaah.`
              );
            }

            return (
              <div className="space-y-4">
                <div className="w-11 h-1.5 bg-[#1B4A39] rounded-full mx-auto" />

                {/* Header Modal Detail Tanggal */}
                <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-[#1B4A39]">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#D4AF37] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {detailModalDay.isToday ? 'Hari Ini' : 'Detail Tanggal Terpilih'}
                      </span>
                    </div>
                    <h3 className="text-lg sm:text-xl font-extrabold text-[#F7F4EB] leading-snug mt-1">
                      {detailModalDay.weekdayNameId} {detailModalDay.pasaran},{' '}
                      {detailModalDay.gregorianDay}{' '}
                      {GREGORIAN_MONTHS_ID[detailModalDay.gregorianMonth - 1]}{' '}
                      {detailModalDay.gregorianYear}
                    </h3>
                    <p className="text-xs sm:text-sm font-bold text-[#D4AF37] mt-0.5">
                      {detailModalDay.hijriDay} {detailModalDay.hijriMonthNameId}{' '}
                      {detailModalDay.hijriYear} H
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDetailModalDay(null)}
                    aria-label="Tutup Detail Tanggal"
                    className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37] text-[#EAE3D2] hover:text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Konversi Tanggal Lengkap (Masehi · Hijriah · Pasaran Jawa) */}
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-2xl bg-[#061A14]/80 border border-[#1B4A39] p-3.5">
                    <span className="text-[11px] text-[#B7C4BC] block">Tanggal Masehi</span>
                    <span className="text-sm font-bold text-[#F7F4EB] mt-1 block">
                      {detailModalDay.gregorianDay}{' '}
                      {GREGORIAN_MONTHS_ID[detailModalDay.gregorianMonth - 1]}{' '}
                      {detailModalDay.gregorianYear} M
                    </span>
                  </div>

                  <div className="rounded-2xl bg-[#061A14]/80 border border-[#D4AF37]/35 p-3.5">
                    <span className="text-[11px] text-[#B7C4BC] block">Tanggal Hijriah</span>
                    <span className="text-sm font-bold text-[#D4AF37] mt-1 block">
                      {detailModalDay.hijriDay} {detailModalDay.hijriMonthNameId}{' '}
                      {detailModalDay.hijriYear} H
                    </span>
                  </div>

                  <div className="col-span-2 rounded-2xl bg-[#061A14]/80 border border-[#1B4A39] px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#B7C4BC]">Hari &amp; Pasaran Jawa</span>
                    <span className="text-sm font-bold text-[#F7F4EB]">
                      {detailModalDay.weekdayNameId} {detailModalDay.pasaran}
                    </span>
                  </div>
                </div>

                {/* Agenda Amaliyah & Puasa Sunnah */}
                <div className="rounded-2xl bg-[#082018] border border-[#1B4A39] p-4 space-y-2.5">
                  <div className="text-xs font-bold text-[#D4AF37] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>Agenda Amaliyah &amp; Puasa Sunnah</span>
                  </div>

                  {detailModalDay.fastingRecommendations.length === 0 &&
                  detailModalDay.islamicEvents.length === 0 ? (
                    <p className="text-xs text-[#B7C4BC] leading-relaxed">
                      Tidak ada agenda puasa sunnah khusus (Senin–Kamis / Ayyamul Bidh) atau peringatan Hari Besar Islam pada tanggal ini.
                    </p>
                  ) : (
                    <ul className="space-y-2 text-xs text-[#EAE3D2]">
                      {detailModalDay.fastingRecommendations.map((rec, i) => (
                        <li key={`m-fast-${i}`} className="flex items-start gap-2">
                          <Moon className="w-3.5 h-3.5 text-[#D4AF37] shrink-0 mt-0.5" />
                          <span>
                            <strong className="text-[#D4AF37]">Puasa Sunnah:</strong> {rec}
                          </span>
                        </li>
                      ))}
                      {detailModalDay.islamicEvents.map((ev, i) => (
                        <li key={`m-ev-${i}`} className="flex items-start gap-2">
                          <Star className="w-3.5 h-3.5 text-[#FFE57F] shrink-0 mt-0.5" />
                          <span>
                            <strong className="text-[#F7F4EB]">Hari Besar:</strong> {ev}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Catatan Khusus Hari */}
                <div className="rounded-2xl bg-[#10362A]/65 border border-[#D4AF37]/25 p-4 space-y-1.5">
                  <div className="text-xs font-bold text-[#FFE57F]">Catatan Khusus Hari Ini</div>
                  <ul className="space-y-1.5 text-xs text-[#EAE3D2]/90 leading-relaxed">
                    {specialNotes.map((note, idx) => (
                      <li key={`note-${idx}`}>{note}</li>
                    ))}
                  </ul>
                </div>

                {/* Navigasi Cepat Hari Sebelumnya / Berikutnya */}
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={!prevDay}
                    onClick={() => {
                      if (prevDay) {
                        setSelectedDay(prevDay);
                        setDetailModalDay(prevDay);
                      }
                    }}
                    className="min-h-[42px] px-3 py-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37] disabled:opacity-40 disabled:pointer-events-none text-xs font-semibold text-[#EAE3D2] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4 text-[#D4AF37]" />
                    <span>Hari Sebelumnya</span>
                  </button>

                  <button
                    type="button"
                    disabled={!nextDay}
                    onClick={() => {
                      if (nextDay) {
                        setSelectedDay(nextDay);
                        setDetailModalDay(nextDay);
                      }
                    }}
                    className="min-h-[42px] px-3 py-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37] disabled:opacity-40 disabled:pointer-events-none text-xs font-semibold text-[#EAE3D2] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <span>Hari Berikutnya</span>
                    <ChevronRight className="w-4 h-4 text-[#D4AF37]" />
                  </button>
                </div>
              </div>
            );
          })()}
        </SlideUpModal>
      </div>
  );

  if (asPage) {
    return calendarBody;
  }

  return createPortal(
    <div
      role="region"
      aria-label="Halaman Kalender Hijriah dan Pasaran Jawa"
      className="fixed inset-0 z-[100] bg-[#061A14] text-[#F7F4EB] overflow-y-auto overflow-x-hidden"
    >
      <header className="sticky top-0 z-30 bg-[#061A14]/95 backdrop-blur-md border-b border-[#1B4A39] px-4 sm:px-6 py-3.5">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Kembali ke Beranda"
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#10362A] border border-[#D4AF37]/45 hover:border-[#D4AF37] text-[#D4AF37] hover:text-[#FFE57F] font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all cursor-pointer shrink-0 shadow-sm"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Kembali</span>
            </button>

            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-[#F7F4EB] truncate leading-tight">
                Kalender Hijriah &amp; Jawa
              </h1>
              <p className="text-[11px] sm:text-xs text-[#D4AF37] truncate mt-0.5">
                {hijriMonthSpanLabel || 'Penanggalan Hijriah, Pasaran Jawa & Puasa Sunnah'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleJumpToday}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0B2920] border border-[#D4AF37]/45 hover:border-[#D4AF37] text-xs font-bold text-[#D4AF37] hover:text-[#FFE57F] flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <CalendarIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Hari Ini</span>
          </button>
        </div>
      </header>
      {calendarBody}
    </div>,
    document.body
  );
};
