import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Mail,
  User,
  UserPlus
} from 'lucide-react';
import {
  ActiveUserSession,
  signInWithSupabase,
  signUpWithSupabase,
  startGuestSession
} from '../utils/authStorage';

type AuthMode = 'login' | 'register';

interface AuthScreenProps {
  onAuthSuccess: (session: ActiveUserSession) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthSuccess }) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [logoError, setLogoError] = useState<boolean>(false);

  // Login fields (Email & Kata Sandi)
  const [loginEmail, setLoginEmail] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [showLoginPassword, setShowLoginPassword] = useState<boolean>(false);

  // Register fields (Nama Lengkap, Email, Kata Sandi)
  const [regFullName, setRegFullName] = useState<string>('');
  const [regEmail, setRegEmail] = useState<string>('');
  const [regPassword, setRegPassword] = useState<string>('');
  const [showRegPassword, setShowRegPassword] = useState<boolean>(false);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSwitchMode = (nextMode: AuthMode) => {
    if (nextMode === mode || isSubmitting) return;
    setMode(nextMode);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const result = await signInWithSupabase(loginEmail, loginPassword);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      onAuthSuccess(result.session);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const result = await signUpWithSupabase({
        fullName: regFullName,
        email: regEmail,
        password: regPassword
      });

      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      if (result.requiresEmailConfirmation || !result.session) {
        setSuccessMessage(
          result.message ||
            'Pendaftaran berhasil! Silakan verifikasi email Anda lalu masuk ke SERANU.'
        );
        setLoginEmail(regEmail.trim().toLowerCase());
        setLoginPassword('');
        setMode('login');
        return;
      }

      onAuthSuccess(result.session);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleContinueAsGuest = () => {
    if (isSubmitting) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    const guestSession = startGuestSession();
    onAuthSuccess(guestSession);
  };

  return (
    <div className="min-h-screen w-full bg-[#061A14] text-[#F7F4EB] relative overflow-hidden flex flex-col justify-between items-center px-6 sm:px-7 pt-10 pb-6">
      {/* Subtle Ambient Emerald & Warm Gold Depth Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-28 left-1/2 -translate-x-1/2 w-[520px] h-[340px] rounded-full bg-[#134635]/45 blur-[110px]" />
        <div className="absolute -bottom-32 left-1/2 -translate-x-1/2 w-[460px] h-[280px] rounded-full bg-[#D4AF37]/10 blur-[120px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-[368px] mx-auto my-auto flex flex-col items-center"
      >
        {/* Brand Identity Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-2xl overflow-hidden border border-[#D4AF37]/60 bg-[#0B2920] shadow-[0_12px_32px_rgba(0,0,0,0.4)] mb-3.5 flex items-center justify-center">
            {!logoError ? (
              <img
                src="./assets/aistudio/1795553028362_4fc77eb2.jpg"
                alt="Logo SERANU V1.0 — Serambi Nusantara"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="w-full h-full object-cover scale-110"
              />
            ) : (
              <span className="font-arabic text-2xl font-bold text-[#D4AF37]">
                س
              </span>
            )}
          </div>

          <h1 className="text-2xl sm:text-[26px] font-extrabold tracking-[0.14em] text-[#D4AF37] uppercase leading-tight">
            SERANU{' '}
            <span className="text-base sm:text-lg font-bold text-[#E5C65C]/90 tracking-[0.06em]">
              V1.0
            </span>
          </h1>
          <p className="text-xs sm:text-sm font-medium text-[#EAE3D2]/90 tracking-wide mt-1">
            Serambi Nusantara
          </p>
          <p className="text-xs text-[#B7C4BC]/85 leading-relaxed max-w-[330px] mx-auto mt-2 text-center">
            Sahabat ibadah harian, mushaf Al-Qur&apos;an, jadwal salat, Kalkulator Zakat dan fidyah serta Pencarian Masjid Terdekat disertai literasi pesantren Nusantara.
          </p>
        </div>

        {/* Single-Elevation Auth Surface */}
        <div className="w-full rounded-3xl bg-[#0B2920]/95 border border-[#1B4A39] shadow-[0_24px_60px_rgba(0,0,0,0.45)] p-5 sm:p-6">
          {/* Smooth Mode Segmented Switcher */}
          <div
            role="tablist"
            aria-label="Pilih mode akses akun"
            className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#061A14] border border-[#1B4A39]/90 mb-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              disabled={isSubmitting}
              onClick={() => handleSwitchMode('login')}
              className={`min-h-[46px] rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                mode === 'login'
                  ? 'bg-[#D4AF37] text-[#061A14] shadow-sm'
                  : 'text-[#B7C4BC] hover:text-[#F7F4EB]'
              }`}
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>Masuk</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              disabled={isSubmitting}
              onClick={() => handleSwitchMode('register')}
              className={`min-h-[46px] rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                mode === 'register'
                  ? 'bg-[#D4AF37] text-[#061A14] shadow-sm'
                  : 'text-[#B7C4BC] hover:text-[#F7F4EB]'
              }`}
            >
              <UserPlus className="w-4 h-4 shrink-0" />
              <span>Daftar</span>
            </button>
          </div>

          {/* Success / Info Feedback Banner */}
          <AnimatePresence initial={false}>
            {successMessage && (
              <motion.div
                key="auth-success"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                role="status"
                className="mb-5 rounded-xl bg-emerald-950/70 border border-emerald-400/45 px-3.5 py-3 flex items-start gap-2.5 text-xs text-emerald-100 leading-relaxed"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{successMessage}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Error Feedback Banner */}
          <AnimatePresence initial={false}>
            {errorMessage && (
              <motion.div
                key="auth-error"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                role="alert"
                className="mb-5 rounded-xl bg-rose-950/55 border border-rose-500/45 px-3.5 py-3 flex items-start gap-2.5 text-xs text-rose-100 leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Animated Form Panel */}
          <AnimatePresence mode="wait" initial={false}>
            {mode === 'login' ? (
              <motion.form
                key="login-form"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                onSubmit={handleLoginSubmit}
                noValidate
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-login-email"
                    className="block text-xs font-semibold text-[#EAE3D2]"
                  >
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#D4AF37]/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-login-email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      disabled={isSubmitting}
                      value={loginEmail}
                      onChange={e => {
                        setLoginEmail(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="nama@email.com"
                      className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-xl bg-[#061A14] border border-[#1B4A39] focus:border-[#D4AF37] text-sm text-[#F7F4EB] placeholder-[#B7C4BC]/50 outline-none transition-colors disabled:opacity-60"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-login-password"
                    className="block text-xs font-semibold text-[#EAE3D2]"
                  >
                    Kata Sandi
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#D4AF37]/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-login-password"
                      type={showLoginPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      disabled={isSubmitting}
                      value={loginPassword}
                      onChange={e => {
                        setLoginPassword(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="Masukkan kata sandi"
                      className="w-full min-h-[48px] pl-10 pr-12 py-2.5 rounded-xl bg-[#061A14] border border-[#1B4A39] focus:border-[#D4AF37] text-sm text-[#F7F4EB] placeholder-[#B7C4BC]/50 outline-none transition-colors disabled:opacity-60"
                    />
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => setShowLoginPassword(prev => !prev)}
                      aria-label={
                        showLoginPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'
                      }
                      className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg text-[#B7C4BC] hover:text-[#D4AF37] transition-colors cursor-pointer"
                    >
                      {showLoginPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-[50px] px-5 py-3 rounded-xl bg-gradient-to-r from-[#DFBE58] via-[#D4AF37] to-[#C29B27] hover:brightness-105 active:scale-[0.99] disabled:opacity-70 text-[#061A14] font-extrabold text-sm tracking-wide shadow-[0_8px_24px_rgba(212,175,55,0.22)] transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Memproses Masuk...</span>
                      </>
                    ) : (
                      <>
                        <LogIn className="w-4 h-4 stroke-[2.3]" />
                        <span>Masuk</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="text-center text-xs text-[#B7C4BC] pt-1">
                  Belum memiliki akun?{' '}
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleSwitchMode('register')}
                    className="font-semibold text-[#D4AF37] hover:text-[#E5C65C] underline underline-offset-4 cursor-pointer"
                  >
                    Daftar Akun Baru
                  </button>
                </p>
              </motion.form>
            ) : (
              <motion.form
                key="register-form"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                onSubmit={handleRegisterSubmit}
                noValidate
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-reg-fullname"
                    className="block text-xs font-semibold text-[#EAE3D2]"
                  >
                    Nama Lengkap
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#D4AF37]/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-reg-fullname"
                      type="text"
                      autoComplete="name"
                      maxLength={60}
                      disabled={isSubmitting}
                      value={regFullName}
                      onChange={e => {
                        setRegFullName(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="Contoh: Ahmad Fauzi"
                      className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-xl bg-[#061A14] border border-[#1B4A39] focus:border-[#D4AF37] text-sm text-[#F7F4EB] placeholder-[#B7C4BC]/50 outline-none transition-colors disabled:opacity-60"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-reg-email"
                    className="block text-xs font-semibold text-[#EAE3D2]"
                  >
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#D4AF37]/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-reg-email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      disabled={isSubmitting}
                      value={regEmail}
                      onChange={e => {
                        setRegEmail(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="nama@email.com"
                      className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-xl bg-[#061A14] border border-[#1B4A39] focus:border-[#D4AF37] text-sm text-[#F7F4EB] placeholder-[#B7C4BC]/50 outline-none transition-colors disabled:opacity-60"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="auth-reg-password"
                      className="block text-xs font-semibold text-[#EAE3D2]"
                    >
                      Kata Sandi
                    </label>
                    <span className="text-[11px] text-[#B7C4BC]/80">
                      Minimal 6 karakter
                    </span>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#D4AF37]/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-reg-password"
                      type={showRegPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      disabled={isSubmitting}
                      value={regPassword}
                      onChange={e => {
                        setRegPassword(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="Buat kata sandi"
                      className="w-full min-h-[48px] pl-10 pr-12 py-2.5 rounded-xl bg-[#061A14] border border-[#1B4A39] focus:border-[#D4AF37] text-sm text-[#F7F4EB] placeholder-[#B7C4BC]/50 outline-none transition-colors disabled:opacity-60"
                    />
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => setShowRegPassword(prev => !prev)}
                      aria-label={
                        showRegPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'
                      }
                      className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg text-[#B7C4BC] hover:text-[#D4AF37] transition-colors cursor-pointer"
                    >
                      {showRegPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-[50px] px-5 py-3 rounded-xl bg-gradient-to-r from-[#DFBE58] via-[#D4AF37] to-[#C29B27] hover:brightness-105 active:scale-[0.99] disabled:opacity-70 text-[#061A14] font-extrabold text-sm tracking-wide shadow-[0_8px_24px_rgba(212,175,55,0.22)] transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Mendaftarkan Akun...</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4 stroke-[2.3]" />
                        <span>Daftar Akun Baru</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="text-center text-xs text-[#B7C4BC] pt-1">
                  Sudah punya akun?{' '}
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleSwitchMode('login')}
                    className="font-semibold text-[#D4AF37] hover:text-[#E5C65C] underline underline-offset-4 cursor-pointer"
                  >
                    Masuk di sini
                  </button>
                </p>
              </motion.form>
            )}
          </AnimatePresence>
        </div>

        {/* Option 3: Lanjut sebagai Tamu */}
        <div className="w-full mt-4">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleContinueAsGuest}
            className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-[#0B2920]/70 hover:bg-[#0F3529] border border-[#1B4A39] hover:border-[#D4AF37]/45 text-sm font-semibold text-[#EAE3D2] hover:text-[#D4AF37] transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <span>Lanjut sebagai Tamu</span>
            <ArrowRight className="w-4 h-4 shrink-0 text-[#D4AF37]/80" />
          </button>
        </div>
      </motion.div>

      {/* Subtle Official Developer Credit Footer */}
      <footer className="relative z-10 w-full text-center pt-6 pb-1">
        <p className="text-[11px] font-normal text-[#B7C4BC]/55 tracking-wide">
          Seranu v1.0 &mdash; &copy; Dev. Naedie Zunaedien
        </p>
      </footer>
    </div>
  );
};
