import type { User } from '@supabase/supabase-js';
import { formatSupabaseError, isSafeHttpUrl, supabase } from '../lib/supabase';

export const SERANU_GUEST_MODE_STORAGE_KEY = 'seranu_guest_mode';
export const SERANU_ACTIVE_USER_STORAGE_KEY = 'seranu_active_user';
export const SERANU_AVATAR_BUCKET = 'seranu-media';

export interface ActiveUserSession {
  id: string;
  nickname: string;
  username: string;
  email?: string;
  phone?: string;
  cityName?: string;
  avatarUrl?: string;
  quickAccessPrefs?: string[];
  createdAt: string;
  isGuest?: boolean;
}

export interface UserProfileRecord {
  id: string;
  full_name?: string | null;
  phone?: string | null;
  city_name?: string | null;
  email?: string | null;
  avatar_url?: string | null;
  quick_access_prefs?: string[] | null;
  created_at?: string | null;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Guest mode uses a lightweight non-sensitive flag in localStorage without Supabase login.
 */
export function startGuestSession(): ActiveUserSession {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SERANU_GUEST_MODE_STORAGE_KEY, 'true');
    } catch {
      // Ignore storage quota errors
    }
  }
  return {
    id: 'guest',
    nickname: '',
    username: 'tamu',
    createdAt: new Date().toISOString(),
    isGuest: true
  };
}

export function loadGuestSession(): ActiveUserSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const flag = window.localStorage.getItem(SERANU_GUEST_MODE_STORAGE_KEY);
    if (flag === 'true') {
      return {
        id: 'guest',
        nickname: '',
        username: 'tamu',
        createdAt: new Date().toISOString(),
        isGuest: true
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function clearGuestSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SERANU_GUEST_MODE_STORAGE_KEY);
    window.localStorage.removeItem(SERANU_ACTIVE_USER_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function buildSessionFromSupabaseUser(
  user: User,
  profile?: UserProfileRecord | null
): ActiveUserSession {
  const metaFullName =
    typeof user.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name.trim()
      : '';
  const email = user.email ? normalizeEmail(user.email) : '';
  const fallbackName = email ? email.split('@')[0] : 'Sahabat';
  const fullName = profile?.full_name?.trim() || metaFullName || fallbackName;

  const rawQuickAccessPrefs = Array.isArray(profile?.quick_access_prefs)
    ? profile.quick_access_prefs.filter((item): item is string => typeof item === 'string')
    : undefined;

  const safeAvatarUrl =
    typeof profile?.avatar_url === 'string' && isSafeHttpUrl(profile.avatar_url.trim())
      ? profile.avatar_url.trim()
      : undefined;

  return {
    id: user.id,
    nickname: fullName,
    username: email || user.id,
    email: email || undefined,
    phone: profile?.phone?.trim() || undefined,
    cityName: profile?.city_name?.trim() || undefined,
    avatarUrl: safeAvatarUrl,
    quickAccessPrefs: rawQuickAccessPrefs && rawQuickAccessPrefs.length > 0 ? rawQuickAccessPrefs : undefined,
    createdAt: profile?.created_at || user.created_at || new Date().toISOString(),
    isGuest: false
  };
}

export async function fetchUserProfile(userId: string): Promise<UserProfileRecord | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    return null;
  }
  return (data as UserProfileRecord | null) ?? null;
}

export async function fetchUserQuickAccessPrefs(
  userId: string
): Promise<string[] | null> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('quick_access_prefs')
      .eq('id', userId)
      .maybeSingle();

    if (error || !data) return null;
    const raw = (data as { quick_access_prefs?: unknown }).quick_access_prefs;
    if (!Array.isArray(raw)) return null;
    const cleaned = raw.filter((item): item is string => typeof item === 'string');
    return cleaned.length > 0 ? cleaned : null;
  } catch {
    return null;
  }
}

export async function saveUserQuickAccessPrefs(
  userId: string,
  prefs: string[]
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { error } = await supabase
      .from('profiles')
      .update({ quick_access_prefs: prefs })
      .eq('id', userId);

    if (error) {
      return {
        ok: false,
        error: formatSupabaseError(
          error,
          'Susunan tersimpan di perangkat ini, namun sinkronisasi ke akun gagal.'
        )
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: formatSupabaseError(
        err,
        'Susunan tersimpan di perangkat ini, namun koneksi ke server sedang terkendala.'
      )
    };
  }
}

