import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { InFeedPartnerBanner } from './InFeedPartnerBanner';
import { useActiveMajelisPartners } from './MajelisPartnerSlot';
import { RippleButton } from './RippleButton';

interface KiblatTabProps {
  selectedCity: IndonesianCity;
  onSelectCity: (city: IndonesianCity) => void;
  majelisSyncVersion?: number;
}

type SensorSourceType =
  | 'absolute-orientation-sensor'
  | 'deviceorientationabsolute'
  | 'webkit-compass'
  | 'deviceorientation-absolute'
  | 'deviceorientation-relative'
  | null;

const SENSOR_PRIORITY: Record<Exclude<SensorSourceType, null>, number> = {
  deviceorientationabsolute: 4,
  'webkit-compass': 4,
  'deviceorientation-absolute': 3,
  'deviceorientation-relative': 2,
  'absolute-orientation-sensor': 1
};

const SENSOR_MODE_SHORT_LABELS: Record<Exclude<SensorSourceType, null>, string> = {
  deviceorientationabsolute: 'Orientation Event',
  'webkit-compass': 'Orientation Event',
  'deviceorientation-absolute': 'Orientation Event',
  'deviceorientation-relative': 'Orientation Event',
  'absolute-orientation-sensor': 'AbsoluteSensor'
};

interface AbsoluteOrientationSensorLike extends EventTarget {
  readonly quaternion?: number[] | null;
  start: () => void;
  stop: () => void;
}

interface SensorErrorEventLike extends Event {
  readonly error?: { name?: string; message?: string };
}

type AbsoluteOrientationSensorCtor = new (options?: {
  frequency?: number;
  referenceFrame?: 'device' | 'screen';
}) => AbsoluteOrientationSensorLike;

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

/**
 * Converts W3C AbsoluteOrientationSensor quaternion [x, y, z, w] (device frame)
 * into tilt-compensated magnetic compass heading in degrees [0..360).
 */
function computeHeadingFromQuaternion(
  quaternion: readonly number[] | null | undefined,
  screenAngle: number
): number | null {
  if (!quaternion || quaternion.length < 4) return null;
  const [x, y, z, w] = quaternion;
  if (![x, y, z, w].every(Number.isFinite)) return null;

  // Project device top-of-screen vector (0, 1, 0) onto horizontal Earth plane (East=X, North=Y)
  let east = 2 * (x * y - w * z);
  let north = 1 - 2 * (x * x + z * z);

  // When phone is held nearly upright (> ~80° pitch), project back-camera vector (0, 0, -1) instead
  if (Math.hypot(east, north) < 0.15) {
    east = -2 * (x * z + w * y);
    north = -2 * (y * z - w * x);
  }

  const headingRad = Math.atan2(east, north);
  const headingDeg = (headingRad * 180) / Math.PI;
  return normalizeDegrees(headingDeg + screenAngle);
}

const SENSOR_SOURCE_LABELS: Record<Exclude<SensorSourceType, null>, string> = {
  'absolute-orientation-sensor': 'AbsoluteOrientationSensor (60Hz)',
  deviceorientationabsolute: 'Magnetometer Absolut Android',
  'webkit-compass': 'Kompas Magnetik iOS',
  'deviceorientation-absolute': 'Orientasi Absolut Perangkat',
  'deviceorientation-relative': 'Sensor Orientasi Perangkat (Fallback TWA)'
};

