import React, { useEffect, useState } from 'react';
import { SlideUpModal } from './SlideUpModal';
import {
  HeartHandshake,
  QrCode,
  Copy,
  Check,
  Download,
  X,
  Sparkles,
  ShieldCheck,
  Landmark,
  CheckCircle2,
  Upload,
  Loader2,
  AlertCircle,
  Image as ImageIcon,
  User
} from 'lucide-react';
import { RippleButton } from './RippleButton';
import {
  createZakatDonationRecord,
  saveTodayAmaliyahLog,
  uploadDonationProof,
  ZakatDonationType
} from '../services/supabaseData';
import type { LiveDonationStatusPatch } from '../hooks/useUserLiveSync';
import { formatDonationRefCode } from '../utils/donationFormat';

export type DonationProgramId =
  | 'masjid-pesantren'
  | 'beasiswa-tahfidz'
  | 'pangan-subuh'
  | 'zakat-maal-penghasilan';

export interface SedekahSubuhCardProps {
  cityName?: string;
  userId?: string;
  donorName?: string;
  onDonationRecorded?: () => void;
  prefillProgramId?: DonationProgramId | null;
  prefillAmount?: number | null;
  prefillSourceLabel?: string | null;
  onClearPrefill?: () => void;
  isGuest?: boolean;
  onRequireAuth?: () => void;
  liveDonationUpdates?: Record<string, LiveDonationStatusPatch>;
}

export interface DonationProgram {
  id: DonationProgramId;
  title: string;
  targetNote: string;
}

export const DONATION_PROGRAMS: DonationProgram[] = [
  {
    id: 'masjid-pesantren',
    title: 'Operasional Masjid & Pesantren Mitra',
    targetNote: 'Listrik, air wudhu, kebersihan masjid & sarana mengaji santri'
  },
  {
    id: 'beasiswa-tahfidz',
    title: 'Beasiswa Santri Tahfidz & Yatim',
    targetNote: 'Dukungan makan harian, mushaf Al-Qur\'an & kitab kuning santri'
  },
  {
    id: 'pangan-subuh',
    title: 'Sedekah Pangan, Fidyah & Jumat Berkah',
    targetNote: 'Penyaluran paket makan fidyah fakir miskin & jamaah subuh'
  },
  {
    id: 'zakat-maal-penghasilan',
    title: 'Zakat Penghasilan & Zakat Maal (Asnaf)',
    targetNote: 'Penyaluran zakat wajib kepada 8 golongan mustahiq (asnaf) yang berhak'
  }
];

const QUICK_AMOUNTS = [10000, 25000, 50000, 100000, 250000, 500000];

export const BSI_ACCOUNT_NUMBER = '7148899204';
export const BSI_ACCOUNT_NAME = 'UPZ Koperasi Pesantren SERANU Nusantara';
export const QRIS_NMID = 'ID1026009841275';

/**
 * Generates a deterministic 21x21 QR matrix pattern based on a seed string
 * so the SVG QRIS code looks crisp, realistic, and updates with nominal/program.
 */
export function generateQrMatrix(seedStr: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );
  const reserved: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const placeFinderPattern = (rowOffset: number, colOffset: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = rowOffset + r;
        const cc = colOffset + c;
        if (rr >= 0 && rr < size && cc >= 0 && cc < size) {
          reserved[rr][cc] = true;
          const isOuterBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const isInnerCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          const isInBounds = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          grid[rr][cc] = isInBounds && (isOuterBorder || isInnerCore);
        }
      }
    }
  };

  placeFinderPattern(0, 0);
  placeFinderPattern(0, size - 7);
  placeFinderPattern(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    reserved[6][i] = true;
    reserved[i][6] = true;
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (reserved[r][c]) continue;
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = Math.abs(hash) % 10 < 5;
    }
  }

  return grid;
}

function mapProgramToDonationType(programId: DonationProgramId): ZakatDonationType {
  switch (programId) {
    case 'masjid-pesantren':
    case 'beasiswa-tahfidz':
      return 'donasi_majelis';
    case 'zakat-maal-penghasilan':
      return 'zakat_maal';
    case 'pangan-subuh':
    default:
      return 'sedekah_subuh';
  }
}

