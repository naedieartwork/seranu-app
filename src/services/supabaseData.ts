import { formatSupabaseError, isSafeHttpUrl, sanitizeTelNumber, sanitizeWhatsAppNumber, supabase } from '../lib/supabase';
import { DoaHarianCategory, DoaHarianItem, PanduanArticle, PanduanCategory, PanduanSection } from '../types/islamic';

// ============================================================================
// DATE HELPER (Local YYYY-MM-DD for amaliyah_logs.log_date)
// ============================================================================
export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// ============================================================================
// 1. ARTICLES, DOA & PANDUAN (TABLE: articles, filter is_published = true)
// ============================================================================
export interface RemoteArticleRow {
  id: string;
  title?: string | null;
  subtitle?: string | null;
  summary?: string | null;
  excerpt?: string | null;
  category?: string | null;
  content_type?: string | null;
  type?: string | null;
  kitab_reference?: string | null;
  source?: string | null;
  read_time?: string | null;
  content?: string | null;
  body?: string | null;
  sections?: unknown;
  arabic?: string | null;
  arabic_text?: string | null;
  latin?: string | null;
  latin_text?: string | null;
  translation?: string | null;
  adab_note?: string | null;
  cover_url?: string | null;
  image_url?: string | null;
  cover_image?: string | null;
  is_published?: boolean | null;
  created_at?: string | null;
}

function formatArticleCategory(raw?: string | null): Exclude<PanduanCategory, 'Semua'> {
  const lower = (raw || '').trim().toLowerCase();
  if (lower === 'doa' || lower.startsWith('doa ') || lower.includes('doa')) {
    return 'Doa';
  }
  if (
    lower === 'panduan' ||
    lower.startsWith('panduan ') ||
    lower.includes('panduan') ||
    lower.includes('fiqih') ||
    lower.includes('thaharah') ||
    lower.includes('ibadah')
  ) {
    return 'Panduan';
  }
  return 'Artikel';
}

function parseArticleSections(row: RemoteArticleRow): PanduanSection[] {
  if (Array.isArray(row.sections) && row.sections.length > 0) {
    return row.sections
      .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
      .map((s, idx) => ({
        heading: typeof s.heading === 'string' && s.heading.trim() ? s.heading : `Bagian ${idx + 1}`,
        body: typeof s.body === 'string' ? s.body : '',
        arabic: typeof s.arabic === 'string' ? s.arabic : undefined,
        latin: typeof s.latin === 'string' ? s.latin : undefined,
        translation: typeof s.translation === 'string' ? s.translation : undefined,
        bulletPoints: Array.isArray(s.bulletPoints)
          ? s.bulletPoints.filter((pt): pt is string => typeof pt === 'string')
          : undefined
      }));
  }

  const bodyText = (row.content || row.body || row.summary || row.excerpt || '').trim();
  const paragraphs = bodyText
    ? bodyText.split(/\n{2,}/).map(p => p.trim()).filter(Boolean)
    : ['Konten kajian pesantren Nusantara.'];

  return paragraphs.map((para, idx) => ({
    heading: idx === 0 ? 'Uraian Kajian' : `Penjelasan Bagian ${idx + 1}`,
    body: para,
    arabic: idx === 0 ? row.arabic || row.arabic_text || undefined : undefined,
    latin: idx === 0 ? row.latin || row.latin_text || undefined : undefined,
    translation: idx === 0 ? row.translation || undefined : undefined
  }));
}

function isDoaRow(row: RemoteArticleRow): boolean {
  const kind = (row.content_type || row.type || row.category || '').toLowerCase();
  return kind === 'doa' || kind.startsWith('doa ') || kind.includes('doa harian');
}

function resolveSafeMediaUrl(...candidates: unknown[]): string | null {
  for (const candidate of candidates) {
    if (typeof candidate === 'string') {
      const trimmed = candidate.trim();
      if (trimmed && isSafeHttpUrl(trimmed)) {
        return trimmed;
      }
    }
  }
  return null;
}

