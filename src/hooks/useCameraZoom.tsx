import { useCallback, useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import type Webcam from "react-webcam";
import { cn } from "@/lib/utils";

/** Default camera per scan type: face & hair = front, everything else = back. */
export const defaultFacingFor = (category?: string | null): "user" | "environment" =>
  category === "skin" || category === "hair" ? "user" : "environment";

type CamRef = RefObject<Webcam | HTMLVideoElement>;
const getTrack = (ref: CamRef): MediaStreamTrack | null => {
  const cur = ref.current;
  const video = cur instanceof HTMLVideoElement ? cur : (cur?.video as HTMLVideoElement | null);
  const stream = video?.srcObject as MediaStream | null;
  return stream?.getVideoTracks()[0] ?? null;
};

/**
 * Zoom (1x/2x/3x + pinch) and torch for react-webcam.
 * Uses the camera's real zoom when available, otherwise a visual zoom that is
 * also applied to the captured photo (centre crop) so what you see is what you get.
 */
export function useCameraControls(webcamRef: CamRef, facingMode: "user" | "environment") {
  const [zoom, setZoomState] = useState(1);
  const [hwZoom, setHwZoom] = useState<{ min: number; max: number } | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const pinch = useRef<{ d: number; z: number } | null>(null);

  const detect = useCallback(() => {
    const track = getTrack(webcamRef);
    const caps = (track?.getCapabilities?.() ?? {}) as MediaTrackCapabilities & {
      zoom?: { min: number; max: number };
      torch?: boolean;
    };
    setHwZoom(caps.zoom && caps.zoom.max > caps.zoom.min ? { min: caps.zoom.min, max: caps.zoom.max } : null);
    setTorchSupported(Boolean(caps.torch));
  }, [webcamRef]);

  // Reset on camera switch
  useEffect(() => {
    setZoomState(1);
    setTorchOn(false);
    setHwZoom(null);
    setTorchSupported(false);
  }, [facingMode]);

  const setZoom = useCallback(
    async (z: number) => {
      const level = Math.min(3, Math.max(1, z));
      setZoomState(level);
      if (hwZoom) {
        const track = getTrack(webcamRef);
        const target = Math.min(hwZoom.max, Math.max(hwZoom.min, level));
        try {
          await track?.applyConstraints({ advanced: [{ zoom: target } as MediaTrackConstraintSet] });
        } catch {
          setHwZoom(null);
        }
      }
    },
    [hwZoom, webcamRef],
  );

  const setTorch = useCallback(
    async (on: boolean) => {
      const track = getTrack(webcamRef);
      if (!track || !torchSupported) return false;
      try {
        await track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] });
        setTorchOn(on);
        return true;
      } catch {
        setTorchOn(false);
        return false;
      }
    },
    [torchSupported, webcamRef],
  );

  // Turn torch off when leaving
  useEffect(() => () => {
    const track = getTrack(webcamRef);
    track?.applyConstraints({ advanced: [{ torch: false } as MediaTrackConstraintSet] }).catch(() => {});
  }, [webcamRef]);

  const visualZoom = hwZoom ? 1 : zoom;
  const videoStyle: CSSProperties = { transform: `scale(${visualZoom})`, transformOrigin: "center", transition: "transform 150ms" };

  /** Apply the visual zoom to a captured photo (no-op when real zoom is used). */
  const applyZoomToShot = useCallback(
    async (dataUrl: string | null): Promise<string | null> => {
      if (!dataUrl || visualZoom <= 1) return dataUrl;
      const img = new Image();
      img.src = dataUrl;
      await img.decode().catch(() => {});
      const w = img.naturalWidth / visualZoom;
      const h = img.naturalHeight / visualZoom;
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext("2d")?.drawImage(img, (img.naturalWidth - w) / 2, (img.naturalHeight - h) / 2, w, h, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", 0.92);
    },
    [visualZoom],
  );

  const pinchHandlers = {
    onTouchStart: (e: React.TouchEvent) => {
      if (e.touches.length === 2) {
        const [a, b] = [e.touches[0], e.touches[1]];
        pinch.current = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: zoom };
      }
    },
    onTouchMove: (e: React.TouchEvent) => {
      if (e.touches.length === 2 && pinch.current) {
        const [a, b] = [e.touches[0], e.touches[1]];
        const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        void setZoom(pinch.current.z * (d / pinch.current.d));
      }
    },
    onTouchEnd: () => { pinch.current = null; },
  };

  return { zoom, setZoom, detect, torchSupported, torchOn, setTorch, videoStyle, applyZoomToShot, pinchHandlers };
}

export function ZoomPills({ zoom, onChange, className }: { zoom: number; onChange: (z: number) => void; className?: string }) {
  return (
    <div className={cn("flex items-center gap-1 rounded-full bg-black/50 p-1 backdrop-blur-sm", className)}>
      {[1, 2, 3].map((z) => {
        const active = Math.round(zoom) === z;
        return (
          <button
            key={z}
            type="button"
            onClick={(e) => { e.stopPropagation(); onChange(z); }}
            aria-label={`Zoom ${z}x`}
            className={cn(
              "h-8 min-w-8 rounded-full px-2 text-xs font-semibold transition-colors",
              active ? "bg-emerald-500 text-white" : "text-white/80 hover:bg-white/15",
            )}
          >
            {active && zoom % 1 !== 0 ? zoom.toFixed(1) : z}x
          </button>
        );
      })}
    </div>
  );
}
