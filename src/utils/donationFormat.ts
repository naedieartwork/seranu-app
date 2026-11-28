/**
 * Utilitas pemformatan nama donatur publik (masking sebagian) dan kode referensi transaksi 4 karakter.
 */

/**
 * Menyensor sebagian setiap kata pada nama donatur untuk tampilan Laporan Transparansi Publik.
 * - Jika isAnonymous === true, kosong, atau 'Hamba Allah', selalu kembalikan 'Hamba Allah'.
 * - Untuk non-anonim, pertahankan maksimal 3 huruf pertama tiap kata dan ganti sisanya dengan '*'.
 *   Contoh:
 *   - "Naedie Zunaedien" -> "Nae*** Zun******"
 *   - "Zayyna Zwen"      -> "Zay*** Zwe*"
 */
export function formatPublicDonorName(
  donorName?: string | null,
  isAnonymous?: boolean
): string {
  if (isAnonymous === true) return 'Hamba Allah';

  const trimmed = (donorName || '').trim();
  if (!trimmed || trimmed.toLowerCase() === 'hamba allah') {
    return 'Hamba Allah';
  }

  return trimmed
    .split(/\s+/)
    .map(word => {
      const chars = Array.from(word);
      const len = chars.length;
      if (len <= 1) return '*';
      if (len === 2) return `${chars[0]}*`;
      if (len === 3) return `${chars.slice(0, 2).join('')}*`;
      const visibleCount = 3;
      return `${chars.slice(0, visibleCount).join('')}${'*'.repeat(len - visibleCount)}`;
    })
    .join(' ');
}

/**
 * Membuat kode referensi singkat 4 karakter kapital (#XXXX) dari 4 karakter terakhir ID transaksi.
 */
export function formatDonationRefCode(donationId?: string | null): string {
  const clean = String(donationId || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .trim();
  if (!clean) return '#0000';
  return `#${clean.slice(-4).toUpperCase()}`;
}