export async function fetchPublishedArticles(): Promise<{
  articles: PanduanArticle[];
  doaItems: DoaHarianItem[];
  error: string | null;
}> {
  try {
    const { data, error } = await supabase
      .from('articles')
      .select('*')
      .eq('is_published', true)
      .order('created_at', { ascending: false });

    if (error) {
      return {
        articles: [],
        doaItems: [],
        error: formatSupabaseError(error, 'Gagal memuat pustaka artikel dari server.')
      };
    }

    const rows = (data || []) as RemoteArticleRow[];
    const articles: PanduanArticle[] = [];
    const doaItems: DoaHarianItem[] = [];

    for (const row of rows) {
      const title = (row.title || '').trim();
      if (!title) continue;

      const formattedCategory = formatArticleCategory(row.category || row.content_type || row.type);
      const coverUrl = resolveSafeMediaUrl(row.cover_url, row.cover_image, row.image_url);
      const summary = (
        row.summary ||
        row.excerpt ||
        row.subtitle ||
        row.content ||
        row.body ||
        ''
      ).trim();

      articles.push({
        id: String(row.id),
        title,
        subtitle: (
          row.subtitle ||
          row.excerpt ||
          summary.slice(0, 140) ||
          'Literasi & Khazanah Serambi Nusantara'
        ).trim(),
        category: formattedCategory,
        readTime: (row.read_time || '5 Menit Baca').trim(),
        kitabReference: (row.kitab_reference || row.source || 'Serambi Nusantara').trim(),
        summary: summary || title,
        cover_url: coverUrl,
        sections: parseArticleSections(row)
      });

      if (isDoaRow(row)) {
        const arabic = (row.arabic || row.arabic_text || '').trim();
        const latin = (row.latin || row.latin_text || '').trim();
        const translation = (
          row.translation ||
          row.content ||
          row.body ||
          row.summary ||
          ''
        ).trim();
        doaItems.push({
          id: String(row.id),
          title,
          category: 'Ilmu & Keberkahan' as Exclude<DoaHarianCategory, 'Semua'>,
          arabic: arabic || 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ',
          latin: latin || title,
          translation: translation || title,
          source: (row.kitab_reference || row.source || 'Serambi Nusantara').trim(),
          adabNote: (
            row.adab_note ||
            row.subtitle ||
            'Dibaca dengan penuh kekhusyukan dan keyakinan.'
          ).trim()
        });
      }
    }

    return { articles, doaItems, error: null };
  } catch (err) {
    return {
      articles: [],
      doaItems: [],
      error: formatSupabaseError(err, 'Tidak dapat memuat artikel dari server.')
    };
  }
}

// ============================================================================
// 2. AMALIYAH LOGS (TABLE: amaliyah_logs, log_date = hari ini)
// ============================================================================
export type AmaliyahLogCategory = 'checklist_ibadah' | 'dzikir' | 'sedekah_subuh';

export interface AmaliyahLogRecord {
  id?: string;
  user_id: string;
  log_date: string;
  category: AmaliyahLogCategory;
  details?: Record<string, unknown> | null;
  data?: Record<string, unknown> | null;
  metadata?: Record<string, unknown> | null;
  notes?: string | null;
  count?: number | null;
  amount?: number | null;
  is_completed?: boolean | null;
  updated_at?: string | null;
}

function extractLogJson(row: AmaliyahLogRecord): Record<string, unknown> {
  if (row.details && typeof row.details === 'object') return row.details;
  if (row.data && typeof row.data === 'object') return row.data;
  if (row.metadata && typeof row.metadata === 'object') return row.metadata;
  if (row.notes) {
    try {
      const parsed = JSON.parse(row.notes);
      if (parsed && typeof parsed === 'object') return parsed as Record<string, unknown>;
    } catch {
      return { notes: row.notes };
    }
  }
  return {};
}

export async function fetchTodayAmaliyahLog(
  userId: string,
  category: AmaliyahLogCategory
): Promise<{
  record: AmaliyahLogRecord | null;
  payload: Record<string, unknown>;
  error: string | null;
}> {
  const today = getTodayIsoDate();
  try {
    const { data, error } = await supabase
      .from('amaliyah_logs')
      .select('*')
      .eq('user_id', userId)
      .eq('log_date', today)
      .eq('category', category)
      .order('updated_at', { ascending: false })
      .limit(1);

    if (error) {
      return {
        record: null,
        payload: {},
        error: formatSupabaseError(error, 'Gagal memuat catatan ibadah hari ini.')
      };
    }

    const row = Array.isArray(data) && data.length > 0 ? (data[0] as AmaliyahLogRecord) : null;
    return {
      record: row,
      payload: row ? extractLogJson(row) : {},
      error: null
    };
  } catch (err) {
    return {
      record: null,
      payload: {},
      error: formatSupabaseError(err, 'Gagal memuat catatan ibadah hari ini.')
    };
  }
}

