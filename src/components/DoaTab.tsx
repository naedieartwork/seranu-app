import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { SLIDE_UP_BACKDROP_PROPS, SLIDE_UP_PANEL_PROPS } from './SlideUpModal';
import {
  Search,
  BookOpen,
  Copy,
  Check,
  Bookmark,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
  X
} from 'lucide-react';
import { DoaHarianCategory, DoaHarianItem } from '../types/islamic';
import { DOA_HARIAN_CATEGORIES, DOA_HARIAN_LIST } from '../data/doaHarianData';
import { VoiceSearchBar } from './VoiceSearchBar';
import { normalizeSearchText } from '../utils/searchNormalize';
import { RippleButton } from './RippleButton';
import {
  MajelisPartnerSlot,
  useActiveMajelisPartners
} from './MajelisPartnerSlot';
import { InFeedPartnerBanner } from './InFeedPartnerBanner';
import {
  fetchPublishedArticles,
  fetchUserBookmarks,
  filterPartnersForPlacement,
  removeUserBookmark,
  saveUserBookmark
} from '../services/supabaseData';

const SAVED_DOA_STORAGE_KEY = 'seranu_saved_doa_ids';

const DOA_PAGE_SIZE_OPTIONS = [5, 10, 20] as const;
type DoaPageSize = (typeof DOA_PAGE_SIZE_OPTIONS)[number];

interface DoaTabProps {
  userId?: string;
  isGuest?: boolean;
  onRequireAuth?: () => void;
  articlesSyncVersion?: number;
  majelisSyncVersion?: number;
}

