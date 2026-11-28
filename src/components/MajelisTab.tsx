import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Search,
  User,
  X,
  RefreshCw,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { IndonesianCity } from '../types/islamic';
import { RippleButton } from './RippleButton';
import { SlideUpModal } from './SlideUpModal';
import { MajelisPartnerSlot } from './MajelisPartnerSlot';
import {
  fetchMajelisEvents,
  RemoteMajelisEvent
} from '../services/supabaseData';

interface MajelisTabProps {
  selectedCity: IndonesianCity;
  userId?: string;
  majelisSyncVersion?: number;
}

type TimeFilter = 'semua' | 'hari-ini' | 'minggu-ini';

interface MajelisEventTemplate {
  id: string;
  title: string;
  topicTag: string;
  kitabReference: string;
  speaker: string;
  speakerRole: string;
  dayOffset: number; // 0 = Hari Ini, 1..6 = Minggu Ini
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  timezone: 'WIB' | 'WITA' | 'WIT';
  venueName: string;
  address: string;
  city: string;
  province: string;
  audience: string;
  notes: string;
  posterUrl?: string | null;
}

interface MajelisEventResolved extends MajelisEventTemplate {
  eventDate: Date;
  formattedDate: string;
  statusLabel: 'Hari Ini' | 'Akan Berlangsung';
  isToday: boolean;
  isThisWeek: boolean;
}