export async function saveTodayAmaliyahLog(
  userId: string,
  category: AmaliyahLogCategory,
  payload: Record<string, unknown>,
  extras?: { count?: number; amount?: number; is_completed?: boolean }
): Promise<{ ok: boolean; error: string | null }> {
  const today = getTodayIsoDate();
  try {
    // Check if today's log for this category already exists
    const { data: existingRows, error: findErr } = await supabase
      .from('amaliyah_logs')
      .select('id')
      .eq('user_id', userId)
      .eq('log_date', today)
      .eq('category', category)
      .limit(1);

    if (findErr) {
      return { ok: false, error: formatSupabaseError(findErr, 'Gagal menyimpan progres ibadah.') };
    }

    const existingId = Array.isArray(existingRows) && existingRows[0]?.id ? String(existingRows[0].id) : null;
    const serialized = JSON.stringify(payload);

    // Attempt standard structured fields first; gracefully fallback if column set differs
    const candidatePayloads: Record<string, unknown>[] = [
      {
        user_id: userId,
        log_date: today,
        category,
        details: payload,
        ...(typeof extras?.count === 'number' ? { count: extras.count } : {}),
        ...(typeof extras?.amount === 'number' ? { amount: extras.amount } : {}),
        ...(typeof extras?.is_completed === 'boolean' ? { is_completed: extras.is_completed } : {})
      },
      {
        user_id: userId,
        log_date: today,
        category,
        data: payload,
        ...(typeof extras?.count === 'number' ? { count: extras.count } : {})
      },
      {
        user_id: userId,
        log_date: today,
        category,
        notes: serialized
      },
      {
        user_id: userId,
        log_date: today,
        category
      }
    ];

    let lastError: unknown = null;
    for (const candidate of candidatePayloads) {
      const result = existingId
        ? await supabase
            .from('amaliyah_logs')
            .update(candidate)
            .eq('id', existingId)
            .eq('user_id', userId)
        : await supabase.from('amaliyah_logs').insert(candidate);

      if (!result.error) {
        return { ok: true, error: null };
      }

      lastError = result.error;
      const msg = (result.error.message || '').toLowerCase();
      // Only retry alternate column shape if the error is a missing column (42703 / PGRST204)
      if (!msg.includes('column') && result.error.code !== '42703' && result.error.code !== 'PGRST204') {
        break;
      }
    }

    return {
      ok: false,
      error: formatSupabaseError(lastError, 'Gagal menyinkronkan progres amaliyah ke server.')
    };
  } catch (err) {
    return {
      ok: false,
      error: formatSupabaseError(err, 'Gagal menyinkronkan progres amaliyah ke server.')
    };
  }
}

// ============================================================================
// 3. BOOKMARKS & LAST READ (TABLE: quran_bookmarks)
// ============================================================================
export type BookmarkContentType = 'quran' | 'doa' | 'artikel';

