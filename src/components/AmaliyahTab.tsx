import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  HeartHandshake,
  FileSpreadsheet,
  Calculator,
  BookOpen,
  Utensils,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Coins,
  Scale,
  QrCode,
  Landmark,
  ShieldCheck,
  Copy,
  Check,
  Download,
  Sparkles,
  X,
  Upload,
  Loader2,
  AlertCircle,
  RefreshCw,
  Image as ImageIcon,
  ExternalLink,
  Wheat,
  Globe,
  Clock,
  User
} from 'lucide-react';
import { IndonesianCity, TabId } from '../types/islamic';
import {
  BSI_ACCOUNT_NAME,
  BSI_ACCOUNT_NUMBER,
  DonationProgramId,
  generateQrMatrix,
  QRIS_NMID,
  SedekahSubuhCard
} from './SedekahSubuhCard';
import { MajelisPartnerSlot } from './MajelisPartnerSlot';
import { RippleButton } from './RippleButton';
import { SlideUpModal } from './SlideUpModal';
import { isSafeHttpUrl } from '../lib/supabase';
import {
  createZakatDonationRecord,
  fetchPublicTransparencyReports,
  fetchUserDonationHistory,
  uploadDonationProof,
  ZakatDonationRecord,
  ZakatDonationType
} from '../services/supabaseData';
import {
  formatDonationRefCode,
  formatPublicDonorName
} from '../utils/donationFormat';

import type { LiveDonationStatusPatch } from '../hooks/useUserLiveSync';

export type AmaliyahSubTab = 'donasi' | 'laporan' | 'kalkulator';
export type CalculatorMode = 'zakat-fitrah' | 'fidyah' | 'zakat-penghasilan' | 'zakat-maal';

export interface AmaliyahDonationPrefill {
  programId: DonationProgramId;
  amount: number;
  sourceLabel: string;
}

interface AmaliyahTabProps {
  selectedCity: IndonesianCity;
  userId?: string;
  userName?: string;
  initialSubTab?: AmaliyahSubTab | null;
  onConsumeInitialSubTab?: () => void;
  standaloneCalculatorMode?: boolean;
  externalPrefill?: AmaliyahDonationPrefill | null;
  onConsumeExternalPrefill?: () => void;
  onExternalProceedToDonation?: (prefill: AmaliyahDonationPrefill) => void;
  onNavigateTab?: (tab: TabId) => void;
  isGuest?: boolean;
  onRequireAuth?: () => void;
  donationsSyncVersion?: number;
  liveDonationUpdates?: Record<string, LiveDonationStatusPatch>;
}

function formatDonationTypeLabel(rawType: string): string {
  switch (rawType) {
    case 'zakat_fitrah':
      return 'Zakat Fitrah';
    case 'zakat_maal':
      return 'Zakat Maal';
    case 'zakat_penghasilan':
      return 'Zakat Penghasilan';
    case 'fidyah':
      return 'Fidyah Puasa';
    case 'sedekah_subuh':
      return 'Sedekah Subuh';
    case 'donasi_majelis':
      return 'Donasi Majelis';
    default:
      return rawType.replace(/_/g, ' ');
  }
}

function formatShortTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

const MosqueMinimalIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 2.5v2" />
    <path d="M6 12c0-3.5 2.7-6 6-6s6 2.5 6 6" />
    <path d="M4 12h16v8H4z" />
    <path d="M10 20v-4a2 2 0 0 1 4 0v4" />
    <path d="M2 20h20" />
  </svg>
);

const REALISASI_REPORTS = [
  {
    id: 'operasional-masjid',
    category: 'Operasional Masjid & Pesantren',
    period: 'Laporan Realisasi Bulan Ini',
    headline: 'Perawatan Sarana Ibadah & Air Bersih Wudhu 14 Masjid Mitra',
    photoUrl:
      'https://images.unsplash.com/photo-1584551246679-0daf3d275d0f?auto=format&fit=crop&w=900&q=80',
    fallbackPhotoUrl:
      'https://images.unsplash.com/photo-1542816417-0983c9c9ad53?auto=format&fit=crop&w=900&q=80',
    photoAlt: 'Suasana ruang utama ibadah masjid dan fasilitas tempat wudhu mitra SERANU',
    description:
      'Penyaluran dana operasional listrik ruang salat utama, instalasi pompa air wudhu, serta pengadaan sajadah dan lampu penerangan asrama mengaji santri.',
    disbursedAmount: 'Rp 18.450.000',
    remainingAmount: 'Rp 3.150.000',
    beneficiarySummary: '14 Masjid & Mushola Mitra (Wilayah Nusantara)',
    statusBadge: '100% Terealisasi'
  },
  {
    id: 'beasiswa-tahfidz',
    category: 'Beasiswa Santri',
    period: 'Laporan Realisasi Bulan Ini',
    headline: 'Dukungan Gizi Harian, Mushaf Hafalan & Kitab Kuning Santri',
    photoUrl:
      'https://images.unsplash.com/photo-1609599006353-e629aaabfeae?auto=format&fit=crop&w=900&q=80',
    fallbackPhotoUrl:
      'https://images.unsplash.com/photo-1585036156171-384164a8c675?auto=format&fit=crop&w=900&q=80',
    photoAlt: "Mushaf Al-Qur'an dan kegiatan mengaji santri tahfidz penerima beasiswa",
    description:
      "Realisasi pemenuhan kebutuhan makan harian santri, wakaf mushaf Al-Qur'an pojok standar hafalan, serta kitab turats bagi santri tahfidz dan yatim dhuafa.",
    disbursedAmount: 'Rp 24.800.000',
    remainingAmount: 'Rp 4.650.000',
    beneficiarySummary: '68 Santri Tahfidz & Yatim Dhuafa Mukim',
    statusBadge: 'Tersalurkan Rutin'
  },
  {
    id: 'sedekah-pangan',
    category: 'Sedekah Pangan',
    period: 'Laporan Realisasi Bulan Ini',
    headline: 'Distribusi Paket Sarapan Jamaah Subuh & Santapan Jumat Berkah',
    photoUrl:
      'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80',
    fallbackPhotoUrl:
      'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80',
    photoAlt: 'Paket hidangan makanan bergizi untuk sedekah pangan jamaah Subuh dan Jumat Berkah',
    description:
      'Pembagian paket makanan hangat selepas kajian Subuh berjamaah, hidangan buka puasa sunnah Senin–Kamis di pesantren, serta paket pangan bagi pekerja harian.',
    disbursedAmount: 'Rp 12.600.000',
    remainingAmount: 'Rp 2.400.000',
    beneficiarySummary: '1.260 Paket Pangan Jamaah Subuh & Pekerja Harian',
    statusBadge: 'Terealisasi Setiap Pekan'
  }
];

function parseNumericDigits(str: string): number {
  const digits = str.replace(/\D/g, '');
  if (!digits) return 0;
  const num = parseInt(digits, 10);
  return Number.isNaN(num) ? 0 : num;
}

function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