export async function updateUserProfile(
  userId: string,
  updates: {
    full_name: string;
    phone?: string;
    city_name?: string;
    email?: string;
  }
): Promise<{ ok: true; profile: UserProfileRecord } | { ok: false; error: string }> {
  const fullName = updates.full_name.trim();
  if (!fullName || fullName.length < 2) {
    return { ok: false, error: 'Nama lengkap minimal terdiri dari 2 karakter.' };
  }

  const phoneValue = (updates.phone || '').trim() || null;
  const cityNameValue = (updates.city_name || '').trim() || null;

  // Ambil sesi Supabase Auth aktif untuk memastikan id & email selalu valid
  let resolvedUserId = userId;
  let resolvedEmail = updates.email ? normalizeEmail(updates.email) : '';

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const sessionUser = sessionData?.session?.user;
    if (sessionUser?.id) {
      resolvedUserId = sessionUser.id;
    }
    if (sessionUser?.email) {
      resolvedEmail = normalizeEmail(sessionUser.email);
    }

    if (!resolvedEmail) {
      const { data: userData } = await supabase.auth.getUser();
      if (userData?.user?.id) {
        resolvedUserId = userData.user.id;
      }
      if (userData?.user?.email) {
        resolvedEmail = normalizeEmail(userData.user.email);
      }
    }
  } catch {
    // Gunakan fallback userId & updates.email yang tersedia
  }

  // 1. Coba perbarui baris profil yang sudah ada terlebih dahulu (.update berdasarkan id)
  const updateFields: {
    full_name: string;
    phone: string | null;
    city_name: string | null;
    email?: string;
  } = {
    full_name: fullName,
    phone: phoneValue,
    city_name: cityNameValue
  };
  if (resolvedEmail) {
    updateFields.email = resolvedEmail;
  }

  const { data: updatedRow, error: updateError } = await supabase
    .from('profiles')
    .update(updateFields)
    .eq('id', resolvedUserId)
    .select('*')
    .maybeSingle();

  if (updateError) {
    return {
      ok: false,
      error: formatSupabaseError(updateError, 'Gagal menyimpan perubahan profil.')
    };
  }

  let savedProfile = updatedRow as UserProfileRecord | null;

  // 2. Jika baris profil belum ada, lakukan upsert dengan id dan email wajib non-null
  if (!savedProfile) {
    if (!resolvedEmail) {
      return {
        ok: false,
        error: 'Alamat email sesi aktif tidak ditemukan. Silakan masuk ulang untuk memperbarui profil.'
      };
    }

    const upsertPayload = {
      id: resolvedUserId,
      email: resolvedEmail,
      full_name: fullName,
      phone: phoneValue,
      city_name: cityNameValue
    };

    const { data: upsertedRow, error: upsertError } = await supabase
      .from('profiles')
      .upsert(upsertPayload, { onConflict: 'id' })
      .select('*')
      .single();

    if (upsertError) {
      return {
        ok: false,
        error: formatSupabaseError(upsertError, 'Gagal menyimpan perubahan profil.')
      };
    }
    savedProfile = upsertedRow as UserProfileRecord;
  }

  // Keep auth user metadata in sync best-effort
  void supabase.auth.updateUser({
    data: { full_name: fullName }
  });

  return { ok: true, profile: savedProfile };
}

const ALLOWED_AVATAR_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_AVATAR_SOURCE_BYTES = 15 * 1024 * 1024; // 15 MB
const AVATAR_MAX_DIMENSION = 256;

/**
 * Validasi tipe dan ukuran file gambar avatar sebelum diproses/dipotong.
 * Mengembalikan pesan error string jika tidak valid, atau null jika valid.
 */
export function validateAvatarFile(file: File): string | null {
  const mime = (file.type || '').toLowerCase();
  const hasValidExt = /\.(jpe?g|png|webp)$/i.test(file.name || '');
  if (!ALLOWED_AVATAR_TYPES.has(mime) && !(mime === '' && hasValidExt)) {
    return 'Format foto harus berupa JPG, PNG, atau WEBP.';
  }
  if (file.size > MAX_AVATAR_SOURCE_BYTES) {
    return 'Ukuran file gambar terlalu besar (maksimal 15 MB).';
  }
  return null;
}

/**
 * Resize & kompresi gambar avatar di sisi klien menggunakan HTML5 Canvas
 * menjadi persegi maksimal 256x256 px format JPEG kualitas 0.85.
 */