export interface RemoteBookmarkRow {
  id: string;
  user_id: string;
  content_type: BookmarkContentType;
  item_id?: string | null;
  reference_id?: string | null;
  surah_number?: number | null;
  ayat_number?: number | null;
  title?: string | null;
  is_last_read?: boolean | null;
  metadata?: Record<string, unknown> | null;
  notes?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export async function fetchUserBookmarks(
  userId: string,
  contentType: BookmarkContentType
): Promise<{ rows: RemoteBookmarkRow[]; error: string | null }> {
  try {
    const { data, error } = await supabase
      .from('quran_bookmarks')
      .select('*')
      .eq('user_id', userId)
      .eq('content_type', contentType)
      .order('created_at', { ascending: false });

    if (error) {
      return {
        rows: [],
        error: formatSupabaseError(error, 'Gagal memuat penanda bacaan dari server.')
      };
    }

    return { rows: (data || []) as RemoteBookmarkRow[], error: null };
  } catch (err) {
    return {
      rows: [],
      error: formatSupabaseError(err, 'Gagal memuat penanda bacaan dari server.')
    };
  }
}

export async function saveUserBookmark(params: {
  userId: string;
  contentType: BookmarkContentType;
  itemId: string;
  title: string;
  isLastRead?: boolean;
  surahNumber?: number;
  ayatNumber?: number;
  metadata?: Record<string, unknown>;
}): Promise<{ ok: boolean; error: string | null }> {
  const {
    userId,
    contentType,
    itemId,
    title,
    isLastRead = false,
    surahNumber,
    ayatNumber,
    metadata
  } = params;

  try {
    if (isLastRead) {
      // Remove previous last_read marker for this content type so only one active last-read exists
      await supabase
        .from('quran_bookmarks')
        .delete()
        .eq('user_id', userId)
        .eq('content_type', contentType)
        .eq('is_last_read', true);
    }

    const candidates: Record<string, unknown>[] = [
      {
        user_id: userId,
        content_type: contentType,
        item_id: itemId,
        title,
        is_last_read: isLastRead,
        ...(typeof surahNumber === 'number' ? { surah_number: surahNumber } : {}),
        ...(typeof ayatNumber === 'number' ? { ayat_number: ayatNumber } : {}),
        ...(metadata ? { metadata } : {})
      },
      {
        user_id: userId,
        content_type: contentType,
        reference_id: itemId,
        title,
        is_last_read: isLastRead,
        ...(metadata ? { notes: JSON.stringify(metadata) } : {})
      },
      {
        user_id: userId,
        content_type: contentType,
        title,
        notes: JSON.stringify({ itemId, isLastRead, surahNumber, ayatNumber, ...metadata })
      }
    ];

    let lastError: unknown = null;
    for (const candidate of candidates) {
      const { error } = await supabase.from('quran_bookmarks').insert(candidate);
      if (!error) {
        return { ok: true, error: null };
      }
      lastError = error;
      const msg = (error.message || '').toLowerCase();
      if (!msg.includes('column') && error.code !== '42703' && error.code !== 'PGRST204') {
        break;
      }
    }

    return {
      ok: false,
      error: formatSupabaseError(lastError, 'Gagal menyimpan penanda bacaan.')
    };
  } catch (err) {
    return {
      ok: false,
      error: formatSupabaseError(err, 'Gagal menyimpan penanda bacaan.')
    };
  }
}

export async function removeUserBookmark(params: {
  userId: string;
  contentType: BookmarkContentType;
  itemId: string;
  isLastRead?: boolean;
}): Promise<{ ok: boolean; error: string | null }> {
  const { userId, contentType, itemId, isLastRead } = params;
  try {
    if (isLastRead) {
      const { error } = await supabase
        .from('quran_bookmarks')
        .delete()
        .eq('user_id', userId)
        .eq('content_type', contentType)
        .eq('is_last_read', true);
      if (!error) return { ok: true, error: null };
    }

    // Try matching by item_id first, then reference_id, then title fallback
    const attempt1 = await supabase
      .from('quran_bookmarks')
      .delete()
      .eq('user_id', userId)
      .eq('content_type', contentType)
      .eq('item_id', itemId);

    if (!attempt1.error) return { ok: true, error: null };

    const msg = (attempt1.error.message || '').toLowerCase();
    if (msg.includes('column') || attempt1.error.code === '42703' || attempt1.error.code === 'PGRST204') {
      const attempt2 = await supabase
        .from('quran_bookmarks')
        .delete()
        .eq('user_id', userId)
        .eq('content_type', contentType)
        .eq('reference_id', itemId);
      if (!attempt2.error) return { ok: true, error: null };
    }

    return {
      ok: false,
      error: formatSupabaseError(attempt1.error, 'Gagal menghapus penanda bacaan.')
    };
  } catch (err) {
    return {
      ok: false,
      error: formatSupabaseError(err, 'Gagal menghapus penanda bacaan.')
    };
  }
}

// ============================================================================
// 4. MAJELIS EVENTS & PARTNERS (TABLES: majelis_events, majelis_partners)
// ============================================================================
export interface RemoteMajelisEvent {
  id: string;
  title: string;
  topicTag: string;
  kitabReference: string;
  speaker: string;
  speakerRole: string;
  eventDateIso: string;
  startTime: string;
  endTime: string;
  timezone: string;
  venueName: string;
  address: string;
  city: string;
  province: string;
  audience: string;
  notes: string;
  posterUrl?: string | null;
}

export type PartnerDisplayModel = 'tunggal' | 'group' | 'baris';

export interface RemoteMajelisPartner {
  id: string;
  name: string;
  category: string;
  tagline: string;
  description: string;
  city: string;
  address: string;
  whatsappDigits: string;
  phoneNumber: string;
  logoUrl?: string | null;
  placementPages: string[];
  displayModel: PartnerDisplayModel;
  showAdsBadge: boolean;
  ctaLabel: string;
  ctaUrl: string | null;
  sortOrder: number;
}

export function normalizePlacementPageKey(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');

  if (cleaned === 'al_quran' || cleaned === 'alquran' || cleaned === 'al_qur_an') {
    return 'quran';
  }
  if (cleaned === 'jadwal' || cleaned === 'jadwal_salat' || cleaned === 'sholat') {
    return 'jadwal_sholat';
  }
  if (cleaned === 'articles' || cleaned === 'artikel_panduan' || cleaned === 'panduan') {
    return 'artikel';
  }
  if (cleaned === 'detail_artikel' || cleaned === 'artikel_baca') {
    return 'artikel_detail';
  }
  if (
    cleaned === 'kompas_kiblat' ||
    cleaned === 'kompas_arah_kiblat' ||
    cleaned === 'arah_kiblat' ||
    cleaned === 'qibla'
  ) {
    return 'kiblat';
  }
  return cleaned;
}

function parsePlacementPages(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map(item => (typeof item === 'string' ? normalizePlacementPageKey(item) : ''))
      .filter(Boolean);
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed
            .map(item => (typeof item === 'string' ? normalizePlacementPageKey(item) : ''))
            .filter(Boolean);
        }
      } catch {
        // Fallback to comma-splitting below
      }
    }
    return trimmed
      .replace(/^\{|\}$/g, '')
      .split(',')
      .map(item => normalizePlacementPageKey(item.replace(/^["']|["']$/g, '')))
      .filter(Boolean);
  }
  return [];
}

function parseDisplayModel(raw: unknown): PartnerDisplayModel {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (val === 'group' || val === 'grup' || val === 'carousel' || val === 'slider') {
    return 'group';
  }
  if (val === 'baris' || val === 'inline' || val === 'strip' || val === 'teks') {
    return 'baris';
  }
  return 'tunggal';
}

export function resolvePartnerActionUrl(partner: RemoteMajelisPartner): string {
  if (partner.ctaUrl && isSafeHttpUrl(partner.ctaUrl)) {
    return partner.ctaUrl;
  }
  if (partner.whatsappDigits) {
    const message = encodeURIComponent(
      `Assalamu'alaikum ${partner.name}, saya mendapatkan informasi mitra ini melalui aplikasi SERANU.`
    );
    return `https://wa.me/${partner.whatsappDigits}?text=${message}`;
  }
  if (partner.phoneNumber) {
    return `tel:${partner.phoneNumber}`;
  }
  return '';
}

export function filterPartnersForPlacement(
  partners: RemoteMajelisPartner[],
  page: string,
  model?: PartnerDisplayModel
): RemoteMajelisPartner[] {
  const targetPage = normalizePlacementPageKey(page);
  return partners.filter(partner => {
    const matchesModel = model ? partner.displayModel === model : true;
    if (!matchesModel) return false;
    if (partner.placementPages.length === 0) return false;
    return (
      partner.placementPages.includes(targetPage) ||
      partner.placementPages.includes('all') ||
      partner.placementPages.includes('semua')
    );
  });
}

type PartnersCacheListener = () => void;
const partnersInvalidationListeners = new Set<PartnersCacheListener>();
let cachedPartnersResult: {
  partners: RemoteMajelisPartner[];
  error: string | null;
  fetchedAt: number;
} | null = null;
let inFlightPartnersPromise: Promise<{
  partners: RemoteMajelisPartner[];
  error: string | null;
}> | null = null;
const PARTNERS_CACHE_TTL_MS = 30_000;

export function subscribeMajelisPartnersInvalidation(listener: PartnersCacheListener): () => void {
  partnersInvalidationListeners.add(listener);
  return () => {
    partnersInvalidationListeners.delete(listener);
  };
}

export function invalidateMajelisPartnersCache(): void {
  cachedPartnersResult = null;
  inFlightPartnersPromise = null;
  partnersInvalidationListeners.forEach(listener => {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  });
}

export async function fetchMajelisEvents(): Promise<{
  events: RemoteMajelisEvent[];
  error: string | null;
}> {
  try {
    const { data, error } = await supabase
      .from('majelis_events')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return {
        events: [],
        error: formatSupabaseError(error, 'Gagal memuat jadwal kajian majelis.')
      };
    }

    const rows = (data || []) as Record<string, unknown>[];
    const events: RemoteMajelisEvent[] = rows
      .filter(r => r.is_active !== false)
      .map(r => {
        const rawDate =
          (typeof r.event_date === 'string' && r.event_date) ||
          (typeof r.schedule_date === 'string' && r.schedule_date) ||
          (typeof r.date === 'string' && r.date) ||
          getTodayIsoDate();

        const posterUrl = resolveSafeMediaUrl(r.poster_url, r.cover_url, r.image_url);

        return {
          id: String(r.id || `evt-${Math.random().toString(36).slice(2, 8)}`),
          title: String(r.title || r.name || 'Kajian Majelis Ilmu'),
          topicTag: String(r.topic_tag || r.topic || r.category || 'Kajian Islam'),
          kitabReference: String(r.kitab_reference || r.kitab || r.reference || 'Serambi Nusantara'),
          speaker: String(r.speaker || r.ustadz || r.pemateri || 'Pengasuh Majelis'),
          speakerRole: String(r.speaker_role || r.ustadz_title || 'Pemateri Kajian Nusantara'),
          eventDateIso: rawDate,
          startTime: String(r.start_time || r.waktu_mulai || '18:30').slice(0, 5),
          endTime: String(r.end_time || r.waktu_selesai || '20:30').slice(0, 5),
          timezone: String(r.timezone || 'WIB'),
          venueName: String(r.venue_name || r.location_name || r.masjid || r.location || 'Masjid Mitra SERANU'),
          address: String(r.address || r.alamat || ''),
          city: String(r.city || r.city_name || r.kota || 'Nusantara'),
          province: String(r.province || r.provinsi || 'Indonesia'),
          audience: String(r.audience || 'Terbuka untuk Umum'),
          notes: String(r.notes || r.description || 'Jamaah dianjurkan hadir tepat waktu.'),
          posterUrl
        };
      });

    return { events, error: null };
  } catch (err) {
    return {
      events: [],
      error: formatSupabaseError(err, 'Tidak dapat memuat jadwal majelis dari server.')
    };
  }
}

export async function fetchActiveMajelisPartners(options?: {
  forceRefresh?: boolean;
}): Promise<{
  partners: RemoteMajelisPartner[];
  error: string | null;
}> {
  const forceRefresh = Boolean(options?.forceRefresh);
  if (
    !forceRefresh &&
    cachedPartnersResult &&
    Date.now() - cachedPartnersResult.fetchedAt < PARTNERS_CACHE_TTL_MS
  ) {
    return {
      partners: cachedPartnersResult.partners,
      error: cachedPartnersResult.error
    };
  }

  if (!forceRefresh && inFlightPartnersPromise) {
    return inFlightPartnersPromise;
  }

  const runQuery = async (): Promise<{
    partners: RemoteMajelisPartner[];
    error: string | null;
  }> => {
    try {
      let queryResult = await supabase
        .from('majelis_partners')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      // Fallback bila kolom sort_order belum tersedia pada skema lama
      if (queryResult.error && queryResult.error.code === '42703') {
        queryResult = await supabase
          .from('majelis_partners')
          .select('*')
          .eq('is_active', true)
          .order('created_at', { ascending: true });
      }

      if (queryResult.error) {
        return {
          partners: [],
          error: formatSupabaseError(queryResult.error, 'Gagal memuat data mitra aktif.')
        };
      }

      const rows = (queryResult.data || []) as Record<string, unknown>[];
      const partners: RemoteMajelisPartner[] = rows
        .map((r, index) => {
          const rawWa = String(r.whatsapp || r.whatsapp_number || r.wa_number || r.phone || '');
          const rawPhone = String(r.phone || r.phone_number || r.telephone || r.whatsapp || '');
          const logoUrl = resolveSafeMediaUrl(r.logo_url, r.image_url);
          const rawCtaUrl = typeof r.cta_url === 'string' ? r.cta_url.trim() : '';
          const ctaUrl = rawCtaUrl && isSafeHttpUrl(rawCtaUrl) ? rawCtaUrl : null;
          const parsedSortOrder =
            typeof r.sort_order === 'number' && Number.isFinite(r.sort_order)
              ? r.sort_order
              : typeof r.sort_order === 'string' && r.sort_order.trim() !== '' && !Number.isNaN(Number(r.sort_order))
                ? Number(r.sort_order)
                : 1000 + index;

          const showAdsBadge =
            typeof r.show_ads_badge === 'boolean' ? r.show_ads_badge : true;

          const rawCtaLabel = typeof r.cta_label === 'string' ? r.cta_label.trim() : '';

          return {
            id: String(r.id || `partner-${index}`),
            name: String(r.name || r.partner_name || r.title || 'Mitra Resmi SERANU').trim(),
            category: String(r.category || r.type || 'Mitra Resmi').trim(),
            tagline: String(r.tagline || r.subtitle || r.sub_judul || '').trim(),
            description: String(r.description || r.summary || '').trim(),
            city: String(r.city || r.city_name || r.region || '').trim(),
            address: String(r.address || r.alamat || '').trim(),
            whatsappDigits: sanitizeWhatsAppNumber(rawWa),
            phoneNumber: sanitizeTelNumber(rawPhone),
            logoUrl,
            placementPages: parsePlacementPages(r.placement_pages),
            displayModel: parseDisplayModel(r.display_model),
            showAdsBadge,
            ctaLabel: rawCtaLabel || 'Info Lebih Lanjut',
            ctaUrl,
            sortOrder: parsedSortOrder
          };
        })
        .sort((a, b) => a.sortOrder - b.sortOrder);

      cachedPartnersResult = {
        partners,
        error: null,
        fetchedAt: Date.now()
      };

      return { partners, error: null };
    } catch (err) {
      return {
        partners: [],
        error: formatSupabaseError(err, 'Tidak dapat memuat data mitra dari server.')
      };
    } finally {
      inFlightPartnersPromise = null;
    }
  };

  const promise = runQuery();
  inFlightPartnersPromise = promise;
  return promise;
}

// ============================================================================
// 5. ZAKAT, FIDYAH & DONATIONS (TABLE: zakat_and_donations + BUCKET: seranu-proofs)
// ============================================================================
export type ZakatDonationType =
  | 'zakat_fitrah'
  | 'zakat_maal'
  | 'zakat_penghasilan'
  | 'fidyah'
  | 'donasi_majelis'
  | 'sedekah_subuh';

export interface ZakatDonationRecord {
  id: string;
  user_id: string;
  type: string;
  program_name: string;
  amount: number;
  payment_method: string;
  proof_url?: string | null;
  status: 'pending' | 'verified' | 'rejected' | string;
  is_public_report?: boolean;
  is_anonymous?: boolean;
  donor_name?: string | null;
  notes?: string | null;
  created_at: string;
}

const ALLOWED_PROOF_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/jpg']);
const MAX_PROOF_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function uploadDonationProof(
  userId: string,
  file: File
): Promise<{ ok: true; path: string; publicUrl: string } | { ok: false; error: string }> {
  if (!ALLOWED_PROOF_MIME_TYPES.has(file.type.toLowerCase())) {
    return {
      ok: false,
      error: 'Format file tidak didukung. Unggah foto bukti transfer berformat JPG, PNG, atau WEBP.'
    };
  }

  if (file.size > MAX_PROOF_SIZE_BYTES) {
    return {
      ok: false,
      error: 'Ukuran foto bukti transfer terlalu besar (maksimal 5 MB).'
    };
  }

  const extMap: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp'
  };
  const ext = extMap[file.type.toLowerCase()] || 'jpg';
  const safeFileName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const filePath = `${userId}/${safeFileName}`;

  try {
    const { error } = await supabase.storage
      .from('seranu-proofs')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type
      });

    if (error) {
      return {
        ok: false,
        error: formatSupabaseError(error, 'Gagal mengunggah foto bukti transfer ke server.')
      };
    }

    const { data: urlData } = supabase.storage.from('seranu-proofs').getPublicUrl(filePath);
    return {
      ok: true,
      path: filePath,
      publicUrl: urlData?.publicUrl || filePath
    };
  } catch (err) {
    return {
      ok: false,
      error: formatSupabaseError(err, 'Gagal mengunggah foto bukti transfer.')
    };
  }
}

