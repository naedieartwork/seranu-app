import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  Play,
  Pause,
  ArrowLeft,
  Volume2,
  RefreshCw,
  BookOpen,
  ChevronRight,
  ChevronLeft,
  Sliders,
  Bookmark,
  BookmarkCheck,
  BookMarked,
  Trash2,
  Maximize2,
  Minimize2,
  X
} from 'lucide-react';
import {
  AppSettings,
  AudioPlayerState,
  AyatItem,
  FavoriteAyatItem,
  QARI_OPTIONS,
  QariKey,
  SurahDetail,
  SurahSummary
} from '../types/islamic';
import { FALLBACK_SURAH_DETAILS, FALLBACK_SURAH_LIST } from '../data/fallbackQuran';
import { ErrorFallbackCard } from './ErrorFallbackCard';
import { VoiceSearchBar } from './VoiceSearchBar';
import { normalizeSearchText } from '../utils/searchNormalize';
import { MajelisPartnerSlot } from './MajelisPartnerSlot';
import { RippleButton, RippleCard } from './RippleButton';
import { TajwidArabicText, TajwidLegend } from './TajwidArabicText';
import { MurottalKaraokeVerse } from './MurottalKaraokeVerse';
import {
  fetchUserBookmarks,
  removeUserBookmark,
  saveUserBookmark
} from '../services/supabaseData';

const FAVORITE_AYAT_STORAGE_KEY = 'seranu_favorite_ayat_v1';
const LAST_READ_STORAGE_KEY = 'seranu_quran_last_read_v1';

interface LastReadAyat {
  surahNomor: number;
  surahNamaLatin: string;
  surahNamaArab: string;
  nomorAyat: number;
  savedAt: string;
}

interface QuranTabProps {
  audioState: AudioPlayerState;
  settings: AppSettings;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onOpenSettings: () => void;
  onPlayAudio: (params: {
    surahNomor: number;
    surahNameLatin: string;
    surahNameArab: string;
    ayatNomor: number | null;
    audioUrl: string;
    qariName?: string;
  }) => void;
  onTogglePlayPause: () => void;
  isReadingFocusMode?: boolean;
  onToggleReadingFocusMode?: (next?: boolean) => void;
  userId?: string;
  isGuest?: boolean;
  onRequireAuth?: () => void;
}