export const SedekahSubuhCard: React.FC<SedekahSubuhCardProps> = ({
  cityName = 'Nusantara',
  userId,
  donorName,
  onDonationRecorded,
  prefillProgramId = null,
  prefillAmount = null,
  prefillSourceLabel = null,
  onClearPrefill,
  isGuest = false,
  onRequireAuth,
  liveDonationUpdates
}) => {
  const [selectedProgramId, setSelectedProgramId] = useState<DonationProgramId>(
    prefillProgramId || DONATION_PROGRAMS[0].id
  );
  const [selectedAmount, setSelectedAmount] = useState<number>(
    prefillAmount && prefillAmount > 0 ? prefillAmount : 25000
  );
  const [customAmountInput, setCustomAmountInput] = useState<string>(
    (prefillAmount && prefillAmount > 0 ? prefillAmount : 25000).toLocaleString('id-ID')
  );
  const [paymentMethod, setPaymentMethod] = useState<'qris' | 'bsi'>('qris');
  const [isQrisModalOpen, setIsQrisModalOpen] = useState<boolean>(false);
  const [copiedAccount, setCopiedAccount] = useState<boolean>(false);
  const [copiedRefCode, setCopiedRefCode] = useState<boolean>(false);
  const [infaqConfirmed, setInfaqConfirmed] = useState<boolean>(false);
  const [lastSubmittedDonationId, setLastSubmittedDonationId] = useState<string | null>(null);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
  const [donorNameInput, setDonorNameInput] = useState<string>((donorName || '').trim());
  const [isAnonymousDonor, setIsAnonymousDonor] = useState<boolean>(false);
  const [donorNote, setDonorNote] = useState<string>('');
  const [isSubmittingProof, setIsSubmittingProof] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isLastDonationVerified = Boolean(
    lastSubmittedDonationId &&
      liveDonationUpdates?.[lastSubmittedDonationId]?.status === 'verified'
  );

  // Sinkronkan otomatis nama muzakki/donatur dengan full_name dari tabel profiles pengguna aktif
  useEffect(() => {
    const profileName = (donorName || '').trim();
    if (profileName) {
      setDonorNameInput(profileName);
    }
  }, [donorName]);

  useEffect(() => {
    if (!proofFile) {
      setProofPreviewUrl(null);
      return;
    }
    const objUrl = URL.createObjectURL(proofFile);
    setProofPreviewUrl(objUrl);
    return () => {
      URL.revokeObjectURL(objUrl);
    };
  }, [proofFile]);

  // Automatically sync when prefill values arrive from the Kalkulator Zakat & Fidyah sub-tab
  useEffect(() => {
    if (prefillProgramId) {
      setSelectedProgramId(prefillProgramId);
    }
    if (typeof prefillAmount === 'number' && prefillAmount > 0) {
      const rounded = Math.round(prefillAmount);
      setSelectedAmount(rounded);
      setCustomAmountInput(rounded.toLocaleString('id-ID'));
      setInfaqConfirmed(false);
    }
  }, [prefillProgramId, prefillAmount]);

  const activeProgram =
    DONATION_PROGRAMS.find(p => p.id === selectedProgramId) || DONATION_PROGRAMS[0];

  const effectiveAmount = selectedAmount > 0 ? selectedAmount : 10000;

  const qrMatrix = generateQrMatrix(
    `QRIS-SERANU-${activeProgram.id}-${effectiveAmount}-${QRIS_NMID}`
  );

  const formatRupiah = (amount: number): string => {
    return `Rp ${amount.toLocaleString('id-ID')}`;
  };

  const handleSelectQuickAmount = (amt: number) => {
    setSelectedAmount(amt);
    setCustomAmountInput(amt.toLocaleString('id-ID'));
    setInfaqConfirmed(false);
    if (onClearPrefill) onClearPrefill();
  };

  const handleCustomAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digitsOnly = e.target.value.replace(/\D/g, '');
    if (!digitsOnly) {
      setCustomAmountInput('');
      setSelectedAmount(0);
      setInfaqConfirmed(false);
      return;
    }
    const parsed = parseInt(digitsOnly, 10);
    if (!Number.isNaN(parsed)) {
      const capped = Math.min(parsed, 500000000);
      setSelectedAmount(capped);
      setCustomAmountInput(capped.toLocaleString('id-ID'));
      setInfaqConfirmed(false);
    }
  };

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(BSI_ACCOUNT_NUMBER);
      setCopiedAccount(true);
      setTimeout(() => setCopiedAccount(false), 2200);
    } catch {
      setCopiedAccount(false);
    }
  };

  const handleDownloadQrisSvg = () => {
    const svgEl = document.getElementById('seranu-qris-svg');
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgEl);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `QRIS-Amaliyah-SERANU-${effectiveAmount}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleProofFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setSubmitError(null);
    if (!file) {
      setProofFile(null);
      return;
    }
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    if (!allowed.includes(file.type.toLowerCase())) {
      setSubmitError('Format gambar harus JPG, PNG, atau WEBP.');
      setProofFile(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setSubmitError('Ukuran foto bukti transfer maksimal 5 MB.');
      setProofFile(null);
      return;
    }
    setProofFile(file);
  };

  const handleSubmitDonationConfirmation = async () => {
    if (isGuest || !userId) {
      onRequireAuth?.();
      return;
    }

    const trimmedDonorName = donorNameInput.trim();
    if (!isAnonymousDonor && !trimmedDonorName) {
      setSubmitError(
        'Mohon isi Nama Muzakki / Donatur atau centang opsi sembunyikan nama (Hamba Allah).'
      );
      return;
    }

    if (!proofFile) {
      setSubmitError('Mohon unggah foto bukti transfer terlebih dahulu sebelum konfirmasi.');
      return;
    }

    setIsSubmittingProof(true);
    setSubmitError(null);

    const uploadRes = await uploadDonationProof(userId, proofFile);
    if (!uploadRes.ok) {
      setIsSubmittingProof(false);
      setSubmitError(uploadRes.error);
      return;
    }

    const finalDonorName = isAnonymousDonor ? 'Hamba Allah' : trimmedDonorName;
    const donationType = mapProgramToDonationType(activeProgram.id);
    const insertRes = await createZakatDonationRecord({
      userId,
      type: donationType,
      programName: activeProgram.title,
      amount: effectiveAmount,
      paymentMethod,
      proofUrl: uploadRes.publicUrl,
      donorName: finalDonorName,
      notes: donorNote.trim() || `Wilayah ${cityName}`
    });

    if (!insertRes.ok) {
      setIsSubmittingProof(false);
      setSubmitError(insertRes.error);
      return;
    }

    // Record daily sedekah_subuh log to amaliyah_logs (best effort)
    void saveTodayAmaliyahLog(
      userId,
      'sedekah_subuh',
      {
        programId: activeProgram.id,
        programName: activeProgram.title,
        donorName: finalDonorName,
        amount: effectiveAmount,
        paymentMethod,
        recordedAt: new Date().toISOString()
      },
      { amount: effectiveAmount, is_completed: true }
    );

    setIsSubmittingProof(false);
    setLastSubmittedDonationId(insertRes.record.id);
    setInfaqConfirmed(true);
    setProofFile(null);
    setDonorNote('');
    setDonorNameInput((donorName || '').trim());
    setIsAnonymousDonor(false);
    onDonationRecorded?.();
  };

  return (
    <>
      <section
        aria-label="Formulir Donasi Amaliyah Pagi"
        className="rounded-3xl bg-[#0B2920]/90 backdrop-blur-md border border-[#D4AF37]/35 p-5 sm:p-6 shadow-xl space-y-5"
      >
        {/* Pita Konfirmasi Otomatis saat Diisi dari Sub-Tab Kalkulator Zakat & Fidyah */}
        {prefillSourceLabel && (
          <div className="rounded-2xl bg-[#154636] border border-[#D4AF37] p-3.5 flex items-start justify-between gap-3 shadow-md">
            <div className="flex items-start gap-2.5 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
              <div className="text-xs text-[#F7F4EB] leading-relaxed">
                <span className="font-bold text-[#FFE57F]">Terisi Otomatis dari Kalkulator:</span>{' '}
                Program <strong>{activeProgram.title}</strong> dengan nominal{' '}
                <strong className="font-mono-tabular text-[#FFE57F]">
                  {formatRupiah(selectedAmount)}
                </strong>{' '}
                ({prefillSourceLabel}).
              </div>
            </div>
            {onClearPrefill && (
              <button
                type="button"
                onClick={onClearPrefill}
                aria-label="Tutup pemberitahuan kalkulator"
                className="text-[#B7C4BC] hover:text-[#F7F4EB] p-1 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Header Kartu Amaliyah Pagi */}
        <div className="space-y-3">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#10362A] border border-[#D4AF37]/35 flex items-center justify-center text-[#D4AF37] shrink-0">
              <HeartHandshake className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="text-base sm:text-lg font-bold text-[#D4AF37] leading-tight">
                Amaliyah Pagi &amp; Penyaluran Ibadah
              </div>
              <div className="text-xs text-[#EAE3D2]/90 mt-0.5 leading-snug">
                Operasional Masjid, Pesantren Mitra, Zakat &amp; Fidyah Wilayah {cityName}
              </div>
            </div>
          </div>

          <div className="pt-2.5 border-t border-[#1B4A39]/70">
            <h2 className="text-base sm:text-lg font-bold text-[#F7F4EB] leading-snug">
              Sedekah Subuh, Infaq, Zakat &amp; Fidyah
            </h2>
            <p className="text-xs sm:text-sm text-[#B7C4BC] mt-1 leading-relaxed">
              Pilih program penyaluran dan nominal amaliyah Anda untuk disalurkan melalui QRIS Standar Nasional atau Transfer Bank Syariah Indonesia (BSI).
            </p>
          </div>
        </div>

        {/* 1. Pilihan Program / Kategori Donasi */}
        <div className="space-y-2.5">
          <span className="block text-xs font-semibold text-[#D4AF37]">
            1. Pilih Program Penyaluran Amaliyah:
          </span>
          <div
            role="radiogroup"
            aria-label="Pilih Program Penyaluran Amaliyah"
            className="grid grid-cols-2 gap-2 sm:gap-2.5"
          >
            {DONATION_PROGRAMS.map(prog => {
              const isSelected = prog.id === selectedProgramId;
              return (
                <RippleButton
                  key={prog.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => {
                    setSelectedProgramId(prog.id);
                    setInfaqConfirmed(false);
                  }}
                  className={`p-2.5 sm:p-3.5 rounded-2xl text-left border transition-all cursor-pointer flex items-start gap-2 sm:gap-2.5 h-full ${
                    isSelected
                      ? 'bg-[#154636] border-[#D4AF37] shadow-[0_0_12px_rgba(212,175,55,0.16)]'
                      : 'bg-[#10362A]/70 border-[#1B4A39] hover:border-[#D4AF37]/45'
                  }`}
                >
                  {/* Indikator Radio Button di Sisi Kiri */}
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 w-4 h-4 sm:w-[18px] sm:h-[18px] rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? 'border-[#D4AF37] bg-[#D4AF37]/15'
                        : 'border-[#B7C4BC]/50 bg-[#061A14]/50'
                    }`}
                  >
                    {isSelected && <span className="w-2 h-2 rounded-full bg-[#D4AF37]" />}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-[11px] sm:text-sm font-bold leading-snug ${
                        isSelected ? 'text-[#FFE57F]' : 'text-[#F7F4EB]'
                      }`}
                    >
                      {prog.title}
                    </div>
                    <div className="text-[10px] sm:text-[11px] text-[#B7C4BC] mt-1 leading-snug">
                      {prog.targetNote}
                    </div>
                  </div>
                </RippleButton>
              );
            })}
          </div>
        </div>

        {/* 2. Pilihan Nominal Cepat & Input Nominal Bebas */}
        <div className="space-y-2.5">
          <span className="block text-xs font-semibold text-[#D4AF37]">
            2. Pilih Nominal Cepat atau Ketik Nominal Bebas:
          </span>
          <div className="flex items-center overflow-x-auto gap-2 scrollbar-hide pb-0.5">
            {QUICK_AMOUNTS.map(amt => {
              const isSelected = selectedAmount === amt;
              return (
                <RippleButton
                  key={amt}
                  type="button"
                  rippleColor={isSelected ? 'rgba(6, 26, 20, 0.25)' : 'rgba(212, 175, 55, 0.35)'}
                  onClick={() => handleSelectQuickAmount(amt)}
                  className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-mono-tabular font-bold border transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#D4AF37] text-[#061A14] border-[#D4AF37] shadow-sm'
                      : 'bg-[#10362A] text-[#EAE3D2] border-[#1B4A39] hover:border-[#D4AF37]/50'
                  }`}
                >
                  {amt >= 1000 ? `Rp ${amt / 1000}rb` : formatRupiah(amt)}
                </RippleButton>
              );
            })}
          </div>

          {/* Input Nominal Bebas */}
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-[#D4AF37] select-none pointer-events-none">
              Rp
            </span>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9.]*"
              value={customAmountInput}
              onChange={handleCustomAmountChange}
              placeholder="Ketik nominal amaliyah lainnya..."
              aria-label="Masukkan nominal amaliyah dalam Rupiah"
              className="w-full min-h-[48px] pl-11 pr-20 py-2.5 rounded-2xl bg-[#061A14]/90 border border-[#1B4A39] focus:border-[#D4AF37] text-sm sm:text-base font-mono-tabular font-bold text-[#F7F4EB] placeholder:font-sans placeholder:font-normal placeholder:text-xs placeholder:text-[#B7C4BC]/60 outline-none transition-colors"
            />
            {customAmountInput && (
              <button
                type="button"
                onClick={() => {
                  setCustomAmountInput('');
                  setSelectedAmount(0);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg text-[11px] font-medium text-[#B7C4BC] hover:text-[#F7F4EB] bg-[#10362A]/80 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* 3. Pilihan Metode Pembayaran */}
        <div className="space-y-2.5">
          <span className="block text-xs font-semibold text-[#D4AF37]">
            3. Pilih Metode Pembayaran:
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setPaymentMethod('qris')}
              className={`p-3.5 rounded-2xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                paymentMethod === 'qris'
                  ? 'bg-[#154636] border-[#D4AF37] shadow-sm'
                  : 'bg-[#10362A]/70 border-[#1B4A39] hover:border-[#D4AF37]/40'
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-[#061A14]/60 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37] shrink-0">
                <QrCode className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-[#F7F4EB]">
                  QRIS Nasional (Instan)
                </div>
                <div className="text-[11px] text-[#B7C4BC] truncate">
                  Semua Mobile Banking &amp; E-Wallet
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setPaymentMethod('bsi')}
              className={`p-3.5 rounded-2xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                paymentMethod === 'bsi'
                  ? 'bg-[#154636] border-[#D4AF37] shadow-sm'
                  : 'bg-[#10362A]/70 border-[#1B4A39] hover:border-[#D4AF37]/40'
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-[#061A14]/60 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37] shrink-0">
                <Landmark className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-[#F7F4EB]">
                  Transfer Bank BSI
                </div>
                <div className="text-[11px] text-[#B7C4BC] truncate">
                  No. Rek {BSI_ACCOUNT_NUMBER} (Kode 451)
                </div>
              </div>
            </button>
          </div>

          {paymentMethod === 'bsi' && (
            <div className="rounded-2xl bg-[#061A14]/80 border border-[#D4AF37]/35 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[11px] text-[#B7C4BC]">
                  Rekening Resmi Bank Syariah Indonesia (Kode 451)
                </div>
                <div className="text-base font-mono-tabular font-extrabold text-[#FFE57F] mt-0.5">
                  {BSI_ACCOUNT_NUMBER}
                </div>
                <div className="text-xs text-[#EAE3D2] mt-0.5">a.n. {BSI_ACCOUNT_NAME}</div>
              </div>
              <button
                type="button"
                onClick={handleCopyAccount}
                className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#10362A] border border-[#D4AF37]/45 hover:border-[#D4AF37] text-xs font-bold text-[#D4AF37] flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {copiedAccount ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Nomor Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin Rekening</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* 4. Tombol Konfirmasi Penyaluran Utama */}
        <div>
          <RippleButton
            type="button"
            rippleColor="rgba(6, 26, 20, 0.25)"
            onClick={() => {
              if (isGuest) {
                onRequireAuth?.();
                return;
              }
              if (selectedAmount <= 0) {
                setSelectedAmount(10000);
                setCustomAmountInput((10000).toLocaleString('id-ID'));
              }
              if (!donorNameInput.trim() && donorName?.trim()) {
                setDonorNameInput(donorName.trim());
              }
              setIsAnonymousDonor(false);
              setLastSubmittedDonationId(null);
              setInfaqConfirmed(false);
              setSubmitError(null);
              setProofFile(null);
              setIsQrisModalOpen(true);
            }}
            className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-gradient-to-br from-[#DFBE58] via-[#D4AF37] to-[#B89225] hover:brightness-105 text-[#061A14] border border-[#F3DFA2]/50 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg"
          >
            <QrCode className="w-4 h-4 shrink-0" />
            <span>Konfirmasi &amp; Salurkan Sekarang</span>
          </RippleButton>
        </div>
      </section>

      {/* Modal Pembayaran QRIS Nasional & Konfirmasi Infaq Pesantren */}
      <SlideUpModal
        isOpen={isQrisModalOpen}
        onClose={() => setIsQrisModalOpen(false)}
        ariaLabel={`QRIS Amaliyah ${formatRupiah(selectedAmount)}`}
        panelClassName="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#0B2920] border-t sm:border border-[#D4AF37]/40 px-6 pt-3 pb-8 max-h-[90vh] overflow-y-auto shadow-2xl space-y-5"
      >
              <div className="w-11 h-1.5 bg-[#1B4A39] rounded-full mx-auto mb-2" />

              <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#1B4A39]">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37]">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>QRIS Standar Pembayaran Nasional</span>
                  </div>
                  <h3 className="text-lg font-bold text-[#F7F4EB] mt-0.5">
                    Amaliyah — {formatRupiah(selectedAmount)}
                  </h3>
                  <p className="text-xs text-[#B7C4BC] mt-0.5">{activeProgram.title}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsQrisModalOpen(false)}
                  aria-label="Tutup QRIS"
                  className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37] text-[#EAE3D2] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Kartu Kode QRIS Visual */}
              <div className="rounded-2xl bg-[#F7F4EB] text-[#061A14] p-5 shadow-inner flex flex-col items-center">
                <div className="w-full flex items-center justify-between border-b border-[#061A14]/15 pb-2.5 mb-3">
                  <div>
                    <div className="text-xs font-extrabold tracking-wider text-[#061A14]">
                      QRIS · GPN
                    </div>
                    <div className="text-[11px] font-semibold text-[#123D2F]">
                      {BSI_ACCOUNT_NAME}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-[#061A14]/70 font-mono-tabular">
                      NMID: {QRIS_NMID}
                    </div>
                    <div className="text-xs font-bold font-mono-tabular text-[#0B2920]">
                      {formatRupiah(selectedAmount)}
                    </div>
                  </div>
                </div>

                {/* SVG QR Code */}
                <div className="p-3 bg-white rounded-2xl border border-[#061A14]/15 shadow-sm">
                  <svg
                    id="seranu-qris-svg"
                    viewBox="0 0 230 230"
                    className="w-48 h-48 sm:w-52 sm:h-52"
                    role="img"
                    aria-label={`Kode QRIS Amaliyah ${formatRupiah(selectedAmount)}`}
                  >
                    <rect width="230" height="230" rx="12" fill="#FFFFFF" />
                    {qrMatrix.map((row, rIdx) =>
                      row.map((cell, cIdx) =>
                        cell ? (
                          <rect
                            key={`${rIdx}-${cIdx}`}
                            x={10 + cIdx * 10}
                            y={10 + rIdx * 10}
                            width="9.2"
                            height="9.2"
                            rx="1.5"
                            fill="#061A14"
                          />
                        ) : null
                      )
                    )}
                    <rect
                      x="92"
                      y="92"
                      width="46"
                      height="46"
                      rx="10"
                      fill="#0B2920"
                      stroke="#D4AF37"
                      strokeWidth="2.5"
                    />
                    <text
                      x="115"
                      y="119"
                      textAnchor="middle"
                      fill="#D4AF37"
                      fontSize="10"
                      fontWeight="bold"
                    >
                      QRIS
                    </text>
                  </svg>
                </div>

                <p className="text-[11px] text-[#061A14]/80 text-center mt-3 leading-snug">
                  Pindai melalui aplikasi{' '}
                  <strong>BSI Mobile, Livin&apos;, BCA, BRImo, GoPay, DANA, OVO</strong>, atau
                  dompet digital pendukung QRIS lainnya.
                </p>
              </div>

              {/* Alternatif Rekening Bank Syariah Indonesia (BSI) */}
              <div className="rounded-2xl bg-[#10362A] border border-[#1B4A39] p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#B7C4BC]">Transfer Bank Syariah Indonesia (BSI):</span>
                  <span className="font-semibold text-[#D4AF37]">Kode Bank 451</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-base font-mono-tabular font-bold text-[#F7F4EB]">
                      {BSI_ACCOUNT_NUMBER}
                    </div>
                    <div className="text-[11px] text-[#B7C4BC]">a.n. {BSI_ACCOUNT_NAME}</div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyAccount}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#0B2920] border border-[#D4AF37]/40 hover:border-[#D4AF37] text-xs font-semibold text-[#D4AF37] flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {copiedAccount ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin Rek</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Unggah Foto Bukti Transfer & Konfirmasi ke Database */}
              {infaqConfirmed ? (
                <div
                  className={`rounded-2xl p-4 space-y-2.5 text-center border transition-colors ${
                    isLastDonationVerified
                      ? 'bg-emerald-900/55 border-emerald-400/70'
                      : 'bg-[#154636] border-[#D4AF37]'
                  }`}
                >
                  <div
                    className={`flex items-center justify-center gap-1.5 text-xs font-bold ${
                      isLastDonationVerified ? 'text-emerald-300' : 'text-[#D4AF37]'
                    }`}
                  >
                    {isLastDonationVerified ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Terverifikasi oleh Pengurus</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Bukti Terkirim · Menunggu Verifikasi</span>
                      </>
                    )}
                  </div>
                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-arabic text-xl text-[#F7F4EB] leading-relaxed"
                  >
                    آجَرَكَ اللّٰهُ فِيْمَا أَعْطَيْتَ، وَبَارَكَ فِيْمَا أَبْقَيْتَ وَجَعَلَهُ لَكَ طَهُوْرًا
                  </p>
                  <p className="text-xs text-[#EAE3D2] leading-relaxed">
                    {isLastDonationVerified ? (
                      <>
                        Alhamdulillah, pembayaran amaliyah Anda telah diverifikasi oleh pengurus dan
                        tercatat dengan status <strong className="text-emerald-300">Terverifikasi</strong>.
                      </>
                    ) : (
                      <>
                        Jazakumullahu khairan katsiran. Konfirmasi amaliyah Anda telah tersimpan di
                        riwayat transaksi dengan status <strong>Menunggu Verifikasi</strong>.
                      </>
                    )}
                  </p>
                  {lastSubmittedDonationId && (
                    <div className="pt-1 flex items-center justify-center">
                      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#08221A]/90 border border-[#D4AF37]/40 text-xs">
                        <span className="text-[#B7C4BC]">Kode Referensi:</span>
                        <span className="font-mono-tabular font-extrabold text-[#FFE57F]">
                          {formatDonationRefCode(lastSubmittedDonationId)}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(
                                formatDonationRefCode(lastSubmittedDonationId)
                              );
                              setCopiedRefCode(true);
                              window.setTimeout(() => setCopiedRefCode(false), 2200);
                            } catch {
                              setCopiedRefCode(false);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#10362A] hover:bg-[#174E3B] border border-[#D4AF37]/40 text-[11px] font-semibold text-[#D4AF37] cursor-pointer transition-colors"
                        >
                          {copiedRefCode ? (
                            <>
                              <Check className="w-3 h-3" />
                              <span>Tersalin</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Salin</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3.5 pt-1">
                  {/* Form Unggah Bukti Transfer */}
                  <div className="rounded-2xl bg-[#08221A] border border-[#1B4A39] p-3.5 space-y-3">
                    {/* Nama Muzakki / Donatur + Opsi Anonim */}
                    <div className="space-y-2 pb-2.5 border-b border-[#1B4A39]/80">
                      <label
                        htmlFor="sedekah-donor-name-modal"
                        className="block text-xs font-bold text-[#D4AF37]"
                      >
                        Nama Muzakki / Donatur
                      </label>
                      <div className="relative">
                        <User className="w-3.5 h-3.5 text-[#D4AF37] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="sedekah-donor-name-modal"
                          type="text"
                          value={donorNameInput}
                          onChange={e => setDonorNameInput(e.target.value)}
                          maxLength={80}
                          placeholder="Masukkan nama muzakki / donatur..."
                          disabled={isSubmittingProof}
                          className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl bg-[#061A14] border border-[#1B4A39] focus:border-[#D4AF37] text-xs font-semibold text-[#F7F4EB] placeholder:font-normal placeholder-[#B7C4BC]/55 outline-none"
                        />
                      </div>
                      <label className="flex items-start gap-2 cursor-pointer select-none pt-0.5">
                        <input
                          type="checkbox"
                          checked={isAnonymousDonor}
                          onChange={e => setIsAnonymousDonor(e.target.checked)}
                          disabled={isSubmittingProof}
                          className="mt-0.5 w-4 h-4 rounded accent-[#D4AF37] cursor-pointer shrink-0"
                        />
                        <span className="text-[11px] text-[#EAE3D2] leading-snug">
                          Sembunyikan nama di laporan publik (tampilkan sebagai{' '}
                          <strong className="text-[#FFE57F]">Hamba Allah</strong>)
                        </span>
                      </label>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="sedekah-proof-input"
                        className="text-xs font-bold text-[#D4AF37] flex items-center gap-1.5"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Unggah Bukti Transfer (JPG/PNG/WEBP)</span>
                      </label>
                      {proofFile && (
                        <button
                          type="button"
                          onClick={() => setProofFile(null)}
                          className="text-[11px] font-semibold text-rose-300 hover:text-rose-200 cursor-pointer"
                        >
                          Hapus
                        </button>
                      )}
                    </div>

                    <input
                      id="sedekah-proof-input"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleProofFileChange}
                      disabled={isSubmittingProof}
                      className="block w-full text-xs text-[#EAE3D2] file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border file:border-[#D4AF37]/40 file:text-xs file:font-semibold file:bg-[#10362A] file:text-[#D4AF37] hover:file:bg-[#154636] file:cursor-pointer cursor-pointer"
                    />

                    {proofPreviewUrl && proofFile && (
                      <div className="flex items-center gap-3 rounded-xl bg-[#0B2920] border border-[#D4AF37]/30 p-2.5">
                        <img
                          src={proofPreviewUrl}
                          alt="Pratinjau bukti transfer"
                          className="w-12 h-12 rounded-lg object-cover border border-[#1B4A39] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-[#F7F4EB] truncate flex items-center gap-1">
                            <ImageIcon className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                            <span className="truncate">{proofFile.name}</span>
                          </div>
                          <div className="text-[11px] text-[#B7C4BC]">
                            {(proofFile.size / 1024).toFixed(0)} KB · Siap dikirim
                          </div>
                        </div>
                      </div>
                    )}

                    <input
                      type="text"
                      value={donorNote}
                      onChange={e => setDonorNote(e.target.value)}
                      maxLength={140}
                      placeholder="Catatan / doa khusus (opsional)..."
                      disabled={isSubmittingProof}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#061A14] border border-[#1B4A39] focus:border-[#D4AF37] text-xs text-[#F7F4EB] placeholder-[#B7C4BC]/55 outline-none"
                    />
                  </div>

                  {submitError && (
                    <div
                      role="alert"
                      className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2.5 flex items-start gap-2 text-xs text-rose-200"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
                      <span className="leading-relaxed">{submitError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleDownloadQrisSvg}
                      disabled={isSubmittingProof}
                      className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[#10362A] border border-[#D4AF37]/40 hover:border-[#D4AF37] text-xs font-semibold text-[#D4AF37] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Simpan QRIS</span>
                    </button>

                    <button
                      type="button"
                      disabled={isSubmittingProof}
                      onClick={() => void handleSubmitDonationConfirmation()}
                      className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C76B] text-xs font-bold text-[#061A14] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {isSubmittingProof ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Mengirim...</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Konfirmasi &amp; Kirim</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
      </SlideUpModal>
    </>
  );
};