export async function createZakatDonationRecord(params: {
  userId: string;
  type: ZakatDonationType;
  programName: string;
  amount: number;
  paymentMethod: 'qris' | 'bsi';
  proofUrl: string;
  donorName?: string;
  notes?: string;
}): Promise<{ ok: true; record: ZakatDonationRecord } | { ok: false; error: string }> {
  const { userId, type, programName, amount, paymentMethod, proofUrl, donorName, notes } = params;

  const roundedAmount = Math.round(amount);
  if (!Number.isFinite(roundedAmount) || roundedAmount <= 0) {
    return { ok: false, error: 'Nominal pembayaran harus lebih besar dari Rp 0.' };
  }

  const normalizedDonorName = donorName?.trim() || '';

  const candidates: Record<string, unknown>[] = [
    {
      user_id: userId,
      type,
      program_name: programName,
      amount: roundedAmount,
      payment_method: paymentMethod,
      proof_url: proofUrl,
      status: 'pending',
      is_public_report: false,
      ...(normalizedDonorName ? { donor_name: normalizedDonorName } : {}),
      ...(notes ? { notes } : {})
    },
    {
      user_id: userId,
      category: type,
      program_name: programName,
      amount: roundedAmount,
      payment_method: paymentMethod,
      proof_url: proofUrl,
      status: 'pending',
      is_public_report: false,
      ...(normalizedDonorName ? { donor_name: normalizedDonorName } : {}),
      ...(notes ? { notes } : {})
    },
    {
      user_id: userId,
      type,
      amount: roundedAmount,
      proof_url: proofUrl,
      status: 'pending',
      ...(normalizedDonorName ? { donor_name: normalizedDonorName } : {}),
      notes: [programName, notes].filter(Boolean).join(' · ')
    },
    {
      user_id: userId,
      type,
      amount: roundedAmount,
      proof_url: proofUrl,
      status: 'pending',
      notes: [programName, normalizedDonorName, notes].filter(Boolean).join(' · ')
    }
  ];

  let lastError: unknown = null;
  for (const candidate of candidates) {
    const { data, error } = await supabase
      .from('zakat_and_donations')
      .insert(candidate)
      .select('*')
      .single();

    if (!error && data) {
      return { ok: true, record: normalizeDonationRow(data as Record<string, unknown>) };
    }

    lastError = error;
    const msg = (error?.message || '').toLowerCase();
    if (!msg.includes('column') && error?.code !== '42703' && error?.code !== 'PGRST204') {
      break;
    }
  }

  return {
    ok: false,
    error: formatSupabaseError(lastError, 'Gagal menyimpan data konfirmasi pembayaran.')
  };
}

