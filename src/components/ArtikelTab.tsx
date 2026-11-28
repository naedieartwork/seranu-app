import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  BookOpen,
  ArrowLeft,
  Clock,
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  AlertCircle,
  X
} from 'lucide-react';
import { PanduanArticle, PanduanCategory } from '../types/islamic';
import { PANDUAN_CATEGORIES } from '../data/panduanData';
import { ArticleThumbnail } from './ArticleThumbnail';
import { VoiceSearchBar } from './VoiceSearchBar';
import { RippleButton, RippleCard } from './RippleButton';
import { MajelisPartnerSlot, useActiveMajelisPartners } from './MajelisPartnerSlot';
import { InFeedPartnerBanner } from './InFeedPartnerBanner';
import {
  fetchPublishedArticles,
  fetchUserBookmarks,
  filterPartnersForPlacement,
  invalidateMajelisPartnersCache,
  removeUserBookmark,
  saveUserBookmark
} from '../services/supabaseData';

interface ArtikelTabProps {
  initialArticleId?: string | null;
  onClearInitialArticle?: () => void;
  userId?: string;
  isGuest?: boolean;
  onRequireAuth?: () => void;
  articlesSyncVersion?: number;
  majelisSyncVersion?: number;
}

const ARTICLE_PAGE_SIZE_OPTIONS = [3, 5, 8] as const;
type ArticlePageSize = (typeof ARTICLE_PAGE_SIZE_OPTIONS)[number];

