import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Compass,
  MapPin,
  Navigation,
  RotateCcw,
  CheckCircle2,
  Radio
} from 'lucide-react';
import { IndonesianCity } from '../types/islamic';
import { INDONESIAN_CITIES } from '../data/cities';
import { calculateDistanceToKaabaKm, calculateQiblaBearing } from '../utils/islamicUtils';
import { MajelisPartnerSlot } from './MajelisPartnerSlot';
import { RippleButton } from './RippleButton';

interface KiblatTabProps {
  selectedCity: IndonesianCity;
  onSelectCity: (city: IndonesianCity) => void;
}

type ExtendedDeviceOrientationEvent = DeviceOrientationEvent & {
  webkitCompassHeading?: number;
  webkitCompassAccuracy?: number;
};

type DeviceOrientationEventCtor = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<'granted' | 'denied'>;
};

function normalizeDegrees(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function shortestAngleDelta(fromDeg: number, toDeg: number): number {
  return ((toDeg - fromDeg + 540) % 360) - 180;
}

function getScreenOrientationAngle(): number {
  if (typeof window === 'undefined') return 0;
  if (typeof window.screen?.orientation?.angle === 'number') {
    return window.screen.orientation.angle;
  }
  const legacyOrientation = (window as unknown as { orientation?: number }).orientation;
  return typeof legacyOrientation === 'number' ? legacyOrientation : 0;
}

export const KiblatTab: React.FC<KiblatTabProps> = ({ selectedCity, onSelectCity }) => {
  // Normalized integer heading (0..359) for UI readouts & alignment calculation
  const [deviceHeading, setDeviceHeading] = useState<number>(0);
  // Continuous unwrapped angle (can exceed 0..360) for smooth SVG rotation without 0°/360° jumps
  const [smoothRotation, setSmoothRotation] = useState<number>(0);
  const [sensorActive, setSensorActive] = useState<boolean>(false);
  const [isActivatingSensor, setIsActivatingSensor] = useState<boolean>(false);
  const [sensorSessionKey, setSensorSessionKey] = useState<number>(0);
  const [sensorStatusMsg, setSensorStatusMsg] = useState<string>(
    'Ketuk "Aktifkan Sensor Kompas" atau gerakkan ponsel membentuk angka 8 untuk mengkalibrasi magnetometer.'
  );
  const [isLocating, setIsLocating] = useState<boolean>(false);

  const hasAbsoluteEventRef = useRef<boolean>(false);
  const sensorActiveRef = useRef<boolean>(false);
  const targetHeadingRef = useRef<number>(0);
  const continuousHeadingRef = useRef<number>(0);
  const lastReportedDegRef = useRef<number>(0);
  const activationCheckTimerRef = useRef<number | null>(null);

  const qiblaDegree = calculateQiblaBearing(selectedCity.latitude, selectedCity.longitude);
  const distanceKm = calculateDistanceToKaabaKm(selectedCity.latitude, selectedCity.longitude);

  // Relative angle of Ka'bah pointer relative to top of device
  const relativeQiblaAngle = (qiblaDegree - deviceHeading + 360) % 360;
  const angularDiff = Math.min(relativeQiblaAngle, 360 - relativeQiblaAngle);
  const isAlignedWithKaaba = angularDiff <= 4;

  // Smoothly interpolate continuousHeadingRef toward targetHeadingRef using shortest circular path
  useEffect(() => {
    let rafId = 0;

    const tick = () => {
      const current = continuousHeadingRef.current;
      const targetNormalized = targetHeadingRef.current;
      const currentNormalized = normalizeDegrees(current);
      const delta = shortestAngleDelta(currentNormalized, targetNormalized);

      if (Math.abs(delta) > 0.08) {
        const nextContinuous = current + delta * 0.18;
        continuousHeadingRef.current = nextContinuous;
        setSmoothRotation(nextContinuous);

        const rounded = Math.round(normalizeDegrees(nextContinuous)) % 360;
        if (rounded !== lastReportedDegRef.current) {
          lastReportedDegRef.current = rounded;
          setDeviceHeading(rounded);
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const pushSensorHeading = useCallback((rawHeading: number, sourceLabel: string) => {
    if (!Number.isFinite(rawHeading)) return;
    const normalized = normalizeDegrees(rawHeading);
    targetHeadingRef.current = normalized;

    if (!sensorActiveRef.current) {
      sensorActiveRef.current = true;
      setSensorActive(true);
      setIsActivatingSensor(false);
      // Align continuous angle cleanly on first lock to avoid an initial long spin
      continuousHeadingRef.current = normalized;
      setSmoothRotation(normalized);
      const rounded = Math.round(normalized) % 360;
      lastReportedDegRef.current = rounded;
      setDeviceHeading(rounded);
      setSensorStatusMsg(sourceLabel);
    }
  }, []);

  // Listen to Android absolute magnetometer first, with deviceorientation (iOS webkitCompassHeading / absolute) fallback
  useEffect(() => {
    hasAbsoluteEventRef.current = false;

    const handleAbsoluteOrientation = (rawEvent: Event) => {
      const event = rawEvent as ExtendedDeviceOrientationEvent;
      if (typeof event.alpha !== 'number' || !Number.isFinite(event.alpha)) return;

      hasAbsoluteEventRef.current = true;
      const screenAngle = getScreenOrientationAngle();
      const magneticHeading = normalizeDegrees(360 - event.alpha + screenAngle);
      pushSensorHeading(
        magneticHeading,
        'Sensor magnetometer absolut perangkat aktif (arah utara magnetik sejati).'
      );
    };

    const handleFallbackOrientation = (rawEvent: Event) => {
      const event = rawEvent as ExtendedDeviceOrientationEvent;

      // Priority 1 in fallback: iOS Safari webkitCompassHeading
      if (
        typeof event.webkitCompassHeading === 'number' &&
        Number.isFinite(event.webkitCompassHeading)
      ) {
        pushSensorHeading(
          event.webkitCompassHeading,
          'Sensor kompas magnetik iOS (webkitCompassHeading) aktif.'
        );
        return;
      }

      // Priority 2 in fallback: Only if deviceorientationabsolute has never fired AND event.absolute === true
      if (
        !hasAbsoluteEventRef.current &&
        event.absolute === true &&
        typeof event.alpha === 'number' &&
        Number.isFinite(event.alpha)
      ) {
        const screenAngle = getScreenOrientationAngle();
        const magneticHeading = normalizeDegrees(360 - event.alpha + screenAngle);
        pushSensorHeading(
          magneticHeading,
          'Sensor magnetometer absolut perangkat aktif.'
        );
      }
    };

    window.addEventListener('deviceorientationabsolute', handleAbsoluteOrientation, true);
    window.addEventListener('deviceorientation', handleFallbackOrientation, true);

    return () => {
      window.removeEventListener('deviceorientationabsolute', handleAbsoluteOrientation, true);
      window.removeEventListener('deviceorientation', handleFallbackOrientation, true);
    };
  }, [sensorSessionKey, pushSensorHeading]);

  useEffect(() => {
    return () => {
      if (activationCheckTimerRef.current !== null) {
        window.clearTimeout(activationCheckTimerRef.current);
      }
    };
  }, []);

  const activateCompassSensor = useCallback(async () => {
    setIsActivatingSensor(true);

    const orientationCtor =
      typeof window !== 'undefined' && 'DeviceOrientationEvent' in window
        ? (window.DeviceOrientationEvent as DeviceOrientationEventCtor)
        : null;

    if (!orientationCtor) {
      setIsActivatingSensor(false);
      setSensorStatusMsg(
        'Peramban ini tidak mendukung sensor orientasi. Gunakan penggeser manual di bawah.'
      );
      return;
    }

    if (typeof orientationCtor.requestPermission === 'function') {
      try {
        const response = await orientationCtor.requestPermission();
        if (response !== 'granted') {
          setIsActivatingSensor(false);
          setSensorActive(false);
          sensorActiveRef.current = false;
          setSensorStatusMsg(
            'Izin sensor kompas ditolak. Izinkan akses sensor gerak di pengaturan peramban.'
          );
          return;
        }
      } catch {
        setIsActivatingSensor(false);
        setSensorStatusMsg(
          'Gagal meminta izin sensor kompas. Pastikan halaman dibuka melalui HTTPS.'
        );
        return;
      }
    }

    // Re-initialize sensor listeners cleanly
    sensorActiveRef.current = false;
    hasAbsoluteEventRef.current = false;
    setSensorActive(false);
    setSensorStatusMsg('Menginisialisasi sensor magnetometer perangkat...');
    setSensorSessionKey(prev => prev + 1);

    if (activationCheckTimerRef.current !== null) {
      window.clearTimeout(activationCheckTimerRef.current);
    }

    activationCheckTimerRef.current = window.setTimeout(() => {
      setIsActivatingSensor(false);
      if (!sensorActiveRef.current) {
        setSensorStatusMsg(
          'Sensor magnetometer belum mengirim data. Gerakkan ponsel membentuk angka 8 atau gunakan penggeser manual jika membuka di desktop.'
        );
      }
      activationCheckTimerRef.current = null;
    }, 2500);
  }, []);

  const setManualHeading = useCallback((deg: number) => {
    const normalized = normalizeDegrees(deg);
    targetHeadingRef.current = normalized;
    const rounded = Math.round(normalized) % 360;
    lastReportedDegRef.current = rounded;
    setDeviceHeading(rounded);
  }, []);

  const handleGpsUpdate = () => {
    // Also activate/re-initialize compass sensor when user taps Perbarui GPS
    if (!sensorActiveRef.current) {
      void activateCompassSensor();
    }
    if (!navigator.geolocation) return;
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        const { latitude, longitude } = pos.coords;
        onSelectCity({
          ...selectedCity,
          latitude: Number(latitude.toFixed(4)),
          longitude: Number(longitude.toFixed(4))
        });
        setIsLocating(false);
        setSensorStatusMsg('Koordinat GPS diperbarui secara presisi.');
      },
      () => {
        setIsLocating(false);
        setSensorStatusMsg('Menggunakan koordinat kota ' + selectedCity.name + '.');
      }
    );
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Slot Banner Mitra Dinamis dari Supabase majelis_partners (page: kiblat) */}
      <MajelisPartnerSlot
        page="kiblat"
        model="auto"
        preferredModel="tunggal"
        frameless
      />

      {/* Header Section menyatu langsung dengan kanvas utama */}
      <header className="space-y-4">
        <div className="min-w-0 space-y-1.5">
          <div className="text-xs font-semibold text-[#D4AF37]">
            Trigonometri Bola · Baitullah Makkah
          </div>
          <h2 className="text-lg sm:text-2xl font-extrabold text-[#F7F4EB] leading-snug whitespace-nowrap truncate">
            Kompas Penunjuk Arah Kiblat
          </h2>
          <p className="text-xs sm:text-sm text-[#B7C4BC] leading-relaxed">
            Arahkan bagian atas perangkat Anda hingga jarum emas Ka&apos;bah sejajar di puncak kompas.
          </p>
        </div>

        <div className="flex flex-nowrap items-center gap-2.5 pt-0.5">
          <select
            value={selectedCity.id}
            onChange={e => {
              const found = INDONESIAN_CITIES.find(c => c.id === e.target.value);
              if (found) onSelectCity(found);
            }}
            aria-label="Pilih Kota untuk Arah Kiblat"
            className="flex-1 min-w-0 min-h-[44px] px-3.5 sm:px-4 py-2 rounded-2xl bg-emerald-950/70 border border-emerald-800/50 focus:border-[#D4AF37] text-xs font-semibold text-[#F7F4EB] outline-none cursor-pointer truncate"
          >
            {INDONESIAN_CITIES.map(c => (
              <option key={c.id} value={c.id} className="bg-[#061A14] text-[#F7F4EB]">
                {c.name}, {c.province}
              </option>
            ))}
          </select>

          <RippleButton
            type="button"
            onClick={handleGpsUpdate}
            disabled={isLocating}
            className="min-h-[44px] px-3.5 sm:px-4 py-2 rounded-2xl bg-emerald-950/70 border border-emerald-800/50 hover:border-[#D4AF37]/60 text-xs font-medium text-[#F7F4EB] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Navigation className={`w-4 h-4 text-[#D4AF37] shrink-0 ${isLocating ? 'animate-spin' : ''}`} />
            <span>{isLocating ? 'Mencari GPS...' : 'Perbarui GPS'}</span>
          </RippleButton>
        </div>
      </header>

      {/* Main 2-Column Compass & Telemetry Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Interactive SVG Qibla Compass Dial (7 cols) */}
        <div className="lg:col-span-7 rounded-3xl bg-[#0B2920] border border-[#1B4A39] p-6 sm:p-8 flex flex-col items-center justify-center shadow-xl relative">
          {/* Status Indicator when Aligned */}
          <div
            className={`mb-5 px-4 py-2 rounded-2xl border text-xs font-semibold flex items-center gap-2 transition-all ${
              isAlignedWithKaaba
                ? 'bg-[#D4AF37] text-[#061A14] border-[#D4AF37] shadow-lg'
                : 'bg-[#10362A] text-[#EAE3D2] border-[#1B4A39]'
            }`}
          >
            {isAlignedWithKaaba ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Tepat Menghadap Arah Kiblat ({qiblaDegree.toFixed(1)}°)</span>
              </>
            ) : (
              <>
                <Compass className="w-4 h-4 text-[#D4AF37]" />
                <span>
                  Putar {angularDiff.toFixed(0)}° untuk Sejajar dengan Jarum Ka&apos;bah
                </span>
              </>
            )}
          </div>

          {/* Fixed Top Alignment Marker */}
          <div className="w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-b-[12px] border-b-[#D4AF37] mb-2" />

          {/* Compass Dial SVG */}
          <div className="relative w-72 h-72 sm:w-80 sm:h-80 flex items-center justify-center">
            <svg
              viewBox="0 0 320 320"
              className="w-full h-full drop-shadow-2xl will-change-transform"
            >
              <g transform={`rotate(${(-smoothRotation).toFixed(2)} 160 160)`}>
              {/* Outer Bezel */}
              <circle
                cx="160"
                cy="160"
                r="150"
                fill="#071D16"
                stroke={isAlignedWithKaaba ? '#D4AF37' : '#1F5340'}
                strokeWidth={isAlignedWithKaaba ? '4' : '2.5'}
              />
              <circle
                cx="160"
                cy="160"
                r="136"
                fill="none"
                stroke="#D4AF37"
                strokeOpacity="0.25"
                strokeWidth="1"
                strokeDasharray="4 4"
              />

              {/* Degree Tick Marks every 15 degrees */}
              {Array.from({ length: 24 }).map((_, idx) => {
                const angle = idx * 15;
                const isCardinal = angle % 90 === 0;
                return (
                  <g key={angle} transform={`rotate(${angle} 160 160)`}>
                    <line
                      x1="160"
                      y1="14"
                      x2="160"
                      y2={isCardinal ? '28' : '22'}
                      stroke={isCardinal ? '#D4AF37' : '#4E7A69'}
                      strokeWidth={isCardinal ? '2.5' : '1.5'}
                    />
                  </g>
                );
              })}

              {/* Cardinal Letters: U (Utara), T (Timur), S (Selatan), B (Barat) */}
              <text
                x="160"
                y="46"
                textAnchor="middle"
                fill="#D4AF37"
                fontSize="15"
                fontWeight="bold"
              >
                U
              </text>
              <text
                x="278"
                y="165"
                textAnchor="middle"
                fill="#B7C4BC"
                fontSize="14"
                fontWeight="600"
              >
                T
              </text>
              <text
                x="160"
                y="284"
                textAnchor="middle"
                fill="#B7C4BC"
                fontSize="14"
                fontWeight="600"
              >
                S
              </text>
              <text
                x="42"
                y="165"
                textAnchor="middle"
                fill="#B7C4BC"
                fontSize="14"
                fontWeight="600"
              >
                B
              </text>

              {/* Subtle North-South Crosshair */}
              <line x1="160" y1="56" x2="160" y2="264" stroke="#133B2D" strokeWidth="1" />
              <line x1="56" y1="160" x2="264" y2="160" stroke="#133B2D" strokeWidth="1" />

              {/* Qibla Needle rotated to exact qiblaDegree */}
              <g transform={`rotate(${qiblaDegree} 160 160)`}>
                {/* Golden Ray towards Ka'bah */}
                <polygon
                  points="160,34 151,160 169,160"
                  fill="#D4AF37"
                />
                {/* Tail of Needle */}
                <polygon
                  points="160,245 154,160 166,160"
                  fill="#1D523F"
                />

                {/* Ka'bah Icon at the tip of the Qibla needle */}
                <g transform="translate(146, 48)">
                  <rect
                    x="2"
                    y="2"
                    width="24"
                    height="24"
                    rx="4"
                    fill="#061A14"
                    stroke="#D4AF37"
                    strokeWidth="2"
                  />
                  {/* Kiswah Golden Band */}
                  <line x1="2" y1="9" x2="26" y2="9" stroke="#D4AF37" strokeWidth="2.5" />
                </g>
              </g>

              {/* Center Pivot */}
              <circle cx="160" cy="160" r="10" fill="#061A14" stroke="#D4AF37" strokeWidth="3" />
              <circle cx="160" cy="160" r="3.5" fill="#D4AF37" />
              </g>
            </svg>
          </div>

          {/* Indikator Status Sensor Aktif di bawah Kompas */}
          <div className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#061A14]/85 border border-emerald-800/60 text-xs font-medium">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                sensorActive
                  ? 'bg-emerald-400 animate-pulse'
                  : isActivatingSensor
                    ? 'bg-[#D4AF37] animate-ping'
                    : 'bg-emerald-700'
              }`}
            />
            <span className={sensorActive ? 'text-[#F7F4EB]' : 'text-[#B7C4BC]'}>
              {sensorActive
                ? `Sensor Magnetometer Aktif • Arah: ${deviceHeading}°`
                : isActivatingSensor
                  ? 'Mengaktifkan Sensor Magnetometer...'
                  : `Mode Manual • Arah: ${deviceHeading}°`}
            </span>
          </div>

          {/* Interactive Heading Control & Sensor Activation */}
          <div className="w-full max-w-md mt-5 pt-4 border-t border-[#1B4A39] space-y-3">
            <div className="flex items-center justify-between text-xs text-[#B7C4BC]">
              <span>Arah Hadap Perangkat: <strong className="font-mono-tabular text-[#F7F4EB]">{deviceHeading}°</strong></span>
              <span>Target Kiblat: <strong className="font-mono-tabular text-[#D4AF37]">{qiblaDegree.toFixed(1)}°</strong></span>
            </div>

            <input
              type="range"
              min={0}
              max={359}
              value={deviceHeading}
              onChange={e => setManualHeading(Number(e.target.value))}
              aria-label="Simulasi Putaran Arah Kompas"
              className="w-full accent-[#D4AF37] cursor-pointer h-2 rounded-lg bg-[#061A14]"
            />

            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 pt-1">
              <RippleButton
                type="button"
                rippleColor="rgba(6, 26, 20, 0.25)"
                onClick={activateCompassSensor}
                disabled={isActivatingSensor}
                className="w-full min-h-[42px] px-3 sm:px-4 py-2 rounded-xl bg-[#D4AF37] text-[#061A14] font-semibold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 sm:gap-2 hover:bg-[#E5C76B] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-75"
              >
                <Radio className={`w-4 h-4 shrink-0 ${isActivatingSensor ? 'animate-pulse' : ''}`} />
                <span className="truncate">
                  {isActivatingSensor
                    ? 'Mengaktifkan Sensor...'
                    : sensorActive
                      ? 'Kalibrasi Ulang Sensor Kompas'
                      : 'Aktifkan Sensor Kompas'}
                </span>
              </RippleButton>

              <RippleButton
                type="button"
                onClick={() => setManualHeading(0)}
                className="min-h-[42px] px-3 sm:px-4 py-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37] text-[11px] sm:text-xs font-medium text-[#EAE3D2] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                <span>Reset (0°)</span>
              </RippleButton>
            </div>
          </div>
        </div>

        {/* Right: Detailed Geodetic Coordinates & Calibration Guide (5 cols) */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-6">
          <div className="rounded-3xl bg-[#0B2920] border border-[#1B4A39] p-6 sm:p-7 space-y-5 shadow-xl">
            <div>
              <span className="text-xs font-medium text-[#D4AF37]">Data Astronomis &amp; Geodetik</span>
              <h2 className="text-xl font-bold text-[#F7F4EB] mt-0.5">
                Rincian Koordinat Kiblat
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div className="rounded-2xl bg-[#10362A] p-4 border border-[#D4AF37]/25">
                <div className="text-xs text-[#B7C4BC]">Sudut Kiblat (Dari Utara)</div>
                <div className="text-2xl font-bold font-mono-tabular text-[#D4AF37] mt-1">
                  {qiblaDegree.toFixed(2)}°
                </div>
                <div className="text-xs text-[#EAE3D2] mt-0.5">Barat-Barat Laut (WNW)</div>
              </div>

              <div className="rounded-2xl bg-[#10362A] p-4 border border-[#1B4A39]">
                <div className="text-xs text-[#B7C4BC]">Jarak ke Ka&apos;bah</div>
                <div className="text-2xl font-bold font-mono-tabular text-[#F7F4EB] mt-1">
                  {distanceKm.toLocaleString('id-ID')} <span className="text-sm font-normal">km</span>
                </div>
                <div className="text-xs text-[#EAE3D2] mt-0.5">Makkah Al-Mukarramah</div>
              </div>
            </div>

            <div className="rounded-2xl bg-[#061A14]/70 border border-[#1B4A39] p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#B7C4BC]">Lokasi Pengguna:</span>
                <span className="font-semibold text-[#F7F4EB]">
                  {selectedCity.name}, {selectedCity.province}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#B7C4BC]">Koordinat Anda:</span>
                <span className="font-mono-tabular text-[#EAE3D2]">
                  {selectedCity.latitude.toFixed(4)}° LS, {selectedCity.longitude.toFixed(4)}° BT
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#B7C4BC]">Koordinat Ka&apos;bah:</span>
                <span className="font-mono-tabular text-[#D4AF37]">
                  21.4225° LU, 39.8262° BT
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-[#1B4A39]">
                <span className="text-[#B7C4BC]">Status Sensor:</span>
                <span className={sensorActive ? 'text-emerald-300 font-semibold' : 'text-[#EAE3D2]'}>
                  {sensorActive ? `Sensor Magnetometer Aktif (${deviceHeading}°)` : 'Mode Simulasi & Kalkulasi'}
                </span>
              </div>
            </div>

            <p className="text-xs text-[#B7C4BC] leading-relaxed">
              {sensorStatusMsg}
            </p>
          </div>

          {/* Calibration Tips Card */}
          <div className="rounded-3xl bg-[#0B2920] border border-[#D4AF37]/25 p-6 shadow-lg">
            <h3 className="text-sm font-bold text-[#D4AF37] mb-2 flex items-center gap-2">
              <MapPin className="w-4 h-4" />
              <span>Petunjuk Akurasi Kompas Kiblat</span>
            </h3>
            <ul className="text-xs text-[#EAE3D2] space-y-2 leading-relaxed">
              <li>1. Letakkan perangkat secara mendatar (horizontal) di atas telapak tangan atau permukaan sajadah.</li>
              <li>2. Jauhkan dari benda logam tebal, magnet casing, atau perangkat elektronik bertegangan tinggi.</li>
              <li>3. Gerakkan ponsel membentuk angka 8 di udara selama beberapa detik untuk kalibrasi magnetometer.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