export async function compressAvatarImage(file: File): Promise<Blob> {
  const validationError = validateAvatarFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const imageEl = new Image();
      imageEl.onload = () => resolve(imageEl);
      imageEl.onerror = () => reject(new Error('Gagal membaca file gambar yang dipilih.'));
      imageEl.src = objectUrl;
    });

    const srcWidth = img.naturalWidth || img.width;
    const srcHeight = img.naturalHeight || img.height;
    if (!srcWidth || !srcHeight) {
      throw new Error('Dimensi gambar tidak valid.');
    }

    // Center-crop ke rasio 1:1 lalu skala ke maksimal 256x256 piksel
    const cropSize = Math.min(srcWidth, srcHeight);
    const cropX = Math.floor((srcWidth - cropSize) / 2);
    const cropY = Math.floor((srcHeight - cropSize) / 2);
    const targetSize = Math.min(AVATAR_MAX_DIMENSION, cropSize);

    const canvas = document.createElement('canvas');
    canvas.width = targetSize;
    canvas.height = targetSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Perangkat tidak mendukung pemrosesan gambar Canvas.');
    }

    // Isi latar hijau zamrud untuk gambar PNG/WEBP transparan sebelum diekspor ke JPEG
    ctx.fillStyle = '#0B2920';
    ctx.fillRect(0, 0, targetSize, targetSize);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, cropX, cropY, cropSize, cropSize, 0, 0, targetSize, targetSize);

    const blob = await new Promise<Blob | null>(resolve =>
      canvas.toBlob(resolve, 'image/jpeg', 0.85)
    );
    if (!blob) {
      throw new Error('Gagal mengompresi gambar profil.');
    }
    return blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Unggah hasil potongan Blob (256x256 JPEG) ke Supabase Storage bucket `seranu-media`
 * pada path `avatars/{user_id}-{timestamp}.jpg` dan simpan URL publik ke kolom `profiles.avatar_url`.
 */
export async function uploadAndSaveCroppedAvatarBlob(
  userId: string,
  croppedBlob: Blob,
  fallbackEmail?: string
): Promise<{ ok: true; avatarUrl: string } | { ok: false; error: string }> {
  try {
    if (!croppedBlob || croppedBlob.size === 0) {
      return {
        ok: false,
        error: 'Hasil potongan foto tidak valid. Silakan coba lagi.'
      };
    }

    let resolvedUserId = userId;
    let resolvedEmail = fallbackEmail ? normalizeEmail(fallbackEmail) : '';
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const sessionUser = sessionData?.session?.user;
      if (sessionUser?.id) resolvedUserId = sessionUser.id;
      if (sessionUser?.email) resolvedEmail = normalizeEmail(sessionUser.email);
    } catch {
      // Gunakan fallback jika sesi tidak dapat dibaca ulang
    }

    const storagePath = `avatars/${resolvedUserId}-${Date.now()}.jpg`;
    const { error: uploadError } = await supabase.storage
      .from(SERANU_AVATAR_BUCKET)
      .upload(storagePath, croppedBlob, {
        contentType: 'image/jpeg',
        cacheControl: '3600',
        upsert: true
      });

    if (uploadError) {
      return {
        ok: false,
        error: formatSupabaseError(
          uploadError,
          'Gagal mengunggah foto profil ke penyimpanan server.'
        )
      };
    }

    const { data: publicUrlData } = supabase.storage
      .from(SERANU_AVATAR_BUCKET)
      .getPublicUrl(storagePath);

    const publicUrl = publicUrlData?.publicUrl?.trim();
    if (!publicUrl || !isSafeHttpUrl(publicUrl)) {
      return {
        ok: false,
        error: 'URL publik foto profil tidak dapat dibuat.'
      };
    }

    // Perbarui kolom avatar_url pada tabel profiles (prefer .update, fallback .upsert dengan email)
    const { data: updatedRow, error: updateError } = await supabase
      .from('profiles')
      .update({ avatar_url: publicUrl })
      .eq('id', resolvedUserId)
      .select('id')
      .maybeSingle();

    if (updateError) {
      return {
        ok: false,
        error: formatSupabaseError(updateError, 'Gagal menyimpan URL foto ke profil akun.')
      };
    }

    if (!updatedRow) {
      if (!resolvedEmail) {
        return {
          ok: false,
          error: 'Alamat email sesi aktif tidak ditemukan untuk menyimpan profil.'
        };
      }
      const { error: upsertError } = await supabase
        .from('profiles')
        .upsert(
          {
            id: resolvedUserId,
            email: resolvedEmail,
            avatar_url: publicUrl
          },
          { onConflict: 'id' }
        );
      if (upsertError) {
        return {
          ok: false,
          error: formatSupabaseError(upsertError, 'Gagal menyimpan URL foto ke profil akun.')
        };
      }
    }

    return { ok: true, avatarUrl: publicUrl };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : formatSupabaseError(err, 'Terjadi kendala saat mengunggah foto profil.')
    };
  }
}