export const ArtikelTab: React.FC<ArtikelTabProps> = ({
  initialArticleId = null,
  onClearInitialArticle,
  userId,
  isGuest = false,
  onRequireAuth,
  articlesSyncVersion = 0,
  majelisSyncVersion = 0
}) => {
  const [selectedCategory, setSelectedCategory] = useState<PanduanCategory>('Semua');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [onlySaved, setOnlySaved] = useState<boolean>(false);
  const [itemsPerPage, setItemsPerPage] = useState<ArticlePageSize>(3);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const articleListTopRef = useRef<HTMLDivElement | null>(null);
  const [articles, setArticles] = useState<PanduanArticle[]>([]);
  const [isLoadingArticles, setIsLoadingArticles] = useState<boolean>(true);
  const [articlesError, setArticlesError] = useState<string | null>(null);
  const [savedArticleIds, setSavedArticleIds] = useState<string[]>([]);
  const [bookmarkError, setBookmarkError] = useState<string | null>(null);
  const [activeArticle, setActiveArticle] = useState<PanduanArticle | null>(null);

  // Mitra Resmi aktif model 'baris' untuk sisipan periodik setiap 2 kartu artikel & tengah detail artikel
  const activePartners = useActiveMajelisPartners(majelisSyncVersion);
  const artikelBarisPartners = useMemo(
    () => filterPartnersForPlacement(activePartners, 'artikel', 'baris'),
    [activePartners]
  );
  const artikelDetailBarisPartners = useMemo(() => {
    const specificDetail = filterPartnersForPlacement(activePartners, 'artikel_detail', 'baris');
    return specificDetail.length > 0 ? specificDetail : artikelBarisPartners;
  }, [activePartners, artikelBarisPartners]);

  const loadArticlesFromSupabase = useCallback(async (silent = false) => {
    if (!silent) {
      setIsLoadingArticles(true);
      setArticlesError(null);
    }
    const { articles: remoteArticles, error } = await fetchPublishedArticles();
    if (error) {
      if (!silent) {
        setArticlesError(error);
        setArticles([]);
      }
    } else {
      setArticles(remoteArticles);
      setActiveArticle(prev => {
        if (!prev) return prev;
        return remoteArticles.find(item => item.id === prev.id) || prev;
      });
    }
    if (!silent) {
      setIsLoadingArticles(false);
    }
  }, []);

  useEffect(() => {
    void loadArticlesFromSupabase(false);
  }, [loadArticlesFromSupabase]);

  useEffect(() => {
    if (articlesSyncVersion > 0) {
      void loadArticlesFromSupabase(true);
    }
  }, [articlesSyncVersion, loadArticlesFromSupabase]);

  // Load saved article bookmarks from Supabase quran_bookmarks (content_type = 'artikel')
  useEffect(() => {
    if (isGuest || !userId) {
      setSavedArticleIds([]);
      return;
    }
    let active = true;
    void fetchUserBookmarks(userId, 'artikel').then(({ rows }) => {
      if (!active) return;
      const ids = rows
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
      setSavedArticleIds(Array.from(new Set(ids)));
    });
    return () => {
      active = false;
    };
  }, [userId, isGuest]);

  const effectiveSavedArticleIds = isGuest ? [] : savedArticleIds;

  const handleToggleArticleBookmark = async (
    article: PanduanArticle,
    e?: React.MouseEvent
  ) => {
    if (e) e.stopPropagation();
    if (isGuest || !userId) {
      onRequireAuth?.();
      return;
    }

    setBookmarkError(null);
    const alreadySaved = savedArticleIds.includes(article.id);

    setSavedArticleIds(prev =>
      alreadySaved ? prev.filter(id => id !== article.id) : [article.id, ...prev]
    );

    const res = alreadySaved
      ? await removeUserBookmark({
          userId,
          contentType: 'artikel',
          itemId: article.id
        })
      : await saveUserBookmark({
          userId,
          contentType: 'artikel',
          itemId: article.id,
          title: article.title,
          isLastRead: false,
          metadata: { category: article.category }
        });

    if (!res.ok && res.error) {
      setBookmarkError(res.error);
    }
  };

  useEffect(() => {
    if (initialArticleId && !isLoadingArticles) {
      const found = articles.find(a => a.id === initialArticleId);
      if (found) {
        setActiveArticle(found);
      }
      onClearInitialArticle?.();
    }
  }, [initialArticleId, isLoadingArticles, onClearInitialArticle, articles]);

  const filteredArticles = articles.filter(article => {
    if (onlySaved && !effectiveSavedArticleIds.includes(article.id)) return false;
    const matchesCat = selectedCategory === 'Semua' || article.category === selectedCategory;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return matchesCat;

    const inTitle = article.title.toLowerCase().includes(q);
    const inSubtitle = article.subtitle.toLowerCase().includes(q);
    const inKitab = article.kitabReference.toLowerCase().includes(q);
    const inSections = article.sections.some(
      s =>
        s.heading.toLowerCase().includes(q) ||
        s.body.toLowerCase().includes(q) ||
        (s.translation && s.translation.toLowerCase().includes(q))
    );

    return matchesCat && (inTitle || inSubtitle || inKitab || inSections);
  });

  // Reset otomatis ke halaman 1 setiap kali opsi jumlah tampil, kategori, atau pencarian berubah
  useEffect(() => {
    setCurrentPage(1);
  }, [itemsPerPage, selectedCategory, searchQuery]);

  const totalArticles = filteredArticles.length;
  const totalArticlePages = Math.max(1, Math.ceil(totalArticles / itemsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalArticlePages);
  const startIndex = (safeCurrentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalArticles);
  const paginatedArticles = filteredArticles.slice(startIndex, endIndex);

  const handleArticlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(nextPage, totalArticlePages));
    if (clamped === safeCurrentPage) return;
    setCurrentPage(clamped);
    window.requestAnimationFrame(() => {
      articleListTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  // FULL ARTICLE READING VIEW
  if (activeArticle) {
    const articleIndex = articles.findIndex(a => a.id === activeArticle.id);
    const articleBaseSeed = Math.max(0, articleIndex);
    const midSectionIndex = Math.max(
      0,
      Math.floor((activeArticle.sections.length - 1) / 2)
    );
    const midDetailPartner =
      artikelDetailBarisPartners.length > 0
        ? artikelDetailBarisPartners[articleBaseSeed % artikelDetailBarisPartners.length]
        : null;
    const isCurrentBookmarked = effectiveSavedArticleIds.includes(activeArticle.id);

    return (
      <div className="space-y-6 pb-16 sm:pb-12 max-w-4xl mx-auto">
        <div className="px-4 sm:px-5 flex items-center justify-between gap-3">
          <RippleButton
            type="button"
            onClick={() => setActiveArticle(null)}
            className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37] text-sm font-medium text-[#F7F4EB] flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#D4AF37]" />
            <span>Kembali</span>
          </RippleButton>

          <button
            type="button"
            onClick={e => void handleToggleArticleBookmark(activeArticle, e)}
            className={`min-h-[42px] px-3.5 py-2 rounded-2xl text-xs font-semibold border flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
              isCurrentBookmarked
                ? 'bg-[#D4AF37] text-[#061A14] border-[#D4AF37]'
                : 'bg-[#0B2920] text-[#D4AF37] border-[#D4AF37]/40 hover:border-[#D4AF37]'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isCurrentBookmarked ? 'fill-current' : ''}`} />
            <span>{isCurrentBookmarked ? 'Tersimpan' : 'Simpan Artikel'}</span>
          </button>
        </div>

        {/* Borderless Full-Bleed Editorial Article Content */}
        <article className="px-4 sm:px-5 py-1 space-y-8">
          <header className="pb-6 border-b border-[#1B4A39]">
            <ArticleThumbnail
              coverUrl={activeArticle.cover_url}
              title={activeArticle.title}
              category={activeArticle.category}
              className="w-full aspect-[16/9] max-h-72 mb-5"
            />
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#D4AF37] font-medium mb-2.5">
              <span>{activeArticle.category}</span>
              <span aria-hidden="true">·</span>
              <span>{activeArticle.kitabReference}</span>
              <span aria-hidden="true">·</span>
              <span>{activeArticle.readTime}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-[#F7F4EB] leading-snug">
              {activeArticle.title}
            </h1>
            <p className="text-sm sm:text-base text-[#B7C4BC] mt-2.5 leading-relaxed">
              {activeArticle.subtitle}
            </p>
          </header>

          {/* Article Sections with 1 Mid-Content InFeedPartnerBanner */}
          <div className="space-y-8">
            {activeArticle.sections.map((sec, idx) => {
              const showMidPartner = midDetailPartner !== null && idx === midSectionIndex;

              return (
                <React.Fragment key={idx}>
                  <section className="space-y-4">
                    <h2 className="text-lg sm:text-xl font-bold text-[#D4AF37]">
                      {sec.heading}
                    </h2>
                    <p className="text-sm sm:text-base text-[#EAE3D2] leading-relaxed">
                      {sec.body}
                    </p>

                    {sec.bulletPoints && sec.bulletPoints.length > 0 && (
                      <ul className="space-y-2.5 pl-1">
                        {sec.bulletPoints.map((pt, bIdx) => (
                          <li
                            key={bIdx}
                            className="flex items-start gap-3 text-sm sm:text-base text-[#EAE3D2] leading-relaxed"
                          >
                            <span className="font-mono-tabular text-xs font-bold text-[#D4AF37] mt-1 shrink-0">
                              0{bIdx + 1}.
                            </span>
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {sec.arabic && (
                      <div className="rounded-2xl bg-[#10362A] border border-[#D4AF37]/30 p-5 sm:p-6 space-y-3.5 my-3">
                        <p
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-2xl sm:text-3xl text-[#F7F4EB] text-right leading-[2.2] whitespace-pre-line"
                        >
                          {sec.arabic}
                        </p>
                        {sec.latin && (
                          <p className="text-sm text-[#D4AF37] italic leading-relaxed">
                            {sec.latin}
                          </p>
                        )}
                        {sec.translation && (
                          <p className="text-sm text-[#EAE3D2] leading-relaxed pt-2 border-t border-[#1B4A39]">
                            Artinya: &ldquo;{sec.translation}&rdquo;
                          </p>
                        )}
                      </div>
                    )}
                  </section>

                  {showMidPartner && midDetailPartner && (
                    <InFeedPartnerBanner partner={midDetailPartner} className="my-6" />
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {/* Footer Reference */}
          <footer className="pt-6 border-t border-[#1B4A39] flex flex-wrap items-center justify-between gap-4 text-xs text-[#B7C4BC]">
            <div className="flex items-center gap-2">
              <BookmarkCheck className="w-4 h-4 text-[#D4AF37]" />
              <span>
                {activeArticle.category} · {activeArticle.kitabReference}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveArticle(null)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#10362A] text-[#D4AF37] font-semibold hover:bg-[#164636] transition-colors cursor-pointer"
            >
              Selesai Membaca
            </button>
          </footer>
        </article>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16 sm:pb-12">
      {/* Slot Banner Mitra Dinamis dari Supabase majelis_partners (page: artikel) */}
      <MajelisPartnerSlot
        page="artikel"
        model="auto"
        preferredModel="tunggal"
        majelisSyncVersion={majelisSyncVersion}
        frameless
      />

      {/* Header & Filter Menyatu Langsung dengan Kanvas Utama */}
      <header className="space-y-4">
        <div className="space-y-2">
          {/* Baris paling atas: subjudul emas kiri sejajar tombol bookmark & refresh kanan */}
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-medium text-[#D4AF37] min-w-0 truncate">
              Serambi Nusantara · {articles.length} Bacaan Terpublikasi
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (isGuest) {
                    onRequireAuth?.();
                    return;
                  }
                  setOnlySaved(prev => !prev);
                }}
                className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-all cursor-pointer ${
                  onlySaved
                    ? 'bg-[#D4AF37] text-[#061A14] border-[#D4AF37]'
                    : 'bg-emerald-950/70 text-[#D4AF37] border-emerald-800/50 hover:border-[#D4AF37]'
                }`}
                title="Artikel Tersimpan"
              >
                <Bookmark className={`w-3.5 h-3.5 shrink-0 ${onlySaved ? 'fill-current' : ''}`} />
                <span className="hidden sm:inline">Tersimpan</span>
                <span>({effectiveSavedArticleIds.length})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  invalidateMajelisPartnersCache();
                  void loadArticlesFromSupabase();
                }}
                disabled={isLoadingArticles}
                className="min-h-[38px] min-w-[38px] p-2 rounded-xl bg-emerald-950/70 border border-emerald-800/50 hover:border-[#D4AF37] text-[#D4AF37] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                title="Muat Ulang Daftar Artikel"
                aria-label="Muat Ulang Daftar Artikel"
              >
                <RefreshCw className={`w-4 h-4 ${isLoadingArticles ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Judul & Deskripsi 1 Kolom Penuh */}
          <div className="w-full space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#F7F4EB] leading-tight">
              Artikel, Doa &amp; Panduan
            </h1>
            <p className="text-xs sm:text-sm text-[#B7C4BC] leading-relaxed">
              Kumpulan artikel islami, doa harian, dan panduan ibadah dari pustaka Serambi Nusantara.
            </p>
          </div>
        </div>

        {(articlesError || bookmarkError) && (
          <div className="rounded-xl bg-amber-950/45 border border-amber-400/35 px-3.5 py-2.5 text-xs text-amber-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="truncate">{bookmarkError || articlesError}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setBookmarkError(null);
                void loadArticlesFromSupabase();
              }}
              className="text-[#D4AF37] font-semibold hover:underline shrink-0 cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* Search & Category Filters */}
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#B7C4BC] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Cari artikel fiqih (misal: Jamak Qashar, Puasa, Ta'limul Muta'allim, Tayammum)..."
              className="w-full min-h-[48px] pl-11 pr-20 py-3 rounded-2xl bg-emerald-950/70 border border-emerald-800/50 focus:border-[#D4AF37] text-sm text-[#F7F4EB] placeholder-[#B7C4BC]/60 outline-none transition-colors"
            />
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Bersihkan pencarian artikel"
                  className="w-7 h-7 rounded-lg text-[#B7C4BC] hover:text-[#F7F4EB] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <VoiceSearchBar
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Cari artikel fiqih..."
                ariaLabel="Cari artikel fiqih melalui suara"
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
            {PANDUAN_CATEGORIES.map(category => {
              const isActive = selectedCategory === category;
              return (
                <RippleButton
                  key={category}
                  type="button"
                  rippleColor={isActive ? 'rgba(6, 26, 20, 0.25)' : 'rgba(212, 175, 55, 0.35)'}
                  onClick={() => {
                    if (selectedCategory !== category) {
                      setSelectedCategory(category);
                      setOnlySaved(false);
                    }
                  }}
                  className={`min-h-[40px] px-2 sm:px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center text-center transition-all cursor-pointer whitespace-nowrap truncate border ${
                    isActive
                      ? 'bg-[#D4AF37] text-[#061A14] border-[#D4AF37] shadow-sm'
                      : 'bg-emerald-950/70 text-[#EAE3D2] border-emerald-800/50 hover:border-[#D4AF37]/50'
                  }`}
                >
                  {category}
                </RippleButton>
              );
            })}
          </div>
        </div>
      </header>

      {/* ARTIKEL FIQIH LIST OR SKELETON SCREEN */}
      <div ref={articleListTopRef} className="scroll-mt-24">
        {isLoadingArticles ? (
          <div
            className="grid grid-cols-1 md:grid-cols-2 gap-5"
            aria-live="polite"
            aria-busy="true"
            aria-label="Memuat Daftar Artikel Fiqih"
          >
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-3xl bg-[#0B2920] border border-[#1B4A39] p-5 sm:p-6 flex flex-col justify-between shadow-lg"
              >
                <div>
                  <div className="w-full h-36 rounded-2xl seranu-skeleton mb-4" />
                  <div className="flex items-center gap-2 mb-3">
                    <div className="h-3.5 w-20 rounded-md seranu-skeleton" />
                    <div className="h-3.5 w-36 rounded-md seranu-skeleton" />
                  </div>

                  <div className="space-y-2">
                    <div className="h-5 w-11/12 rounded-md seranu-skeleton" />
                    <div className="h-5 w-3/4 rounded-md seranu-skeleton" />
                  </div>

                  <div className="mt-3.5 space-y-2">
                    <div className="h-3.5 w-full rounded-md seranu-skeleton" />
                    <div className="h-3.5 w-5/6 rounded-md seranu-skeleton" />
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-[#1B4A39] flex items-center justify-between">
                  <div className="h-3.5 w-36 rounded-md seranu-skeleton" />
                  <div className="h-4 w-24 rounded-md seranu-skeleton" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredArticles.length === 0 ? (
          <div className="rounded-3xl bg-[#0B2920] border border-[#1B4A39] p-10 text-center">
            <BookOpen className="w-10 h-10 text-[#D4AF37] mx-auto mb-3 opacity-80" />
            <h3 className="text-base font-semibold text-[#F7F4EB]">
              {articles.length === 0
                ? 'Belum Ada Bacaan Terpublikasi'
                : 'Tidak Ada Bacaan yang Sesuai'}
            </h3>
            <p className="text-xs text-[#B7C4BC] mt-1">
              {articles.length === 0
                ? 'Artikel, doa, dan panduan yang diterbitkan pengurus akan tampil otomatis di sini.'
                : 'Coba ubah filter kategori atau kata kunci pencarian Anda.'}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {paginatedArticles.map((article, index) => {
                const shouldInsertPartner =
                  artikelBarisPartners.length > 0 && (index + 1) % 2 === 0;
                const slotIndex = Math.floor(index / 2);
                const partnerForSlot = shouldInsertPartner
                  ? artikelBarisPartners[slotIndex % artikelBarisPartners.length]
                  : null;

                return (
                  <React.Fragment key={article.id}>
                    <RippleCard
                      as="article"
                      onClick={() => setActiveArticle(article)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={e => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveArticle(article);
                        }
                      }}
                      className="rounded-3xl bg-[#0B2920] border border-[#1B4A39] hover:border-[#D4AF37]/60 hover:bg-[#0E3227] p-5 sm:p-6 transition-all cursor-pointer flex flex-col justify-between group shadow-lg"
                    >
                      <div>
                        <ArticleThumbnail
                          coverUrl={article.cover_url}
                          title={article.title}
                          category={article.category}
                          className="w-full aspect-[16/9] mb-4"
                        />
                        <div className="flex items-center justify-between gap-2 text-xs text-[#D4AF37] font-medium mb-2.5">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span>{article.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#B7C4BC] truncate">{article.kitabReference}</span>
                          </div>
                          <button
                            type="button"
                            onClick={e => void handleToggleArticleBookmark(article, e)}
                            aria-label={
                              effectiveSavedArticleIds.includes(article.id)
                                ? 'Hapus dari artikel tersimpan'
                                : 'Simpan artikel'
                            }
                            className={`w-8 h-8 rounded-xl border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                              effectiveSavedArticleIds.includes(article.id)
                                ? 'bg-[#D4AF37] text-[#061A14] border-[#D4AF37]'
                                : 'bg-[#10362A] text-[#D4AF37] border-[#1B4A39] hover:border-[#D4AF37]'
                            }`}
                          >
                            <Bookmark
                              className={`w-3.5 h-3.5 ${
                                effectiveSavedArticleIds.includes(article.id) ? 'fill-current' : ''
                              }`}
                            />
                          </button>
                        </div>

                        <h2 className="text-lg sm:text-xl font-bold text-[#F7F4EB] group-hover:text-[#D4AF37] transition-colors leading-snug">
                          {article.title}
                        </h2>

                        <p className="text-sm text-[#B7C4BC] mt-2 leading-relaxed">
                          {article.summary}
                        </p>
                      </div>

                      <div className="mt-5 pt-4 border-t border-[#1B4A39] flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5 text-[#B7C4BC]">
                          <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
                          <span>{article.readTime}</span>
                          <span aria-hidden="true">·</span>
                          <span>{article.sections.length} Pembahasan</span>
                        </div>

                        <span className="font-semibold text-[#D4AF37] flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                          <span>Baca Lengkap</span>
                          <ChevronRight className="w-4 h-4" />
                        </span>
                      </div>
                    </RippleCard>

                    {partnerForSlot && (
                      <InFeedPartnerBanner
                        partner={partnerForSlot}
                        className="md:col-span-2"
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            {/* Kontrol Paginasi & Opsi Tampil di Bagian Bawah Daftar Artikel */}
            {totalArticles > 3 && (
              <nav
                aria-label="Navigasi halaman daftar artikel"
                className="pt-2 pb-3 space-y-3"
              >
                {/* Baris Atas: Info Ringkas (Kiri) + Pilihan Jumlah Tampil 3 / 5 / 8 (Kanan) */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-[#B7C4BC] font-medium">
                    Menampilkan{' '}
                    <span className="text-[#F7F4EB] font-semibold">
                      {startIndex + 1}–{endIndex}
                    </span>{' '}
                    dari <span className="text-[#D4AF37] font-semibold">{totalArticles}</span> artikel
                  </p>

                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-medium text-[#B7C4BC] mr-0.5">
                      Tampil:
                    </span>
                    {ARTICLE_PAGE_SIZE_OPTIONS.map(option => {
                      const isSizeActive = itemsPerPage === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setItemsPerPage(option)}
                          aria-pressed={isSizeActive}
                          aria-label={`Tampilkan ${option} artikel per halaman`}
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
                {totalArticlePages > 1 && (
                  <div className="flex items-center justify-center sm:justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleArticlePageChange(safeCurrentPage - 1)}
                      disabled={safeCurrentPage === 1}
                      aria-label="Halaman sebelumnya"
                      className="w-9 h-9 rounded-xl border border-[#1B4A39] bg-[#10362A]/80 text-[#EAE3D2] hover:border-[#D4AF37]/50 hover:text-[#FFE57F] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    {Array.from({ length: totalArticlePages }, (_, idx) => idx + 1).map(page => {
                      const isPageActive = page === safeCurrentPage;
                      return (
                        <button
                          key={page}
                          type="button"
                          onClick={() => handleArticlePageChange(page)}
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
                      onClick={() => handleArticlePageChange(safeCurrentPage + 1)}
                      disabled={safeCurrentPage === totalArticlePages}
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
    </div>
  );
};