export const AmaliyahTab: React.FC<AmaliyahTabProps> = ({
  selectedCity,
  userId,
  userName,
  initialSubTab,
  onConsumeInitialSubTab,
  standaloneCalculatorMode = false,
  externalPrefill,
  onConsumeExternalPrefill,
  isGuest = false,
  onRequireAuth,
  donationsSyncVersion = 0,
  liveDonationUpdates
}) => {
  // 3 Sub-Tab Utama: 'donasi' (Default), 'laporan', 'kalkulator'
  const [activeSubTab, setActiveSubTab] = useState<AmaliyahSubTab>(
    standaloneCalculatorMode ? 'kalkulator' : initialSubTab || 'donasi'
  );

  useEffect(() => {
    if (standaloneCalculatorMode) {
      setActiveSubTab('kalkulator');
      return;
    }
    if (initialSubTab) {
      setActiveSubTab(initialSubTab);
      onConsumeInitialSubTab?.();
    }
  }, [initialSubTab, onConsumeInitialSubTab, standaloneCalculatorMode]);

  // Riwayat Transaksi Pribadi & Laporan Transparansi Donasi Publik (Supabase: zakat_and_donations)
  const [userHistory, setUserHistory] = useState<ZakatDonationRecord[]>([]);
  const [isLoadingUserHistory, setIsLoadingUserHistory] = useState<boolean>(false);
  const [userHistoryError, setUserHistoryError] = useState<string | null>(null);

  const [publicReports, setPublicReports] = useState<ZakatDonationRecord[]>([]);
  const [isLoadingPublicReports, setIsLoadingPublicReports] = useState<boolean>(false);
  const [publicReportsError, setPublicReportsError] = useState<string | null>(null);

  const refreshDonationRecords = async (silent = false) => {
    if (!silent) {
      setIsLoadingPublicReports(true);
      setPublicReportsError(null);
      if (userId && !isGuest) {
        setIsLoadingUserHistory(true);
        setUserHistoryError(null);
      }
    }

    const [historyRes, publicRes] = await Promise.all([
      userId && !isGuest
        ? fetchUserDonationHistory(userId)
        : Promise.resolve({ records: [] as ZakatDonationRecord[], error: null }),
      fetchPublicTransparencyReports()
    ]);

    if (userId && !isGuest) {
      if (!silent || !historyRes.error) {
        setUserHistory(historyRes.records);
      }
      if (!silent) {
        setUserHistoryError(historyRes.error);
        setIsLoadingUserHistory(false);
      }
    }
    if (!silent || !publicRes.error) {
      setPublicReports(publicRes.records);
    }
    if (!silent) {
      setPublicReportsError(publicRes.error);
      setIsLoadingPublicReports(false);
    }
  };

  useEffect(() => {
    if (activeSubTab === 'laporan') {
      void refreshDonationRecords(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSubTab, userId, isGuest]);

  // Patch status riwayat pribadi secara instan dari payload Supabase Realtime
  useEffect(() => {
    if (!liveDonationUpdates) return;
    const keys = Object.keys(liveDonationUpdates);
    if (keys.length === 0) return;
    setUserHistory(prev => {
      if (prev.length === 0) return prev;
      let changed = false;
      const next = prev.map(item => {
        const patch = liveDonationUpdates[item.id];
        if (
          patch &&
          (item.status !== patch.status || item.is_public_report !== patch.is_public_report)
        ) {
          changed = true;
          return {
            ...item,
            status: patch.status,
            is_public_report: patch.is_public_report
          };
        }
        return item;
      });
      return changed ? next : prev;
    });
  }, [liveDonationUpdates]);

  // Muat ulang latar belakang (tanpa loading flicker/scroll jump) saat ada pembaruan realtime zakat_and_donations
  useEffect(() => {
    if (donationsSyncVersion > 0) {
      void refreshDonationRecords(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [donationsSyncVersion]);

  // State untuk slider laporan transparansi di Sub-Tab 'laporan'
  const [activeRealisasiSlide, setActiveRealisasiSlide] = useState<number>(0);

  // State integrasi prefill otomatis dari Sub-Tab 'kalkulator' -> Sub-Tab 'donasi'
  const [prefillProgramId, setPrefillProgramId] = useState<DonationProgramId | null>(null);
  const [prefillAmount, setPrefillAmount] = useState<number | null>(null);
  const [prefillSourceLabel, setPrefillSourceLabel] = useState<string | null>(null);

  useEffect(() => {
    if (externalPrefill) {
      setPrefillProgramId(externalPrefill.programId);
      setPrefillAmount(externalPrefill.amount);
      setPrefillSourceLabel(externalPrefill.sourceLabel);
      setActiveSubTab('donasi');
      onConsumeExternalPrefill?.();
    }
  }, [externalPrefill, onConsumeExternalPrefill]);

  // State Sub-Tab 3: Kalkulator Zakat & Fidyah
  const [calcMode, setCalcMode] = useState<CalculatorMode>('zakat-fitrah');

  // 0) State Zakat Fitrah
  const [fitrahPeople, setFitrahPeople] = useState<number>(1);
  const [fitrahRatePerPerson, setFitrahRatePerPerson] = useState<number>(45000);
  const [fitrahRateInput, setFitrahRateInput] = useState<string>('45.000');

  // 1) State Fidyah Puasa
  const [fidyahDays, setFidyahDays] = useState<number>(7);
  const [fidyahRatePerDay, setFidyahRatePerDay] = useState<number>(35000);
  const [fidyahRateInput, setFidyahRateInput] = useState<string>('35.000');

  // 2) State Zakat Penghasilan
  const [monthlySalaryInput, setMonthlySalaryInput] = useState<string>('10.000.000');
  const [monthlyBonusInput, setMonthlyBonusInput] = useState<string>('2.000.000');
  const [monthlyNeedsInput, setMonthlyNeedsInput] = useState<string>('0');
  const [goldPricePerGramInput, setGoldPricePerGramInput] = useState<string>('1.400.000');

  // 3) State Zakat Maal
  const [maalSavingsInput, setMaalSavingsInput] = useState<string>('80.000.000');
  const [maalGoldAssetsInput, setMaalGoldAssetsInput] = useState<string>('50.000.000');
  const [maalInvestmentsInput, setMaalInvestmentsInput] = useState<string>('20.000.000');
  const [maalDebtInput, setMaalDebtInput] = useState<string>('5.000.000');

  // Perhitungan 0: Zakat Fitrah (2,5 kg / 3,5 liter beras per jiwa)
  const totalZakatFitrah = Math.max(1, fitrahPeople) * Math.max(0, fitrahRatePerPerson);
  const totalFitrahWeightKg = (Math.max(1, fitrahPeople) * 2.5).toFixed(1);

  // Perhitungan 1: Fidyah Puasa
  const totalFidyahRupiah = Math.max(0, fidyahDays) * Math.max(0, fidyahRatePerDay);
  const totalFidyahWeightKg = ((Math.max(0, fidyahDays) * 675) / 1000).toFixed(2); // 1 mud ≈ 675 gram

  // Perhitungan 2: Zakat Penghasilan
  const goldPricePerGram = Math.max(500000, parseNumericDigits(goldPricePerGramInput) || 1400000);
  const annualNisabRupiah = goldPricePerGram * 85; // 85 gram emas per tahun
  const monthlyNisabRupiah = Math.round(annualNisabRupiah / 12);

  const monthlySalary = parseNumericDigits(monthlySalaryInput);
  const monthlyBonus = parseNumericDigits(monthlyBonusInput);
  const monthlyNeeds = parseNumericDigits(monthlyNeedsInput);
  const netMonthlyIncome = Math.max(0, monthlySalary + monthlyBonus - monthlyNeeds);
  const isPenghasilanReachNisab = netMonthlyIncome >= monthlyNisabRupiah;
  const totalZakatPenghasilan = Math.round(netMonthlyIncome * 0.025);

  // Perhitungan 3: Zakat Maal
  const maalSavings = parseNumericDigits(maalSavingsInput);
  const maalGoldAssets = parseNumericDigits(maalGoldAssetsInput);
  const maalInvestments = parseNumericDigits(maalInvestmentsInput);
  const maalDebt = parseNumericDigits(maalDebtInput);
  const netMaalWealth = Math.max(0, maalSavings + maalGoldAssets + maalInvestments - maalDebt);
  const isMaalReachNisab = netMaalWealth >= annualNisabRupiah;
  const totalZakatMaal = Math.round(netMaalWealth * 0.025);

  // State Modal Pembayaran Langsung dari Kalkulator (QRIS & Transfer Bank BSI + Unggah Bukti)
  const [isDirectPaymentOpen, setIsDirectPaymentOpen] = useState<boolean>(false);
  const [directPaymentMethod, setDirectPaymentMethod] = useState<'qris' | 'bsi'>('qris');
  const [copiedCalcAccount, setCopiedCalcAccount] = useState<boolean>(false);
  const [copiedCalcAmount, setCopiedCalcAmount] = useState<boolean>(false);
  const [copiedCalcRefCode, setCopiedCalcRefCode] = useState<boolean>(false);
  const [calcPaymentConfirmed, setCalcPaymentConfirmed] = useState<boolean>(false);
  const [lastSubmittedCalcDonationId, setLastSubmittedCalcDonationId] = useState<string | null>(null);
  const [calcProofFile, setCalcProofFile] = useState<File | null>(null);
  const [calcProofPreviewUrl, setCalcProofPreviewUrl] = useState<string | null>(null);
  const [calcDonorNameInput, setCalcDonorNameInput] = useState<string>((userName || '').trim());
  const [calcIsAnonymousDonor, setCalcIsAnonymousDonor] = useState<boolean>(false);
  const [calcDonorNote, setCalcDonorNote] = useState<string>('');
  const [isSubmittingCalcProof, setIsSubmittingCalcProof] = useState<boolean>(false);
  const [calcSubmitError, setCalcSubmitError] = useState<string | null>(null);

  const isLastCalcDonationVerified = Boolean(
    lastSubmittedCalcDonationId &&
      (liveDonationUpdates?.[lastSubmittedCalcDonationId]?.status === 'verified' ||
        userHistory.some(
          item =>
            item.id === lastSubmittedCalcDonationId &&
            (item.status || '').toLowerCase() === 'verified'
        ))
  );

  // Sinkronkan otomatis Nama Muzakki / Donatur dengan full_name dari tabel profiles pengguna aktif
  useEffect(() => {
    const profileName = (userName || '').trim();
    if (profileName) {
      setCalcDonorNameInput(profileName);
    }
  }, [userName]);

  useEffect(() => {
    if (!calcProofFile) {
      setCalcProofPreviewUrl(null);
      return;
    }
    const objUrl = URL.createObjectURL(calcProofFile);
    setCalcProofPreviewUrl(objUrl);
    return () => {
      URL.revokeObjectURL(objUrl);
    };
  }, [calcProofFile]);

  // Rincian Pembayaran Spesifik sesuai Subtab Aktif (Fitrah / Fidyah / Penghasilan / Maal)
  const activeDirectPayment = (() => {
    if (calcMode === 'zakat-fitrah') {
      const amount = totalZakatFitrah > 0 ? totalZakatFitrah : 45000;
      return {
        modeKey: 'zakat-fitrah' as const,
        dbType: 'zakat_fitrah' as ZakatDonationType,
        categoryLabel: 'Zakat Fitrah',
        programTitle: 'Penyaluran Zakat Fitrah Mustahiq & Fakir Miskin',
        amount,
        summaryNote: `${fitrahPeople} Jiwa · Setara ${totalFitrahWeightKg} kg Beras (${formatRupiah(fitrahRatePerPerson)}/jiwa)`,
        transferNote: `Zakat Fitrah ${fitrahPeople} Jiwa - ${selectedCity.name}`,
        niatTitle: 'Niat Menunaikan Zakat Fitrah',
        niatArabic: 'نَوَيْتُ أَنْ أُخْرِجَ زَكَاةَ الْفِطْرِ عَنْ نَفْسِيْ فَرْضًا لِلّٰهِ تَعَالَى',
        niatLatin: "Nawaitu an ukhrija zakatal fithri 'an nafsi fardhan lillahi ta'ala.",
        niatTranslation:
          "Aku niat mengeluarkan zakat fitrah untuk diriku sendiri, fardu karena Allah Ta'ala."
      };
    }
    if (calcMode === 'fidyah') {
      const amount = totalFidyahRupiah > 0 ? totalFidyahRupiah : 35000;
      return {
        modeKey: 'fidyah' as const,
        dbType: 'fidyah' as ZakatDonationType,
        categoryLabel: 'Fidyah Puasa',
        programTitle: 'Penyaluran Fidyah Pangan Fakir Miskin',
        amount,
        summaryNote: `${fidyahDays} Hari Puasa · Setara ~${totalFidyahWeightKg} kg Makanan Pokok (${formatRupiah(fidyahRatePerDay)}/hari)`,
        transferNote: `Fidyah ${fidyahDays} Hari - ${selectedCity.name}`,
        niatTitle: 'Niat Menunaikan Fidyah Puasa',
        niatArabic: 'نَوَيْتُ أَنْ أُخْرِجَ هَذِهِ الْفِدْيَةَ عَنْ إِفْطَارِ صَوْمِ رَمَضَانَ فَرْضًا لِلَّهِ تَعَالَى',
        niatLatin: "Nawaitu an ukhrija hadzihil fidyata 'an ifthari shaumi ramadhana fardhan lillahi ta'ala.",
        niatTranslation:
          "Aku niat mengeluarkan fidyah ini dari tanggungan berbuka puasa Ramadan, fardu karena Allah Ta'ala."
      };
    }
    if (calcMode === 'zakat-penghasilan') {
      const amount = totalZakatPenghasilan > 0 ? totalZakatPenghasilan : 50000;
      return {
        modeKey: 'zakat-penghasilan' as const,
        dbType: 'zakat_penghasilan' as ZakatDonationType,
        categoryLabel: isPenghasilanReachNisab ? 'Zakat Penghasilan' : 'Infaq Penghasilan',
        programTitle: isPenghasilanReachNisab
          ? 'Zakat Penghasilan (Profesi) · 8 Golongan Asnaf'
          : 'Infaq Penghasilan · Amaliyah Sosial & Dakwah',
        amount,
        summaryNote: `2,5% dari Penghasilan Bersih ${formatRupiah(netMonthlyIncome)} · ${
          isPenghasilanReachNisab ? 'Mencapai Nisab Bulanan' : 'Belum Mencapai Nisab'
        }`,
        transferNote: `${isPenghasilanReachNisab ? 'Zakat' : 'Infaq'} Penghasilan - ${selectedCity.name}`,
        niatTitle: isPenghasilanReachNisab
          ? 'Niat Menunaikan Zakat Penghasilan'
          : 'Niat Menunaikan Infaq Penghasilan',
        niatArabic: isPenghasilanReachNisab
          ? 'نَوَيْتُ أَنْ أُخْرِجَ زَكَاةَ مَالِي فَرْضًا لِلّٰهِ تَعَالَى'
          : 'نَوَيْتُ أَنْ أَتَصَدَّقَ لِلّٰهِ تَعَالَى',
        niatLatin: isPenghasilanReachNisab
          ? "Nawaitu an ukhrija zakata mali fardhan lillahi ta'ala."
          : "Nawaitu an atashaddaqa lillahi ta'ala.",
        niatTranslation: isPenghasilanReachNisab
          ? "Aku niat mengeluarkan zakat penghasilanku, fardu karena Allah Ta'ala."
          : "Aku niat mengeluarkan infaq dari penghasilanku karena Allah Ta'ala."
      };
    }
    const amount = totalZakatMaal > 0 ? totalZakatMaal : 100000;
    return {
      modeKey: 'zakat-maal' as const,
      dbType: 'zakat_maal' as ZakatDonationType,
      categoryLabel: isMaalReachNisab ? 'Zakat Maal' : 'Sedekah Harta',
      programTitle: isMaalReachNisab
        ? 'Zakat Maal (Simpanan & Emas) · 8 Golongan Asnaf'
        : 'Sedekah Harta · Amaliyah Sosial & Dakwah',
      amount,
      summaryNote: `2,5% dari Harta Bersih ${formatRupiah(netMaalWealth)} · ${
        isMaalReachNisab ? 'Mencapai Nisab 85 gr Emas' : 'Belum Mencapai Nisab'
      }`,
      transferNote: `${isMaalReachNisab ? 'Zakat Maal' : 'Sedekah Harta'} - ${selectedCity.name}`,
      niatTitle: isMaalReachNisab
        ? 'Niat Menunaikan Zakat Maal'
        : 'Niat Menunaikan Sedekah Harta',
      niatArabic: isMaalReachNisab
        ? 'نَوَيْتُ أَنْ أُخْرِجَ زَكَاةَ مَالِي فَرْضًا لِلّٰهِ تَعَالَى'
        : 'نَوَيْتُ أَنْ أَتَصَدَّقَ لِلّٰهِ تَعَالَى',
      niatLatin: isMaalReachNisab
        ? "Nawaitu an ukhrija zakata mali fardhan lillahi ta'ala."
        : "Nawaitu an atashaddaqa lillahi ta'ala.",
      niatTranslation: isMaalReachNisab
        ? "Aku niat mengeluarkan zakat hartaku (maal), fardu karena Allah Ta'ala."
        : "Aku niat bersedekah dari sebagian hartaku karena Allah Ta'ala."
    };
  })();

  const directQrMatrix = generateQrMatrix(
    `QRIS-SERANU-CALC-${activeDirectPayment.modeKey}-${activeDirectPayment.amount}-${QRIS_NMID}`
  );

  // Aksi Pembayaran Langsung: "Salurkan via Amaliyah" langsung membuka QRIS / Transfer Bank BSI
  const handleChannelViaAmaliyah = () => {
    if (isGuest) {
      onRequireAuth?.();
      return;
    }
    if (!calcDonorNameInput.trim() && userName?.trim()) {
      setCalcDonorNameInput(userName.trim());
    }
    setCalcIsAnonymousDonor(false);
    setDirectPaymentMethod('qris');
    setLastSubmittedCalcDonationId(null);
    setCalcPaymentConfirmed(false);
    setCalcProofFile(null);
    setCalcDonorNote('');
    setCalcSubmitError(null);
    setCopiedCalcAccount(false);
    setCopiedCalcAmount(false);
    setIsDirectPaymentOpen(true);
  };

  const handleCalcProofFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setCalcSubmitError(null);
    if (!file) {
      setCalcProofFile(null);
      return;
    }
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    if (!allowed.includes(file.type.toLowerCase())) {
      setCalcSubmitError('Format gambar harus JPG, PNG, atau WEBP.');
      setCalcProofFile(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setCalcSubmitError('Ukuran foto bukti transfer maksimal 5 MB.');
      setCalcProofFile(null);
      return;
    }
    setCalcProofFile(file);
  };

  const handleSubmitCalcPayment = async () => {
    if (isGuest || !userId) {
      onRequireAuth?.();
      return;
    }

    const trimmedDonorName = calcDonorNameInput.trim();
    if (!calcIsAnonymousDonor && !trimmedDonorName) {
      setCalcSubmitError(
        'Mohon isi Nama Muzakki / Donatur atau centang opsi sembunyikan nama (Hamba Allah).'
      );
      return;
    }

    if (!calcProofFile) {
      setCalcSubmitError('Mohon unggah foto bukti transfer terlebih dahulu sebelum konfirmasi.');
      return;
    }

    setIsSubmittingCalcProof(true);
    setCalcSubmitError(null);

    const uploadRes = await uploadDonationProof(userId, calcProofFile);
    if (!uploadRes.ok) {
      setIsSubmittingCalcProof(false);
      setCalcSubmitError(uploadRes.error);
      return;
    }

    const finalDonorName = calcIsAnonymousDonor ? 'Hamba Allah' : trimmedDonorName;
    const insertRes = await createZakatDonationRecord({
      userId,
      type: activeDirectPayment.dbType,
      programName: activeDirectPayment.programTitle,
      amount: activeDirectPayment.amount,
      paymentMethod: directPaymentMethod,
      proofUrl: uploadRes.publicUrl,
      donorName: finalDonorName,
      notes: calcDonorNote.trim() || activeDirectPayment.transferNote
    });

    if (!insertRes.ok) {
      setIsSubmittingCalcProof(false);
      setCalcSubmitError(insertRes.error);
      return;
    }

    setIsSubmittingCalcProof(false);
    setLastSubmittedCalcDonationId(insertRes.record.id);
    setCalcPaymentConfirmed(true);
    setCalcProofFile(null);
    setCalcDonorNote('');
    setCalcDonorNameInput((userName || '').trim());
    setCalcIsAnonymousDonor(false);
    void refreshDonationRecords(true);
  };

  const handleCopyCalcAccount = async () => {
    try {
      await navigator.clipboard.writeText(BSI_ACCOUNT_NUMBER);
      setCopiedCalcAccount(true);
      window.setTimeout(() => setCopiedCalcAccount(false), 2200);
    } catch {
      setCopiedCalcAccount(false);
    }
  };

  const handleCopyCalcAmount = async () => {
    try {
      await navigator.clipboard.writeText(String(Math.round(activeDirectPayment.amount)));
      setCopiedCalcAmount(true);
      window.setTimeout(() => setCopiedCalcAmount(false), 2200);
    } catch {
      setCopiedCalcAmount(false);
    }
  };

  const handleCopyCalcRefCode = async (refCode: string) => {
    try {
      await navigator.clipboard.writeText(refCode);
      setCopiedCalcRefCode(true);
      window.setTimeout(() => setCopiedCalcRefCode(false), 2200);
    } catch {
      setCopiedCalcRefCode(false);
    }
  };

  const handleDownloadCalcQrisSvg = () => {
    const svgEl = document.getElementById('seranu-calc-qris-svg');
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgEl);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `QRIS-${activeDirectPayment.modeKey}-SERANU-${Math.round(activeDirectPayment.amount)}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const subTabs: {
    id: AmaliyahSubTab;
    label: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'donasi',
      label: 'Infaq',
      subtitle: 'Amaliyah Pagi',
      icon: HeartHandshake
    },
    {
      id: 'laporan',
      label: 'Rekapan',
      subtitle: 'Transparansi Dana',
      icon: FileSpreadsheet
    },
    {
      id: 'kalkulator',
      label: 'Zakat/Fidyah',
      subtitle: 'Zakat & Fidyah',
      icon: Calculator
    }
  ];

  return (
    <div className="space-y-6 pb-10">
      {/* Header Halaman Khusus: Standalone Kalkulator Hero atau Amaliyah 3-Tab */}
      {standaloneCalculatorMode ? (
        <>
          <header className="w-full min-w-0 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF37] leading-snug">
              Hisab Zakat &amp; Fidyah Nusantara · {selectedCity.name}
            </div>
            <h2 className="text-[clamp(1.1rem,4.6vw,1.5rem)] font-extrabold text-[#F7F4EB] tracking-tight leading-snug">
              Kalkulator Zakat &amp; Fidyah Syariah
            </h2>
            <p className="text-xs sm:text-sm text-[#B7C4BC] leading-relaxed">
              Hitung kewajiban Fidyah Puasa, Zakat Penghasilan (Profesi), serta Zakat Maal sesuai kaidah nisab 85 gram emas lalu salurkan langsung melalui Amaliyah.
            </p>
          </header>

          {/* Slider Mitra Model Group dari Supabase majelis_partners (page: amaliyah) */}
          <MajelisPartnerSlot page="amaliyah" model="auto" preferredModel="group" />
        </>
      ) : (
        <>
          {/* Slider Mitra Model Group di Bagian Atas Halaman Amaliyah */}
          <MajelisPartnerSlot page="amaliyah" model="auto" preferredModel="group" frameless />

          <header className="space-y-4">
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                Pusat Amaliyah, Transparansi &amp; Hisab Zakat
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#F7F4EB] leading-tight">
                Amaliyah &amp; Zakat Nusantara
              </h1>
              <p className="text-xs sm:text-sm text-[#B7C4BC] leading-relaxed">
                Salurkan sedekah pagi, pantau laporan realisasi dana bulanan, dan hitung kewajiban zakat serta fidyah Anda.
              </p>
            </div>

            {/* 3 Tombol Sub-Tab Navigasi di Bagian Atas: Infaq | Rekapan | Zakat/Fidyah */}
            <div
              role="tablist"
              aria-label="Navigasi Sub-Tab Halaman Amaliyah"
              className="grid grid-cols-3 gap-2"
            >
              {subTabs.map(tab => {
                const Icon = tab.icon;
                const isSelected = activeSubTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveSubTab(tab.id)}
                    className={`relative min-h-[46px] sm:min-h-[52px] px-2 sm:px-3.5 py-2.5 rounded-xl text-left flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2.5 transition-all cursor-pointer overflow-hidden border ${
                      isSelected
                        ? 'bg-[#D4AF37] border-[#D4AF37] text-[#061A14] font-semibold shadow-md'
                        : 'bg-emerald-950/50 border-emerald-800/40 text-[#EAE3D2] hover:text-[#FFE57F] hover:border-[#D4AF37]/40 hover:bg-emerald-950/75 font-semibold'
                    }`}
                  >
                    <div
                      className={`relative z-10 w-5 h-5 sm:w-8 sm:h-8 rounded-md sm:rounded-lg flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-[#061A14]/15 text-[#061A14]'
                          : 'bg-[#10362A]/80 text-[#D4AF37]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                    <div className="relative z-10 min-w-0">
                      <div className="text-[11px] sm:text-sm leading-tight whitespace-nowrap truncate">
                        {tab.label}
                      </div>
                      <div
                        className={`text-[10px] leading-tight truncate hidden sm:block mt-0.5 ${
                          isSelected ? 'text-[#061A14]/80 font-medium' : 'text-[#B7C4BC]'
                        }`}
                      >
                        {tab.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </header>
        </>
      )}

      {/* Konten Sub-Tab Aktif */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeSubTab}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-6"
        >
          {/* SUB-TAB 1 (DEFAULT): SEDEKAH / INFAK */}
          {activeSubTab === 'donasi' && (
            <div className="space-y-6">
              <SedekahSubuhCard
                cityName={selectedCity.name}
                userId={userId}
                donorName={userName}
                liveDonationUpdates={liveDonationUpdates}
                onDonationRecorded={() => void refreshDonationRecords(true)}
                prefillProgramId={prefillProgramId}
                prefillAmount={prefillAmount}
                prefillSourceLabel={prefillSourceLabel}
                onClearPrefill={() => {
                  setPrefillSourceLabel(null);
                }}
                isGuest={isGuest}
                onRequireAuth={onRequireAuth}
              />
            </div>
          )}

          {/* SUB-TAB 2: LAPORAN ("Laporan Penyaluran Dana Kegiatan" dengan Transisi Slide Vertikal & Staggered Reveal) */}
          {activeSubTab === 'laporan' &&
            (() => {
              const TOTAL_SLIDES = REALISASI_REPORTS.length;
              const SMOOTH_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

              const goToRealisasiSlide = (targetIdx: number) => {
                if (targetIdx === activeRealisasiSlide) return;
                setActiveRealisasiSlide(targetIdx);
              };

              const handlePrevRealisasiSlide = () => {
                const nextIdx =
                  activeRealisasiSlide === 0 ? TOTAL_SLIDES - 1 : activeRealisasiSlide - 1;
                goToRealisasiSlide(nextIdx);
              };

              const handleNextRealisasiSlide = () => {
                const nextIdx =
                  activeRealisasiSlide === TOTAL_SLIDES - 1 ? 0 : activeRealisasiSlide + 1;
                goToRealisasiSlide(nextIdx);
              };

              const slideContainerVariants = {
                enter: {
                  opacity: 0,
                  y: 20
                },
                center: {
                  opacity: 1,
                  y: 0,
                  transition: {
                    duration: 0.4,
                    ease: SMOOTH_EASE,
                    staggerChildren: 0.045,
                    delayChildren: 0.015
                  }
                },
                exit: {
                  opacity: 0,
                  y: -15,
                  transition: {
                    duration: 0.28,
                    ease: SMOOTH_EASE
                  }
                }
              };

              const staggeredItemVariants = {
                enter: {
                  opacity: 0,
                  y: 12
                },
                center: {
                  opacity: 1,
                  y: 0,
                  transition: {
                    duration: 0.4,
                    ease: SMOOTH_EASE
                  }
                },
                exit: {
                  opacity: 0,
                  y: -8,
                  transition: {
                    duration: 0.22,
                    ease: SMOOTH_EASE
                  }
                }
              };

              const activeReport = REALISASI_REPORTS[activeRealisasiSlide];

              return (
                <div className="space-y-5">
                  <section
                    aria-label="Laporan Realisasi Bulanan Amaliyah Pagi"
                    className="rounded-3xl bg-[#0B2920] border border-[#D4AF37]/30 px-4 py-5 sm:p-6 shadow-xl space-y-5 overflow-hidden"
                  >
                    <div className="space-y-4 pb-4 border-b border-emerald-800/40">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#D4AF37] flex items-center justify-center shrink-0">
                            <HeartHandshake className="w-3.5 h-3.5" />
                          </div>
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-semibold text-emerald-300 whitespace-nowrap">
                            Realisasi Bulanan
                          </span>
                        </div>

                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF37] pt-0.5">
                          Transparansi Amaliyah Pagi
                        </div>

                        <h2 className="text-base sm:text-lg font-bold text-[#F7F4EB] leading-snug">
                          Laporan Penyaluran Dana Kegiatan
                        </h2>
                      </div>

                      {/* Category Tabs with Smooth Sliding Active Indicator */}
                      <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-0.5">
                        {REALISASI_REPORTS.map((rep, idx) => {
                          const isCurrent = idx === activeRealisasiSlide;
                          return (
                            <button
                              key={rep.id}
                              type="button"
                              onClick={() => goToRealisasiSlide(idx)}
                              className={`relative min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors duration-300 cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 overflow-hidden ${
                                isCurrent
                                  ? 'text-[#061A14] border-[#D4AF37] shadow-sm'
                                  : 'bg-[#08221A]/80 text-[#EAE3D2] border-[#1B4A39] hover:border-[#D4AF37]/45'
                              }`}
                            >
                              {isCurrent && (
                                <motion.span
                                  layoutId="realisasi-category-active-bg"
                                  className="absolute inset-0 bg-[#D4AF37] rounded-xl"
                                  transition={{
                                    duration: 0.4,
                                    ease: SMOOTH_EASE
                                  }}
                                />
                              )}
                              <span className="relative z-10 flex items-center gap-1.5">
                                {idx === 0 && <MosqueMinimalIcon className="w-3.5 h-3.5 shrink-0" />}
                                {idx === 1 && <BookOpen className="w-3.5 h-3.5 shrink-0" />}
                                {idx === 2 && <Utensils className="w-3.5 h-3.5 shrink-0" />}
                                <span>{rep.category}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Konten Laporan Aktif (Flat & Lapang Tanpa Kotak Pembungkus Berlapis) */}
                    <div className="relative overflow-hidden">
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.div
                          key={activeReport.id}
                          variants={slideContainerVariants}
                          initial="enter"
                          animate="center"
                          exit="exit"
                          className="space-y-4 will-change-[transform,opacity]"
                        >
                          <motion.div
                            variants={staggeredItemVariants}
                            className="flex flex-wrap items-center justify-between gap-2 will-change-[transform,opacity]"
                          >
                            <span className="text-xs font-bold text-[#D4AF37]">
                              {activeReport.category}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                              <span>{activeReport.statusBadge}</span>
                            </span>
                          </motion.div>

                          <motion.div
                            variants={staggeredItemVariants}
                            className="space-y-3 will-change-[transform,opacity]"
                          >
                            <h3 className="text-base sm:text-lg font-bold text-[#F7F4EB] leading-snug">
                              {activeReport.headline}
                            </h3>

                            <div className="relative w-full h-[180px] sm:h-[210px] rounded-2xl overflow-hidden bg-[#061A14]">
                              <motion.img
                                key={activeReport.id}
                                src={activeReport.photoUrl}
                                alt={activeReport.photoAlt}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                initial={{ scale: 1.05 }}
                                animate={{ scale: 1 }}
                                transition={{
                                  duration: 0.42,
                                  ease: SMOOTH_EASE
                                }}
                                onError={e => {
                                  const imgEl = e.currentTarget;
                                  if (imgEl.src !== activeReport.fallbackPhotoUrl) {
                                    imgEl.src = activeReport.fallbackPhotoUrl;
                                  }
                                }}
                                className="w-full h-full object-cover object-center will-change-transform select-none"
                              />
                              <div
                                className="absolute inset-0 bg-gradient-to-t from-[#061A14]/70 via-[#061A14]/10 to-transparent pointer-events-none"
                                aria-hidden="true"
                              />
                            </div>
                          </motion.div>

                          <motion.p
                            variants={staggeredItemVariants}
                            className="text-xs sm:text-sm text-[#EAE3D2]/90 leading-relaxed will-change-[transform,opacity]"
                          >
                            {activeReport.description}
                          </motion.p>

                          {/* 3 Baris Metrik Bersih Tanpa Kotak (Dipisahkan Garis Tipis Horizontal) */}
                          <motion.div
                            variants={staggeredItemVariants}
                            className="border-t border-emerald-800/40 divide-y divide-emerald-800/40 will-change-[transform,opacity]"
                          >
                            <div className="py-3 flex items-center justify-between gap-3">
                              <span className="text-xs sm:text-sm text-[#B7C4BC]">
                                Total Dana Tersalurkan
                              </span>
                              <span className="text-base sm:text-lg font-mono-tabular font-bold text-[#D4AF37] whitespace-nowrap shrink-0">
                                {activeReport.disbursedAmount}
                              </span>
                            </div>

                            <div className="py-3 flex items-center justify-between gap-3">
                              <span className="text-xs sm:text-sm text-[#B7C4BC]">
                                Total Dana Tersisa
                              </span>
                              <span className="text-base sm:text-lg font-mono-tabular font-bold text-emerald-300 whitespace-nowrap shrink-0">
                                {activeReport.remainingAmount}
                              </span>
                            </div>

                            <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                              <span className="text-xs sm:text-sm text-[#B7C4BC]">
                                Cakupan Penerima Manfaat
                              </span>
                              <span className="text-xs sm:text-sm font-bold text-[#F7F4EB] sm:text-right">
                                {activeReport.beneficiarySummary}
                              </span>
                            </div>
                          </motion.div>
                        </motion.div>
                      </AnimatePresence>
                    </div>

                    {/* Kontrol Navigasi Halaman Sejajar 1 Baris (Sebelumnya | 1 / 3 | Berikutnya) */}
                    <div className="pt-3 border-t border-emerald-800/40 flex items-center justify-between gap-2">
                      <RippleButton
                        type="button"
                        onClick={handlePrevRealisasiSlide}
                        aria-label="Laporan kategori sebelumnya"
                        className="min-h-[40px] px-3 py-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37] text-[#D4AF37] text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <ChevronLeft className="w-4 h-4 shrink-0" />
                        <span>Sebelumnya</span>
                      </RippleButton>

                      <span className="px-3 py-1.5 text-xs font-mono-tabular font-bold text-[#F7F4EB] whitespace-nowrap shrink-0">
                        {activeRealisasiSlide + 1} / {TOTAL_SLIDES}
                      </span>

                      <RippleButton
                        type="button"
                        onClick={handleNextRealisasiSlide}
                        aria-label="Laporan kategori berikutnya"
                        className="min-h-[40px] px-3 py-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37] text-[#D4AF37] text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <span>Berikutnya</span>
                        <ChevronRight className="w-4 h-4 shrink-0" />
                      </RippleButton>
                    </div>
                  </section>

                  {/* Riwayat Transaksi Pribadi Pengguna (Supabase: zakat_and_donations) */}
                  <section
                    aria-label="Riwayat Transaksi Pribadi"
                    className="rounded-3xl bg-[#0B2920] border border-[#D4AF37]/30 p-5 sm:p-6 shadow-xl space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                          Catatan Pribadi Anda
                        </div>
                        <h2 className="text-base sm:text-lg font-extrabold text-[#F7F4EB] leading-snug">
                          Riwayat Zakat, Fidyah &amp; Donasi
                        </h2>
                      </div>
                      <button
                        type="button"
                        aria-label="Segarkan riwayat transaksi"
                        onClick={() => void refreshDonationRecords()}
                        disabled={isLoadingUserHistory || isLoadingPublicReports}
                        className="min-h-[36px] min-w-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37]/50 text-xs font-semibold text-[#D4AF37] inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${
                            isLoadingUserHistory ? 'animate-spin' : ''
                          }`}
                        />
                        <span className="hidden sm:inline">Segarkan</span>
                      </button>
                    </div>

                    {userHistoryError && (
                      <div
                        role="alert"
                        className="rounded-xl bg-rose-500/15 border border-rose-400/35 px-3.5 py-2.5 flex items-center gap-2 text-xs text-rose-200"
                      >
                        <AlertCircle className="w-4 h-4 shrink-0 text-rose-300" />
                        <span>{userHistoryError}</span>
                      </div>
                    )}

                    {isLoadingUserHistory ? (
                      <div className="flex items-center justify-center gap-2 py-6 text-xs text-[#B7C4BC]">
                        <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" />
                        <span>Memuat riwayat transaksi Anda...</span>
                      </div>
                    ) : userHistory.length === 0 ? (
                      <div className="rounded-2xl bg-[#08221A] border border-[#1B4A39] p-5 text-center space-y-1.5">
                        <p className="text-xs font-semibold text-[#F7F4EB]">
                          Belum ada riwayat transaksi zakat, fidyah, atau donasi.
                        </p>
                        <p className="text-[11px] text-[#B7C4BC]">
                          Setiap bukti transfer yang Anda konfirmasi akan tercatat otomatis di sini.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {userHistory.map(rec => {
                          const statusLower = (rec.status || 'pending').toLowerCase();
                          const statusBadge =
                            statusLower === 'verified'
                              ? {
                                  label: 'Terverifikasi',
                                  cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                                }
                              : statusLower === 'rejected'
                              ? {
                                  label: 'Ditolak',
                                  cls: 'bg-rose-500/20 text-rose-300 border-rose-400/40'
                                }
                              : {
                                  label: 'Menunggu Verifikasi',
                                  cls: 'bg-amber-500/20 text-amber-200 border-amber-400/40'
                                };

                          return (
                            <div
                              key={rec.id}
                              className="rounded-2xl bg-[#08221A] border border-[#1B4A39] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[10px] font-bold uppercase tracking-wide text-[#D4AF37]">
                                    {formatDonationTypeLabel(rec.type)}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge.cls}`}
                                  >
                                    {statusBadge.label}
                                  </span>
                                </div>
                                <div className="text-xs sm:text-sm font-bold text-[#F7F4EB]">
                                  {rec.program_name}
                                </div>
                                <div className="text-[11px] text-[#B7C4BC] flex flex-wrap items-center gap-2">
                                  {rec.donor_name && (
                                    <>
                                      <span className="inline-flex items-center gap-1 text-[#EAE3D2] font-medium">
                                        <User className="w-3 h-3 text-[#D4AF37]" />
                                        {rec.donor_name}
                                      </span>
                                      <span>·</span>
                                    </>
                                  )}
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="w-3 h-3 text-[#D4AF37]" />
                                    {formatShortTimestamp(rec.created_at)}
                                  </span>
                                  <span>·</span>
                                  <span className="uppercase">{rec.payment_method}</span>
                                  <span>·</span>
                                  <span className="font-mono-tabular font-bold text-[#D4AF37]">
                                    {formatDonationRefCode(rec.id)}
                                  </span>
                                </div>
                              </div>

                              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 shrink-0">
                                <div className="text-sm sm:text-base font-mono-tabular font-extrabold text-[#FFE57F]">
                                  {formatRupiah(rec.amount)}
                                </div>
                                {rec.proof_url && isSafeHttpUrl(rec.proof_url) && (
                                  <a
                                    href={rec.proof_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[11px] font-semibold text-[#D4AF37] hover:text-[#FFE57F] inline-flex items-center gap-1"
                                  >
                                    <span>Lihat Bukti</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* Laporan Transparansi Donasi Publik (is_public_report = true & status = 'verified') */}
                  <section
                    aria-label="Laporan Transparansi Donasi Publik"
                    className="rounded-3xl bg-[#0B2920] border border-[#D4AF37]/30 p-5 sm:p-6 shadow-xl space-y-4"
                  >
                    <div className="flex flex-col gap-2.5">
                      <div className="inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-full bg-[#10362A] border border-[#D4AF37]/35 text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                        <Globe className="w-3.5 h-3.5 shrink-0" />
                        <span>Terverifikasi Publik · Real-Time</span>
                      </div>

                      <h2 className="w-full text-base sm:text-lg font-extrabold text-[#F7F4EB] leading-snug">
                        Laporan Transparansi Donasi Publik
                      </h2>

                      {publicReports.length > 0 && (
                        <div className="w-full flex items-center justify-between gap-3 pt-2.5 border-t border-emerald-800/45">
                          <span className="text-xs font-medium text-[#B7C4BC]">
                            Total Terverifikasi
                          </span>
                          <span className="text-base sm:text-lg font-mono-tabular font-extrabold text-emerald-300 whitespace-nowrap">
                            {formatRupiah(
                              publicReports.reduce((sum, item) => sum + (item.amount || 0), 0)
                            )}
                          </span>
                        </div>
                      )}
                    </div>

                    {publicReportsError && (
                      <div
                        role="alert"
                        className="rounded-xl bg-amber-500/10 border border-amber-400/35 px-3.5 py-2.5 flex items-center gap-2 text-xs text-amber-200"
                      >
                        <AlertCircle className="w-4 h-4 shrink-0 text-amber-300" />
                        <span>{publicReportsError}</span>
                      </div>
                    )}

                    {isLoadingPublicReports ? (
                      <div className="flex items-center justify-center gap-2 py-6 text-xs text-[#B7C4BC]">
                        <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" />
                        <span>Memuat laporan transparansi publik...</span>
                      </div>
                    ) : publicReports.length === 0 ? (
                      <div className="rounded-2xl bg-[#08221A] border border-[#1B4A39] p-5 text-center space-y-1.5">
                        <p className="text-xs font-semibold text-[#F7F4EB]">
                          Belum ada laporan transparansi publik terverifikasi saat ini.
                        </p>
                        <p className="text-[11px] text-[#B7C4BC]">
                          Donasi yang telah diverifikasi dan dipublikasikan akan tampil otomatis di sini.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {publicReports.map(rep => {
                          const maskedDonorName = formatPublicDonorName(
                            rep.donor_name,
                            rep.is_anonymous
                          );
                          const refCode = formatDonationRefCode(rep.id);
                          const isOwnDonation = Boolean(
                            !isGuest && userId && rep.user_id && rep.user_id === userId
                          );

                          return (
                            <div
                              key={rep.id}
                              className="rounded-2xl bg-[#08221A] border border-[#1B4A39] px-4 py-3.5 space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300 min-w-0">
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">
                                    {formatDonationTypeLabel(rep.type)} · Terverifikasi
                                  </span>
                                </div>
                                <div className="text-sm font-mono-tabular font-extrabold text-[#FFE57F] whitespace-nowrap shrink-0">
                                  {formatRupiah(rep.amount)}
                                </div>
                              </div>

                              <div className="text-[13px] font-bold text-[#F7F4EB] leading-snug break-words">
                                {rep.program_name}
                              </div>

                              <div className="flex items-center justify-between gap-3 pt-0.5 text-[11px] text-[#B7C4BC]">
                                <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                  <span className="truncate font-medium text-[#EAE3D2]">
                                    {maskedDonorName}
                                  </span>
                                  {isOwnDonation && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/35 text-[10px] font-bold text-emerald-300 leading-none shrink-0">
                                      (Anda)
                                    </span>
                                  )}
                                  <span aria-hidden="true" className="text-[#8FA89B]">
                                    ·
                                  </span>
                                  <span className="font-mono-tabular font-bold text-[#D4AF37] shrink-0">
                                    {refCode}
                                  </span>
                                </div>
                                <span className="whitespace-nowrap shrink-0 text-[#8FA89B]">
                                  {formatShortTimestamp(rep.created_at)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* Tombol Aksi untuk Berpartisipasi dalam Program Laporan Ini */}
                  <RippleButton
                    type="button"
                    rippleColor="rgba(6, 26, 20, 0.25)"
                    onClick={() => {
                      const mapIdxToProg: DonationProgramId[] = [
                        'masjid-pesantren',
                        'beasiswa-tahfidz',
                        'pangan-subuh'
                      ];
                      setPrefillProgramId(mapIdxToProg[activeRealisasiSlide] || 'masjid-pesantren');
                      setActiveSubTab('donasi');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="w-full min-h-[50px] px-4 py-3 rounded-2xl bg-gradient-to-br from-[#DFBE58] via-[#D4AF37] to-[#B89225] hover:brightness-105 text-[#061A14] border border-[#F3DFA2]/50 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg"
                  >
                    <HeartHandshake className="w-4 h-4 shrink-0" />
                    <span>Ikut Berdonasi untuk Program {activeReport.category}</span>
                  </RippleButton>
                </div>
              );
            })()}

          {/* SUB-TAB 3: KALKULATOR ("Kalkulator Zakat & Fidyah") */}
          {activeSubTab === 'kalkulator' &&
            (() => {
              const activeTotalAmount =
                calcMode === 'zakat-fitrah'
                  ? totalZakatFitrah
                  : calcMode === 'fidyah'
                  ? totalFidyahRupiah
                  : calcMode === 'zakat-penghasilan'
                  ? totalZakatPenghasilan
                  : totalZakatMaal;

              const activeReceiptDetail =
                calcMode === 'zakat-fitrah'
                  ? `${fitrahPeople} jiwa × ${formatRupiah(fitrahRatePerPerson)} · Setara ${totalFitrahWeightKg} kg beras`
                  : calcMode === 'fidyah'
                  ? `${fidyahDays} hari × ${formatRupiah(fidyahRatePerDay)} · Setara ~${totalFidyahWeightKg} kg bahan pokok`
                  : calcMode === 'zakat-penghasilan'
                  ? `2,5% × ${formatRupiah(netMonthlyIncome)} · Nisab ${formatRupiah(monthlyNisabRupiah)}/bln`
                  : `2,5% × ${formatRupiah(netMaalWealth)} · Nisab 85 gr emas (${formatRupiah(annualNisabRupiah)})`;

              const nisabStatusText =
                calcMode === 'zakat-penghasilan'
                  ? isPenghasilanReachNisab
                    ? 'Wajib Zakat · Mencapai Nisab'
                    : 'Belum Nisab · Dianjurkan Infaq'
                  : calcMode === 'zakat-maal'
                  ? isMaalReachNisab
                    ? 'Wajib Zakat · Mencapai Nisab'
                    : 'Belum Nisab · Dianjurkan Sedekah'
                  : null;

              const isNisabReached =
                calcMode === 'zakat-penghasilan'
                  ? isPenghasilanReachNisab
                  : calcMode === 'zakat-maal'
                  ? isMaalReachNisab
                  : true;

              return (
                <section aria-label="Kalkulator Zakat dan Fidyah" className="space-y-5">
                  {!standaloneCalculatorMode && (
                    <h2 className="text-lg sm:text-xl font-extrabold text-[#F7F4EB] tracking-tight px-0.5">
                      Kalkulator Zakat &amp; Fidyah
                    </h2>
                  )}

                  {/* Segmented Pill Bar 1 Baris (Fitrah | Fidyah | Profesi | Maal) */}
                  <div
                    role="tablist"
                    aria-label="Jenis Perhitungan Zakat dan Fidyah"
                    className="grid grid-cols-4 gap-1.5 bg-[#08221A] p-1 rounded-2xl border border-emerald-800/50"
                  >
                    {(
                      [
                        { id: 'zakat-fitrah', label: 'Fitrah', icon: Wheat },
                        { id: 'fidyah', label: 'Fidyah', icon: Utensils },
                        { id: 'zakat-penghasilan', label: 'Profesi', icon: Coins },
                        { id: 'zakat-maal', label: 'Maal', icon: Scale }
                      ] as {
                        id: CalculatorMode;
                        label: string;
                        icon: React.ComponentType<{ className?: string }>;
                      }[]
                    ).map(mode => {
                      const Icon = mode.icon;
                      const isCurrent = calcMode === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          role="tab"
                          aria-selected={isCurrent}
                          onClick={() => setCalcMode(mode.id)}
                          className={`relative py-2.5 px-1 sm:px-2 rounded-xl flex items-center justify-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs transition-colors cursor-pointer overflow-hidden whitespace-nowrap ${
                            isCurrent
                              ? 'text-[#061A14] font-semibold shadow-sm'
                              : 'text-[#EAE3D2]/85 hover:text-[#FFE57F] font-medium'
                          }`}
                        >
                          {isCurrent && (
                            <motion.span
                              layoutId="zakat-calc-mode-pill"
                              className="absolute inset-0 bg-[#D4AF37] rounded-xl"
                              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            />
                          )}
                          <Icon
                            className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                              isCurrent ? 'text-[#061A14]' : 'text-[#D4AF37]'
                            }`}
                          />
                          <span className="relative z-10 leading-none">{mode.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* FORM 0: ZAKAT FITRAH (Flat & Bersih Tanpa Kotak Luar) */}
                  {calcMode === 'zakat-fitrah' && (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <label
                          htmlFor="calc-fitrah-people"
                          className="block text-xs font-semibold text-[#D4AF37]"
                        >
                          Jumlah Jiwa
                        </label>
                        <div className="flex items-center justify-between rounded-2xl bg-[#08221A] border border-emerald-800/50 p-1.5">
                          <button
                            type="button"
                            onClick={() => setFitrahPeople(prev => Math.max(1, prev - 1))}
                            aria-label="Kurangi jumlah jiwa"
                            className="w-11 h-11 rounded-xl bg-[#10362A] hover:bg-[#164838] text-lg font-bold text-[#D4AF37] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                          >
                            &minus;
                          </button>
                          <div className="flex-1 flex items-baseline justify-center gap-1.5 px-2 min-w-0">
                            <input
                              id="calc-fitrah-people"
                              type="number"
                              min={1}
                              max={50}
                              value={fitrahPeople}
                              onChange={e =>
                                setFitrahPeople(
                                  Math.max(1, Math.min(50, Number(e.target.value) || 1))
                                )
                              }
                              className="w-16 bg-transparent text-center font-mono-tabular font-extrabold text-xl text-[#F7F4EB] outline-none"
                            />
                            <span className="text-xs font-medium text-[#B7C4BC]">jiwa</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setFitrahPeople(prev => Math.min(50, prev + 1))}
                            aria-label="Tambah jumlah jiwa"
                            className="w-11 h-11 rounded-xl bg-[#10362A] hover:bg-[#164838] text-lg font-bold text-[#D4AF37] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-emerald-800/40 space-y-2.5">
                        <label
                          htmlFor="calc-fitrah-rate"
                          className="block text-xs font-semibold text-[#D4AF37]"
                        >
                          Standar Zakat Fitrah per Jiwa{' '}
                          <span className="font-normal text-[#B7C4BC]">(2,5 kg / 3,5 L beras)</span>
                        </label>

                        <div className="relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#D4AF37]">
                            Rp
                          </span>
                          <input
                            id="calc-fitrah-rate"
                            type="text"
                            inputMode="numeric"
                            value={fitrahRateInput}
                            onChange={e => {
                              const val = parseNumericDigits(e.target.value);
                              setFitrahRatePerPerson(val);
                              setFitrahRateInput(val > 0 ? val.toLocaleString('id-ID') : '');
                            }}
                            placeholder="45.000"
                            className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-2xl bg-[#08221A] border border-emerald-800/50 focus:border-[#D4AF37] font-mono-tabular font-bold text-sm text-[#F7F4EB] outline-none transition-colors"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* FORM 1: FIDYAH PUASA */}
                  {calcMode === 'fidyah' && (
                    <div className="space-y-4">
                      <div className="space-y-2.5">
                        <label
                          htmlFor="calc-fidyah-days"
                          className="block text-xs font-semibold text-[#D4AF37]"
                        >
                          Jumlah Hari Puasa yang Ditinggalkan
                        </label>
                        <div className="flex items-center justify-between rounded-2xl bg-[#08221A] border border-emerald-800/50 p-1.5">
                          <button
                            type="button"
                            onClick={() => setFidyahDays(prev => Math.max(1, prev - 1))}
                            aria-label="Kurangi jumlah hari fidyah"
                            className="w-11 h-11 rounded-xl bg-[#10362A] hover:bg-[#164838] text-lg font-bold text-[#D4AF37] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                          >
                            &minus;
                          </button>
                          <div className="flex-1 flex items-baseline justify-center gap-1.5 px-2 min-w-0">
                            <input
                              id="calc-fidyah-days"
                              type="number"
                              min={1}
                              max={365}
                              value={fidyahDays}
                              onChange={e =>
                                setFidyahDays(
                                  Math.max(1, Math.min(365, Number(e.target.value) || 1))
                                )
                              }
                              className="w-16 bg-transparent text-center font-mono-tabular font-extrabold text-xl text-[#F7F4EB] outline-none"
                            />
                            <span className="text-xs font-medium text-[#B7C4BC]">hari</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setFidyahDays(prev => Math.min(365, prev + 1))}
                            aria-label="Tambah jumlah hari fidyah"
                            className="w-11 h-11 rounded-xl bg-[#10362A] hover:bg-[#164838] text-lg font-bold text-[#D4AF37] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                          >
                            +
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {[1, 3, 7, 15, 30].map(d => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => setFidyahDays(d)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                                fidyahDays === d
                                  ? 'bg-[#D4AF37] text-[#061A14] border-[#D4AF37]'
                                  : 'bg-[#08221A] text-[#EAE3D2] border-emerald-800/50 hover:border-[#D4AF37]/50'
                              }`}
                            >
                              {d} Hari
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="pt-4 border-t border-emerald-800/40 space-y-2.5">
                        <label
                          htmlFor="calc-fidyah-rate"
                          className="block text-xs font-semibold text-[#D4AF37]"
                        >
                          Standar Biaya Makan Fidyah per Hari{' '}
                          <span className="font-normal text-[#B7C4BC]">(1 mud / 1 porsi)</span>
                        </label>

                        <div className="relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#D4AF37]">
                            Rp
                          </span>
                          <input
                            id="calc-fidyah-rate"
                            type="text"
                            inputMode="numeric"
                            value={fidyahRateInput}
                            onChange={e => {
                              const val = parseNumericDigits(e.target.value);
                              setFidyahRatePerDay(val);
                              setFidyahRateInput(val > 0 ? val.toLocaleString('id-ID') : '');
                            }}
                            placeholder="35.000"
                            className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-2xl bg-[#08221A] border border-emerald-800/50 focus:border-[#D4AF37] font-mono-tabular font-bold text-sm text-[#F7F4EB] outline-none transition-colors"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* FORM 2: ZAKAT PENGHASILAN (PROFESI) */}
                  {calcMode === 'zakat-penghasilan' && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-[#D4AF37]">
                            Penghasilan / Gaji Pokok Bulanan
                          </label>
                          <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#D4AF37]">
                              Rp
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={monthlySalaryInput}
                              onChange={e => {
                                const val = parseNumericDigits(e.target.value);
                                setMonthlySalaryInput(val > 0 ? val.toLocaleString('id-ID') : '');
                              }}
                              placeholder="0"
                              className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-2xl bg-[#08221A] border border-emerald-800/50 focus:border-[#D4AF37] font-mono-tabular font-bold text-sm text-[#F7F4EB] outline-none transition-colors"
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-[#D4AF37]">
                            Bonus / Pendapatan Lain Bulanan
                          </label>
                          <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#D4AF37]">
                              Rp
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={monthlyBonusInput}
                              onChange={e => {
                                const val = parseNumericDigits(e.target.value);
                                setMonthlyBonusInput(val > 0 ? val.toLocaleString('id-ID') : '');
                              }}
                              placeholder="0"
                              className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-2xl bg-[#08221A] border border-emerald-800/50 focus:border-[#D4AF37] font-mono-tabular font-bold text-sm text-[#F7F4EB] outline-none transition-colors"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-emerald-800/40 grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-[#B7C4BC]">
                            Pengurang / Utang Jatuh Tempo (Opsional)
                          </label>
                          <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#B7C4BC]">
                              Rp
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={monthlyNeedsInput}
                              onChange={e => {
                                const val = parseNumericDigits(e.target.value);
                                setMonthlyNeedsInput(val > 0 ? val.toLocaleString('id-ID') : '');
                              }}
                              placeholder="0"
                              className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-2xl bg-[#08221A] border border-emerald-800/50 focus:border-[#D4AF37] font-mono-tabular font-bold text-sm text-[#F7F4EB] outline-none transition-colors"
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-[#B7C4BC]">
                            Acuan Harga Emas per Gram
                          </label>
                          <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#B7C4BC]">
                              Rp
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={goldPricePerGramInput}
                              onChange={e => {
                                const val = parseNumericDigits(e.target.value);
                                setGoldPricePerGramInput(
                                  val > 0 ? val.toLocaleString('id-ID') : ''
                                );
                              }}
                              className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-2xl bg-[#08221A] border border-emerald-800/50 focus:border-[#D4AF37] font-mono-tabular font-bold text-sm text-[#F7F4EB] outline-none transition-colors"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* FORM 3: ZAKAT MAAL (HARTA SIMPANAN / EMAS) */}
                  {calcMode === 'zakat-maal' && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-[#D4AF37]">
                            Tabungan, Deposito &amp; Uang Tunai
                          </label>
                          <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#D4AF37]">
                              Rp
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={maalSavingsInput}
                              onChange={e => {
                                const val = parseNumericDigits(e.target.value);
                                setMaalSavingsInput(val > 0 ? val.toLocaleString('id-ID') : '');
                              }}
                              placeholder="0"
                              className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-2xl bg-[#08221A] border border-emerald-800/50 focus:border-[#D4AF37] font-mono-tabular font-bold text-sm text-[#F7F4EB] outline-none transition-colors"
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-[#D4AF37]">
                            Nilai Emas, Perak &amp; Logam Mulia
                          </label>
                          <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#D4AF37]">
                              Rp
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={maalGoldAssetsInput}
                              onChange={e => {
                                const val = parseNumericDigits(e.target.value);
                                setMaalGoldAssetsInput(val > 0 ? val.toLocaleString('id-ID') : '');
                              }}
                              placeholder="0"
                              className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-2xl bg-[#08221A] border border-emerald-800/50 focus:border-[#D4AF37] font-mono-tabular font-bold text-sm text-[#F7F4EB] outline-none transition-colors"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-emerald-800/40 grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-[#D4AF37]">
                            Saham, Investasi &amp; Piutang Lancar
                          </label>
                          <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#D4AF37]">
                              Rp
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={maalInvestmentsInput}
                              onChange={e => {
                                const val = parseNumericDigits(e.target.value);
                                setMaalInvestmentsInput(val > 0 ? val.toLocaleString('id-ID') : '');
                              }}
                              placeholder="0"
                              className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-2xl bg-[#08221A] border border-emerald-800/50 focus:border-[#D4AF37] font-mono-tabular font-bold text-sm text-[#F7F4EB] outline-none transition-colors"
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-[#B7C4BC]">
                            Utang Jatuh Tempo Tahun Ini (Pengurang)
                          </label>
                          <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#B7C4BC]">
                              Rp
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={maalDebtInput}
                              onChange={e => {
                                const val = parseNumericDigits(e.target.value);
                                setMaalDebtInput(val > 0 ? val.toLocaleString('id-ID') : '');
                              }}
                              placeholder="0"
                              className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-2xl bg-[#08221A] border border-emerald-800/50 focus:border-[#D4AF37] font-mono-tabular font-bold text-sm text-[#F7F4EB] outline-none transition-colors"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* KARTU STRUK TOTAL KONTRAS DI BAWAH + TOMBOL AKSI UTAMA EMAS */}
                  <div className="rounded-3xl bg-gradient-to-br from-[#134233] via-[#0F3629] to-[#0B2920] border border-[#D4AF37]/40 p-5 sm:p-6 shadow-xl space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#B7C4BC]">
                          Estimasi Kewajiban Anda
                        </span>
                        {nisabStatusText && (
                          <span
                            className={`text-[11px] font-bold ${
                              isNisabReached ? 'text-emerald-300' : 'text-amber-200'
                            }`}
                          >
                            {nisabStatusText}
                          </span>
                        )}
                      </div>

                      <div className="text-3xl sm:text-4xl font-mono-tabular font-extrabold text-[#FFE57F] tracking-tight whitespace-nowrap">
                        {formatRupiah(activeTotalAmount)}
                      </div>

                      <p className="text-xs text-[#EAE3D2]/85 leading-relaxed">
                        {activeReceiptDetail}
                      </p>
                    </div>

                    <RippleButton
                      type="button"
                      rippleColor="rgba(6, 26, 20, 0.25)"
                      onClick={handleChannelViaAmaliyah}
                      className="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-gradient-to-br from-[#DFBE58] via-[#D4AF37] to-[#B89225] hover:brightness-105 text-[#061A14] border border-[#F3DFA2]/50 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg"
                    >
                      <HeartHandshake className="w-4 h-4 shrink-0" />
                      <span>Salurkan Zakat / Fidyah Sekarang</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </RippleButton>
                  </div>
                </section>
              );
            })()}
        </motion.div>
      </AnimatePresence>

      {/* Modal Pembayaran Langsung (QRIS Nasional & Transfer Bank BSI) Sesuai Subtab Aktif */}
      <SlideUpModal
        isOpen={isDirectPaymentOpen}
        onClose={() => setIsDirectPaymentOpen(false)}
        ariaLabel={`Pembayaran ${activeDirectPayment.categoryLabel} ${formatRupiah(activeDirectPayment.amount)}`}
        panelClassName="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#0B2920] border-t sm:border border-[#D4AF37]/40 px-5 sm:px-6 pt-3 pb-8 max-h-[90vh] overflow-y-auto shadow-2xl space-y-4"
      >
        <div className="w-11 h-1.5 bg-[#1B4A39] rounded-full mx-auto mb-1" />

        {/* Header Ringkasan Perhitungan */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#1B4A39]">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Penyaluran Langsung · {activeDirectPayment.categoryLabel}</span>
            </div>
            <h3 className="text-xl font-mono-tabular font-extrabold text-[#FFE57F] mt-0.5">
              {formatRupiah(activeDirectPayment.amount)}
            </h3>
            <p className="text-xs font-semibold text-[#F7F4EB] mt-0.5">
              {activeDirectPayment.programTitle}
            </p>
            <p className="text-[11px] text-[#B7C4BC] mt-0.5 leading-snug">
              {activeDirectPayment.summaryNote}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsDirectPaymentOpen(false)}
            aria-label="Tutup jendela pembayaran"
            className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37] text-[#EAE3D2] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Pilihan Metode Pembayaran: QRIS Nasional | Transfer Bank BSI */}
        <div
          role="tablist"
          aria-label="Pilih metode pembayaran langsung"
          className="grid grid-cols-2 gap-1.5 bg-[#061A14]/80 p-1.5 rounded-2xl border border-[#1B4A39]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={directPaymentMethod === 'qris'}
            onClick={() => setDirectPaymentMethod('qris')}
            className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              directPaymentMethod === 'qris'
                ? 'bg-gradient-to-br from-[#DFBE58] via-[#D4AF37] to-[#B89225] text-[#061A14] shadow-sm'
                : 'text-[#EAE3D2] hover:text-[#FFE57F]'
            }`}
          >
            <QrCode className="w-3.5 h-3.5 shrink-0" />
            <span>QRIS Nasional</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={directPaymentMethod === 'bsi'}
            onClick={() => setDirectPaymentMethod('bsi')}
            className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              directPaymentMethod === 'bsi'
                ? 'bg-gradient-to-br from-[#DFBE58] via-[#D4AF37] to-[#B89225] text-[#061A14] shadow-sm'
                : 'text-[#EAE3D2] hover:text-[#FFE57F]'
            }`}
          >
            <Landmark className="w-3.5 h-3.5 shrink-0" />
            <span>Transfer Bank BSI</span>
          </button>
        </div>

        {/* Konten Metode 1: QRIS Standar Nasional */}
        {directPaymentMethod === 'qris' && (
          <div className="rounded-2xl bg-[#F7F4EB] text-[#061A14] p-4 sm:p-5 shadow-inner flex flex-col items-center">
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
                  {formatRupiah(activeDirectPayment.amount)}
                </div>
              </div>
            </div>

            <div className="p-3 bg-white rounded-2xl border border-[#061A14]/15 shadow-sm">
              <svg
                id="seranu-calc-qris-svg"
                viewBox="0 0 230 230"
                className="w-44 h-44 sm:w-48 sm:h-48"
                role="img"
                aria-label={`Kode QRIS ${activeDirectPayment.categoryLabel} ${formatRupiah(activeDirectPayment.amount)}`}
              >
                <rect width="230" height="230" rx="12" fill="#FFFFFF" />
                {directQrMatrix.map((row, rIdx) =>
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
              Pindai melalui <strong>BSI Mobile, Livin&apos;, BCA, BRImo, GoPay, DANA, OVO</strong>,
              atau aplikasi pendukung QRIS lainnya.
            </p>
          </div>
        )}

        {/* Konten Metode 2: Transfer Bank Syariah Indonesia (BSI) */}
        {directPaymentMethod === 'bsi' && (
          <div className="rounded-2xl bg-[#10362A] border border-[#D4AF37]/40 p-4 space-y-3.5">
            <div className="flex items-center justify-between text-xs border-b border-[#1B4A39] pb-2.5">
              <span className="font-semibold text-[#F7F4EB]">Bank Syariah Indonesia (BSI)</span>
              <span className="px-2 py-0.5 rounded-lg bg-[#061A14]/70 border border-[#D4AF37]/35 font-mono-tabular font-bold text-[#D4AF37]">
                Kode 451
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] text-[#B7C4BC]">Nomor Rekening Resmi</div>
                <div className="text-lg font-mono-tabular font-extrabold text-[#F7F4EB] tracking-wide">
                  {BSI_ACCOUNT_NUMBER}
                </div>
                <div className="text-[11px] text-[#EAE3D2] truncate">a.n. {BSI_ACCOUNT_NAME}</div>
              </div>
              <button
                type="button"
                onClick={handleCopyCalcAccount}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B2920] border border-[#D4AF37]/45 hover:border-[#D4AF37] text-xs font-bold text-[#D4AF37] flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {copiedCalcAccount ? (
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

            <div className="pt-2.5 border-t border-[#1B4A39] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] text-[#B7C4BC]">Nominal Transfer Sesuai Hasil Hitung</div>
                <div className="text-base font-mono-tabular font-extrabold text-[#FFE57F]">
                  {formatRupiah(activeDirectPayment.amount)}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyCalcAmount}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B2920] border border-[#D4AF37]/45 hover:border-[#D4AF37] text-xs font-bold text-[#D4AF37] flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {copiedCalcAmount ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin Nominal</span>
                  </>
                )}
              </button>
            </div>

            <div className="rounded-xl bg-[#08221A] border border-[#1B4A39] px-3 py-2 text-[11px] text-[#B7C4BC]">
              Catatan / Berita Transfer:{' '}
              <strong className="text-[#EAE3D2]">{activeDirectPayment.transferNote}</strong>
            </div>
          </div>
        )}

        {/* Panduan Niat Singkat Zakat / Fidyah (Arab, Latin & Artinya) */}
        <div className="rounded-2xl bg-[#08221A] border border-[#1B4A39] px-4 py-3.5 space-y-2 text-center">
          <div className="text-[11px] font-bold text-[#D4AF37]">{activeDirectPayment.niatTitle}</div>
          <p dir="rtl" lang="ar" className="font-arabic text-lg sm:text-xl text-[#F7F4EB] leading-loose">
            {activeDirectPayment.niatArabic}
          </p>
          <p className="text-xs italic text-[#EAE3D2]/90 leading-relaxed">
            {activeDirectPayment.niatLatin}
          </p>
          <p className="text-[11px] text-[#B7C4BC] leading-relaxed">
            Artinya: &ldquo;{activeDirectPayment.niatTranslation}&rdquo;
          </p>
        </div>

        {/* Unggah Bukti Transfer & Konfirmasi ke Supabase */}
        {calcPaymentConfirmed ? (
          <div
            className={`rounded-2xl px-4 py-3.5 space-y-2 text-center border transition-colors ${
              isLastCalcDonationVerified
                ? 'bg-emerald-900/55 border-emerald-400/70'
                : 'bg-[#154636] border-[#D4AF37]'
            }`}
          >
            <div
              className={`flex items-center justify-center gap-1.5 text-xs font-bold ${
                isLastCalcDonationVerified ? 'text-emerald-300' : 'text-[#D4AF37]'
              }`}
            >
              {isLastCalcDonationVerified ? (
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
            <p dir="rtl" lang="ar" className="font-arabic text-lg sm:text-xl text-[#F7F4EB] leading-loose">
              آجَرَكَ اللّٰهُ فِيْمَا أَعْطَيْتَ، وَبَارَكَ فِيْمَا أَبْقَيْتَ وَجَعَلَهُ لَكَ طَهُوْرًا
            </p>
            <p className="text-xs italic text-[#EAE3D2]/90 leading-relaxed">
              Ajarakallahu fima a&apos;thaita, wa baraka fima abqaita, wa ja&apos;alahu laka thahura.
            </p>
            <p className="text-[11px] text-[#EAE3D2] leading-relaxed">
              {isLastCalcDonationVerified ? (
                <>
                  Alhamdulillah, pembayaran <strong>{activeDirectPayment.categoryLabel}</strong>{' '}
                  Anda telah diverifikasi oleh pengurus dengan status{' '}
                  <strong className="text-emerald-300">Terverifikasi</strong>.
                </>
              ) : (
                <>
                  Pembayaran <strong>{activeDirectPayment.categoryLabel}</strong> Anda telah dicatat
                  di riwayat transaksi dengan status <strong>Menunggu Verifikasi</strong>.
                </>
              )}
            </p>
            {lastSubmittedCalcDonationId && (
              <div className="pt-1 flex items-center justify-center">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#08221A]/90 border border-[#D4AF37]/40 text-xs">
                  <span className="text-[#B7C4BC]">Kode Referensi:</span>
                  <span className="font-mono-tabular font-extrabold text-[#FFE57F]">
                    {formatDonationRefCode(lastSubmittedCalcDonationId)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyCalcRefCode(
                        formatDonationRefCode(lastSubmittedCalcDonationId)
                      )
                    }
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#10362A] hover:bg-[#174E3B] border border-[#D4AF37]/40 text-[11px] font-semibold text-[#D4AF37] cursor-pointer transition-colors"
                  >
                    {copiedCalcRefCode ? (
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
            <div className="rounded-2xl bg-[#08221A] border border-[#1B4A39] p-3.5 space-y-3">
              {/* Nama Muzakki / Donatur + Opsi Anonim */}
              <div className="space-y-2 pb-2.5 border-b border-[#1B4A39]/80">
                <label
                  htmlFor="calc-donor-name-modal"
                  className="block text-xs font-bold text-[#D4AF37]"
                >
                  Nama Muzakki / Donatur
                </label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-[#D4AF37] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="calc-donor-name-modal"
                    type="text"
                    value={calcDonorNameInput}
                    onChange={e => setCalcDonorNameInput(e.target.value)}
                    maxLength={80}
                    placeholder="Masukkan nama muzakki / donatur..."
                    disabled={isSubmittingCalcProof}
                    className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl bg-[#061A14] border border-[#1B4A39] focus:border-[#D4AF37] text-xs font-semibold text-[#F7F4EB] placeholder:font-normal placeholder-[#B7C4BC]/55 outline-none"
                  />
                </div>
                <label className="flex items-start gap-2 cursor-pointer select-none pt-0.5">
                  <input
                    type="checkbox"
                    checked={calcIsAnonymousDonor}
                    onChange={e => setCalcIsAnonymousDonor(e.target.checked)}
                    disabled={isSubmittingCalcProof}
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
                  htmlFor="calc-proof-input"
                  className="text-xs font-bold text-[#D4AF37] flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Unggah Foto Bukti Transfer (JPG/PNG/WEBP)</span>
                </label>
                {calcProofFile && (
                  <button
                    type="button"
                    onClick={() => setCalcProofFile(null)}
                    className="text-[11px] font-semibold text-rose-300 hover:text-rose-200 cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
              </div>

              <input
                id="calc-proof-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleCalcProofFileChange}
                disabled={isSubmittingCalcProof}
                className="block w-full text-xs text-[#EAE3D2] file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border file:border-[#D4AF37]/40 file:text-xs file:font-semibold file:bg-[#10362A] file:text-[#D4AF37] hover:file:bg-[#154636] file:cursor-pointer cursor-pointer"
              />

              {calcProofPreviewUrl && calcProofFile && (
                <div className="flex items-center gap-3 rounded-xl bg-[#0B2920] border border-[#D4AF37]/30 p-2.5">
                  <img
                    src={calcProofPreviewUrl}
                    alt="Pratinjau bukti transfer"
                    className="w-12 h-12 rounded-lg object-cover border border-[#1B4A39] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[#F7F4EB] truncate flex items-center gap-1">
                      <ImageIcon className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                      <span className="truncate">{calcProofFile.name}</span>
                    </div>
                    <div className="text-[11px] text-[#B7C4BC]">
                      {(calcProofFile.size / 1024).toFixed(0)} KB · Siap dikirim
                    </div>
                  </div>
                </div>
              )}

              <input
                type="text"
                value={calcDonorNote}
                onChange={e => setCalcDonorNote(e.target.value)}
                maxLength={140}
                placeholder="Catatan / doa khusus (opsional)..."
                disabled={isSubmittingCalcProof}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#061A14] border border-[#1B4A39] focus:border-[#D4AF37] text-xs text-[#F7F4EB] placeholder-[#B7C4BC]/55 outline-none"
              />
            </div>

            {calcSubmitError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2.5 flex items-start gap-2 text-xs text-rose-200"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
                <span className="leading-relaxed">{calcSubmitError}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              {directPaymentMethod === 'qris' ? (
                <button
                  type="button"
                  onClick={handleDownloadCalcQrisSvg}
                  disabled={isSubmittingCalcProof}
                  className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[#10362A] border border-[#D4AF37]/40 hover:border-[#D4AF37] text-xs font-semibold text-[#D4AF37] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Simpan QRIS</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCopyCalcAccount}
                  disabled={isSubmittingCalcProof}
                  className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[#10362A] border border-[#D4AF37]/40 hover:border-[#D4AF37] text-xs font-semibold text-[#D4AF37] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {copiedCalcAccount ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Rekening Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin Rekening</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                disabled={isSubmittingCalcProof}
                onClick={() => void handleSubmitCalcPayment()}
                className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C76B] text-xs font-bold text-[#061A14] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isSubmittingCalcProof ? (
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
    </div>
  );
};
