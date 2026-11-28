/**
 * Bersihkan tanda baca berlebih di akhir hasil SpeechRecognition (misal titik/tanda seru)
 * sambil tetap mempertahankan teks asli yang diucapkan pengguna di kotak pencarian.
 */
export function cleanVoiceTranscript(raw: string): string {
  return raw.trim().replace(/[.,!?;:]+$/g, '').trim();
}

/**
 * Normalisasi teks pencarian untuk daftar Surah Al-Qur'an dan Doa Harian
 * agar variasi tanda hubung, apostrof, spasi, perintah suara, dan ejaan fonetik
 * bahasa Indonesia tetap cocok secara akurat.
 */
export function normalizeSearchText(text: string): string {
  if (!text) return '';

  // 1. Ubah ke huruf kecil dan hilangkan diakritik Latin (â -> a, î -> i, û -> u, dst.)
  let normalized = text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  // 2. Hapus kata awalan perintah suara secara berulang jika diikuti kata/angka lain
  const leadingCommandPattern = /^(?:buka|cari|surat|surah|qs\.?|nomor|no\.?)\s+(?=\S)/i;
  let prev = '';
  while (normalized !== prev) {
    prev = normalized;
    normalized = normalized.replace(leadingCommandPattern, '').trim();
  }

  // 3. Hapus tanda hubung, apostrof/petik, titik, tanda baca ringan, dan seluruh spasi
  normalized = normalized.replace(/[-'’`‘ʻʼ.,!?;:\s]/g, '');

  // 4. Normalisasi fonetik ringan untuk variasi transkripsi suara bahasa Indonesia
  normalized = normalized
    .replace(/a{2,}/g, 'a')
    .replace(/i{2,}/g, 'i')
    .replace(/u{2,}/g, 'u')
    .replace(/kh/g, 'k')
    .replace(/s[yh]/g, 's')
    .replace(/dz/g, 'z');

  return normalized;
}