function normalizeDonationRow(r: Record<string, unknown>): ZakatDonationRecord {
  return {
    id: String(r.id || `tx-${Math.random().toString(36).slice(2, 8)}`),
    user_id: String(r.user_id || ''),
    type: String(r.type || r.category || 'donasi_majelis'),
    program_name: String(r.program_name || r.title || r.category || r.type || 'Penyaluran Amaliyah SERANU'),
    amount: Number(r.amount || 0),
    payment_method: String(r.payment_method || 'qris'),
    proof_url: typeof r.proof_url === 'string' ? r.proof_url : null,
    status: String(r.status || 'pending'),
    is_public_report: Boolean(r.is_public_report),
    is_anonymous: Boolean(r.is_anonymous),
    donor_name: typeof r.donor_name === 'string' ? r.donor_name : null,
    notes: typeof r.notes === 'string' ? r.notes : null,
    created_at: String(r.created_at || new Date().toISOString())
  };
}

export async function fetchUserDonationHistory(userId: string): Promise<{
  records: ZakatDonationRecord[];
  error: string | null;
}> {
  try {
    const { data, error } = await supabase
      .from('zakat_and_donations')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      return {
        records: [],
        error: formatSupabaseError(error, 'Gagal memuat riwayat transaksi Anda.')
      };
    }

    return {
      records: ((data || []) as Record<string, unknown>[]).map(normalizeDonationRow),
      error: null
    };
  } catch (err) {
    return {
      records: [],
      error: formatSupabaseError(err, 'Tidak dapat memuat riwayat transaksi.')
    };
  }
}

export async function fetchPublicTransparencyReports(): Promise<{
  records: ZakatDonationRecord[];
  error: string | null;
}> {
  try {
    const { data, error } = await supabase
      .from('zakat_and_donations')
      .select('*')
      .eq('is_public_report', true)
      .eq('status', 'verified')
      .order('created_at', { ascending: false });

    if (error) {
      return {
        records: [],
        error: formatSupabaseError(error, 'Gagal memuat laporan transparansi publik.')
      };
    }

    return {
      records: ((data || []) as Record<string, unknown>[]).map(normalizeDonationRow),
      error: null
    };
  } catch (err) {
    return {
      records: [],
      error: formatSupabaseError(err, 'Tidak dapat memuat laporan transparansi publik.')
    };
  }
}
