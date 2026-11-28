import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Crop,
  Loader2,
  Minus,
  Move,
  Plus,
  RotateCcw,
  X
} from 'lucide-react';
import { SlideUpModal } from './SlideUpModal';

interface AvatarCropperModalProps {
  isOpen: boolean;
  file: File | null;
  isSaving?: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirmCrop: (croppedBlob: Blob) => Promise<void> | void;
}

const STAGE_SIZE = 280;
const CIRCLE_DIAMETER = 240;
const CIRCLE_RADIUS = CIRCLE_DIAMETER / 2;
const STAGE_CENTER = STAGE_SIZE / 2;
const OUTPUT_SIZE = 256;
const MIN_ZOOM = 1.0;
const MAX_ZOOM = 3.0;
const ZOOM_BUTTON_STEP = 0.2;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export const AvatarCropperModal: React.FC<AvatarCropperModalProps> = ({
  isOpen,
  file,
  isSaving = false,
  error = null,
  onCancel,
  onConfirmCrop
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoadingImage, setIsLoadingImage] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(1.0);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Refs for smooth pointer drag & optional 2-finger pinch zoom
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragLastPointRef = useRef<{ x: number; y: number } | null>(null);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1.0);
  const zoomRef = useRef<number>(1.0);
  const offsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    offsetRef.current = offset;
  }, [offset]);

  const computeBounds = useCallback(
    (z: number, dims: { width: number; height: number } | null) => {
      if (!dims || !dims.width || !dims.height) {
        return { baseScale: 1, dispW: CIRCLE_DIAMETER, dispH: CIRCLE_DIAMETER, maxX: 0, maxY: 0 };
      }
      const baseScale = CIRCLE_DIAMETER / Math.min(dims.width, dims.height);
      const dispW = dims.width * baseScale * z;
      const dispH = dims.height * baseScale * z;
      const maxX = Math.max(0, (dispW - CIRCLE_DIAMETER) / 2);
      const maxY = Math.max(0, (dispH - CIRCLE_DIAMETER) / 2);
      return { baseScale, dispW, dispH, maxX, maxY };
    },
    []
  );

  const clampOffsetForZoom = useCallback(
    (nextX: number, nextY: number, z: number, dims: { width: number; height: number } | null) => {
      const { maxX, maxY } = computeBounds(z, dims);
      return {
        x: clamp(nextX, -maxX, maxX),
        y: clamp(nextY, -maxY, maxY)
      };
    },
    [computeBounds]
  );

  // Load selected file into HTMLImageElement & reset pan/zoom
  useEffect(() => {
    if (!isOpen || !file) {
      imageRef.current = null;
      setImageSize(null);
      setLoadError(null);
      setIsLoadingImage(false);
      setZoom(1.0);
      setOffset({ x: 0, y: 0 });
      setIsDragging(false);
      activePointersRef.current.clear();
      dragLastPointRef.current = null;
      pinchStartDistRef.current = null;
      return;
    }

    let cancelled = false;
    setIsLoadingImage(true);
    setLoadError(null);
    setImageSize(null);
    setZoom(1.0);
    setOffset({ x: 0, y: 0 });
    zoomRef.current = 1.0;
    offsetRef.current = { x: 0, y: 0 };

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (!w || !h) {
        setLoadError('Dimensi gambar tidak valid.');
        setIsLoadingImage(false);
        return;
      }
      imageRef.current = img;
      setImageSize({ width: w, height: h });
      setIsLoadingImage(false);
    };
    img.onerror = () => {
      if (cancelled) return;
      setLoadError('Gagal memuat pratinjau foto. Pastikan format JPG, PNG, atau WEBP.');
      setIsLoadingImage(false);
    };
    img.src = objectUrl;

    return () => {
      cancelled = true;
      URL.revokeObjectURL(objectUrl);
    };
  }, [isOpen, file]);

  // Render live preview on HiDPI HTML5 Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img || !imageSize) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(STAGE_SIZE * dpr);
    const targetH = Math.round(STAGE_SIZE * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Latar belakang gelap area pratinjau
    ctx.fillStyle = '#04120E';
    ctx.fillRect(0, 0, STAGE_SIZE, STAGE_SIZE);

    // Latar zamrud di dalam lingkaran pemandu untuk foto PNG/WEBP transparan
    ctx.save();
    ctx.beginPath();
    ctx.arc(STAGE_CENTER, STAGE_CENTER, CIRCLE_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = '#0B2920';
    ctx.fill();
    ctx.restore();

    const { dispW, dispH } = computeBounds(zoom, imageSize);
    const drawX = STAGE_CENTER + offset.x - dispW / 2;
    const drawY = STAGE_CENTER + offset.y - dispH / 2;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, drawX, drawY, dispW, dispH);
    ctx.restore();
  }, [imageSize, zoom, offset, computeBounds]);

  const applyZoom = useCallback(
    (targetZoom: number) => {
      const nextZoom = Number(clamp(targetZoom, MIN_ZOOM, MAX_ZOOM).toFixed(3));
      const prevZoom = zoomRef.current || 1.0;
      const ratio = nextZoom / prevZoom;
      const currentOffset = offsetRef.current;
      const scaledOffset = clampOffsetForZoom(
        currentOffset.x * ratio,
        currentOffset.y * ratio,
        nextZoom,
        imageSize
      );
      zoomRef.current = nextZoom;
      offsetRef.current = scaledOffset;
      setZoom(nextZoom);
      setOffset(scaledOffset);
    },
    [clampOffsetForZoom, imageSize]
  );

  const handleResetView = () => {
    zoomRef.current = 1.0;
    offsetRef.current = { x: 0, y: 0 };
    setZoom(1.0);
    setOffset({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!imageSize || isSaving || isExporting) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);

    const point = { x: e.clientX, y: e.clientY };
    activePointersRef.current.set(e.pointerId, point);
    setIsDragging(true);

    if (activePointersRef.current.size === 1) {
      dragLastPointRef.current = point;
      pinchStartDistRef.current = null;
    } else if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartDistRef.current = Math.max(dist, 1);
      pinchStartZoomRef.current = zoomRef.current;
      dragLastPointRef.current = {
        x: (pts[0].x + pts[1].x) / 2,
        y: (pts[0].y + pts[1].y) / 2
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!imageSize || !activePointersRef.current.has(e.pointerId)) return;
    e.preventDefault();

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 1) {
      const last = dragLastPointRef.current;
      if (!last) {
        dragLastPointRef.current = { x: e.clientX, y: e.clientY };
        return;
      }
      const dx = e.clientX - last.x;
      const dy = e.clientY - last.y;
      dragLastPointRef.current = { x: e.clientX, y: e.clientY };

      const nextOffset = clampOffsetForZoom(
        offsetRef.current.x + dx,
        offsetRef.current.y + dy,
        zoomRef.current,
        imageSize
      );
      offsetRef.current = nextOffset;
      setOffset(nextOffset);
    } else if (activePointersRef.current.size >= 2) {
      const pts = Array.from(activePointersRef.current.values()).slice(0, 2);
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midpoint = {
        x: (pts[0].x + pts[1].x) / 2,
        y: (pts[0].y + pts[1].y) / 2
      };

      const startDist = pinchStartDistRef.current;
      let nextZoom = zoomRef.current;
      if (startDist && startDist > 0) {
        nextZoom = Number(
          clamp(pinchStartZoomRef.current * (dist / startDist), MIN_ZOOM, MAX_ZOOM).toFixed(3)
        );
      }

      const prevZoom = zoomRef.current || 1.0;
      const zoomRatio = nextZoom / prevZoom;
      const lastMid = dragLastPointRef.current;
      const dx = lastMid ? midpoint.x - lastMid.x : 0;
      const dy = lastMid ? midpoint.y - lastMid.y : 0;
      dragLastPointRef.current = midpoint;

      const nextOffset = clampOffsetForZoom(
        offsetRef.current.x * zoomRatio + dx,
        offsetRef.current.y * zoomRatio + dy,
        nextZoom,
        imageSize
      );
      zoomRef.current = nextZoom;
      offsetRef.current = nextOffset;
      setZoom(nextZoom);
      setOffset(nextOffset);
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if already released
      }
    }
    activePointersRef.current.delete(e.pointerId);

    if (activePointersRef.current.size === 1) {
      const remaining = Array.from(activePointersRef.current.values())[0];
      dragLastPointRef.current = remaining;
      pinchStartDistRef.current = null;
    } else if (activePointersRef.current.size === 0) {
      dragLastPointRef.current = null;
      pinchStartDistRef.current = null;
      setIsDragging(false);
    }
  };

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!imageSize || isSaving || isExporting) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    applyZoom(zoomRef.current + delta);
  };

  const handleConfirm = async () => {
    const img = imageRef.current;
    if (!img || !imageSize || isSaving || isExporting) return;

    setIsExporting(true);
    setLoadError(null);
    try {
      const outCanvas = document.createElement('canvas');
      outCanvas.width = OUTPUT_SIZE;
      outCanvas.height = OUTPUT_SIZE;
      const outCtx = outCanvas.getContext('2d');
      if (!outCtx) {
        throw new Error('Perangkat tidak mendukung pemrosesan gambar Canvas.');
      }

      const { dispW, dispH } = computeBounds(zoomRef.current, imageSize);
      const outScale = OUTPUT_SIZE / CIRCLE_DIAMETER;
      const drawX = (CIRCLE_RADIUS + offsetRef.current.x - dispW / 2) * outScale;
      const drawY = (CIRCLE_RADIUS + offsetRef.current.y - dispH / 2) * outScale;
      const drawW = dispW * outScale;
      const drawH = dispH * outScale;

      // Isi latar belakang zamrud untuk file transparan sebelum diekspor ke JPEG
      outCtx.fillStyle = '#0B2920';
      outCtx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
      outCtx.imageSmoothingEnabled = true;
      outCtx.imageSmoothingQuality = 'high';
      outCtx.drawImage(img, drawX, drawY, drawW, drawH);

      const blob = await new Promise<Blob | null>(resolve =>
        outCanvas.toBlob(resolve, 'image/jpeg', 0.85)
      );

      if (!blob) {
        throw new Error('Gagal menghasilkan potongan gambar profil.');
      }

      await onConfirmCrop(blob);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Gagal memotong foto profil. Silakan coba lagi.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const busy = isSaving || isExporting;
  const activeError = loadError || error;
  const isModified = zoom > 1.001 || Math.abs(offset.x) > 0.5 || Math.abs(offset.y) > 0.5;

  return (
    <SlideUpModal
      isOpen={isOpen}
      onClose={busy ? () => {} : onCancel}
      ariaLabel="Sesuaikan Foto Profil"
      backdropClassName="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden"
      panelClassName="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#0B2920] border-t sm:border border-[#D4AF37]/45 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 pt-3 pb-3.5 bg-[#082018]/95 border-b border-[#1B4A39]">
        <div className="w-11 h-1.5 bg-[#1B4A39] rounded-full mx-auto mb-3" />
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#10362A] border border-[#D4AF37]/35 flex items-center justify-center text-[#D4AF37] shrink-0">
              <Crop className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-[#F7F4EB] truncate">
                Sesuaikan Foto Profil
              </h3>
              <p className="text-[11px] text-[#B7C4BC] truncate">
                Geser dan perbesar wajah agar pas di lingkaran
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Tutup jendela potong foto"
            className="w-9 h-9 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37]/45 text-[#B7C4BC] hover:text-[#F7F4EB] flex items-center justify-center transition-colors disabled:opacity-40 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body: Preview Stage & Zoom Controls */}
      <div className="px-5 py-4 space-y-4 overflow-y-auto">
        {/* Square Preview Stage */}
        <div className="flex flex-col items-center">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onWheel={handleWheelZoom}
            role="application"
            aria-label="Area geser dan sesuaikan foto profil"
            className={`relative w-[280px] h-[280px] rounded-2xl overflow-hidden bg-[#04120E] border border-[#D4AF37]/35 shadow-inner touch-none select-none ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <canvas
              ref={canvasRef}
              className="w-[280px] h-[280px] block pointer-events-none"
            />

            {/* Circular Mask Overlay + Gold Guide Ring */}
            <svg
              viewBox={`0 0 ${STAGE_SIZE} ${STAGE_SIZE}`}
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <path
                d={`M0 0 H${STAGE_SIZE} V${STAGE_SIZE} H0 Z M${STAGE_CENTER} ${
                  STAGE_CENTER - CIRCLE_RADIUS
                } A${CIRCLE_RADIUS} ${CIRCLE_RADIUS} 0 1 0 ${STAGE_CENTER} ${
                  STAGE_CENTER + CIRCLE_RADIUS
                } A${CIRCLE_RADIUS} ${CIRCLE_RADIUS} 0 1 0 ${STAGE_CENTER} ${
                  STAGE_CENTER - CIRCLE_RADIUS
                } Z`}
                fillRule="evenodd"
                fill="rgba(4, 18, 14, 0.72)"
              />

              {/* Subtle crosshair guide visible while dragging */}
              <g
                className={`transition-opacity duration-150 ${
                  isDragging ? 'opacity-70' : 'opacity-0'
                }`}
              >
                <line
                  x1={STAGE_CENTER}
                  y1={STAGE_CENTER - CIRCLE_RADIUS}
                  x2={STAGE_CENTER}
                  y2={STAGE_CENTER + CIRCLE_RADIUS}
                  stroke="#D4AF37"
                  strokeOpacity="0.35"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                <line
                  x1={STAGE_CENTER - CIRCLE_RADIUS}
                  y1={STAGE_CENTER}
                  x2={STAGE_CENTER + CIRCLE_RADIUS}
                  y2={STAGE_CENTER}
                  stroke="#D4AF37"
                  strokeOpacity="0.35"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
              </g>

              {/* Gold circular guide border */}
              <circle
                cx={STAGE_CENTER}
                cy={STAGE_CENTER}
                r={CIRCLE_RADIUS}
                fill="none"
                stroke="#D4AF37"
                strokeWidth="2"
              />
            </svg>

            {/* Loading state overlay */}
            {isLoadingImage && (
              <div className="absolute inset-0 bg-[#04120E]/80 flex flex-col items-center justify-center gap-2 text-[#D4AF37]">
                <Loader2 className="w-6 h-6 animate-spin" />
                <span className="text-xs font-medium text-[#F7F4EB]">Memuat foto...</span>
              </div>
            )}
          </div>

          <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#B7C4BC]">
            <Move className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Seret foto dengan jari atau kursor untuk mengatur posisi</span>
          </div>
        </div>

        {/* Zoom Controls */}
        <div className="p-3.5 rounded-2xl bg-[#082018] border border-[#1B4A39] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#B7C4BC]">
              Perbesar (Zoom)
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#FFE57F] tabular-nums">
                {zoom.toFixed(1)}x
              </span>
              {isModified && (
                <button
                  type="button"
                  onClick={handleResetView}
                  disabled={busy}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37]/45 text-[10px] font-semibold text-[#E8DFC5] disabled:opacity-40 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3 h-3 text-[#D4AF37]" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => applyZoom(zoomRef.current - ZOOM_BUTTON_STEP)}
              disabled={busy || !imageSize || zoom <= MIN_ZOOM + 0.001}
              aria-label="Perkecil foto"
              className="w-9 h-9 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37]/50 text-[#F7F4EB] flex items-center justify-center disabled:opacity-40 cursor-pointer transition-colors shrink-0"
            >
              <Minus className="w-4 h-4 text-[#D4AF37]" />
            </button>

            <input
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              disabled={busy || !imageSize}
              onChange={e => applyZoom(parseFloat(e.target.value))}
              aria-label="Pengatur pembesaran foto profil"
              className="flex-1 h-2 rounded-lg appearance-none bg-[#144032] accent-[#D4AF37] cursor-pointer disabled:opacity-40"
            />

            <button
              type="button"
              onClick={() => applyZoom(zoomRef.current + ZOOM_BUTTON_STEP)}
              disabled={busy || !imageSize || zoom >= MAX_ZOOM - 0.001}
              aria-label="Perbesar foto"
              className="w-9 h-9 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37]/50 text-[#F7F4EB] flex items-center justify-center disabled:opacity-40 cursor-pointer transition-colors shrink-0"
            >
              <Plus className="w-4 h-4 text-[#D4AF37]" />
            </button>
          </div>
        </div>

        {/* Error banner */}
        {activeError && (
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-rose-200 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
            <span>{activeError}</span>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="px-5 pt-3.5 pb-7 sm:pb-4 bg-[#082018]/95 border-t border-[#1B4A39] flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37]/40 text-xs font-semibold text-[#B7C4BC] hover:text-[#F7F4EB] disabled:opacity-40 cursor-pointer transition-colors"
        >
          Batal
        </button>

        <button
          type="button"
          onClick={handleConfirm}
          disabled={busy || !imageSize || isLoadingImage}
          className="min-h-[44px] px-5 py-2 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#E5C76B] hover:brightness-105 text-[#061A14] text-xs font-bold shadow-md flex items-center gap-2 disabled:opacity-50 cursor-pointer transition-all"
        >
          {busy ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Menyimpan...</span>
            </>
          ) : (
            <>
              <Check className="w-4 h-4" />
              <span>Potong &amp; Simpan</span>
            </>
          )}
        </button>
      </div>
    </SlideUpModal>
  );
};