export const QuranTab: React.FC<QuranTabProps> = ({
  audioState,
  settings,
  onUpdateSettings,
  onOpenSettings,
  onPlayAudio,
  onTogglePlayPause,
  isReadingFocusMode = false,
  onToggleReadingFocusMode,
  userId,
  isGuest = false,
  onRequireAuth
}) => {
  const [surahList, setSurahList] = useState<SurahSummary[]>([]);
  const [isLoadingList, setIsLoadingList] = useState<boolean>(true);
  const [listError, setListError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [surahsPerPage, setSurahsPerPage] = useState<5 | 10 | 20>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const surahListTopRef = useRef<HTMLDivElement | null>(null);

  // Detail Surah state
  const [activeSurahNomor, setActiveSurahNomor] = useState<number | null>(null);
  const [surahDetail, setSurahDetail] = useState<SurahDetail | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState<boolean>(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [ayatSearch, setAyatSearch] = useState<string>('');
  const [pendingScrollAyat, setPendingScrollAyat] = useState<number | null>(null);

  // Ayat Favorit state & view mode
  const [quranViewMode, setQuranViewMode] = useState<'daftar-surah' | 'ayat-favorit'>(
    'daftar-surah'
  );
  const [favoriteSearch, setFavoriteSearch] = useState<string>('');
  const [favoriteAyatList, setFavoriteAyatList] = useState<FavoriteAyatItem[]>(() => {
    try {
      const raw = localStorage.getItem(FAVORITE_AYAT_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [lastReadAyat, setLastReadAyat] = useState<LastReadAyat | null>(() => {
    try {
      const raw = localStorage.getItem(LAST_READ_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.surahNomor === 'number' && typeof parsed.nomorAyat === 'number') {
        return parsed as LastReadAyat;
      }
      return null;
    } catch {
      return null;
    }
  });

  const effectiveFavorites = isGuest ? [] : favoriteAyatList;
  const effectiveLastRead = isGuest ? null : lastReadAyat;

  // Load Quran bookmarks & last-read marker from Supabase quran_bookmarks (content_type = 'quran')
  useEffect(() => {
    if (isGuest || !userId) return;
    let active = true;
    void fetchUserBookmarks(userId, 'quran').then(({ rows }) => {
      if (!active || rows.length === 0) return;
      const remoteFavorites: FavoriteAyatItem[] = [];
      let remoteLastRead: LastReadAyat | null = null;

      for (const row of rows) {
        let meta: Record<string, unknown> = {};
        if (row.metadata && typeof row.metadata === 'object') {
          meta = row.metadata;
        } else if (row.notes) {
          try {
            const parsed = JSON.parse(row.notes);
            if (parsed && typeof parsed === 'object') meta = parsed as Record<string, unknown>;
          } catch {
            // ignore
          }
        }

        const isLast = Boolean(row.is_last_read || meta.isLastRead);
        const surahNomor = Number(row.surah_number || meta.surahNomor || 0);
        const nomorAyat = Number(row.ayat_number || meta.nomorAyat || 0);
        if (!surahNomor || !nomorAyat) continue;

        if (isLast && !remoteLastRead) {
          remoteLastRead = {
            surahNomor,
            surahNamaLatin: String(meta.surahNamaLatin || row.title || `Surah ${surahNomor}`),
            surahNamaArab: String(meta.surahNamaArab || ''),
            nomorAyat,
            savedAt: row.created_at || new Date().toISOString()
          };
        } else if (!isLast) {
          remoteFavorites.push({
            id: `${surahNomor}-${nomorAyat}`,
            surahNomor,
            surahNamaLatin: String(meta.surahNamaLatin || row.title || `Surah ${surahNomor}`),
            surahNamaArab: String(meta.surahNamaArab || ''),
            surahArti: String(meta.surahArti || ''),
            nomorAyat,
            teksArab: String(meta.teksArab || ''),
            teksLatin: String(meta.teksLatin || ''),
            teksIndonesia: String(meta.teksIndonesia || ''),
            audio: (meta.audio as Record<string, string>) || {},
            savedAt: row.created_at || new Date().toISOString()
          });
        }
      }

      if (remoteLastRead) {
        setLastReadAyat(remoteLastRead);
      }
      if (remoteFavorites.length > 0) {
        setFavoriteAyatList(remoteFavorites);
      }
    });

    return () => {
      active = false;
    };
  }, [userId, isGuest]);

  useEffect(() => {
    if (isGuest) return;
    try {
      localStorage.setItem(FAVORITE_AYAT_STORAGE_KEY, JSON.stringify(favoriteAyatList));
    } catch {
      // Ignore storage quota errors
    }
  }, [favoriteAyatList, isGuest]);

  useEffect(() => {
    if (isGuest) return;
    try {
      if (lastReadAyat) {
        localStorage.setItem(LAST_READ_STORAGE_KEY, JSON.stringify(lastReadAyat));
      } else {
        localStorage.removeItem(LAST_READ_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [lastReadAyat, isGuest]);

  const isAyatFavorited = (surahNomor: number, nomorAyat: number): boolean => {
    const targetId = `${surahNomor}-${nomorAyat}`;
    return effectiveFavorites.some(item => item.id === targetId);
  };

  const isAyatLastRead = (surahNomor: number, nomorAyat: number): boolean => {
    return (
      effectiveLastRead !== null &&
      effectiveLastRead.surahNomor === surahNomor &&
      effectiveLastRead.nomorAyat === nomorAyat
    );
  };

  const handleMarkLastRead = (surah: SurahDetail, ayat: AyatItem) => {
    if (isGuest) {
      onRequireAuth?.();
      return;
    }
    const isRemoving =
      lastReadAyat !== null &&
      lastReadAyat.surahNomor === surah.nomor &&
      lastReadAyat.nomorAyat === ayat.nomorAyat;

    const nextLastRead: LastReadAyat | null = isRemoving
      ? null
      : {
          surahNomor: surah.nomor,
          surahNamaLatin: surah.namaLatin,
          surahNamaArab: surah.nama,
          nomorAyat: ayat.nomorAyat,
          savedAt: new Date().toISOString()
        };

    setLastReadAyat(nextLastRead);

    if (userId) {
      if (isRemoving) {
        void removeUserBookmark({
          userId,
          contentType: 'quran',
          itemId: `${surah.nomor}-${ayat.nomorAyat}`,
          isLastRead: true
        });
      } else {
        void saveUserBookmark({
          userId,
          contentType: 'quran',
          itemId: `${surah.nomor}-${ayat.nomorAyat}`,
          title: `${surah.namaLatin} Ayat ${ayat.nomorAyat}`,
          isLastRead: true,
          surahNumber: surah.nomor,
          ayatNumber: ayat.nomorAyat,
          metadata: {
            surahNomor: surah.nomor,
            surahNamaLatin: surah.namaLatin,
            surahNamaArab: surah.nama,
            nomorAyat: ayat.nomorAyat
          }
        });
      }
    }
  };

  const handleToggleFavoriteAyat = (surah: SurahDetail, ayat: AyatItem) => {
    if (isGuest) {
      onRequireAuth?.();
      return;
    }
    const targetId = `${surah.nomor}-${ayat.nomorAyat}`;
    const alreadyExists = favoriteAyatList.some(item => item.id === targetId);

    setFavoriteAyatList(prev => {
      if (alreadyExists) {
        return prev.filter(item => item.id !== targetId);
      }
      const newItem: FavoriteAyatItem = {
        id: targetId,
        surahNomor: surah.nomor,
        surahNamaLatin: surah.namaLatin,
        surahNamaArab: surah.nama,
        surahArti: surah.arti,
        nomorAyat: ayat.nomorAyat,
        teksArab: ayat.teksArab,
        teksLatin: ayat.teksLatin,
        teksIndonesia: ayat.teksIndonesia,
        audio: ayat.audio || {},
        savedAt: new Date().toISOString()
      };
      return [newItem, ...prev];
    });

    if (userId) {
      if (alreadyExists) {
        void removeUserBookmark({
          userId,
          contentType: 'quran',
          itemId: targetId
        });
      } else {
        void saveUserBookmark({
          userId,
          contentType: 'quran',
          itemId: targetId,
          title: `${surah.namaLatin} Ayat ${ayat.nomorAyat}`,
          isLastRead: false,
          surahNumber: surah.nomor,
          ayatNumber: ayat.nomorAyat,
          metadata: {
            surahNomor: surah.nomor,
            surahNamaLatin: surah.namaLatin,
            surahNamaArab: surah.nama,
            surahArti: surah.arti,
            nomorAyat: ayat.nomorAyat,
            teksArab: ayat.teksArab,
            teksLatin: ayat.teksLatin,
            teksIndonesia: ayat.teksIndonesia
          }
        });
      }
    }
  };

  const handleRemoveFavoriteById = (id: string) => {
    if (isGuest) {
      onRequireAuth?.();
      return;
    }
    setFavoriteAyatList(prev => prev.filter(item => item.id !== id));
    if (userId) {
      void removeUserBookmark({
        userId,
        contentType: 'quran',
        itemId: id
      });
    }
  };

  const selectedQariKey = settings.selectedQariKey;

  const arabicFontClass =
    settings.arabicFontSize === 'kecil'
      ? 'text-2xl sm:text-3xl leading-[2.1]'
      : settings.arabicFontSize === 'besar'
      ? 'text-4xl sm:text-5xl leading-[2.45]'
      : 'text-3xl sm:text-4xl leading-[2.25]';

  const fetchSurahList = async () => {
    setIsLoadingList(true);
    setListError(null);
    try {
      const res = await fetch('https://equran.id/api/v2/surat');
      if (!res.ok) {
        throw new Error(`Gagal memuat daftar surah (HTTP ${res.status})`);
      }
      const json = await res.json();
      if (Array.isArray(json?.data)) {
        setSurahList(json.data);
      } else {
        throw new Error('Format respons API EQuran.id tidak sesuai.');
      }
    } catch (err: any) {
      setListError(
        err?.message || 'Tidak dapat memuat daftar surah dari server EQuran.id. Periksa koneksi internet Anda.'
      );
    } finally {
      setIsLoadingList(false);
    }
  };

  const fetchSurahDetail = async (nomor: number, targetAyatNomor?: number) => {
    setActiveSurahNomor(nomor);
    setIsLoadingDetail(true);
    setDetailError(null);
    setAyatSearch('');
    setPendingScrollAyat(targetAyatNomor ?? null);
    try {
      const res = await fetch(`https://equran.id/api/v2/surat/${nomor}`);
      if (!res.ok) {
        throw new Error(`Gagal memuat detail surah #${nomor} (HTTP ${res.status})`);
      }
      const json = await res.json();
      if (json?.data) {
        setSurahDetail(json.data);
      } else {
        throw new Error('Data ayat tidak ditemukan.');
      }
    } catch (err: any) {
      setDetailError(
        err?.message || 'Gagal memuat detail surah dari server EQuran.id.'
      );
    } finally {
      setIsLoadingDetail(false);
    }
  };

  useEffect(() => {
    if (!isLoadingDetail && surahDetail && pendingScrollAyat !== null) {
      const timer = setTimeout(() => {
        const el = document.getElementById(`ayat-card-${surahDetail.nomor}-${pendingScrollAyat}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        setPendingScrollAyat(null);
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [isLoadingDetail, surahDetail, pendingScrollAyat]);

  useEffect(() => {
    fetchSurahList();
  }, []);

  const normalizedSurahQuery = normalizeSearchText(searchQuery);
  const filteredSurahs = surahList.filter(s => {
    if (!normalizedSurahQuery) return true;
    return (
      normalizeSearchText(s.namaLatin).includes(normalizedSurahQuery) ||
      normalizeSearchText(s.arti).includes(normalizedSurahQuery) ||
      String(s.nomor) === normalizedSurahQuery ||
      normalizeSearchText(s.tempatTurun).includes(normalizedSurahQuery)
    );
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, surahsPerPage]);

  const totalFilteredSurahs = filteredSurahs.length;
  const totalPages = Math.max(1, Math.ceil(totalFilteredSurahs / surahsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const pageStartIndex = (safeCurrentPage - 1) * surahsPerPage;
  const paginatedSurahs = filteredSurahs.slice(pageStartIndex, pageStartIndex + surahsPerPage);
  const displayStart = totalFilteredSurahs === 0 ? 0 : pageStartIndex + 1;
  const displayEnd = Math.min(pageStartIndex + surahsPerPage, totalFilteredSurahs);

  const paginationItems: (number | 'ellipsis-left' | 'ellipsis-right')[] = (() => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const items: (number | 'ellipsis-left' | 'ellipsis-right')[] = [1];
    const windowStart = Math.max(2, safeCurrentPage - 1);
    const windowEnd = Math.min(totalPages - 1, safeCurrentPage + 1);

    if (windowStart > 2) {
      items.push('ellipsis-left');
    }
    for (let p = windowStart; p <= windowEnd; p++) {
      items.push(p);
    }
    if (windowEnd < totalPages - 1) {
      items.push('ellipsis-right');
    }
    items.push(totalPages);
    return items;
  })();

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    if (clamped === safeCurrentPage) return;
    setCurrentPage(clamped);
    window.requestAnimationFrame(() => {
      surahListTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handlePlayFullSurah = (surah: SurahSummary | SurahDetail, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const url =
      surah.audioFull?.[selectedQariKey] ||
      surah.audioFull?.['05'] ||
      Object.values(surah.audioFull || {})[0];
    if (!url) return;

    const isSameFullSurah =
      audioState.surahNomor === surah.nomor &&
      audioState.ayatNomor === null &&
      audioState.audioUrl === url;

    if (isSameFullSurah) {
      onTogglePlayPause();
    } else {
      onPlayAudio({
        surahNomor: surah.nomor,
        surahNameLatin: surah.namaLatin,
        surahNameArab: surah.nama,
        ayatNomor: null,
        audioUrl: url,
        qariName: QARI_OPTIONS[selectedQariKey]
      });
    }
  };

  const handlePlayAyat = (
    surah: { nomor: number; namaLatin: string; nama: string },
    ayat: { nomorAyat: number; audio?: Record<string, string> }
  ) => {
    const url =
      ayat.audio?.[selectedQariKey] ||
      ayat.audio?.['05'] ||
      Object.values(ayat.audio || {})[0];
    if (!url) return;

    const isSameAyat =
      audioState.surahNomor === surah.nomor &&
      audioState.ayatNomor === ayat.nomorAyat &&
      audioState.audioUrl === url;

    if (isSameAyat) {
      onTogglePlayPause();
    } else {
      onPlayAudio({
        surahNomor: surah.nomor,
        surahNameLatin: surah.namaLatin,
        surahNameArab: surah.nama,
        ayatNomor: ayat.nomorAyat,
        audioUrl: url,
        qariName: QARI_OPTIONS[selectedQariKey]
      });
    }
  };

  // RENDER SURAH DETAIL VIEW
  if (activeSurahNomor !== null) {
    const normalizedAyatQuery = normalizeSearchText(ayatSearch);
    const normalizedAyatNumberQuery = normalizedAyatQuery.replace(/^ayat(?=\d)/, '');
    const filteredAyat =
      surahDetail?.ayat?.filter(a => {
        if (!normalizedAyatQuery) return true;
        return (
          String(a.nomorAyat) === normalizedAyatNumberQuery ||
          normalizeSearchText(a.teksIndonesia).includes(normalizedAyatQuery) ||
          normalizeSearchText(a.teksLatin).includes(normalizedAyatQuery)
        );
      }) || [];

    const isFullSurahPlaying =
      surahDetail &&
      audioState.isPlaying &&
      audioState.surahNomor === surahDetail.nomor &&
      audioState.ayatNomor === null;

    return (
      <div className="space-y-6 pb-10">
        {/* Top Detail Navigation Bar OR Calm Focus Mode Bar */}
        {isReadingFocusMode ? (
          <div className="sticky top-3 z-30 rounded-2xl bg-[#08221A]/95 backdrop-blur-md border border-[#D4AF37]/40 px-4 py-2.5 shadow-2xl flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-[#D4AF37] animate-pulse" />
              <span className="text-xs font-semibold text-[#D4AF37] tracking-wide">
                Mode Fokus Membaca
              </span>
              {surahDetail && (
                <>
                  <span className="text-[#1B4A39]" aria-hidden="true">·</span>
                  <span className="text-xs font-bold text-[#F7F4EB]">
                    QS. {surahDetail.namaLatin}
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Quick Arabic Font Size Switcher in Focus Mode */}
              <div className="hidden sm:flex items-center rounded-xl bg-[#061A14] border border-[#1B4A39] p-0.5 text-[11px]">
                {(['kecil', 'sedang', 'besar'] as const).map(size => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => onUpdateSettings({ arabicFontSize: size })}
                    className={`px-2.5 py-1 rounded-lg font-medium capitalize transition-colors cursor-pointer ${
                      settings.arabicFontSize === size
                        ? 'bg-[#D4AF37] text-[#061A14] font-semibold'
                        : 'text-[#B7C4BC] hover:text-[#F7F4EB]'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onUpdateSettings({ showLatin: !settings.showLatin })}
                className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-medium border transition-colors cursor-pointer ${
                  settings.showLatin
                    ? 'bg-[#10362A] border-[#D4AF37]/50 text-[#D4AF37]'
                    : 'bg-[#061A14] border-[#1B4A39] text-[#B7C4BC]'
                }`}
              >
                Latin
              </button>

              <button
                type="button"
                onClick={() => onUpdateSettings({ showTranslation: !settings.showTranslation })}
                className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-medium border transition-colors cursor-pointer ${
                  settings.showTranslation
                    ? 'bg-[#10362A] border-[#D4AF37]/50 text-[#D4AF37]'
                    : 'bg-[#061A14] border-[#1B4A39] text-[#B7C4BC]'
                }`}
              >
                Terjemah
              </button>

              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ showTajwidColors: !settings.showTajwidColors })
                }
                className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-medium border transition-colors cursor-pointer ${
                  settings.showTajwidColors
                    ? 'bg-[#10362A] border-[#D4AF37]/50 text-[#D4AF37]'
                    : 'bg-[#061A14] border-[#1B4A39] text-[#B7C4BC]'
                }`}
                title="Aktifkan atau nonaktifkan kode warna hukum bacaan Tajwid"
              >
                Tajwid Warna
              </button>

              <button
                type="button"
                onClick={() => onToggleReadingFocusMode?.(false)}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C76B] text-[#061A14] text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-md whitespace-nowrap shrink-0"
                title="Keluar dari Mode Fokus Membaca (Esc)"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Keluar Fokus</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveSurahNomor(null);
                  setSurahDetail(null);
                }}
                className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37] text-sm font-medium text-[#F7F4EB] flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-4 h-4 text-[#D4AF37]" />
                <span>
                  {quranViewMode === 'ayat-favorit' ? 'Koleksi Ayat Favorit' : 'Daftar 114 Surah'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (isGuest) {
                    onRequireAuth?.();
                    return;
                  }
                  setActiveSurahNomor(null);
                  setSurahDetail(null);
                  setQuranViewMode('ayat-favorit');
                }}
                className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-[#0B2920] border border-[#D4AF37]/35 hover:border-[#D4AF37] text-xs font-semibold text-[#D4AF37] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Lihat Koleksi Ayat Favorit Tersimpan"
              >
                <Bookmark className="w-3.5 h-3.5 fill-current" />
                <span>Ayat Favorit ({effectiveFavorites.length})</span>
              </button>
            </div>

            {/* Qari Selector, Fokus Membaca, Tampilan Quick Button & Prev/Next Surah */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleReadingFocusMode?.(true)}
                className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-[#10362A] border border-[#D4AF37]/60 hover:bg-[#D4AF37] text-xs font-semibold text-[#D4AF37] hover:text-[#061A14] flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
                title="Aktifkan Mode Baca untuk menyembunyikan navigasi dan tombol lainnya"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Mode Baca</span>
              </button>

              <select
                value={selectedQariKey}
                onChange={e => {
                  if (isGuest) {
                    onRequireAuth?.();
                    return;
                  }
                  onUpdateSettings({ selectedQariKey: e.target.value as QariKey });
                }}
                aria-label="Pilih Qari Murottal"
                className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-[#0B2920] border border-[#1B4A39] focus:border-[#D4AF37] text-xs font-medium text-[#F7F4EB] outline-none cursor-pointer"
              >
                {Object.entries(QARI_OPTIONS).map(([key, name]) => (
                  <option key={key} value={key} className="bg-[#061A14] text-[#F7F4EB]">
                    Qari: {name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={onOpenSettings}
                className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-[#0B2920] border border-[#D4AF37]/35 hover:border-[#D4AF37] text-xs font-medium text-[#D4AF37] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                title="Ubah ukuran font Arab, tampilan Latin & terjemahan"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Tampilan Ayat</span>
              </button>

              {surahDetail?.suratSebelumnya && (
                <button
                  type="button"
                  onClick={() =>
                    surahDetail.suratSebelumnya &&
                    fetchSurahDetail(surahDetail.suratSebelumnya.nomor)
                  }
                  className="min-h-[44px] px-3 py-2 rounded-2xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37] text-xs text-[#EAE3D2] flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="w-4 h-4 text-[#D4AF37]" />
                  <span>{surahDetail.suratSebelumnya.namaLatin}</span>
                </button>
              )}

              {surahDetail?.suratSelanjutnya && (
                <button
                  type="button"
                  onClick={() =>
                    surahDetail.suratSelanjutnya &&
                    fetchSurahDetail(surahDetail.suratSelanjutnya.nomor)
                  }
                  className="min-h-[44px] px-3 py-2 rounded-2xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37] text-xs text-[#EAE3D2] flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>{surahDetail.suratSelanjutnya.namaLatin}</span>
                  <ChevronRight className="w-4 h-4 text-[#D4AF37]" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Loading Detail Skeleton Screen */}
        {isLoadingDetail && (
          <div className="space-y-4" aria-busy="true" aria-label="Memuat Ayat Al-Qur'an">
            <div className="rounded-3xl bg-[#0B2920] border border-[#1B4A39] p-6 sm:p-8 space-y-5">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="h-3.5 w-44 rounded-md seranu-skeleton" />
                  <div className="h-8 w-56 rounded-lg seranu-skeleton" />
                  <div className="h-4 w-36 rounded-md seranu-skeleton" />
                </div>
                <div className="h-12 w-44 rounded-2xl seranu-skeleton" />
              </div>
              <div className="pt-5 border-t border-[#1B4A39] flex items-center justify-between gap-4">
                <div className="h-10 w-full max-w-md rounded-xl seranu-skeleton" />
                <div className="hidden sm:block h-4 w-48 rounded-md seranu-skeleton" />
              </div>
            </div>

            {[1, 2, 3, 4].map(n => (
              <div
                key={n}
                className="rounded-3xl bg-[#0B2920] border border-[#1B4A39] p-6 sm:p-7 space-y-5"
              >
                <div className="flex items-center justify-between pb-3 border-b border-[#1B4A39]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl seranu-skeleton" />
                    <div className="h-3.5 w-28 rounded-md seranu-skeleton" />
                  </div>
                  <div className="h-9 w-28 rounded-xl seranu-skeleton" />
                </div>
                <div className="flex flex-col items-end space-y-2.5">
                  <div className="h-7 w-4/5 rounded-lg seranu-skeleton" />
                  <div className="h-7 w-2/3 rounded-lg seranu-skeleton" />
                </div>
                <div className="space-y-2 pt-1">
                  <div className="h-3.5 w-3/4 rounded-md seranu-skeleton" />
                  <div className="h-4 w-full rounded-md seranu-skeleton" />
                  <div className="h-4 w-5/6 rounded-md seranu-skeleton" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Error Detail */}
        {!isLoadingDetail && detailError && (
          <ErrorFallbackCard
            title="Gagal Memuat Ayat Al-Qur'an"
            message={detailError}
            onRetry={() => {
              fetchSurahDetail(activeSurahNomor);
            }}
            onUseOfflineFallback={() => {
              setDetailError(null);
              setSurahDetail(FALLBACK_SURAH_DETAILS[1]);
            }}
            offlineLabel="Buka Surah Al-Fatihah Tersimpan"
          />
        )}

        {/* Surah Header Card & Basmalah */}
        {!isLoadingDetail && !detailError && surahDetail && (
          <>
            <div className="rounded-3xl bg-gradient-to-br from-[#123D2F] via-[#0B2920] to-[#081E17] border border-[#D4AF37]/35 p-6 sm:p-8 shadow-xl">
              <div
                className={`flex flex-col ${
                  isReadingFocusMode
                    ? 'items-center text-center'
                    : 'md:flex-row md:items-center md:justify-between'
                } gap-6`}
              >
                <div>
                  <div className="text-xs text-[#D4AF37] font-medium mb-1">
                    Surah ke-{surahDetail.nomor} · {surahDetail.tempatTurun} ·{' '}
                    {surahDetail.jumlahAyat} Ayat
                  </div>
                  <div
                    className={`flex items-baseline gap-4 ${
                      isReadingFocusMode ? 'justify-center' : ''
                    }`}
                  >
                    <h1 className="text-2xl sm:text-3xl font-bold text-[#F7F4EB]">
                      {surahDetail.namaLatin}
                    </h1>
                    <span className="font-arabic text-3xl sm:text-4xl text-[#D4AF37]">
                      {surahDetail.nama}
                    </span>
                  </div>
                  <p className="text-sm text-[#B7C4BC] mt-1">
                    Arti:{' '}
                    <span className="text-[#EAE3D2] font-medium">
                      &ldquo;{surahDetail.arti}&rdquo;
                    </span>
                  </p>
                </div>

                {!isReadingFocusMode && (
                  <div className="flex flex-wrap items-center gap-3">
                    <RippleButton
                      type="button"
                      onClick={() => onToggleReadingFocusMode?.(true)}
                      className="min-h-[48px] px-4 py-3 rounded-2xl bg-[#10362A] border border-[#D4AF37]/50 hover:border-[#D4AF37] text-[#D4AF37] font-semibold text-sm flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Maximize2 className="w-4 h-4" />
                      <span>Mode Baca</span>
                    </RippleButton>

                    <RippleButton
                      type="button"
                      rippleColor="rgba(6, 26, 20, 0.25)"
                      onClick={() => handlePlayFullSurah(surahDetail)}
                      className="min-h-[48px] px-5 py-3 rounded-2xl bg-[#D4AF37] text-[#061A14] font-semibold text-sm flex items-center gap-2.5 hover:bg-[#E5C76B] transition-all cursor-pointer shadow-lg whitespace-nowrap shrink-0"
                    >
                      {isFullSurahPlaying ? (
                        <>
                          <Pause className="w-4 h-4 fill-current" />
                          <span>Jeda Murottal Surah</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 fill-current" />
                          <span>Putar Full Surah</span>
                        </>
                      )}
                    </RippleButton>
                  </div>
                )}
              </div>

              {/* Filter Ayat Input & Active Display Settings Summary (Hidden in Focus Mode) */}
              {!isReadingFocusMode && (
                <div className="mt-6 pt-5 border-t border-[#D4AF37]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-[#B7C4BC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={ayatSearch}
                      onChange={e => setAyatSearch(e.target.value)}
                      placeholder="Cari nomor ayat atau kata terjemahan..."
                      className="w-full min-h-[42px] pl-10 pr-20 py-2 rounded-xl bg-[#061A14]/80 border border-[#1B4A39] focus:border-[#D4AF37] text-xs sm:text-sm text-[#F7F4EB] placeholder-[#B7C4BC]/60 outline-none"
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                      {ayatSearch && (
                        <button
                          type="button"
                          onClick={() => setAyatSearch('')}
                          aria-label="Bersihkan pencarian ayat"
                          className="w-7 h-7 rounded-lg text-[#B7C4BC] hover:text-[#F7F4EB] flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <VoiceSearchBar
                        value={ayatSearch}
                        onChange={setAyatSearch}
                        placeholder="Cari nomor ayat atau kata terjemahan..."
                        ariaLabel="Cari ayat melalui suara"
                      />
                    </div>
                  </div>
                  <div className="text-xs text-[#B7C4BC] flex flex-wrap items-center gap-2">
                    <span>
                      Huruf Arab: <strong className="text-[#D4AF37] capitalize">{settings.arabicFontSize}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Latin: <strong className="text-[#EAE3D2]">{settings.showLatin ? 'Aktif' : 'Nonaktif'}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Terjemah: <strong className="text-[#EAE3D2]">{settings.showTranslation ? 'Aktif' : 'Nonaktif'}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({ showTajwidColors: !settings.showTajwidColors })
                      }
                      className={`px-2 py-0.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                        settings.showTajwidColors
                          ? 'bg-[#D4AF37]/15 border-[#D4AF37]/50 text-[#D4AF37]'
                          : 'bg-[#061A14]/70 border-[#1B4A39] text-[#B7C4BC] hover:border-[#D4AF37]/40 hover:text-[#EAE3D2]'
                      }`}
                      title="Ketuk untuk mengaktifkan/menonaktifkan Tajwid Warna (dapat juga diatur di Pengaturan)"
                    >
                      Tajwid Warna: {settings.showTajwidColors ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </div>
                </div>
              )}

              {/* Compact Tajwid Color Legend when Tajwid Warna is active */}
              {settings.showTajwidColors && (
                <div className="mt-4 pt-3.5 border-t border-[#D4AF37]/15 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#D4AF37]">
                    Kode Warna Tajwid:
                  </span>
                  <TajwidLegend compact />
                </div>
              )}
            </div>

            {/* Basmalah Banner (Shown for all surahs except Surah At-Taubah #9 and Al-Fatihah #1 where verse 1 is already Basmalah) */}
            {surahDetail.nomor !== 9 && surahDetail.nomor !== 1 && (
              <div className="rounded-3xl bg-[#0B2920] border border-[#D4AF37]/30 py-6 px-4 text-center shadow-md">
                <p className={`font-arabic text-[#D4AF37] tracking-wide ${arabicFontClass}`}>
                  <TajwidArabicText
                    text="بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ"
                    enabled={Boolean(settings.showTajwidColors)}
                  />
                </p>
                {settings.showTranslation && (
                  <p className="text-xs text-[#B7C4BC] mt-2">
                    Dengan nama Allah Yang Maha Pengasih, Maha Penyayang
                  </p>
                )}
              </div>
            )}

            {/* List of Ayat */}
            <div className="space-y-4">
              {filteredAyat.map(ayat => {
                const isThisAyatPlaying =
                  audioState.isPlaying &&
                  audioState.surahNomor === surahDetail.nomor &&
                  audioState.ayatNomor === ayat.nomorAyat;
                const isFavorited = isAyatFavorited(surahDetail.nomor, ayat.nomorAyat);
                const isLastRead = isAyatLastRead(surahDetail.nomor, ayat.nomorAyat);

                return (
                  <article
                    id={`ayat-card-${surahDetail.nomor}-${ayat.nomorAyat}`}
                    key={ayat.nomorAyat}
                    className={`rounded-3xl p-6 sm:p-7 transition-all border ${
                      isThisAyatPlaying
                        ? 'bg-[#123D2F] border-[#D4AF37] shadow-lg'
                        : isLastRead || isFavorited
                        ? 'bg-[#0D3025] border-[#D4AF37]/50'
                        : 'bg-[#0B2920] border-[#1B4A39] hover:border-[#D4AF37]/35'
                    }`}
                  >
                    {/* Top Row: Verse Number (Action buttons hidden during Focus Mode) */}
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-3 border-b border-[#1B4A39]">
                      <div className="flex items-center gap-2.5">
                        <span className="w-9 h-9 rounded-xl bg-[#10362A] border border-[#D4AF37]/40 text-[#D4AF37] font-mono-tabular font-bold text-xs flex items-center justify-center">
                          {ayat.nomorAyat}
                        </span>
                        <span className="text-xs text-[#B7C4BC]">
                          {surahDetail.namaLatin} : {ayat.nomorAyat}
                        </span>
                      </div>

                      {!isReadingFocusMode && (
                        <div className="flex flex-wrap items-center gap-2">
                          <RippleButton
                            type="button"
                            onClick={() => handleMarkLastRead(surahDetail, ayat)}
                            aria-pressed={isLastRead}
                            title={
                              isLastRead
                                ? `Ditandai sebagai Terakhir Dibaca (${surahDetail.namaLatin} : ${ayat.nomorAyat})`
                                : `Tandai ${surahDetail.namaLatin} ayat ${ayat.nomorAyat} sebagai Terakhir Dibaca`
                            }
                            className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
                              isLastRead
                                ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37] hover:bg-[#D4AF37]/30'
                                : 'bg-[#10362A] border-[#1B4A39] text-[#EAE3D2] hover:border-[#D4AF37]/50 hover:text-[#D4AF37]'
                            }`}
                          >
                            <BookMarked className="w-3.5 h-3.5 text-[#D4AF37]" />
                            <span>{isLastRead ? 'Terakhir Dibaca' : 'Tandai Baca'}</span>
                          </RippleButton>

                          <RippleButton
                            type="button"
                            onClick={() => handleToggleFavoriteAyat(surahDetail, ayat)}
                            aria-pressed={isFavorited}
                            title={
                              isFavorited
                                ? `Hapus ${surahDetail.namaLatin} ayat ${ayat.nomorAyat} dari Ayat Favorit`
                                : `Simpan ${surahDetail.namaLatin} ayat ${ayat.nomorAyat} ke Ayat Favorit`
                            }
                            className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
                              isFavorited
                                ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37] hover:bg-[#D4AF37]/30'
                                : 'bg-[#10362A] border-[#1B4A39] text-[#EAE3D2] hover:border-[#D4AF37]/50 hover:text-[#D4AF37]'
                            }`}
                          >
                            {isFavorited ? (
                              <>
                                <BookmarkCheck className="w-3.5 h-3.5 text-[#D4AF37]" />
                                <span>Tersimpan</span>
                              </>
                            ) : (
                              <>
                                <Bookmark className="w-3.5 h-3.5 text-[#D4AF37]" />
                                <span>Favorit</span>
                              </>
                            )}
                          </RippleButton>

                          <RippleButton
                            type="button"
                            rippleColor={isThisAyatPlaying ? 'rgba(6, 26, 20, 0.25)' : 'rgba(212, 175, 55, 0.35)'}
                            onClick={() => handlePlayAyat(surahDetail, ayat)}
                            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                              isThisAyatPlaying
                                ? 'bg-[#D4AF37] text-[#061A14]'
                                : 'bg-[#10362A] text-[#D4AF37] border border-[#D4AF37]/30 hover:border-[#D4AF37]'
                            }`}
                          >
                            {isThisAyatPlaying ? (
                              <>
                                <Pause className="w-3.5 h-3.5 fill-current" />
                                <span>Sedang Diputar</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3.5 h-3.5" />
                                <span>Putar Ayat</span>
                              </>
                            )}
                          </RippleButton>
                        </div>
                      )}
                    </div>

                    {/* Arabic Text & Latin Transliteration with Word-by-Word Karaoke Highlighting */}
                    <MurottalKaraokeVerse
                      surahNomor={surahDetail.nomor}
                      ayatNomor={ayat.nomorAyat}
                      teksArab={ayat.teksArab}
                      teksLatin={ayat.teksLatin}
                      showLatin={settings.showLatin}
                      showTranslation={settings.showTranslation}
                      showTajwidColors={Boolean(settings.showTajwidColors)}
                      arabicFontClass={arabicFontClass}
                      isPlayingThisAyat={isThisAyatPlaying}
                      audioProgress={audioState.progress}
                      audioCurrentTime={audioState.currentTime}
                      audioDuration={audioState.duration}
                      selectedQariKey={selectedQariKey}
                    />

                    {/* Indonesian Translation (Controlled by settings.showTranslation) */}
                    {settings.showTranslation && (
                      <p className="text-sm sm:text-base text-[#EAE3D2] leading-relaxed">
                        {ayat.teksIndonesia}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          </>
        )}
      </div>
    );
  }

  const normalizedFavoriteQuery = normalizeSearchText(favoriteSearch);
  const rawFavoriteQuery = favoriteSearch.trim().toLowerCase();
  const filteredFavorites = effectiveFavorites.filter(fav => {
    if (!normalizedFavoriteQuery && !rawFavoriteQuery) return true;
    return (
      normalizeSearchText(fav.surahNamaLatin).includes(normalizedFavoriteQuery) ||
      normalizeSearchText(fav.teksIndonesia).includes(normalizedFavoriteQuery) ||
      normalizeSearchText(fav.teksLatin).includes(normalizedFavoriteQuery) ||
      `${fav.surahNomor}:${fav.nomorAyat}`.includes(rawFavoriteQuery) ||
      String(fav.nomorAyat) === normalizedFavoriteQuery.replace(/^ayat(?=\d)/, '') ||
      String(fav.surahNomor) === normalizedFavoriteQuery
    );
  });

  // RENDER 114 SURAH DIRECTORY LIST OR KOLEKSI AYAT FAVORIT
  return (
    <div className="space-y-6 pb-10">
      {/* Slot Banner Mitra Dinamis dari Supabase majelis_partners (page: quran) */}
      {!isReadingFocusMode && (
        <MajelisPartnerSlot
          page="quran"
          model="auto"
          preferredModel="tunggal"
          frameless
        />
      )}

      {/* Calm Sticky Bar when Focus Mode is active on Koleksi Ayat Favorit */}
      {isReadingFocusMode && quranViewMode === 'ayat-favorit' && (
        <div className="sticky top-3 z-30 rounded-2xl bg-[#08221A]/95 backdrop-blur-md border border-[#D4AF37]/40 px-4 py-2.5 shadow-2xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-[#D4AF37] animate-pulse" />
            <span className="text-xs font-semibold text-[#D4AF37] tracking-wide">
              Mode Fokus Membaca · Koleksi Ayat Favorit ({effectiveFavorites.length})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onUpdateSettings({ showLatin: !settings.showLatin })}
              className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-medium border transition-colors cursor-pointer ${
                settings.showLatin
                  ? 'bg-[#10362A] border-[#D4AF37]/50 text-[#D4AF37]'
                  : 'bg-[#061A14] border-[#1B4A39] text-[#B7C4BC]'
              }`}
            >
              Latin
            </button>

            <button
              type="button"
              onClick={() => onUpdateSettings({ showTranslation: !settings.showTranslation })}
              className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-medium border transition-colors cursor-pointer ${
                settings.showTranslation
                  ? 'bg-[#10362A] border-[#D4AF37]/50 text-[#D4AF37]'
                  : 'bg-[#061A14] border-[#1B4A39] text-[#B7C4BC]'
              }`}
            >
              Terjemah
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ showTajwidColors: !settings.showTajwidColors })
              }
              className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-medium border transition-colors cursor-pointer ${
                settings.showTajwidColors
                  ? 'bg-[#10362A] border-[#D4AF37]/50 text-[#D4AF37]'
                  : 'bg-[#061A14] border-[#1B4A39] text-[#B7C4BC]'
              }`}
            >
              Tajwid Warna
            </button>

            <button
              type="button"
              onClick={() => onToggleReadingFocusMode?.(false)}
              className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C76B] text-[#061A14] text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-md whitespace-nowrap shrink-0"
              title="Keluar dari Mode Fokus Membaca (Esc)"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Keluar Fokus</span>
            </button>
          </div>
        </div>
      )}

      {/* Header & Search Controls (Hidden when Focus Mode is active on Ayat Favorit) */}
      {!(isReadingFocusMode && quranViewMode === 'ayat-favorit') && (
      <header className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#D4AF37] mb-1">
              Mushaf Al-Qur&apos;an Standar Indonesia · 30 Juz · 114 Surah
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#F7F4EB]">
              Al-Qur&apos;an dan Murottal
            </h1>
            <p className="text-sm text-[#B7C4BC] mt-1">
              Ketuk surah untuk membaca teks Arab, transliterasi Latin, terjemahan, atau aktifkan Mode Baca yang tenang.
            </p>
          </div>

          <div className="flex flex-nowrap items-center gap-2 w-full lg:w-auto shrink-0">
            <RippleButton
              type="button"
              onClick={() => {
                if (quranViewMode === 'ayat-favorit' && effectiveFavorites.length > 0) {
                  onToggleReadingFocusMode?.(true);
                } else {
                  const targetSurah = audioState.surahNomor || 1;
                  void fetchSurahDetail(targetSurah);
                  onToggleReadingFocusMode?.(true);
                }
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-emerald-950/70 border border-[#D4AF37]/55 hover:bg-[#D4AF37] text-xs font-semibold text-[#D4AF37] hover:text-[#061A14] flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
              title="Mulai Mode Baca tanpa gangguan navigasi"
            >
              <Maximize2 className="w-3.5 h-3.5 shrink-0" />
              <span>Mode Baca</span>
            </RippleButton>

            <select
              value={selectedQariKey}
              onChange={e => {
                if (isGuest) {
                  onRequireAuth?.();
                  return;
                }
                onUpdateSettings({ selectedQariKey: e.target.value as QariKey });
              }}
              aria-label="Pilih Qari Murottal"
              className="flex-1 min-w-0 lg:flex-initial lg:w-56 min-h-[44px] px-3.5 py-2 rounded-2xl bg-emerald-950/70 border border-emerald-800/50 focus:border-[#D4AF37] text-xs font-medium text-[#F7F4EB] outline-none cursor-pointer truncate"
            >
              {Object.entries(QARI_OPTIONS).map(([key, name]) => (
                <option key={key} value={key} className="bg-[#061A14] text-[#F7F4EB]">
                  Qari: {name}
                </option>
              ))}
            </select>

            {quranViewMode === 'daftar-surah' && (
              <RippleButton
                type="button"
                onClick={() => fetchSurahList()}
                className="min-h-[44px] min-w-[44px] p-2.5 rounded-2xl bg-emerald-950/70 border border-emerald-800/50 hover:border-[#D4AF37] text-[#D4AF37] flex items-center justify-center cursor-pointer shrink-0"
                title="Muat Ulang Daftar Surah"
                aria-label="Muat Ulang Daftar Surah"
              >
                <RefreshCw className={`w-4 h-4 ${isLoadingList ? 'animate-spin' : ''}`} />
              </RippleButton>
            )}
          </div>
        </div>

        {/* Penanda Cepat "Terakhir Dibaca" untuk Pengguna Terdaftar */}
        {effectiveLastRead && (
          <button
            type="button"
            onClick={() =>
              void fetchSurahDetail(effectiveLastRead.surahNomor, effectiveLastRead.nomorAyat)
            }
            className="w-full px-4 py-3 rounded-2xl bg-emerald-950/70 border border-[#D4AF37]/35 hover:border-[#D4AF37] flex items-center justify-between gap-3 text-left transition-all cursor-pointer group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 text-[#D4AF37] flex items-center justify-center shrink-0">
                <BookMarked className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[#D4AF37]">
                  Lanjutkan Terakhir Dibaca
                </div>
                <div className="text-xs sm:text-sm font-bold text-[#F7F4EB] truncate">
                  QS. {effectiveLastRead.surahNamaLatin} · Ayat {effectiveLastRead.nomorAyat}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#D4AF37] shrink-0 group-hover:translate-x-0.5 transition-transform" />
          </button>
        )}

        {/* Switcher: Daftar 114 Surah | Koleksi Ayat Favorit */}
        <div className="pt-3.5 border-t border-emerald-800/40 space-y-3.5">
          <div className="grid grid-cols-2 gap-2.5">
            <RippleButton
              type="button"
              rippleColor={quranViewMode === 'daftar-surah' ? 'rgba(6, 26, 20, 0.25)' : 'rgba(212, 175, 55, 0.35)'}
              onClick={() => setQuranViewMode('daftar-surah')}
              className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer border ${
                quranViewMode === 'daftar-surah'
                  ? 'bg-[#D4AF37] text-[#061A14] border-[#D4AF37] shadow-md'
                  : 'bg-emerald-950/70 text-[#EAE3D2] border-emerald-800/50 hover:border-[#D4AF37]/50'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span className="truncate">Daftar 114 Surah</span>
            </RippleButton>

            <RippleButton
              type="button"
              rippleColor={quranViewMode === 'ayat-favorit' ? 'rgba(6, 26, 20, 0.25)' : 'rgba(212, 175, 55, 0.35)'}
              onClick={() => {
                if (isGuest) {
                  onRequireAuth?.();
                  return;
                }
                setQuranViewMode('ayat-favorit');
              }}
              className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer border ${
                quranViewMode === 'ayat-favorit'
                  ? 'bg-[#D4AF37] text-[#061A14] border-[#D4AF37] shadow-md'
                  : 'bg-emerald-950/70 text-[#EAE3D2] border-emerald-800/50 hover:border-[#D4AF37]/50'
              }`}
            >
              <Bookmark className="w-4 h-4 shrink-0" />
              <span className="truncate">
                Ayat Favorit ({effectiveFavorites.length})
              </span>
            </RippleButton>
          </div>

          {quranViewMode === 'daftar-surah' ? (
            <>
              <div className="relative">
                <Search className="w-4 h-4 text-[#B7C4BC] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Cari nama surah (misal: Al-Fatihah, Al-Baqarah, Al-Mulk) atau artinya..."
                  className="w-full min-h-[48px] pl-11 pr-20 py-3 rounded-2xl bg-emerald-950/70 border border-emerald-800/50 focus:border-[#D4AF37] text-sm text-[#F7F4EB] placeholder-[#B7C4BC]/60 outline-none transition-colors"
                />
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Bersihkan pencarian surah"
                      className="w-7 h-7 rounded-lg text-[#B7C4BC] hover:text-[#F7F4EB] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <VoiceSearchBar
                    value={searchQuery}
                    onChange={setSearchQuery}
                    placeholder="Cari nama surah atau artinya..."
                    ariaLabel="Cari surah Al-Qur'an melalui suara"
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="relative">
              <Search className="w-4 h-4 text-[#B7C4BC] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={favoriteSearch}
                onChange={e => setFavoriteSearch(e.target.value)}
                placeholder="Cari di dalam koleksi Ayat Favorit (nama surah, nomor ayat, atau terjemahan)..."
                className="w-full min-h-[48px] pl-11 pr-20 py-3 rounded-2xl bg-emerald-950/70 border border-emerald-800/50 focus:border-[#D4AF37] text-sm text-[#F7F4EB] placeholder-[#B7C4BC]/60 outline-none transition-colors"
              />
              <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                {favoriteSearch && (
                  <button
                    type="button"
                    onClick={() => setFavoriteSearch('')}
                    aria-label="Bersihkan pencarian ayat favorit"
                    className="w-7 h-7 rounded-lg text-[#B7C4BC] hover:text-[#F7F4EB] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <VoiceSearchBar
                  value={favoriteSearch}
                  onChange={setFavoriteSearch}
                  placeholder="Cari di dalam koleksi Ayat Favorit..."
                  ariaLabel="Cari ayat favorit melalui suara"
                />
              </div>
            </div>
          )}

          <div className="pt-0.5 space-y-2">
            <p className="text-[11px] text-[#B7C4BC] leading-relaxed">
              Tips: Aktifkan <strong className="text-[#D4AF37]">Tampilkan Tajwid Warna</strong> di Pengaturan untuk bantuan kode warna hukum bacaan.
            </p>
            {settings.showTajwidColors && <TajwidLegend compact />}
          </div>
        </div>
      </header>
      )}

      {/* VIEW MODE 2: KOLEKSI AYAT FAVORIT */}
      {quranViewMode === 'ayat-favorit' ? (
        <div className="space-y-4">
          {effectiveFavorites.length === 0 ? (
            <div className="rounded-3xl bg-[#0B2920] border border-[#1B4A39] p-8 sm:p-10 text-center space-y-4 shadow-xl">
              <div className="w-14 h-14 rounded-2xl bg-[#10362A] border border-[#D4AF37]/35 flex items-center justify-center text-[#D4AF37] mx-auto">
                <Bookmark className="w-6 h-6" />
              </div>
              <div className="max-w-md mx-auto">
                <h2 className="text-lg font-bold text-[#F7F4EB]">
                  Belum Ada Ayat Favorit Tersimpan
                </h2>
                <p className="text-xs sm:text-sm text-[#B7C4BC] mt-1.5 leading-relaxed">
                  Buka salah satu surah Al-Qur&apos;an, lalu ketuk tombol <strong>&ldquo;Favorit&rdquo;</strong> pada ayat yang ingin Anda simpan untuk dibaca atau dihafalkan kembali di sini.
                </p>
              </div>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setQuranViewMode('daftar-surah')}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C76B] text-[#061A14] text-xs font-semibold cursor-pointer transition-colors"
                >
                  Jelajahi Daftar 114 Surah
                </button>
                <button
                  type="button"
                  onClick={() => fetchSurahDetail(36)}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#10362A] border border-[#D4AF37]/40 hover:border-[#D4AF37] text-[#EAE3D2] text-xs font-semibold cursor-pointer transition-colors"
                >
                  Buka Surah Yasin
                </button>
              </div>
            </div>
          ) : filteredFavorites.length === 0 ? (
            <div className="rounded-3xl bg-[#0B2920] border border-[#1B4A39] p-10 text-center">
              <Bookmark className="w-10 h-10 text-[#D4AF37] mx-auto mb-3 opacity-80" />
              <h3 className="text-base font-semibold text-[#F7F4EB]">
                Ayat Favorit &ldquo;{favoriteSearch}&rdquo; Tidak Ditemukan
              </h3>
              <p className="text-xs text-[#B7C4BC] mt-1">
                Coba gunakan kata kunci nama surah atau potongan terjemahan lainnya.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredFavorites.map(fav => {
                const isThisAyatPlaying =
                  audioState.isPlaying &&
                  audioState.surahNomor === fav.surahNomor &&
                  audioState.ayatNomor === fav.nomorAyat;

                return (
                  <article
                    key={fav.id}
                    className={`rounded-3xl p-6 sm:p-7 transition-all border ${
                      isThisAyatPlaying
                        ? 'bg-[#123D2F] border-[#D4AF37] shadow-lg'
                        : 'bg-[#0B2920] border-[#D4AF37]/35 hover:border-[#D4AF37]/65 shadow-md'
                    }`}
                  >
                    {/* Top Row: Surah & Verse Info + Action Buttons */}
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-3.5 border-b border-[#1B4A39]">
                      <div className="flex items-center gap-3">
                        <span className="w-10 h-10 rounded-xl bg-[#10362A] border border-[#D4AF37]/40 text-[#D4AF37] font-mono-tabular font-bold text-xs flex items-center justify-center shrink-0">
                          {fav.surahNomor}:{fav.nomorAyat}
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm sm:text-base font-bold text-[#F7F4EB]">
                              QS. {fav.surahNamaLatin} : Ayat {fav.nomorAyat}
                            </h3>
                            <span className="font-arabic text-lg text-[#D4AF37]">
                              {fav.surahNamaArab}
                            </span>
                          </div>
                          <span className="text-[11px] text-[#B7C4BC]">
                            Arti Surah: {fav.surahArti}
                          </span>
                        </div>
                      </div>

                      {!isReadingFocusMode && (
                        <div className="flex flex-wrap items-center gap-2">
                          <RippleButton
                            type="button"
                            onClick={() => fetchSurahDetail(fav.surahNomor, fav.nomorAyat)}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37]/60 text-xs font-semibold text-[#EAE3D2] hover:text-[#D4AF37] flex items-center gap-1.5 transition-colors cursor-pointer"
                            title={`Buka QS. ${fav.surahNamaLatin} Ayat ${fav.nomorAyat} di dalam surah lengkap`}
                          >
                            <BookOpen className="w-3.5 h-3.5 text-[#D4AF37]" />
                            <span>Buka di Surah</span>
                          </RippleButton>

                          <RippleButton
                            type="button"
                            rippleColor={isThisAyatPlaying ? 'rgba(6, 26, 20, 0.25)' : 'rgba(212, 175, 55, 0.35)'}
                            onClick={() =>
                              handlePlayAyat(
                                {
                                  nomor: fav.surahNomor,
                                  namaLatin: fav.surahNamaLatin,
                                  nama: fav.surahNamaArab
                                },
                                {
                                  nomorAyat: fav.nomorAyat,
                                  audio: fav.audio
                                }
                              )
                            }
                            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                              isThisAyatPlaying
                                ? 'bg-[#D4AF37] text-[#061A14]'
                                : 'bg-[#10362A] text-[#D4AF37] border border-[#D4AF37]/35 hover:border-[#D4AF37]'
                            }`}
                          >
                            {isThisAyatPlaying ? (
                              <>
                                <Pause className="w-3.5 h-3.5 fill-current" />
                                <span>Sedang Diputar</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3.5 h-3.5" />
                                <span>Putar Ayat</span>
                              </>
                            )}
                          </RippleButton>

                          <RippleButton
                            type="button"
                            onClick={() => handleRemoveFavoriteById(fav.id)}
                            aria-label={`Hapus QS. ${fav.surahNamaLatin} ayat ${fav.nomorAyat} dari favorit`}
                            title="Hapus dari Koleksi Ayat Favorit"
                            className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-red-400/60 text-[#B7C4BC] hover:text-red-300 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </RippleButton>
                        </div>
                      )}
                    </div>

                    {/* Arabic Text & Latin Transliteration with Word-by-Word Karaoke Highlighting */}
                    <MurottalKaraokeVerse
                      surahNomor={fav.surahNomor}
                      ayatNomor={fav.nomorAyat}
                      teksArab={fav.teksArab}
                      teksLatin={fav.teksLatin}
                      showLatin={settings.showLatin}
                      showTranslation={settings.showTranslation}
                      showTajwidColors={Boolean(settings.showTajwidColors)}
                      arabicFontClass={arabicFontClass}
                      isPlayingThisAyat={isThisAyatPlaying}
                      audioProgress={audioState.progress}
                      audioCurrentTime={audioState.currentTime}
                      audioDuration={audioState.duration}
                      selectedQariKey={selectedQariKey}
                    />

                    {/* Indonesian Translation */}
                    {settings.showTranslation && (
                      <p className="text-sm sm:text-base text-[#EAE3D2] leading-relaxed">
                        {fav.teksIndonesia}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Loading Skeleton Screen for Daftar Surah */}
          {isLoadingList && (
            <div
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
              aria-live="polite"
              aria-busy="true"
              aria-label="Memuat Daftar Surah Al-Qur'an"
            >
              {Array.from({ length: 12 }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-3xl bg-[#0B2920] border border-[#1B4A39] p-5 flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-2xl seranu-skeleton shrink-0" />
                      <div className="space-y-2">
                        <div className="h-4 w-28 rounded-md seranu-skeleton" />
                        <div className="h-3 w-20 rounded-md seranu-skeleton" />
                      </div>
                    </div>
                    <div className="h-7 w-16 rounded-md seranu-skeleton shrink-0" />
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#1B4A39]/80 flex items-center justify-between">
                    <div className="h-3.5 w-24 rounded-md seranu-skeleton" />
                    <div className="h-8 w-24 rounded-xl seranu-skeleton" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Error State with Custom Illustration & Retry */}
          {!isLoadingList && listError && (
            <ErrorFallbackCard
              title="Gagal Memuat Daftar Surah Al-Qur'an"
              message={listError}
              onRetry={() => {
                fetchSurahList();
              }}
              onUseOfflineFallback={() => {
                setListError(null);
                setSurahList(FALLBACK_SURAH_LIST);
              }}
              offlineLabel="Tampilkan Surah Pilihan Offline"
            />
          )}

          {/* 114 Surah Grid */}
          {!isLoadingList && !listError && (
            <>
              {filteredSurahs.length === 0 ? (
                <div className="rounded-3xl bg-[#0B2920] border border-[#1B4A39] p-10 text-center">
                  <BookOpen className="w-10 h-10 text-[#D4AF37] mx-auto mb-3 opacity-80" />
                  <h3 className="text-base font-semibold text-[#F7F4EB]">
                    Surah &ldquo;{searchQuery}&rdquo; Tidak Ditemukan
                  </h3>
                  <p className="text-xs text-[#B7C4BC] mt-1">
                    Coba gunakan kata kunci nama surah lain atau arti terjemahannya.
                  </p>
                </div>
              ) : (
                <div ref={surahListTopRef} className="space-y-4 scroll-mt-20">
                  {/* Filter Jumlah Surah per Halaman (5 / 10 / 20) & Indikator Rentang dalam 1 Baris */}
                  <div className="flex flex-nowrap items-center justify-between gap-2 px-1">
                    <div className="text-xs text-[#B7C4BC] font-mono-tabular whitespace-nowrap truncate">
                      <span className="font-semibold text-[#F7F4EB]">{displayStart}&ndash;{displayEnd}</span> dari{' '}
                      <span className="font-semibold text-[#D4AF37]">{totalFilteredSurahs}</span> surah
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="hidden sm:inline text-xs text-[#B7C4BC] whitespace-nowrap">
                        Tampilkan:
                      </span>
                      <div
                        role="group"
                        aria-label="Jumlah surah per halaman"
                        className="inline-flex items-center p-1 rounded-xl bg-[#0B2920] border border-[#1B4A39] gap-1 shrink-0"
                      >
                        {([5, 10, 20] as const).map(limit => {
                          const isActive = surahsPerPage === limit;
                          return (
                            <button
                              key={limit}
                              type="button"
                              onClick={() => setSurahsPerPage(limit)}
                              aria-pressed={isActive}
                              className={`min-h-[36px] min-w-[36px] sm:min-w-[40px] px-2.5 py-1 rounded-lg text-xs font-mono-tabular font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                isActive
                                  ? 'bg-[#D4AF37] text-[#061A14] shadow-sm'
                                  : 'text-[#EAE3D2] hover:text-[#D4AF37] hover:bg-[#10362A]'
                              }`}
                            >
                              {limit}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {paginatedSurahs.map(surah => {
                      const isThisSurahPlaying =
                        audioState.isPlaying &&
                        audioState.surahNomor === surah.nomor &&
                        audioState.ayatNomor === null;

                      return (
                        <RippleCard
                          key={surah.nomor}
                          onClick={() => fetchSurahDetail(surah.nomor)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={e => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              fetchSurahDetail(surah.nomor);
                            }
                          }}
                          className={`rounded-3xl p-5 transition-all cursor-pointer border flex flex-col justify-between group ${
                            isThisSurahPlaying
                              ? 'bg-[#123D2F] border-[#D4AF37] shadow-lg'
                              : 'bg-[#0B2920] border-[#1B4A39] hover:border-[#D4AF37]/50 hover:bg-[#0E3227]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3.5">
                              <div className="w-11 h-11 rounded-2xl bg-[#10362A] border border-[#D4AF37]/30 flex items-center justify-center font-mono-tabular font-bold text-sm text-[#D4AF37] shrink-0 group-hover:bg-[#D4AF37] group-hover:text-[#061A14] transition-colors">
                                {surah.nomor}
                              </div>
                              <div>
                                <h3 className="text-base font-bold text-[#F7F4EB] group-hover:text-[#D4AF37] transition-colors">
                                  {surah.namaLatin}
                                </h3>
                                <div className="text-xs text-[#B7C4BC] mt-0.5">
                                  <span>{surah.arti}</span>
                                </div>
                              </div>
                            </div>

                            <span className="font-arabic text-2xl text-[#D4AF37] shrink-0">
                              {surah.nama}
                            </span>
                          </div>

                          <div className="mt-4 pt-3 border-t border-[#1B4A39]/80 flex items-center justify-between text-xs text-[#B7C4BC]">
                            <div>
                              <span>{surah.tempatTurun}</span>
                              <span aria-hidden="true"> · </span>
                              <span className="font-mono-tabular">{surah.jumlahAyat} Ayat</span>
                            </div>

                            <RippleButton
                              type="button"
                              rippleColor={isThisSurahPlaying ? 'rgba(6, 26, 20, 0.25)' : 'rgba(212, 175, 55, 0.35)'}
                              onClick={e => handlePlayFullSurah(surah, e)}
                              className={`min-h-[36px] px-3 py-1 rounded-xl font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                isThisSurahPlaying
                                  ? 'bg-[#D4AF37] text-[#061A14]'
                                  : 'bg-[#10362A] text-[#D4AF37] hover:bg-[#164636]'
                              }`}
                              title={`Putar Murottal ${surah.namaLatin}`}
                            >
                              {isThisSurahPlaying ? (
                                <>
                                  <Pause className="w-3.5 h-3.5 fill-current" />
                                  <span>Jeda</span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-3.5 h-3.5 fill-current" />
                                  <span>Murottal</span>
                                </>
                              )}
                            </RippleButton>
                          </div>
                        </RippleCard>
                      );
                    })}
                  </div>

                  {/* Navigasi Paginasi Daftar Surah */}
                  {totalPages > 1 && (
                    <nav
                      aria-label="Navigasi halaman daftar surah"
                      className="pt-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => handlePageChange(safeCurrentPage - 1)}
                        disabled={safeCurrentPage <= 1}
                        className="order-2 sm:order-1 min-h-[44px] px-3.5 py-2 rounded-2xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37] disabled:opacity-40 disabled:hover:border-[#1B4A39] disabled:cursor-not-allowed text-xs font-semibold text-[#F7F4EB] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <ChevronLeft className="w-4 h-4 text-[#D4AF37]" />
                        <span>Sebelumnya</span>
                      </button>

                      <div className="order-1 sm:order-2 w-full sm:w-auto flex items-center justify-center gap-1 flex-wrap">
                        {paginationItems.map(item => {
                          if (item === 'ellipsis-left' || item === 'ellipsis-right') {
                            return (
                              <span
                                key={item}
                                aria-hidden="true"
                                className="px-1.5 text-xs text-[#B7C4BC] font-mono-tabular select-none"
                              >
                                &hellip;
                              </span>
                            );
                          }
                          const isCurrent = item === safeCurrentPage;
                          return (
                            <button
                              key={item}
                              type="button"
                              onClick={() => handlePageChange(item)}
                              aria-current={isCurrent ? 'page' : undefined}
                              aria-label={`Halaman ${item}`}
                              className={`min-h-[44px] min-w-[40px] px-2.5 py-2 rounded-xl text-xs font-mono-tabular font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                                isCurrent
                                  ? 'bg-[#D4AF37] text-[#061A14] border-[#D4AF37] shadow-sm'
                                  : 'bg-[#0B2920] text-[#EAE3D2] border-[#1B4A39] hover:border-[#D4AF37]/60 hover:text-[#D4AF37]'
                              }`}
                            >
                              {item}
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => handlePageChange(safeCurrentPage + 1)}
                        disabled={safeCurrentPage >= totalPages}
                        className="order-3 min-h-[44px] px-3.5 py-2 rounded-2xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37] disabled:opacity-40 disabled:hover:border-[#1B4A39] disabled:cursor-not-allowed text-xs font-semibold text-[#F7F4EB] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <span>Berikutnya</span>
                        <ChevronRight className="w-4 h-4 text-[#D4AF37]" />
                      </button>
                    </nav>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
};
