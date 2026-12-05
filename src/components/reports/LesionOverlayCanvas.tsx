import React, { useEffect, useRef, useState } from 'react';

export type Point = { x: number; y: number };
export type BBox = { x: number; y: number; width: number; height: number };
export type HeatmapRegion = {
  x: number;
  y: number;
  radius: number;
  intensity: number;
  feature?: string;
};

export interface LesionGeometry {
  bounding_box?: BBox;
  centroid?: Point;
  polygon?: Point[];
  heatmap_regions?: HeatmapRegion[];
}

type Mode = 'segmentation' | 'heatmap';

interface Props {
  imageUrl: string;
  geometry: LesionGeometry | null | undefined;
  mode: Mode;
  className?: string;
  /** Called with the rendered data URL once the overlay is drawn. */
  onRendered?: (dataUrl: string) => void;
}

/** Fallback polygon if the model didn't return one but did return a bbox. */
function bboxToPolygon(b: BBox, steps = 24): Point[] {
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  const rx = b.width / 2;
  const ry = b.height / 2;
  const pts: Point[] = [];
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    pts.push({ x: cx + Math.cos(t) * rx, y: cy + Math.sin(t) * ry });
  }
  return pts;
}

export const LesionOverlayCanvas: React.FC<Props> = ({
  imageUrl,
  geometry,
  mode,
  className,
  onRendered,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!imageUrl || !geometry) return;
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onerror = () => {
      /* image failed — clear canvas so nothing corrupt is painted */
      const ctx = canvas.getContext('2d');
      if (ctx) {
        canvas.width = 1;
        canvas.height = 1;
        ctx.clearRect(0, 0, 1, 1);
      }
    };
    img.onload = () => {
      if (cancelled) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Cap bitmap to 1200px longest side. Very large source bitmaps
      // (>4000px) can produce GPU rasterization artifacts when CSS-scaled
      // into a small tile on some desktop Chromium builds.
      const MAX = 1200;
      const scale = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
      const W = Math.max(1, Math.round(img.naturalWidth * scale));
      const H = Math.max(1, Math.round(img.naturalHeight * scale));
      canvas.width = W;
      canvas.height = H;

      // Base image
      ctx.drawImage(img, 0, 0, W, H);

      const polygon =
        geometry.polygon && geometry.polygon.length >= 3
          ? geometry.polygon
          : geometry.bounding_box
          ? bboxToPolygon(geometry.bounding_box)
          : [];

      if (mode === 'segmentation' && polygon.length >= 3) {
        // Semi-transparent fill inside polygon
        ctx.save();
        ctx.beginPath();
        polygon.forEach((p, i) => {
          const px = p.x * W;
          const py = p.y * H;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fillStyle = 'rgba(16, 185, 129, 0.28)'; // scoring-excellent green
        ctx.fill();
        ctx.lineWidth = Math.max(2, Math.min(W, H) * 0.006);
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.95)';
        ctx.stroke();
        ctx.restore();

        // Bounding box (dashed)
        if (geometry.bounding_box) {
          const b = geometry.bounding_box;
          ctx.save();
          ctx.setLineDash([8, 6]);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.lineWidth = Math.max(1.5, Math.min(W, H) * 0.004);
          ctx.strokeRect(b.x * W, b.y * H, b.width * W, b.height * H);
          ctx.restore();
        }

        // Centroid dot
        if (geometry.centroid) {
          const cx = geometry.centroid.x * W;
          const cy = geometry.centroid.y * H;
          ctx.save();
          ctx.fillStyle = 'rgba(255,255,255,0.95)';
          ctx.strokeStyle = 'rgba(16, 185, 129, 1)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(4, Math.min(W, H) * 0.008), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      if (mode === 'heatmap') {
        // Slightly desaturate underlying image for heatmap readability
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(0, 0, W, H);
        ctx.restore();

        const blobs = (geometry.heatmap_regions ?? []).filter(
          (r) => typeof r.x === 'number' && typeof r.y === 'number',
        );

        // If no heatmap regions, fall back to a soft glow at centroid / bbox center
        const fallback: HeatmapRegion[] =
          blobs.length === 0 && (geometry.centroid || geometry.bounding_box)
            ? [
                {
                  x: geometry.centroid?.x ?? (geometry.bounding_box!.x + geometry.bounding_box!.width / 2),
                  y: geometry.centroid?.y ?? (geometry.bounding_box!.y + geometry.bounding_box!.height / 2),
                  radius: geometry.bounding_box
                    ? Math.max(geometry.bounding_box.width, geometry.bounding_box.height) * 0.6
                    : 0.2,
                  intensity: 0.9,
                  feature: 'lesion',
                },
              ]
            : blobs;

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (const blob of fallback) {
          const bx = blob.x * W;
          const by = blob.y * H;
          const br = Math.max(6, (blob.radius || 0.08) * Math.min(W, H));
          const intensity = Math.max(0.15, Math.min(1, blob.intensity ?? 0.6));
          const grad = ctx.createRadialGradient(bx, by, 0, bx, by, br);
          grad.addColorStop(0, `rgba(255, 40, 40, ${0.85 * intensity})`);
          grad.addColorStop(0.4, `rgba(255, 180, 40, ${0.55 * intensity})`);
          grad.addColorStop(0.75, `rgba(255, 240, 80, ${0.25 * intensity})`);
          grad.addColorStop(1, 'rgba(255, 240, 80, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      try {
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        onRendered?.(dataUrl);
      } catch {
        /* tainted canvas — cross-origin without CORS. Overlay still visible on screen. */
      }
    };
    img.onerror = () => {
      if (!cancelled) setError(true);
    };
    img.src = imageUrl;

    return () => {
      cancelled = true;
    };
  }, [imageUrl, geometry, mode, onRendered]);

  if (!geometry) return null;
  // Overlay could not be painted (cross-origin / decode failure): fall back to
  // the plain clinical image so the visualization slot is never blank.
  if (error) {
    return imageUrl ? (
      <img src={imageUrl} alt="Clinical" className={className} data-overlay-fallback="true" />
    ) : (
      <div className={`flex items-center justify-center bg-muted text-[10px] text-foreground/70 ${className ?? ''}`}>
        Visualization unavailable — image could not be loaded
      </div>
    );
  }

  return <canvas ref={canvasRef} className={className} data-lesion-overlay={mode} />;
};

export default LesionOverlayCanvas;
