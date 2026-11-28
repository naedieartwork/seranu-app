import { createClient, SupabaseClient } from '@supabase/supabase-js';

function normalizeSupabaseUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let cleaned = raw.trim().replace(/^['"]+|['"]+$/g, '').trim();
  if (!cleaned) return '';

  if (!/^https?:\/\//i.test(cleaned) && /^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(cleaned)) {
    cleaned = `https://${cleaned}`;
  }

  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return cleaned;
    }
  } catch {
    return '';
  }
  return '';
}

function normalizeSupabaseKey(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/^['"]+|['"]+$/g, '').trim();
}

const DEFAULT_SUPABASE_URL = 'https://dgdbqpcujfymiisnzzso.supabase.co';
const envRecord = import.meta.env as Record<string, string | undefined>;

const supabaseUrl =
  normalizeSupabaseUrl(envRecord.VITE_SUPABASE_URL || envRecord.SUPABASE_URL) ||
  DEFAULT_SUPABASE_URL;
const supabaseAnonKey = normalizeSupabaseKey(
  envRecord.VITE_SUPABASE_ANON_KEY || envRecord.SUPABASE_ANON_KEY || ''
);

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient = createClient(
  supabaseUrl,
  supabaseAnonKey || 'missing-supabase-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  }
);

/**
 * Sanitizes a WhatsApp number strictly to digits and normalizes Indonesian 08xx prefixes to 628xx.
 */
export function sanitizeWhatsAppNumber(raw?: string | null): string {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  return digits;
}

/**
 * Sanitizes a telephone number for safe tel: href links.
 */
export function sanitizeTelNumber(raw?: string | null): string {
  if (!raw) return '';
  const cleaned = raw.replace(/[^\d+]/g, '');
  return cleaned;
}

/**
 * Validates that an external URL uses safe http: or https: protocols only.
 */
export function isSafeHttpUrl(url?: string | null): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Translates common Supabase auth, PostgREST, and network errors into clear Indonesian messages.
 */
export function formatSupabaseError(err: unknown, fallback = 'Terjadi kendala koneksi ke server. Silakan coba lagi.'): string {
  const rawMessage =
    typeof err === 'string'
      ? err
      : err && typeof err === 'object' && 'message' in err && typeof (err as { message?: unknown }).message === 'string'
        ? (err as { message: string }).message
        : '';

  const lower = rawMessage.toLowerCase();

  if (!rawMessage) return fallback;
  if (lower.includes('invalid login credentials')) {
    return 'Email atau kata sandi tidak sesuai. Silakan periksa kembali.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email Anda belum dikonfirmasi. Silakan cek kotak masuk email untuk verifikasi terlebih dahulu.';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'Alamat email ini sudah terdaftar. Silakan masuk dengan akun Anda.';
  }
  if (lower.includes('password should be at least')) {
    return 'Kata sandi minimal harus terdiri dari 6 karakter.';
  }
  if (lower.includes('unable to validate email') || lower.includes('invalid email')) {
    return 'Format alamat email tidak valid. Contoh: nama@email.com';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Terlalu banyak percobaan dalam waktu singkat. Mohon tunggu beberapa saat lalu coba lagi.';
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('fetch failed')) {
    return 'Tidak dapat terhubung ke server SERANU. Periksa koneksi internet Anda.';
  }
  if (lower.includes('permission denied') || lower.includes('row-level security')) {
    return 'Akses data belum diizinkan pada server. Pastikan Anda sudah masuk dengan akun terdaftar.';
  }
  if (lower.includes('bucket not found')) {
    return 'Penyimpanan bukti transfer (seranu-proofs) belum tersedia di server.';
  }
  return rawMessage || fallback;
}