export const KiblatTab: React.FC<KiblatTabProps> = ({
  selectedCity,
  onSelectCity,
  majelisSyncVersion = 0
}) => {
  // Mitra Resmi aktif untuk halaman Kompas Kiblat (placement_pages: 'kiblat')
  const activePartners = useActiveMajelisPartners(majelisSyncVersion);
  const kiblatRowPartners = useMemo(() => {
    const matched = activePartners.filter(partner => {
      if (partner.placementPages.includes('kiblat')) return true;
      return (
        partner.displayModel === 'baris' &&
        (partner.placementPages.includes('all') || partner.placementPages.includes('semua'))
      );
    });
    return matched.sort((a, b) => {
      const aExplicitBaris = a.placementPages.includes('kiblat') && a.displayModel === 'baris' ? 0 : 1;
      const bExplicitBaris = b.placementPages.includes('kiblat') && b.displayModel === 'baris' ? 0 : 1;
      if (aExplicitBaris !== bExplicitBaris) return aExplicitBaris - bExplicitBaris;
      return a.sortOrder - b.sortOrder;
    });
  }, [activePartners]);

  // Normalized integer heading (0..359) for UI readouts & alignment calculation
  const [deviceHeading, setDeviceHeading] = useState<number>(0);
  // Continuous unwrapped angle (can exceed 0..360) for smooth CSS rotation without 0°/360° jumps
  const [dialRotation, setDialRotation] = useState<number>(0);
  const [sensorActive, setSensorActive] = useState<boolean>(false);
  const [sensorBlocked, setSensorBlocked] = useState<boolean>(false);
  const [sensorSource, setSensorSource] = useState<SensorSourceType>(null);
  const [isActivatingSensor, setIsActivatingSensor] = useState<boolean>(false);
  const [sensorStatusMsg, setSensorStatusMsg] = useState<string>(
    'Ketuk kompas atau tombol "Aktifkan Sensor Kompas" untuk memulai pembacaan sensor.'
  );
  const [isLocating, setIsLocating] = useState<boolean>(false);

  const sensorSourceRef = useRef<SensorSourceType>(null);
  const sensorActiveRef = useRef<boolean>(false);
  const hasUserGestureTriggeredRef = useRef<boolean>(false);
  const targetHeadingRef = useRef<number>(0);
  const continuousHeadingRef = useRef<number>(0);
  const lastReportedDegRef = useRef<number>(0);
  const activeAbsSensorRef = useRef<AbsoluteOrientationSensorLike | null>(null);
  const listenersCleanupRef = useRef<(() => void) | null>(null);
  const absFallbackTimerRef = useRef<number | null>(null);
  const diagnosticTimerRef = useRef<number | null>(null);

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

      if (Math.abs(delta) > 0.1) {
        const nextContinuous = current + delta * 0.24;
        continuousHeadingRef.current = nextContinuous;
        setDialRotation(nextContinuous);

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

  const teardownSensors = useCallback(() => {
    if (absFallbackTimerRef.current !== null) {
      window.clearTimeout(absFallbackTimerRef.current);
      absFallbackTimerRef.current = null;
    }

    if (diagnosticTimerRef.current !== null) {
      window.clearTimeout(diagnosticTimerRef.current);
      diagnosticTimerRef.current = null;
    }

    if (activeAbsSensorRef.current) {
      try {
        activeAbsSensorRef.current.stop();
      } catch {
        // Ignore stop errors if sensor never started
      }
      activeAbsSensorRef.current = null;
    }

    if (listenersCleanupRef.current) {
      listenersCleanupRef.current();
      listenersCleanupRef.current = null;
    }
  }, []);

  const receiveSensorReading = useCallback(
    (rawHeading: number, source: Exclude<SensorSourceType, null>) => {
      if (!Number.isFinite(rawHeading)) return;

      // Higher-priority orientation events (e.g. deviceorientationabsolute) never get overwritten by lower fallbacks
      const currentSource = sensorSourceRef.current;
      if (currentSource && SENSOR_PRIORITY[source] < SENSOR_PRIORITY[currentSource]) {
        return;
      }

      const normalized = normalizeDegrees(rawHeading);
      targetHeadingRef.current = normalized;

      // Cancel silent AbsoluteOrientationSensor fallback as soon as orientation events deliver valid data
      if (source !== 'absolute-orientation-sensor' && absFallbackTimerRef.current !== null) {
        window.clearTimeout(absFallbackTimerRef.current);
        absFallbackTimerRef.current = null;
      }

      if (!sensorActiveRef.current || currentSource !== source) {
        const isFirstLock = !sensorActiveRef.current;
        sensorActiveRef.current = true;
        sensorSourceRef.current = source;
        setSensorActive(true);
        setSensorBlocked(false);
        setIsActivatingSensor(false);
        setSensorSource(source);
        setSensorStatusMsg(`${SENSOR_SOURCE_LABELS[source]} aktif dan membaca arah kompas.`);

        if (diagnosticTimerRef.current !== null) {
          window.clearTimeout(diagnosticTimerRef.current);
          diagnosticTimerRef.current = null;
        }

        // Align initial dial rotation cleanly on first sensor lock
        if (isFirstLock) {
          continuousHeadingRef.current = normalized;
          setDialRotation(normalized);
          const rounded = Math.round(normalized) % 360;
          lastReportedDegRef.current = rounded;
          setDeviceHeading(rounded);
        }
      }
    },
    []
  );

  const startCompassSensors = useCallback(
    async (fromUserGesture: boolean) => {
      teardownSensors();

      sensorActiveRef.current = false;
      sensorSourceRef.current = null;
      setSensorActive(false);
      setSensorSource(null);

      if (fromUserGesture) {
        hasUserGestureTriggeredRef.current = true;
        setIsActivatingSensor(true);
        setSensorBlocked(false);
        setSensorStatusMsg('Mengaktifkan sensor orientasi perangkat...');
      }

      if (typeof window === 'undefined') {
        setIsActivatingSensor(false);
        return;
      }

      // iOS 13+ Safari explicit permission request (only when supported & triggered by user gesture)
      const orientationCtor =
        'DeviceOrientationEvent' in window
          ? (window.DeviceOrientationEvent as DeviceOrientationEventCtor)
          : null;

      if (orientationCtor && typeof orientationCtor.requestPermission === 'function' && fromUserGesture) {
        try {
          const perm = await orientationCtor.requestPermission();
          if (perm !== 'granted') {
            setSensorBlocked(true);
            setIsActivatingSensor(false);
            setSensorStatusMsg(
              'Izin sensor gerak belum disetujui. Izinkan akses sensor pada pengaturan peramban.'
            );
            return;
          }
        } catch (err) {
          console.warn('[SERANU Kompas] requestPermission skipped:', err);
        }
      }

      // PRIMARY PATH: Register deviceorientationabsolute & deviceorientation immediately (TWA & Mobile safe)
      const handleAbsoluteOrientation = (rawEvent: Event) => {
        const event = rawEvent as ExtendedDeviceOrientationEvent;
        if (
          typeof event.webkitCompassHeading === 'number' &&
          Number.isFinite(event.webkitCompassHeading)
        ) {
          receiveSensorReading(event.webkitCompassHeading, 'webkit-compass');
          return;
        }

        if (event.alpha !== null && typeof event.alpha === 'number' && Number.isFinite(event.alpha)) {
          const heading = normalizeDegrees(360 - event.alpha + getScreenOrientationAngle());
          receiveSensorReading(heading, 'deviceorientationabsolute');
        }
      };

      const handleStandardOrientation = (rawEvent: Event) => {
        const event = rawEvent as ExtendedDeviceOrientationEvent;

        if (
          typeof event.webkitCompassHeading === 'number' &&
          Number.isFinite(event.webkitCompassHeading)
        ) {
          receiveSensorReading(event.webkitCompassHeading, 'webkit-compass');
          return;
        }

        if (event.alpha !== null && typeof event.alpha === 'number' && Number.isFinite(event.alpha)) {
          const heading = normalizeDegrees(360 - event.alpha + getScreenOrientationAngle());
          receiveSensorReading(
            heading,
            event.absolute === true ? 'deviceorientation-absolute' : 'deviceorientation-relative'
          );
        }
      };

      window.addEventListener('deviceorientationabsolute', handleAbsoluteOrientation, true);
      window.addEventListener('deviceorientation', handleStandardOrientation, true);

      listenersCleanupRef.current = () => {
        window.removeEventListener('deviceorientationabsolute', handleAbsoluteOrientation, true);
        window.removeEventListener('deviceorientation', handleStandardOrientation, true);
      };

      // SILENT FALLBACK: Only try AbsoluteOrientationSensor if orientation events send ZERO data after 1.5s
      absFallbackTimerRef.current = window.setTimeout(() => {
        absFallbackTimerRef.current = null;
        if (sensorActiveRef.current) return;

        const winWithSensor = window as unknown as {
          AbsoluteOrientationSensor?: AbsoluteOrientationSensorCtor;
        };
        const AbsSensorCtor = winWithSensor.AbsoluteOrientationSensor;
        if (typeof AbsSensorCtor !== 'function') return;

        try {
          const sensor = new AbsSensorCtor({
            frequency: 60,
            referenceFrame: 'device'
          });

          const onReading = () => {
            if (sensorActiveRef.current && sensorSourceRef.current !== 'absolute-orientation-sensor') {
              try {
                sensor.stop();
              } catch {
                // Ignore
              }
              return;
            }
            const heading = computeHeadingFromQuaternion(
              sensor.quaternion,
              getScreenOrientationAngle()
            );
            if (heading !== null) {
              receiveSensorReading(heading, 'absolute-orientation-sensor');
            }
          };

          const onError = (ev: Event) => {
            const errEvent = ev as SensorErrorEventLike;
            console.warn(
              '[SERANU Kompas] AbsoluteOrientationSensor silent fallback ignored:',
              errEvent.error?.name || 'SensorError'
            );
            try {
              sensor.stop();
            } catch {
              // Ignore
            }
            if (activeAbsSensorRef.current === sensor) {
              activeAbsSensorRef.current = null;
            }
          };

          sensor.addEventListener('reading', onReading);
          sensor.addEventListener('error', onError);
          activeAbsSensorRef.current = sensor;
          sensor.start();
        } catch (err) {
          console.warn('[SERANU Kompas] AbsoluteOrientationSensor silent fallback failed:', err);
          activeAbsSensorRef.current = null;
        }
      }, 1500);

      // Gentle status settle after 3s if device has no magnetometer (e.g. desktop browser)
      diagnosticTimerRef.current = window.setTimeout(() => {
        setIsActivatingSensor(false);
        if (!sensorActiveRef.current) {
          setSensorBlocked(true);
          setSensorStatusMsg(
            'Belum ada data sensor gerak. Gerakkan ponsel membentuk angka 8, ketuk "Aktifkan Sensor Kompas", atau gunakan penggeser manual.'
          );
        }
        diagnosticTimerRef.current = null;
      }, 3000);
    },
    [teardownSensors, receiveSensorReading]
  );

  // Initialize sensors on mount and clean up cleanly on unmount
  useEffect(() => {
    void startCompassSensors(false);
    return () => {
      teardownSensors();
    };
  }, [startCompassSensors, teardownSensors]);

  // One-time user-gesture activator on first touch/click of the compass card (unblocks TWA motion sensors)
  const handleCompassCardFirstGesture = useCallback(() => {
    if (sensorActiveRef.current || hasUserGestureTriggeredRef.current) return;
    hasUserGestureTriggeredRef.current = true;
    void startCompassSensors(true);
  }, [startCompassSensors]);

  const setManualHeading = useCallback((deg: number) => {
    const normalized = normalizeDegrees(deg);
    targetHeadingRef.current = normalized;
    const rounded = Math.round(normalized) % 360;
    lastReportedDegRef.current = rounded;
    setDeviceHeading(rounded);
  }, []);

  const handleGpsUpdate = () => {
    // Trigger sensor initialization directly within user click gesture
    if (!sensorActiveRef.current) {
      void startCompassSensors(true);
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
        if (!sensorActiveRef.current) {
          setSensorStatusMsg('Koordinat GPS diperbarui secara presisi.');
        }
      },
      () => {
        setIsLocating(false);
        if (!sensorActiveRef.current) {
          setSensorStatusMsg('Menggunakan koordinat kota ' + selectedCity.name + '.');
        }
      }
    );
  };

  return (
    <div className="space-y-5 pb-10">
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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive SVG Qibla Compass Dial + Row-Style Partner List (7 cols) */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          <div
            onTouchStart={handleCompassCardFirstGesture}
            onClick={handleCompassCardFirstGesture}
            className="rounded-3xl bg-[#0B2920] border border-[#1B4A39] p-6 sm:p-8 flex flex-col items-center justify-center shadow-xl relative"
          >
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

          {/* Compass Dial SVG with Smooth CSS Rotation */}
          <div className="relative w-72 h-72 sm:w-80 sm:h-80 flex items-center justify-center">
            <div
              className="w-full h-full transition-transform duration-150 ease-out will-change-transform"
              style={{ transform: `rotate(${(-dialRotation).toFixed(2)}deg)` }}
            >
              <svg
                viewBox="0 0 320 320"
                className="w-full h-full drop-shadow-2xl"
              >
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
              </svg>
            </div>
          </div>

          {/* Indikator Status Sensor Real-Time di bawah Kompas */}
          <div className="mt-4 w-full max-w-md flex flex-col items-center gap-1 text-center">
            <div
              className={`inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-2xl border text-[11px] sm:text-xs font-medium leading-snug transition-colors ${
                sensorActive
                  ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-300'
                  : 'bg-[#061A14]/85 border-emerald-800/60 text-[#EAE3D2]/90'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  sensorActive
                    ? 'bg-emerald-400 animate-pulse'
                    : isActivatingSensor
                      ? 'bg-[#D4AF37] animate-ping'
                      : 'bg-amber-400/80'
                }`}
              />
              <span className={sensorActive ? 'font-semibold font-mono-tabular' : ''}>
                {sensorActive && sensorSource
                  ? `Sensor Aktif • ${SENSOR_MODE_SHORT_LABELS[sensorSource]} (${deviceHeading}°)`
                  : isActivatingSensor
                    ? 'Mengaktifkan sensor kompas...'
                    : sensorBlocked
                      ? 'Menunggu sensor gerak — ketuk Aktifkan Sensor Kompas'
                      : `Menunggu sensor • ${deviceHeading}°`}
              </span>
            </div>
            {!sensorActive && sensorBlocked && (
              <span className="text-[10px] text-[#B7C4BC]">
                Gerakkan ponsel membentuk angka 8 atau gunakan penggeser manual di bawah
              </span>
            )}
          </div>

          {/* Interactive Heading Control & Sensor Activation */}
          <div className="w-full max-w-md mt-4 pt-4 border-t border-[#1B4A39] space-y-3">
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
                onClick={e => {
                  e.stopPropagation();
                  void startCompassSensors(true);
                }}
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

          {/* Daftar Mitra Resmi Model Baris (placement_pages: 'kiblat') */}
          {kiblatRowPartners.length > 0 && (
            <section
              aria-label="Mitra Resmi Halaman Kompas Kiblat"
              className="space-y-3"
            >
              {kiblatRowPartners.map(partner => (
                <InFeedPartnerBanner
                  key={partner.id}
                  partner={partner}
                  variant="card"
                />
              ))}
            </section>
          )}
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