const EventPosterImage: React.FC<{
  posterUrl?: string | null;
  title: string;
  variant?: 'card' | 'detail';
}> = ({ posterUrl, title, variant = 'card' }) => {
  const [failed, setFailed] = useState<boolean>(false);

  useEffect(() => {
    setFailed(false);
  }, [posterUrl]);

  if (!posterUrl || failed) return null;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-[#061A14] border border-[#D4AF37]/30 ${
        variant === 'detail' ? 'w-full max-h-80' : 'w-full aspect-[16/9]'
      }`}
    >
      <img
        src={posterUrl}
        alt={`Poster kegiatan ${title}`}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={
          variant === 'detail'
            ? 'w-full max-h-80 object-contain bg-[#061A14]'
            : 'w-full h-full object-cover object-center'
        }
      />
    </div>
  );
};

const SAVED_MAJELIS_KEY = 'seranu_saved_majelis_ids_v1';

const DAY_NAMES_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTH_NAMES_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des'
];

function formatIndonesianShortDate(date: Date, dayOffset: number): string {
  const dayName = DAY_NAMES_ID[date.getDay()];
  const dayNum = date.getDate();
  const monthName = MONTH_NAMES_ID[date.getMonth()];
  const year = date.getFullYear();
  if (dayOffset === 0) return `Hari Ini · ${dayName}, ${dayNum} ${monthName} ${year}`;
  if (dayOffset === 1) return `Besok · ${dayName}, ${dayNum} ${monthName} ${year}`;
  return `${dayName}, ${dayNum} ${monthName} ${year}`;
}

const MAJELIS_ITEMS_PER_PAGE = 5;

export const MajelisTab: React.FC<MajelisTabProps> = ({
  selectedCity,
  majelisSyncVersion = 0
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('semua');
  const [selectedRegion, setSelectedRegion] = useState<string>('semua');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const listTopRef = useRef<HTMLDivElement | null>(null);

  const [remoteEvents, setRemoteEvents] = useState<RemoteMajelisEvent[]>([]);
  const [isLoadingEvents, setIsLoadingEvents] = useState<boolean>(true);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<MajelisEventResolved | null>(null);

  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_MAJELIS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const loadMajelisData = async (silent = false) => {
    if (!silent) {
      setIsLoadingEvents(true);
      setEventsError(null);
    }

    const evRes = await fetchMajelisEvents();

    if (!silent || !evRes.error) {
      setRemoteEvents(evRes.events);
    }
    if (!silent) {
      setEventsError(evRes.error);
      setIsLoadingEvents(false);
    }
  };

  useEffect(() => {
    void loadMajelisData(false);
  }, []);

  useEffect(() => {
    if (majelisSyncVersion > 0) {
      void loadMajelisData(true);
    }
  }, [majelisSyncVersion]);

  // Resolve dynamic dates 100% from Supabase majelis_events (zero static dummy events)
  const resolvedEvents = useMemo<MajelisEventResolved[]>(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return remoteEvents.map(ev => {
      const parsed = new Date(ev.eventDateIso);
      const validDate = Number.isNaN(parsed.getTime()) ? new Date(today) : parsed;
      validDate.setHours(0, 0, 0, 0);
      const diffDays = Math.round(
        (validDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
      );
      const isToday = diffDays === 0;
      const isThisWeek = diffDays >= 0 && diffDays <= 6;
      const tz = (['WIB', 'WITA', 'WIT'].includes(ev.timezone) ? ev.timezone : 'WIB') as
        | 'WIB'
        | 'WITA'
        | 'WIT';

      return {
        id: ev.id,
        title: ev.title,
        topicTag: ev.topicTag,
        kitabReference: ev.kitabReference,
        speaker: ev.speaker,
        speakerRole: ev.speakerRole,
        dayOffset: diffDays,
        startTime: ev.startTime,
        endTime: ev.endTime,
        timezone: tz,
        venueName: ev.venueName,
        address: ev.address || `${ev.city}, ${ev.province}`,
        city: ev.city,
        province: ev.province,
        audience: ev.audience,
        notes: ev.notes,
        posterUrl: ev.posterUrl,
        eventDate: validDate,
        formattedDate: formatIndonesianShortDate(validDate, diffDays),
        statusLabel: isToday ? 'Hari Ini' : 'Akan Berlangsung',
        isToday,
        isThisWeek
      };
    });
  }, [remoteEvents]);

  // Keep detail modal synced if the selected event updates in realtime
  useEffect(() => {
    setSelectedEvent(prev => {
      if (!prev) return prev;
      return resolvedEvents.find(ev => ev.id === prev.id) || null;
    });
  }, [resolvedEvents]);

  const availableRegions = useMemo<string[]>(() => {
    const uniqueCities = Array.from(new Set(resolvedEvents.map(ev => ev.city)));
    return uniqueCities;
  }, [resolvedEvents]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return resolvedEvents.filter(ev => {
      if (timeFilter === 'hari-ini' && !ev.isToday) return false;
      if (timeFilter === 'minggu-ini' && !ev.isThisWeek) return false;

      if (selectedRegion !== 'semua' && ev.city.toLowerCase() !== selectedRegion.toLowerCase()) {
        return false;
      }

      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.speaker.toLowerCase().includes(q) ||
        ev.venueName.toLowerCase().includes(q) ||
        ev.address.toLowerCase().includes(q) ||
        ev.city.toLowerCase().includes(q) ||
        ev.province.toLowerCase().includes(q) ||
        ev.topicTag.toLowerCase().includes(q)
      );
    });
  }, [resolvedEvents, searchQuery, timeFilter, selectedRegion]);

  // Reset otomatis ke halaman 1 setiap kali filter waktu, wilayah, pencarian, atau kota berubah
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, timeFilter, selectedRegion, selectedCity.id]);

  const totalItems = filteredEvents.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / MAJELIS_ITEMS_PER_PAGE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * MAJELIS_ITEMS_PER_PAGE;
  const endIndex = Math.min(startIndex + MAJELIS_ITEMS_PER_PAGE, totalItems);
  const paginatedEvents = filteredEvents.slice(startIndex, endIndex);

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(nextPage, totalPages));
    if (clamped === safeCurrentPage) return;
    setCurrentPage(clamped);
    window.requestAnimationFrame(() => {
      listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const toggleSaveReminder = (id: string) => {
    setSavedIds(prev => {
      const next = prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id];
      try {
        localStorage.setItem(SAVED_MAJELIS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const todayCount = resolvedEvents.filter(e => e.isToday).length;
  const weekCount = resolvedEvents.filter(e => e.isThisWeek).length;

  return (
    <div className="space-y-5 pb-14">
      {/* Slot Banner Mitra Model Tunggal dari Supabase majelis_partners (page: majelis) */}
      <MajelisPartnerSlot
        page="majelis"
        model="tunggal"
        frameless
        majelisSyncVersion={majelisSyncVersion}
      />

      {/* Header Banner 1 Kolom Penuh & Ringkas */}
      <section className="rounded-3xl bg-gradient-to-br from-[#123D2F] via-[#0B2920] to-[#081F18] border border-[#D4AF37]/30 px-5 py-5 sm:px-6 sm:py-6 shadow-xl">
        <div className="w-full space-y-1.5">
          <div className="text-xs font-semibold text-[#D4AF37]">
            Majelis Ilmu Nusantara
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#F7F4EB] leading-snug">
            Majelis Ilmu &amp; Kajian Taklim
          </h2>
          <p className="text-xs sm:text-sm text-[#B7C4BC] leading-relaxed">
            Temukan jadwal kajian kitab, majelis taklim masjid, serta lokasi dan waktu pelaksanaan di berbagai wilayah Nusantara.
          </p>
          <div className="pt-1.5 flex flex-row flex-nowrap items-center gap-2 font-semibold">
            <span className="px-2.5 py-1 rounded-lg bg-[#061A14]/65 border border-[#D4AF37]/30 text-[11px] sm:text-xs text-[#D4AF37] whitespace-nowrap">
              {todayCount} Kajian Hari Ini
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-[#061A14]/65 border border-[#1B4A39] text-[11px] sm:text-xs text-[#EAE3D2] whitespace-nowrap">
              {weekCount} Jadwal Minggu Ini
            </span>
          </div>
        </div>

        {/* Search Bar + Region Selector */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-7 relative">
            <Search className="w-4 h-4 text-[#B7C4BC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Cari judul kajian, ustaz, masjid, atau kota..."
              className="w-full min-h-[44px] pl-10 pr-9 py-2 rounded-xl bg-[#061A14]/90 border border-[#1B4A39] focus:border-[#D4AF37] text-xs sm:text-sm text-[#F7F4EB] placeholder-[#B7C4BC]/60 outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian majelis"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#B7C4BC] hover:text-[#F7F4EB] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="sm:col-span-5 relative flex items-center">
            <MapPin className="w-4 h-4 text-[#D4AF37] absolute left-3.5 pointer-events-none" />
            <select
              value={selectedRegion}
              onChange={e => setSelectedRegion(e.target.value)}
              aria-label="Filter Wilayah Majelis"
              className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-[#061A14]/90 border border-[#1B4A39] focus:border-[#D4AF37] text-xs sm:text-sm font-semibold text-[#F7F4EB] outline-none cursor-pointer"
            >
              <option value="semua" className="bg-[#061A14] text-[#F7F4EB]">
                Semua Wilayah ({availableRegions.length} Kota)
              </option>
              {availableRegions.map(city => (
                <option key={city} value={city} className="bg-[#061A14] text-[#F7F4EB]">
                  {city}
                  {city.toLowerCase() === selectedCity.name.toLowerCase() ? ' (Wilayah Anda)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Filter Kategori Waktu (Semua / Hari Ini / Minggu Ini) */}
        <div
          role="tablist"
          aria-label="Filter Waktu Kajian"
          className="mt-3.5 grid grid-cols-3 gap-1.5 sm:gap-2"
        >
          {(
            [
              { id: 'semua', label: `Semua (${resolvedEvents.length})` },
              { id: 'hari-ini', label: `Hari Ini (${todayCount})` },
              { id: 'minggu-ini', label: `Minggu Ini (${weekCount})` }
            ] as { id: TimeFilter; label: string }[]
          ).map(tab => {
            const isActive = timeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setTimeFilter(tab.id)}
                className={`min-h-[38px] px-1.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold border flex items-center justify-center text-center transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-gradient-to-br from-[#DFBE58] via-[#D4AF37] to-[#B89225] text-[#061A14] border-[#F5E1A4]/60 shadow-sm'
                    : 'bg-[#10362A]/90 text-[#EAE3D2] border-[#1B4A39] hover:border-[#D4AF37]/50'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Notifikasi Status Muat / Kesalahan Koneksi Jadwal Majelis */}
      {eventsError && (
        <div
          role="alert"
          className="rounded-2xl bg-amber-500/10 border border-amber-400/35 px-4 py-3 flex items-center justify-between gap-3 text-xs text-amber-200"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-300" />
            <span className="leading-relaxed">{eventsError}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadMajelisData()}
            className="px-3 py-1.5 rounded-lg bg-[#10362A] border border-[#D4AF37]/40 text-[#D4AF37] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Coba Lagi</span>
          </button>
        </div>
      )}

      {/* Daftar Kartu Jadwal Majelis */}
      <div ref={listTopRef} className="scroll-mt-24">
        {isLoadingEvents ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-busy="true">
            {[1, 2, 3, 4].map(n => (
              <div
                key={n}
                className="rounded-3xl bg-[#0B2920] border border-[#1B4A39] p-5 space-y-3"
              >
                <div className="flex justify-between">
                  <div className="h-5 w-24 rounded-full seranu-skeleton" />
                  <div className="h-5 w-28 rounded-lg seranu-skeleton" />
                </div>
                <div className="h-5 w-11/12 rounded-md seranu-skeleton" />
                <div className="h-24 w-full rounded-2xl seranu-skeleton" />
                <div className="h-9 w-full rounded-xl seranu-skeleton" />
              </div>
            ))}
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="rounded-3xl bg-[#0B2920] border border-[#1B4A39] p-8 text-center space-y-3 shadow-lg">
            <div className="w-12 h-12 rounded-2xl bg-[#10362A] border border-[#D4AF37]/30 text-[#D4AF37] mx-auto flex items-center justify-center">
              <Calendar className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-[#F7F4EB]">
              {resolvedEvents.length === 0
                ? 'Belum ada jadwal kajian yang diterbitkan'
                : 'Belum ada jadwal majelis yang cocok'}
            </h2>
            <p className="text-xs sm:text-sm text-[#B7C4BC] max-w-md mx-auto">
              {resolvedEvents.length === 0
                ? 'Jadwal kajian dan agenda majelis dari pengurus akan tampil otomatis di sini.'
                : 'Coba ubah kata kunci pencarian, pilih "Semua Wilayah", atau periksa kategori waktu lainnya.'}
            </p>
            {resolvedEvents.length > 0 && (
              <RippleButton
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setTimeFilter('semua');
                  setSelectedRegion('semua');
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D4AF37] text-[#061A14] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Tampilkan Semua Jadwal</span>
              </RippleButton>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {paginatedEvents.map(ev => {
            const isSaved = savedIds.includes(ev.id);
            return (
              <article
                key={ev.id}
                onClick={() => setSelectedEvent(ev)}
                role="button"
                tabIndex={0}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedEvent(ev);
                  }
                }}
                className="rounded-3xl bg-[#0B2920] border border-[#D4AF37]/30 hover:border-[#D4AF37]/60 p-5 shadow-xl flex flex-col justify-between gap-4 transition-all cursor-pointer"
              >
                <div className="space-y-3">
                  {/* Poster Kegiatan dari Supabase majelis_events.poster_url */}
                  <EventPosterImage posterUrl={ev.posterUrl} title={ev.title} variant="card" />

                  {/* Top Row: Status Acara & Topik */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${
                        ev.isToday
                          ? 'bg-[#D4AF37] text-[#061A14] border-[#F5E1A4]/70 shadow-sm'
                          : 'bg-[#154636] text-[#F5E1A4] border-[#D4AF37]/40'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          ev.isToday ? 'bg-[#061A14] animate-pulse' : 'bg-[#D4AF37]'
                        }`}
                      />
                      <span>{ev.statusLabel}</span>
                    </span>

                    <span className="text-[11px] font-semibold text-[#D4AF37] bg-[#10362A] border border-[#1B4A39] px-2.5 py-1 rounded-lg">
                      {ev.topicTag}
                    </span>
                  </div>

                  {/* Judul Kajian & Rujukan Kitab */}
                  <div>
                    <h2 className="text-base sm:text-lg font-extrabold text-[#F7F4EB] leading-snug">
                      {ev.title}
                    </h2>
                    <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[#D4AF37]/95 font-medium">
                      <BookOpen className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{ev.kitabReference}</span>
                    </div>
                  </div>

                  {/* Detail Pemateri, Waktu, dan Alamat Lokasi */}
                  <div className="rounded-2xl bg-[#08221A]/90 border border-[#1B4A39] p-3.5 space-y-2.5 text-xs">
                    {/* Pemateri / Ustaz */}
                    <div className="flex items-start gap-2.5">
                      <User className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="font-bold text-[#F7F4EB] leading-snug">
                          {ev.speaker}
                        </div>
                        <div className="text-[11px] text-[#B7C4BC] leading-tight mt-0.5">
                          {ev.speakerRole}
                        </div>
                      </div>
                    </div>

                    {/* Waktu Pelaksanaan */}
                    <div className="flex items-start gap-2.5 pt-2 border-t border-[#1B4A39]/70">
                      <Clock className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="font-semibold text-[#F7F4EB]">
                          {ev.formattedDate}
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[#D4AF37] font-semibold mt-0.5">
                          Pukul {ev.startTime} – {ev.endTime} {ev.timezone}
                        </div>
                      </div>
                    </div>

                    {/* Lokasi / Masjid */}
                    <div className="flex items-start gap-2.5 pt-2 border-t border-[#1B4A39]/70">
                      <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="font-bold text-[#F7F4EB] leading-snug">
                          {ev.venueName}
                        </div>
                        <div className="text-[11px] text-[#EAE3D2]/85 leading-relaxed mt-0.5">
                          {ev.address}, {ev.city}, {ev.province}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Catatan Tambahan */}
                  <p className="text-[11px] text-[#B7C4BC] leading-relaxed">
                    <strong className="text-[#EAE3D2]">{ev.audience}</strong> — {ev.notes}
                  </p>
                </div>

                {/* Action Footer: Detail & Simpan Jadwal / Pengingat */}
                <div className="pt-2 border-t border-[#1B4A39] flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#B7C4BC] truncate">
                    Wilayah {ev.city}
                  </span>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        setSelectedEvent(ev);
                      }}
                      className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold bg-[#08221A] border border-[#1B4A39] hover:border-[#D4AF37]/50 text-[#EAE3D2] cursor-pointer"
                    >
                      Detail
                    </button>

                    <RippleButton
                      type="button"
                      rippleColor={isSaved ? 'rgba(6, 26, 20, 0.25)' : 'rgba(212, 175, 55, 0.35)'}
                      onClick={e => {
                        e.stopPropagation();
                        toggleSaveReminder(ev.id);
                      }}
                      className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                        isSaved
                          ? 'bg-[#D4AF37] text-[#061A14] hover:bg-[#E5C76B]'
                          : 'bg-[#10362A] border border-[#D4AF37]/40 hover:border-[#D4AF37] text-[#F7F4EB]'
                      }`}
                    >
                      {isSaved ? (
                        <>
                          <BellRing className="w-3.5 h-3.5" />
                          <span>Tersimpan</span>
                        </>
                      ) : (
                        <>
                          <Bell className="w-3.5 h-3.5 text-[#D4AF37]" />
                          <span>Ingatkan Saya</span>
                        </>
                      )}
                    </RippleButton>
                  </div>
                </div>
              </article>
            );
          })}
            </div>

            {/* Kontrol Paginasi Minimalis (Disembunyikan jika hasil <= 5 kajian) */}
            {totalItems > MAJELIS_ITEMS_PER_PAGE && (
              <nav
                aria-label="Navigasi halaman daftar kajian"
                className="pt-2 pb-4 flex flex-col sm:flex-row items-center justify-between gap-3"
              >
                <p className="text-xs text-[#B7C4BC] font-medium">
                  Menampilkan <span className="text-[#F7F4EB] font-semibold">{startIndex + 1}–{endIndex}</span> dari{' '}
                  <span className="text-[#D4AF37] font-semibold">{totalItems}</span> kajian
                </p>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handlePageChange(safeCurrentPage - 1)}
                    disabled={safeCurrentPage === 1}
                    aria-label="Halaman sebelumnya"
                    className="w-9 h-9 rounded-xl border border-[#1B4A39] bg-[#10362A]/80 text-[#EAE3D2] hover:border-[#D4AF37]/50 hover:text-[#FFE57F] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(page => {
                    const isPageActive = page === safeCurrentPage;
                    return (
                      <button
                        key={page}
                        type="button"
                        onClick={() => handlePageChange(page)}
                        aria-current={isPageActive ? 'page' : undefined}
                        aria-label={`Halaman ${page}`}
                        className={`min-w-[36px] h-9 px-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          isPageActive
                            ? 'bg-gradient-to-br from-[#DFBE58] via-[#D4AF37] to-[#B89225] text-[#061A14] border-[#F5E1A4]/60 shadow-sm'
                            : 'bg-[#10362A]/75 text-[#EAE3D2] border-[#1B4A39] hover:border-[#D4AF37]/50 hover:text-[#FFE57F]'
                        }`}
                      >
                        {page}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => handlePageChange(safeCurrentPage + 1)}
                    disabled={safeCurrentPage === totalPages}
                    aria-label="Halaman berikutnya"
                    className="w-9 h-9 rounded-xl border border-[#1B4A39] bg-[#10362A]/80 text-[#EAE3D2] hover:border-[#D4AF37]/50 hover:text-[#FFE57F] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </nav>
            )}
          </div>
        )}
      </div>

      {/* Modal Detail Jadwal Kajian & Poster Kegiatan (Supabase: majelis_events.poster_url) */}
      <SlideUpModal
        isOpen={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        ariaLabel={selectedEvent ? `Detail Kajian ${selectedEvent.title}` : 'Detail Kajian'}
        panelClassName="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#0B2920] border-t sm:border border-[#D4AF37]/40 px-5 sm:px-6 pt-3 pb-7 max-h-[90vh] overflow-y-auto shadow-2xl space-y-4"
      >
        {selectedEvent && (
          <>
            <div className="w-11 h-1.5 bg-[#1B4A39] rounded-full mx-auto mb-1" />

            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#1B4A39]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${
                      selectedEvent.isToday
                        ? 'bg-[#D4AF37] text-[#061A14] border-[#F5E1A4]/70'
                        : 'bg-[#154636] text-[#F5E1A4] border-[#D4AF37]/40'
                    }`}
                  >
                    {selectedEvent.statusLabel}
                  </span>
                  <span className="text-[11px] font-semibold text-[#D4AF37]">
                    {selectedEvent.topicTag}
                  </span>
                </div>
                <h3 className="text-lg font-extrabold text-[#F7F4EB] leading-snug">
                  {selectedEvent.title}
                </h3>
                <div className="mt-1 flex items-center gap-1.5 text-xs text-[#D4AF37]/95 font-medium">
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>{selectedEvent.kitabReference}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                aria-label="Tutup detail kajian"
                className="min-h-[38px] min-w-[38px] p-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37] text-[#EAE3D2] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <EventPosterImage
              posterUrl={selectedEvent.posterUrl}
              title={selectedEvent.title}
              variant="detail"
            />

            <div className="rounded-2xl bg-[#08221A] border border-[#1B4A39] p-4 space-y-3 text-xs">
              <div className="flex items-start gap-2.5">
                <User className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-[#F7F4EB]">{selectedEvent.speaker}</div>
                  <div className="text-[11px] text-[#B7C4BC]">{selectedEvent.speakerRole}</div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 pt-2.5 border-t border-[#1B4A39]/70">
                <Clock className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-[#F7F4EB]">{selectedEvent.formattedDate}</div>
                  <div className="font-mono-tabular text-[11px] text-[#D4AF37] font-semibold mt-0.5">
                    Pukul {selectedEvent.startTime} – {selectedEvent.endTime} {selectedEvent.timezone}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 pt-2.5 border-t border-[#1B4A39]/70">
                <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-[#F7F4EB]">{selectedEvent.venueName}</div>
                  <div className="text-[11px] text-[#EAE3D2]/85 leading-relaxed mt-0.5">
                    {selectedEvent.address}, {selectedEvent.city}, {selectedEvent.province}
                  </div>
                </div>
              </div>
            </div>

            <p className="text-xs text-[#EAE3D2] leading-relaxed">
              <strong className="text-[#FFE57F]">{selectedEvent.audience}</strong> —{' '}
              {selectedEvent.notes}
            </p>

            <div className="pt-2 flex items-center gap-2.5">
              <RippleButton
                type="button"
                onClick={() => toggleSaveReminder(selectedEvent.id)}
                className={`flex-1 min-h-[44px] px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer ${
                  savedIds.includes(selectedEvent.id)
                    ? 'bg-[#D4AF37] text-[#061A14]'
                    : 'bg-[#10362A] border border-[#D4AF37]/45 text-[#F7F4EB]'
                }`}
              >
                {savedIds.includes(selectedEvent.id) ? (
                  <>
                    <BellRing className="w-4 h-4" />
                    <span>Tersimpan di Jadwal Saya</span>
                  </>
                ) : (
                  <>
                    <Bell className="w-4 h-4 text-[#D4AF37]" />
                    <span>Ingatkan Saya</span>
                  </>
                )}
              </RippleButton>
            </div>
          </>
        )}
      </SlideUpModal>
    </div>
  );
};