export async function uploadAndSaveUserAvatar(
  userId: string,
  file: File,
  fallbackEmail?: string
): Promise<{ ok: true; avatarUrl: string } | { ok: false; error: string }> {
  try {
    const compressedBlob = await compressAvatarImage(file);
    return await uploadAndSaveCroppedAvatarBlob(userId, compressedBlob, fallbackEmail);
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : formatSupabaseError(err, 'Terjadi kendala saat mengunggah foto profil.')
    };
  }
}

export async function removeUserAvatar(
  userId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    let resolvedUserId = userId;
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session?.user?.id) {
        resolvedUserId = sessionData.session.user.id;
      }
    } catch {
      // Gunakan fallback
    }

    const { error } = await supabase
      .from('profiles')
      .update({ avatar_url: null })
      .eq('id', resolvedUserId);

    if (error) {
      return {
        ok: false,
        error: formatSupabaseError(error, 'Gagal menghapus foto profil dari akun.')
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: formatSupabaseError(err, 'Tidak dapat menghapus foto profil saat ini.')
    };
  }
}

export async function signInWithSupabase(
  rawEmail: string,
  password: string
): Promise<{ ok: true; session: ActiveUserSession } | { ok: false; error: string }> {
  const email = normalizeEmail(rawEmail);
  if (!email) {
    return { ok: false, error: 'Masukkan alamat email Anda terlebih dahulu.' };
  }
  if (!isValidEmail(email)) {
    return { ok: false, error: 'Format alamat email tidak valid. Contoh: nama@email.com' };
  }
  if (!password) {
    return { ok: false, error: 'Masukkan kata sandi Anda terlebih dahulu.' };
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error || !data.user) {
      return {
        ok: false,
        error: formatSupabaseError(error, 'Gagal masuk ke akun SERANU.')
      };
    }

    clearGuestSession();
    const profile = await fetchUserProfile(data.user.id);
    const session = buildSessionFromSupabaseUser(data.user, profile);
    return { ok: true, session };
  } catch (err) {
    return {
      ok: false,
      error: formatSupabaseError(err, 'Tidak dapat terhubung ke server autentikasi.')
    };
  }
}

export async function signUpWithSupabase(params: {
  fullName: string;
  email: string;
  password: string;
}): Promise<
  | { ok: true; session: ActiveUserSession | null; requiresEmailConfirmation: boolean; message?: string }
  | { ok: false; error: string }
> {
  const fullName = params.fullName.trim();
  const email = normalizeEmail(params.email);
  const { password } = params;

  if (!fullName) {
    return { ok: false, error: 'Nama lengkap wajib diisi.' };
  }
  if (fullName.length < 2) {
    return { ok: false, error: 'Nama lengkap minimal terdiri dari 2 karakter.' };
  }
  if (!email) {
    return { ok: false, error: 'Alamat email wajib diisi.' };
  }
  if (!isValidEmail(email)) {
    return { ok: false, error: 'Format alamat email tidak valid. Contoh: nama@email.com' };
  }
  if (!password) {
    return { ok: false, error: 'Kata sandi wajib diisi.' };
  }
  if (password.length < 6) {
    return { ok: false, error: 'Kata sandi minimal terdiri dari 6 karakter.' };
  }

  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName
        }
      }
    });

    if (error) {
      return {
        ok: false,
        error: formatSupabaseError(error, 'Gagal mendaftarkan akun baru.')
      };
    }

    if (!data.user) {
      return {
        ok: false,
        error: 'Pendaftaran tidak dapat diproses saat ini. Silakan coba lagi.'
      };
    }

    // If email confirmation is required by Supabase Auth settings, session will be null
    if (!data.session) {
      return {
        ok: true,
        session: null,
        requiresEmailConfirmation: true,
        message:
          'Pendaftaran berhasil! Silakan periksa kotak masuk email Anda untuk konfirmasi akun, lalu masuk menggunakan email dan kata sandi Anda.'
      };
    }

    clearGuestSession();
    // Wait briefly or fetch profile created by DB trigger; fallback to metadata if trigger is async
    const profile = await fetchUserProfile(data.user.id);
    const session = buildSessionFromSupabaseUser(data.user, profile);
    return { ok: true, session, requiresEmailConfirmation: false };
  } catch (err) {
    return {
      ok: false,
      error: formatSupabaseError(err, 'Tidak dapat terhubung ke server pendaftaran.')
    };
  }
}

export async function signOutFromSupabase(): Promise<void> {
  clearGuestSession();
  try {
    await supabase.auth.signOut();
  } catch {
    // Ensure client state clears even if offline
  }
}
