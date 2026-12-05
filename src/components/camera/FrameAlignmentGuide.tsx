import React, { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FrameAlignmentGuideProps {
  /** The live <video> element to sample for alignment detection. */
  videoRef: React.RefObject<HTMLVideoElement>;
  /** Whether the guide is active (camera live, not showing capture/countdown). */
  active: boolean;
  /** Optional override of the inner target rectangle as fractions of the container (0–1). */
  targetRect?: { x: number; y: number; w: number; h: number };
  /** Notified whenever alignment status flips. */
  onAlignmentChange?: (aligned: boolean) => void;
  /** Hint shown when not aligned. */
  hint?: string;
}

/**
 * Visual alignment guide overlay for the scan camera preview.
 *
 * Renders a centered rectangular target with corner brackets + crosshair.
 * Samples the live video feed every ~200 ms and flips the guide to green
 * when the subject is well-centered and the frame is filled.
 *
 * Detection heuristic (lightweight, no ML):
 *  - Brightness inside the target rect must be in a usable range (not pitch-dark).
 *  - Edge density inside the target rect must be meaningfully higher than the
 *    outer ring — i.e. the subject is concentrated in the middle of the frame.
 */
export const FrameAlignmentGuide: React.FC<FrameAlignmentGuideProps> = ({
  videoRef,
  active,
  targetRect = { x: 0.12, y: 0.22, w: 0.76, h: 0.56 },
  onAlignmentChange,
  hint = 'Center the label inside the frame',
}) => {
  const [aligned, setAligned] = useState(false);
  const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stableSinceRef = useRef<number | null>(null);
  const lastReportedRef = useRef<boolean | null>(null);
  const alignedRef = useRef(false);

  useEffect(() => {
    alignedRef.current = aligned;
  }, [aligned]);

  // Lazily create the offscreen sampling canvas
  useEffect(() => {
    if (!sampleCanvasRef.current) {
      sampleCanvasRef.current = document.createElement('canvas');
    }
  }, []);

  useEffect(() => {
    if (!active) {
      setAligned(false);
      stableSinceRef.current = null;
      return;
    }

    let timer: number | null = null;
    let cancelled = false;

    const sample = () => {
      if (cancelled) return;
      const video = videoRef.current;
      const canvas = sampleCanvasRef.current;
      if (!video || !canvas || video.readyState < 2 || video.videoWidth === 0) {
        timer = window.setTimeout(sample, 250);
        return;
      }

      // Downscale for speed (~96px on the long edge)
      const targetLong = 96;
      const scale = targetLong / Math.max(video.videoWidth, video.videoHeight);
      const w = Math.max(1, Math.round(video.videoWidth * scale));
      const h = Math.max(1, Math.round(video.videoHeight * scale));
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        timer = window.setTimeout(sample, 300);
        return;
      }

      try {
        ctx.drawImage(video, 0, 0, w, h);
      } catch {
        // Some browsers throw before metadata is fully ready
        timer = window.setTimeout(sample, 300);
        return;
      }

      let img: ImageData;
      try {
        img = ctx.getImageData(0, 0, w, h);
      } catch {
        // Tainted canvas (rare for getUserMedia) — bail without flapping state
        return;
      }

      const data = img.data;

      // Convert to a tiny luminance grid for cheap edge/brightness math
      const lum = new Float32Array(w * h);
      let lumIdx = 0;
      let totalBrightness = 0;
      for (let i = 0; i < data.length; i += 4) {
        const l = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        lum[lumIdx++] = l;
        totalBrightness += l;
      }
      const avgBrightness = totalBrightness / (w * h);

      // Sobel-ish edge magnitude (|dx| + |dy|) accumulated inside vs outside the target
      const tx0 = Math.floor(targetRect.x * w);
      const ty0 = Math.floor(targetRect.y * h);
      const tx1 = Math.floor((targetRect.x + targetRect.w) * w);
      const ty1 = Math.floor((targetRect.y + targetRect.h) * h);

      let inEdge = 0;
      let inCount = 0;
      let outEdge = 0;
      let outCount = 0;

      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const i = y * w + x;
          const dx = Math.abs(lum[i + 1] - lum[i - 1]);
          const dy = Math.abs(lum[i + w] - lum[i - w]);
          const e = dx + dy;
          if (x >= tx0 && x < tx1 && y >= ty0 && y < ty1) {
            inEdge += e;
            inCount++;
          } else {
            outEdge += e;
            outCount++;
          }
        }
      }

      const inDensity = inCount ? inEdge / inCount : 0;
      const outDensity = outCount ? outEdge / outCount : 0;

      // Heuristics: bright enough, enough detail in target, and target is meaningfully busier than the ring
      const brightnessOk = avgBrightness > 35 && avgBrightness < 235;
      const detailOk = inDensity > 8;
      const centeredOk = inDensity > outDensity * 1.25;

      const ok = brightnessOk && detailOk && centeredOk;

      // Debounce: require stability for ~350 ms before flipping
      const now = performance.now();
      if (ok) {
        if (stableSinceRef.current == null) stableSinceRef.current = now;
        if (now - stableSinceRef.current >= 350 && !alignedRef.current) {
          setAligned(true);
        }
      } else {
        stableSinceRef.current = null;
        if (alignedRef.current) setAligned(false);
      }

      timer = window.setTimeout(sample, 200);
    };

    const raf = requestAnimationFrame(sample);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      if (timer) clearTimeout(timer);
    };
  }, [active, videoRef, targetRect.x, targetRect.y, targetRect.w, targetRect.h]);

  // Notify parent (skip first equal value)
  useEffect(() => {
    if (lastReportedRef.current === aligned) return;
    lastReportedRef.current = aligned;
    onAlignmentChange?.(aligned);
  }, [aligned, onAlignmentChange]);

  if (!active) return null;

  // Color tokens — semantic
  const colorClass = aligned ? 'text-scoring-excellent' : 'text-white';
  const bracketClass = aligned ? 'border-scoring-excellent' : 'border-white/90';

  // Inline style for the inner target so it matches the same fractions used in detection
  const innerStyle: React.CSSProperties = {
    left: `${targetRect.x * 100}%`,
    top: `${targetRect.y * 100}%`,
    width: `${targetRect.w * 100}%`,
    height: `${targetRect.h * 100}%`,
  };

  const cornerSize = 'w-6 h-6';

  return (
    <div
      className="pointer-events-none absolute inset-0 z-10"
      aria-live="polite"
      aria-label={aligned ? 'Subject aligned' : hint}
    >
      {/* Dim outside the target via a clip-path cutout */}
      <div
        className={cn(
          'absolute inset-0 bg-black/35 transition-colors duration-300',
          aligned && 'bg-scoring-excellent/15',
        )}
        style={{
          clipPath: `polygon(
            0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%,
            ${targetRect.x * 100}% ${targetRect.y * 100}%,
            ${targetRect.x * 100}% ${(targetRect.y + targetRect.h) * 100}%,
            ${(targetRect.x + targetRect.w) * 100}% ${(targetRect.y + targetRect.h) * 100}%,
            ${(targetRect.x + targetRect.w) * 100}% ${targetRect.y * 100}%,
            ${targetRect.x * 100}% ${targetRect.y * 100}%
          )`,
        }}
      />

      {/* Target rectangle — soft outline, corner brackets, crosshair */}
      <div className="absolute" style={innerStyle}>
        {/* Soft outline */}
        <div
          className={cn(
            'absolute inset-0 rounded-md border transition-colors duration-300',
            aligned ? 'border-scoring-excellent/70' : 'border-white/40',
          )}
        />

        {/* Four corner brackets */}
        <span
          className={cn(
            'absolute -top-px -left-px border-l-2 border-t-2 rounded-tl-md transition-colors duration-300',
            cornerSize,
            bracketClass,
          )}
        />
        <span
          className={cn(
            'absolute -top-px -right-px border-r-2 border-t-2 rounded-tr-md transition-colors duration-300',
            cornerSize,
            bracketClass,
          )}
        />
        <span
          className={cn(
            'absolute -bottom-px -left-px border-l-2 border-b-2 rounded-bl-md transition-colors duration-300',
            cornerSize,
            bracketClass,
          )}
        />
        <span
          className={cn(
            'absolute -bottom-px -right-px border-r-2 border-b-2 rounded-br-md transition-colors duration-300',
            cornerSize,
            bracketClass,
          )}
        />

        {/* Center crosshair */}
        <div
          className={cn(
            'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 transition-colors duration-300',
            colorClass,
          )}
          aria-hidden
        >
          <div className="relative">
            <span className="absolute -translate-x-1/2 -translate-y-1/2 block w-5 h-px bg-current" />
            <span className="absolute -translate-x-1/2 -translate-y-1/2 block h-5 w-px bg-current" />
            <span
              className={cn(
                'absolute -translate-x-1/2 -translate-y-1/2 block w-1.5 h-1.5 rounded-full transition-colors duration-300',
                aligned ? 'bg-scoring-excellent' : 'bg-white/80',
              )}
            />
          </div>
        </div>

        {/* Rule-of-thirds composition guides — only when not aligned */}
        {!aligned && (
          <>
            <span className="absolute top-0 bottom-0 left-1/3 w-px bg-white/15" />
            <span className="absolute top-0 bottom-0 left-2/3 w-px bg-white/15" />
            <span className="absolute left-0 right-0 top-1/3 h-px bg-white/15" />
            <span className="absolute left-0 right-0 top-2/3 h-px bg-white/15" />
          </>
        )}
      </div>

      {/* Status pill */}
      <div className="absolute left-1/2 -translate-x-1/2 bottom-3">
        <div
          className={cn(
            'inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-[11px] font-medium backdrop-blur-md transition-all duration-300',
            aligned
              ? 'bg-scoring-excellent text-background shadow-md'
              : 'bg-black/55 text-white',
          )}
          role="status"
        >
          {aligned ? (
            <>
              <Check className="h-3 w-3" />
              <span>Hold steady</span>
            </>
          ) : (
            <span>{hint}</span>
          )}
        </div>
      </div>
    </div>
  );
};

export default FrameAlignmentGuide;