export const DoaTab: React.FC<DoaTabProps> = ({
  userId,
  isGuest = false,
  onRequireAuth,
  articlesSyncVersion = 0,
  majelisSyncVersion = 0
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [doaCategory, setDoaCategory] = useState<DoaHarianCategory>('Semua');
  const [doaSearchQuery, setDoaSearchQuery] = useState<string>('');
  const [onlySavedDoa, setOnlySavedDoa] = useState<boolean>(false);
  const [itemsPerPage, setItemsPerPage] = useState<DoaPageSize>(5);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const doaListTopRef = useRef<HTMLDivElement | null>(null);
  const [doaList, setDoaList] = useState<DoaHarianItem[]>(DOA_HARIAN_LIST);
  const [isLoadingCloudDoa, setIsLoadingCloudDoa] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [savedDoaIds, setSavedDoaIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_DOA_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [copiedDoaId, setCopiedDoaId] = useState<string | null>(null);
  const [focusedDoa, setFocusedDoa] = useState<DoaHarianItem | null>(null);

  const effectiveSavedDoaIds = isGuest ? [] : savedDoaIds;

  // Mitra Resmi aktif untuk sisipan periodik setiap 2 kartu doa (placement_pages: 'doa', display_model: 'baris')
  const activePartners = useActiveMajelisPartners(majelisSyncVersion);
  const doaBarisPartners = useMemo(
    () => filterPartnersForPlacement(activePartners, 'doa', 'baris'),
    [activePartners]
  );

  // Load published Doa entries from Supabase articles table (is_published = true)
  useEffect(() => {
    let active = true;
    const isSilentRefresh = articlesSyncVersion > 0;
    if (!isSilentRefresh) {
      setIsLoadingCloudDoa(true);
    }
    void fetchPublishedArticles()
      .then(({ doaItems, error }) => {
        if (!active || error) return;
        if (doaItems.length > 0) {
          const seen = new Set(doaItems.map(d => d.id));
          const merged = [...doaItems, ...DOA_HARIAN_LIST.filter(d => !seen.has(d.id))];
          setDoaList(merged);
          setFocusedDoa(prev => (prev ? merged.find(item => item.id === prev.id) || prev : prev));
        } else {
          setDoaList(DOA_HARIAN_LIST);
        }
      })
      .finally(() => {
        if (active && !isSilentRefresh) setIsLoadingCloudDoa(false);
      });
    return () => {
      active = false;
    };
  }, [articlesSyncVersion]);

  // Load Doa bookmarks from Supabase quran_bookmarks (content_type = 'doa')
  useEffect(() => {
    if (isGuest || !userId) return;
    let active = true;
    void fetchUserBookmarks(userId, 'doa').then(({ rows, error }) => {
      if (!active) return;
      if (error) {
        setSyncError(error);
        return;
      }
      const remoteIds = rows
        .map(r => {
          if (r.item_id) return String(r.item_id);
          if (r.reference_id) return String(r.reference_id);
          if (r.notes) {
            try {
              const parsed = JSON.parse(r.notes) as { itemId?: string };
              if (parsed.itemId) return String(parsed.itemId);
            } catch {
              // ignore
            }
          }
          return '';
        })
        .filter(Boolean);
      if (remoteIds.length > 0) {
        setSavedDoaIds(Array.from(new Set(remoteIds)));
      }
    });
    return () => {
      active = false;
    };
  }, [userId, isGuest]);

  useEffect(() => {
    if (isGuest) return;
    try {
      localStorage.setItem(SAVED_DOA_STORAGE_KEY, JSON.stringify(savedDoaIds));
    } catch {
      // Ignore storage errors
    }
  }, [savedDoaIds, isGuest]);

  const toggleSaveDoa = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (isGuest) {
      onRequireAuth?.();
      return;
    }
    const alreadySaved = savedDoaIds.includes(id);
    const targetDoa = doaList.find(d => d.id === id);

    setSavedDoaIds(prev =>
      alreadySaved ? prev.filter(item => item !== id) : [...prev, id]
    );

    if (userId) {
      setSyncError(null);
      const op = alreadySaved
        ? removeUserBookmark({ userId, contentType: 'doa', itemId: id })
        : saveUserBookmark({
            userId,
            contentType: 'doa',
            itemId: id,
            title: targetDoa?.title || id,
            isLastRead: false
          });
      void op.then(res => {
        if (!res.ok && res.error) {
          setSyncError(res.error);
        }
      });
    }
  };

  const handleCopyDoa = async (doa: DoaHarianItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const formatted = `${doa.title}\n\n${doa.arabic}\n\n${doa.latin}\n\nArtinya: "${doa.translation}"\n(${doa.source})`;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedDoaId(doa.id);
      setTimeout(() => {
        setCopiedDoaId(prev => (prev === doa.id ? null : prev));
      }, 2000);
    } catch {
      setCopiedDoaId(null);
    }
  };

  const normalizedDoaQuery = normalizeSearchText(doaSearchQuery);
  const filteredDoaList = doaList.filter(doa => {
    if (onlySavedDoa && !effectiveSavedDoaIds.includes(doa.id)) return false;
    const matchesCat = doaCategory === 'Semua' || doa.category === doaCategory;
    if (!normalizedDoaQuery) return matchesCat;

    const inTitle = normalizeSearchText(doa.title).includes(normalizedDoaQuery);
    const inCategory = normalizeSearchText(doa.category).includes(normalizedDoaQuery);
    const inLatin = normalizeSearchText(doa.latin).includes(normalizedDoaQuery);
    const inTranslation = normalizeSearchText(doa.translation).includes(normalizedDoaQuery);
    const inAdab = normalizeSearchText(doa.adabNote).includes(normalizedDoaQuery);

    return matchesCat && (inTitle || inCategory || inLatin || inTranslation || inAdab);
  });

  // Reset otomatis ke halaman 1 setiap kali filter, pencarian, atau jumlah tampil berubah
  useEffect(() => {
    setCurrentPage(1);
  }, [itemsPerPage, doaCategory, doaSearchQuery, onlySavedDoa]);

  const totalDoaItems = filteredDoaList.length;
  const totalDoaPages = Math.max(1, Math.ceil(totalDoaItems / itemsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalDoaPages);
  const startIndex = (safeCurrentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalDoaItems);
  const paginatedDoaList = filteredDoaList.slice(startIndex, endIndex);

  const handleDoaPageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(nextPage, totalDoaPages));
    if (clamped === safeCurrentPage) return;
    setCurrentPage(clamped);
    window.requestAnimationFrame(() => {
      doaListTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  return (
    <div className="space-y-4 pb-16 sm:pb-12">
      {/* Slot Banner Mitra Dinamis dari Supabase majelis_partners (page: doa) */}
      <MajelisPartnerSlot
        page="doa"
        model="auto"
        preferredModel="tunggal"
        majelisSyncVersion={majelisSyncVersion}
        frameless
      />

      {/* Unboxed Native Mobile Header: Title + Top-Right Hafalan Badge Pill & Concise 2-Line Description */}
      <header className="px-1 pt-1 space-y-1.5">
        <div className="flex items-center gap-2 text-[11px] font-semibold text-[#D4AF37] tracking-wide uppercase">
          <span>Pustaka Amaliyah Harian · {doaList.length} Doa Mustajab</span>
          {isLoadingCloudDoa && <Loader2 className="w-3 h-3 animate-spin" />}
        </div>
        {syncError && (
          <div className="rounded-xl bg-rose-950/50 border border-rose-500/40 px-3 py-1.5 text-[11px] text-rose-100 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span>{syncError}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl sm:text-2xl font-bold text-[#F7F4EB] leading-tight">
            Modul Doa-Doa Harian
          </h1>

          <RippleButton
            type="button"
            rippleColor={onlySavedDoa ? 'rgba(6, 26, 20, 0.25)' : 'rgba(212, 175, 55, 0.35)'}
            onClick={() => {
              if (isGuest) {
                onRequireAuth?.();
                return;
              }
              setOnlySavedDoa(prev => !prev);
            }}
            aria-pressed={onlySavedDoa}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold border flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-sm ${
              onlySavedDoa
                ? 'bg-[#D4AF37] text-[#061A14] border-[#D4AF37]'
                : 'bg-[#0B2920] text-[#D4AF37] border-[#D4AF37]/45 hover:border-[#D4AF37]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5 fill-current" />
            <span>Hafalan ({effectiveSavedDoaIds.length})</span>
          </RippleButton>
        </div>

        <p className="text-xs sm:text-sm text-[#B7C4BC] leading-relaxed line-clamp-2 max-w-2xl">
          Kumpulan doa harian mustajab lengkap dengan teks Arab, Latin, terjemahan, dan adab mengamalkannya.
        </p>
      </header>

      {/* Search Bar & Single-Line Horizontal Scroll Popular Searches */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-[#B7C4BC] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={doaSearchQuery}
            onChange={e => setDoaSearchQuery(e.target.value)}
            placeholder="Cari doa harian..."
            className="w-full min-h-[48px] pl-11 pr-20 py-3 rounded-2xl bg-[#0B2920] border border-[#1B4A39] focus:border-[#D4AF37] text-sm text-[#F7F4EB] placeholder-[#B7C4BC]/70 outline-none transition-colors shadow-md"
          />
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {doaSearchQuery && (
              <button
                type="button"
                onClick={() => setDoaSearchQuery('')}
                aria-label="Bersihkan pencarian doa"
                className="w-7 h-7 rounded-lg text-[#B7C4BC] hover:text-[#F7F4EB] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <VoiceSearchBar
              value={doaSearchQuery}
              onChange={setDoaSearchQuery}
              placeholder="Cari doa harian..."
              ariaLabel="Cari doa harian melalui suara"
            />
          </div>
        </div>

        {/* Single-Line Horizontal Scroll for Popular Searches */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide [scrollbar-width:none] [&::-webkit-scrollbar]:hidden py-0.5">
          <span className="text-[11px] font-medium text-[#B7C4BC] whitespace-nowrap shrink-0 pl-0.5">
            Populer:
          </span>
          {[
            { label: 'Doa Sebelum Makan', query: 'Doa Sebelum Makan' },
            { label: 'Doa Sesudah Makan', query: 'Doa Sesudah Makan' },
            { label: 'Doa Sebelum Tidur', query: 'Doa Sebelum Tidur' },
            { label: 'Doa Bangun Tidur', query: 'Doa Bangun Tidur' },
            { label: 'Doa Masuk Masjid', query: 'Doa Masuk Masjid' },
            { label: 'Doa Keluar Rumah', query: 'Doa Keluar Rumah' }
          ].map(quick => {
            const isSelectedQuick =
              doaSearchQuery.toLowerCase() === quick.query.toLowerCase();
            return (
              <RippleButton
                key={quick.label}
                type="button"
                onClick={() => {
                  setDoaCategory('Semua');
                  setDoaSearchQuery(isSelectedQuick ? '' : quick.query);
                }}
                className={`min-h-[30px] px-2.5 py-1 rounded-xl text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isSelectedQuick
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37]'
                    : 'bg-[#0B2920]/90 border-[#1B4A39] text-[#EAE3D2] hover:border-[#D4AF37]/60'
                }`}
              >
                {quick.label}
              </RippleButton>
            );
          })}
        </div>
      </div>

      {/* Full-Width Single-Line Horizontal Scroll Category Filter Bar */}
      <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pt-0.5 pb-1">
        {DOA_HARIAN_CATEGORIES.map(cat => {
          const isActive = doaCategory === cat && !onlySavedDoa;
          return (
            <RippleButton
              key={cat}
              type="button"
              rippleColor={isActive ? 'rgba(6, 26, 20, 0.25)' : 'rgba(212, 175, 55, 0.35)'}
              onClick={() => {
                setOnlySavedDoa(false);
                setDoaCategory(cat);
              }}
              className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[#D4AF37] text-[#061A14] shadow-sm'
                  : 'bg-[#0B2920] text-[#EAE3D2] border border-[#1B4A39] hover:border-[#D4AF37]/50'
              }`}
            >
              {cat}
            </RippleButton>
          );
        })}
      </div>

      {/* DOA-DOA HARIAN LIST */}
      <div ref={doaListTopRef} className="scroll-mt-24">
        {filteredDoaList.length === 0 ? (
          <div className="rounded-3xl bg-[#0B2920] border border-[#1B4A39] p-10 text-center">
            <BookOpen className="w-10 h-10 text-[#D4AF37] mx-auto mb-3 opacity-80" />
            <h3 className="text-base font-semibold text-[#F7F4EB]">
              Doa Harian Tidak Ditemukan
            </h3>
            <p className="text-xs text-[#B7C4BC] mt-1 max-w-md mx-auto">
              {onlySavedDoa
                ? 'Belum ada doa yang disimpan ke daftar hafalan, atau tidak cocok dengan kata kunci pencarian.'
                : 'Coba gunakan kata kunci pencarian lain (seperti "Makan", "Tidur", "Masjid") atau pilih kategori "Semua".'}
            </p>
            <button
              type="button"
              onClick={() => {
                setDoaCategory('Semua');
                setDoaSearchQuery('');
                setOnlySavedDoa(false);
              }}
              className="mt-4 min-h-[40px] px-4 py-2 rounded-xl bg-[#D4AF37] text-[#061A14] text-xs font-semibold cursor-pointer"
            >
              Tampilkan Semua Doa
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`doa-page-${safeCurrentPage}-${itemsPerPage}-${doaCategory}-${onlySavedDoa}-${doaSearchQuery}`}
                initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-1 lg:grid-cols-2 gap-5"
              >
                {paginatedDoaList.map((doa, index) => {
                const isSaved = effectiveSavedDoaIds.includes(doa.id);
                const isCopied = copiedDoaId === doa.id;
                const shouldInsertPartner =
                  doaBarisPartners.length > 0 && (index + 1) % 2 === 0;
                const slotIndex = Math.floor(index / 2);
                const partnerForSlot = shouldInsertPartner
                  ? doaBarisPartners[slotIndex % doaBarisPartners.length]
                  : null;

                return (
                  <React.Fragment key={doa.id}>
                  <article
                    className="rounded-3xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37]/50 p-6 sm:p-7 flex flex-col justify-between shadow-xl transition-all"
                  >
                    <div>
                      {/* Top Header: Clean Unboxed Metadata & Action Controls */}
                      <div className="flex items-start justify-between gap-3 mb-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#D4AF37] font-medium mb-1">
                            <span className="font-mono-tabular">
                              {String(startIndex + index + 1).padStart(2, '0')}.
                            </span>
                        <span>{doa.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#B7C4BC]">{doa.source}</span>
                      </div>
                      <h2 className="text-lg sm:text-xl font-bold text-[#F7F4EB]">
                        {doa.title}
                      </h2>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <RippleButton
                        type="button"
                        onClick={e => toggleSaveDoa(doa.id, e)}
                        title={isSaved ? 'Hapus dari Hafalan' : 'Simpan ke Hafalan'}
                        className={`min-h-[40px] min-w-[40px] p-2 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                          isSaved
                            ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37]'
                            : 'bg-[#10362A] border-[#1B4A39] text-[#B7C4BC] hover:text-[#F7F4EB]'
                        }`}
                      >
                        <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                      </RippleButton>

                      <RippleButton
                        type="button"
                        onClick={() => setFocusedDoa(doa)}
                        title="Buka Tampilan Fokus Besar"
                        className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37] text-[#D4AF37] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Maximize2 className="w-4 h-4" />
                      </RippleButton>
                    </div>
                  </div>

                  {/* Large Arabic Box */}
                  <div className="rounded-2xl bg-[#10362A] border border-[#D4AF37]/25 p-5 mb-4">
                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-arabic text-2xl sm:text-3xl text-[#F7F4EB] text-right leading-[2.25] select-text"
                    >
                      {doa.arabic}
                    </p>
                  </div>

                  {/* Latin Transliteration */}
                  <p className="text-sm text-[#D4AF37] italic leading-relaxed mb-2.5">
                    {doa.latin}
                  </p>

                  {/* Indonesian Translation */}
                  <p className="text-sm text-[#EAE3D2] leading-relaxed mb-4">
                    Artinya: &ldquo;{doa.translation}&rdquo;
                  </p>
                </div>

                {/* Footer: Adab Note & Copy Button */}
                <div className="pt-4 border-t border-[#1B4A39] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-[#B7C4BC] leading-relaxed flex-1">
                    <strong className="text-[#EAE3D2]">Adab:</strong> {doa.adabNote}
                  </p>

                  <RippleButton
                    type="button"
                    onClick={e => handleCopyDoa(doa, e)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#10362A] border border-[#D4AF37]/30 hover:border-[#D4AF37] text-xs font-semibold text-[#D4AF37] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-end sm:self-center"
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin Doa</span>
                      </>
                    )}
                  </RippleButton>
                </div>
              </article>

              {partnerForSlot && (
                <InFeedPartnerBanner
                  partner={partnerForSlot}
                  className="lg:col-span-2"
                />
              )}
              </React.Fragment>
            );
          })}
              </motion.div>
            </AnimatePresence>

            {/* Kontrol Paginasi & Opsi Tampil di Bagian Bawah Daftar Doa */}
            {totalDoaItems > 5 && (
              <nav
                aria-label="Navigasi halaman daftar doa"
                className="pt-2 pb-3 space-y-3"
              >
                {/* Baris Atas: Info Ringkas (Kiri) + Pilihan Jumlah Tampil 5 / 10 / 20 (Kanan) */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-[#B7C4BC] font-medium">
                    Menampilkan{' '}
                    <span className="text-[#F7F4EB] font-semibold">
                      {startIndex + 1}–{endIndex}
                    </span>{' '}
                    dari <span className="text-[#D4AF37] font-semibold">{totalDoaItems}</span> doa
                  </p>

                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-medium text-[#B7C4BC] mr-0.5">
                      Tampil:
                    </span>
                    {DOA_PAGE_SIZE_OPTIONS.map(option => {
                      const isSizeActive = itemsPerPage === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setItemsPerPage(option)}
                          aria-pressed={isSizeActive}
                          aria-label={`Tampilkan ${option} doa per halaman`}
                          className={`min-w-[34px] h-8 px-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                            isSizeActive
                              ? 'bg-gradient-to-br from-[#DFBE58] via-[#D4AF37] to-[#B89225] text-[#061A14] border-[#F5E1A4]/60 shadow-sm'
                              : 'bg-[#10362A]/75 text-[#EAE3D2] border-[#1B4A39] hover:border-[#D4AF37]/50 hover:text-[#FFE57F]'
                          }`}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Baris Bawah: Tombol Navigasi Halaman (Disembunyikan jika hanya 1 halaman) */}
                {totalDoaPages > 1 && (
                  <div className="flex items-center justify-center sm:justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDoaPageChange(safeCurrentPage - 1)}
                      disabled={safeCurrentPage === 1}
                      aria-label="Halaman sebelumnya"
                      className="w-9 h-9 rounded-xl border border-[#1B4A39] bg-[#10362A]/80 text-[#EAE3D2] hover:border-[#D4AF37]/50 hover:text-[#FFE57F] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    {Array.from({ length: totalDoaPages }, (_, idx) => idx + 1).map(page => {
                      const isPageActive = page === safeCurrentPage;
                      return (
                        <button
                          key={page}
                          type="button"
                          onClick={() => handleDoaPageChange(page)}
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
                      onClick={() => handleDoaPageChange(safeCurrentPage + 1)}
                      disabled={safeCurrentPage === totalDoaPages}
                      aria-label="Halaman berikutnya"
                      className="w-9 h-9 rounded-xl border border-[#1B4A39] bg-[#10362A]/80 text-[#EAE3D2] hover:border-[#D4AF37]/50 hover:text-[#FFE57F] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </nav>
            )}
          </div>
        )}
      </div>

      {/* FOCUSED DOA MODAL (Native Bottom Sheet with Slide-Up Transition via Portal z-[100]) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {focusedDoa && (
              <motion.div
                key={`doa-backdrop-${focusedDoa.id}`}
                {...SLIDE_UP_BACKDROP_PROPS}
                className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden"
                onClick={() => setFocusedDoa(null)}
              >
                <motion.div
                  key={`doa-panel-${focusedDoa.id}`}
                  {...SLIDE_UP_PANEL_PROPS}
                  role="dialog"
                  aria-modal="true"
                  aria-label={focusedDoa.title}
                  className="will-change-transform w-full max-w-2xl rounded-t-3xl sm:rounded-3xl bg-[#0B2920] border-t sm:border border-[#D4AF37]/45 px-6 sm:px-8 pt-3 pb-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto"
                  onClick={e => e.stopPropagation()}
                >
                  <div className="w-11 h-1.5 bg-[#1B4A39] rounded-full mx-auto mb-2" />

              <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#1B4A39]">
                <div>
                  <div className="text-xs font-medium text-[#D4AF37] mb-1">
                    {focusedDoa.category} · {focusedDoa.source}
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-[#F7F4EB]">
                    {focusedDoa.title}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => setFocusedDoa(null)}
                  aria-label="Tutup Doa"
                  className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37] text-[#EAE3D2] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

            <div className="rounded-2xl bg-[#10362A] border border-[#D4AF37]/35 p-6 sm:p-8">
              <p
                dir="rtl"
                lang="ar"
                className="font-arabic text-3xl sm:text-4xl text-[#F7F4EB] text-right leading-[2.3]"
              >
                {focusedDoa.arabic}
              </p>
            </div>

            <div className="space-y-3">
              <p className="text-base text-[#D4AF37] italic leading-relaxed">
                {focusedDoa.latin}
              </p>
              <p className="text-sm sm:text-base text-[#EAE3D2] leading-relaxed">
                Artinya: &ldquo;{focusedDoa.translation}&rdquo;
              </p>
            </div>

            <div className="rounded-2xl bg-[#061A14]/70 border border-[#1B4A39] p-4 text-xs text-[#B7C4BC] leading-relaxed">
              <strong className="text-[#D4AF37]">Adab Mengamalkan:</strong> {focusedDoa.adabNote}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => toggleSaveDoa(focusedDoa.id)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#10362A] border border-[#D4AF37]/35 text-xs font-semibold text-[#D4AF37] flex items-center gap-2 cursor-pointer"
              >
                <Bookmark
                  className={`w-4 h-4 ${
                    effectiveSavedDoaIds.includes(focusedDoa.id) ? 'fill-current' : ''
                  }`}
                />
                <span>
                  {effectiveSavedDoaIds.includes(focusedDoa.id)
                    ? 'Tersimpan di Hafalan'
                    : 'Simpan ke Hafalan'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleCopyDoa(focusedDoa)}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#D4AF37] text-[#061A14] text-xs font-semibold flex items-center gap-2 hover:bg-[#E5C76B] cursor-pointer"
              >
                {copiedDoaId === focusedDoa.id ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Berhasil Disalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Salin Teks Doa</span>
                  </>
                )}
              </button>
            </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
};
