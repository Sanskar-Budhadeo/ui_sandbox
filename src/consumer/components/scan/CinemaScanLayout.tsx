import { useEffect, useMemo, useRef, useState } from "react";
import Webcam from "react-webcam";
import { useCameraControls, ZoomPills, defaultFacingFor } from "@/hooks/useCameraZoom";
import { useHardwareShutter } from "@/shared/hooks/useHardwareShutter";

import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  Camera,
  Upload,
  RefreshCcw,
  Pill,
  Palette,
  Leaf,
  Scissors,
  Droplet,
  Sparkles,
  Keyboard,
  Sun,
  Focus,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  X as XIcon,
  Hand,
  Zap,
  ZapOff,
  Grid3x3,
  Lock,
} from "lucide-react";
import { ProductCategory } from "@/components/reports/types";
import { useImageUpload } from "@/hooks/useImageUpload";
import { useToast } from "@/components/ui/use-toast";
import { ProcessingOverlay } from "@/components/camera/ProcessingOverlay";
import { cn } from "@/lib/utils";

interface CinemaScanLayoutProps {
  selectedCategory: ProductCategory;
  onSelectCategory: (c: ProductCategory) => void;
  onSuccess: (scanId: string, imageUrl: string) => Promise<void>;
  onBack: () => void;
  isLoading?: boolean;
}

type CategoryDef = {
  id: ProductCategory;
  label: string;
  icon: typeof Pill;
  hint: string;
};

const CATEGORIES: CategoryDef[] = [
  { id: "medicine", label: "Medicine", icon: Pill, hint: "Center the medicine label or pill packaging." },
  { id: "cosmetic", label: "Cosmetic", icon: Palette, hint: "Frame the ingredient list of the product." },
  { id: "skin", label: "Skin", icon: Leaf, hint: "Face the camera in even, natural light." },
  { id: "hair", label: "Hair", icon: Scissors, hint: "Capture your scalp or hairline clearly." },
  { id: "hair_product" as ProductCategory, label: "Hair Care", icon: Droplet, hint: "Frame the back-label ingredient list." },
];

// Per-category accent palette (uses semantic category-* tokens)
const CATEGORY_ACCENT: Record<string, {
  text: string; ring: string; bracket: string; bg: string; chip: string; glow: string; solid: string;
}> = {
  medicine:     { text: "text-category-medicine",  ring: "border-category-medicine",  bracket: "border-category-medicine",  bg: "bg-category-medicine-light",  chip: "bg-category-medicine/15",  glow: "shadow-[0_0_60px_hsl(var(--category-medicine)/0.55)]",  solid: "bg-category-medicine" },
  cosmetic:     { text: "text-category-cosmetic",  ring: "border-category-cosmetic",  bracket: "border-category-cosmetic",  bg: "bg-category-cosmetic-light",  chip: "bg-category-cosmetic/15",  glow: "shadow-[0_0_60px_hsl(var(--category-cosmetic)/0.55)]",  solid: "bg-category-cosmetic" },
  skin:         { text: "text-category-skin",      ring: "border-category-skin",      bracket: "border-category-skin",      bg: "bg-category-skin-light",      chip: "bg-category-skin/15",      glow: "shadow-[0_0_60px_hsl(var(--category-skin)/0.55)]",      solid: "bg-category-skin" },
  hair:         { text: "text-category-hair",      ring: "border-category-hair",      bracket: "border-category-hair",      bg: "bg-category-hair-light",      chip: "bg-category-hair/15",      glow: "shadow-[0_0_60px_hsl(var(--category-hair)/0.55)]",      solid: "bg-category-hair" },
  hair_product: { text: "text-category-hair",      ring: "border-category-hair",      bracket: "border-category-hair",      bg: "bg-category-hair-light",      chip: "bg-category-hair/15",      glow: "shadow-[0_0_60px_hsl(var(--category-hair)/0.55)]",      solid: "bg-category-hair" },
};

const CATEGORY_GUIDELINES: Record<string, { title: string; bullets: string[] }> = {
  medicine: {
    title: "Scan medicine label",
    bullets: [
      "Center the label flat in frame",
      "Avoid glare from blister foil",
      "Include brand name + dosage",
    ],
  },
  cosmetic: {
    title: "Scan ingredient list",
    bullets: [
      "Frame the back-label panel",
      "Hold steady — text must be sharp",
      "Include the full INCI list",
    ],
  },
  skin: {
    title: "Capture your skin",
    bullets: [
      "Use diffuse natural light",
      "Remove glasses/makeup if possible",
      "Keep face inside the target ring",
    ],
  },
  hair: {
    title: "Capture your scalp",
    bullets: [
      "Part hair to expose the scalp",
      "Hold phone 15–20 cm away",
      "Keep light source behind you",
    ],
  },
  hair_product: {
    title: "Scan hair-care label",
    bullets: [
      "Frame back-label ingredient list",
      "Avoid reflections on glossy bottles",
      "Keep text horizontal",
    ],
  },
};

type BrightnessBand = "too-dark" | "low" | "good" | "bright" | "too-bright";
type FocusBand = "blurry" | "soft" | "sharp";

interface FrameQuality {
  brightness: number;
  brightnessBand: BrightnessBand;
  sharpness: number;
  focusBand: FocusBand;
  uneven: boolean;
  centered: boolean;
  ready: boolean;
}

const DEFAULT_QUALITY: FrameQuality = {
  brightness: 0,
  brightnessBand: "low",
  sharpness: 0,
  focusBand: "blurry",
  uneven: false,
  centered: false,
  ready: false,
};

const SAMPLE_W = 64;
const SAMPLE_H = 36;

const classifyBrightness = (b: number): BrightnessBand => {
  if (b < 60) return "too-dark";
  if (b < 95) return "low";
  if (b > 235) return "too-bright";
  if (b > 200) return "bright";
  return "good";
};

const classifyFocus = (s: number): FocusBand => {
  if (s < 10) return "blurry";
  if (s < 25) return "soft";
  return "sharp";
};

// Per-category target frame shape (drawn as inline SVG over the viewfinder)
type FrameShape = "rect-landscape" | "rect-portrait" | "rect-portrait-narrow" | "oval" | "circle";
const CATEGORY_SHAPE: Record<string, { shape: FrameShape; caption: string }> = {
  medicine:     { shape: "rect-landscape",       caption: "Frame the label here" },
  cosmetic:     { shape: "rect-portrait",        caption: "Frame the back panel" },
  hair_product: { shape: "rect-portrait-narrow", caption: "Frame the back label" },
  skin:         { shape: "oval",                 caption: "Center your face" },
  hair:         { shape: "circle",               caption: "Part hair here" },
};

// FrameGuide — category-aware target shape with animated dashed stroke
interface FrameGuideProps {
  shape: FrameShape;
  caption: string;
  ready: boolean;
  centered: boolean;
  accentTextClass: string;
  reduceMotion: boolean;
  highlight: boolean;
}

const FrameGuide = ({ shape, caption, ready, centered, accentTextClass, reduceMotion, highlight }: FrameGuideProps) => {
  // Each shape gives back the target box in % of the viewfinder
  const dims = (() => {
    switch (shape) {
      case "rect-landscape":       return { w: 70, h: 42, rx: 4 };
      case "rect-portrait":        return { w: 46, h: 70, rx: 4 };
      case "rect-portrait-narrow": return { w: 40, h: 64, rx: 4 };
      case "oval":                 return { w: 48, h: 64, rx: 50 };
      case "circle":               return { w: 44, h: 44, rx: 50 };
    }
  })();

  const x = (100 - dims.w) / 2;
  const y = (100 - dims.h) / 2;
  const isEllipse = shape === "oval" || shape === "circle";
  const strokeColor = ready ? "hsl(var(--scoring-excellent))" : "currentColor";

  return (
    <motion.div
      animate={highlight ? { scale: [1, 1.04, 1] } : { scale: 1 }}
      transition={{ duration: 1, ease: "easeOut" }}
      className={cn("pointer-events-none absolute inset-0 z-20", accentTextClass)}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="w-full h-full"
      >
        {/* Dim mask outside the target shape */}
        <defs>
          <mask id="frame-cutout">
            <rect width="100" height="100" fill="white" />
            {isEllipse ? (
              <ellipse cx="50" cy="50" rx={dims.w / 2} ry={dims.h / 2} fill="black" />
            ) : (
              <rect x={x} y={y} width={dims.w} height={dims.h} rx={dims.rx} ry={dims.rx} fill="black" />
            )}
          </mask>
        </defs>
        <rect width="100" height="100" fill="black" opacity="0.22" mask="url(#frame-cutout)" />

        {/* Target shape stroke */}
        {isEllipse ? (
          <motion.ellipse
            cx="50"
            cy="50"
            rx={dims.w / 2}
            ry={dims.h / 2}
            fill="none"
            stroke={strokeColor}
            strokeWidth="0.5"
            strokeDasharray={ready ? "0" : "1.5 1.2"}
            vectorEffect="non-scaling-stroke"
            animate={ready || reduceMotion ? { strokeDashoffset: 0 } : { strokeDashoffset: [0, -10] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
            style={{ filter: ready ? "drop-shadow(0 0 6px hsl(var(--scoring-excellent)/0.6))" : undefined }}
          />
        ) : (
          <motion.rect
            x={x}
            y={y}
            width={dims.w}
            height={dims.h}
            rx={dims.rx}
            ry={dims.rx}
            fill="none"
            stroke={strokeColor}
            strokeWidth="0.5"
            strokeDasharray={ready ? "0" : "1.5 1.2"}
            vectorEffect="non-scaling-stroke"
            animate={ready || reduceMotion ? { strokeDashoffset: 0 } : { strokeDashoffset: [0, -10] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
            style={{ filter: ready ? "drop-shadow(0 0 6px hsl(var(--scoring-excellent)/0.6))" : undefined }}
          />
        )}

        {/* Bracket ticks at 4 anchor points */}
        {isEllipse ? (
          <>
            {/* Top, right, bottom, left ticks for ellipse/circle */}
            <line x1="50" y1={y - 0.5} x2="50" y2={y + 1.5} stroke={strokeColor} strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
            <line x1="50" y1={y + dims.h - 1.5} x2="50" y2={y + dims.h + 0.5} stroke={strokeColor} strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
            <line x1={x - 0.5} y1="50" x2={x + 1.5} y2="50" stroke={strokeColor} strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
            <line x1={x + dims.w - 1.5} y1="50" x2={x + dims.w + 0.5} y2="50" stroke={strokeColor} strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
          </>
        ) : (
          <>
            {/* Corner ticks */}
            {[
              { x1: x, y1: y + 4, x2: x, y2: y, x3: x + 4, y3: y },
              { x1: x + dims.w - 4, y1: y, x2: x + dims.w, y2: y, x3: x + dims.w, y3: y + 4 },
              { x1: x, y1: y + dims.h - 4, x2: x, y2: y + dims.h, x3: x + 4, y3: y + dims.h },
              { x1: x + dims.w - 4, y1: y + dims.h, x2: x + dims.w, y2: y + dims.h, x3: x + dims.w, y3: y + dims.h - 4 },
            ].map((c, i) => (
              <polyline
                key={i}
                points={`${c.x1},${c.y1} ${c.x2},${c.y2} ${c.x3},${c.y3}`}
                fill="none"
                stroke={strokeColor}
                strokeWidth="0.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </>
        )}

        {/* Center dot */}
        <circle
          cx="50"
          cy="50"
          r={centered ? 0.6 : 0.4}
          fill={ready ? "hsl(var(--scoring-excellent))" : "currentColor"}
        />
      </svg>

      {/* Caption chip below the shape */}
      <div
        className="absolute left-1/2 -translate-x-1/2"
        style={{ top: `calc(${y + dims.h}% + 14px)` }}
      >
        <div className={cn(
          "px-2.5 py-0.5 rounded-full text-[10px] font-medium border backdrop-blur transition-colors",
          ready
            ? "bg-scoring-excellent/15 text-scoring-excellent border-scoring-excellent/30"
            : "bg-black/40 text-white/80 border-white/15",
        )}>
          {caption}
        </div>
      </div>
    </motion.div>
  );
};

// FocusReticle — animated AF-hunting arcs + sharpness bar
interface FocusReticleProps {
  focusBand: FocusBand;
  sharpness: number;
  locked: boolean;
  accentTextClass: string;
  reduceMotion: boolean;
}

const FocusReticle = ({ focusBand, sharpness, locked, accentTextClass, reduceMotion }: FocusReticleProps) => {
  const pct = Math.max(0, Math.min(100, Math.round((sharpness / 35) * 100)));
  const isSharp = focusBand === "sharp";
  const isBlurry = focusBand === "blurry";

  // Arc offset: pushes arcs outward when blurry (AF hunting)
  const arcOffset = isSharp ? 0 : isBlurry ? 8 : 4;

  return (
    <div className={cn("flex flex-col items-center gap-1.5", isSharp ? "text-scoring-excellent" : accentTextClass)}>
      <div className="relative w-14 h-14">
        {/* 4 arcs */}
        {[0, 90, 180, 270].map((rot) => (
          <motion.div
            key={rot}
            className="absolute inset-0"
            animate={
              reduceMotion
                ? { rotate: rot }
                : isBlurry
                  ? { rotate: [rot, rot + 360] }
                  : { rotate: rot }
            }
            transition={
              isBlurry && !reduceMotion
                ? { duration: 2.4, repeat: Infinity, ease: "linear" }
                : { duration: 0.3 }
            }
          >
            <motion.div
              className="absolute left-1/2 top-1/2"
              animate={{ x: arcOffset, y: 0 }}
              transition={{ type: "spring", stiffness: 220, damping: 18 }}
            >
              <svg width="20" height="20" viewBox="0 0 20 20" className="-translate-x-1/2 -translate-y-1/2">
                <path
                  d="M 2 10 A 8 8 0 0 1 18 10"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  opacity={isSharp ? 1 : 0.85}
                />
              </svg>
            </motion.div>
          </motion.div>
        ))}

        {/* Center value */}
        <div className="absolute inset-0 flex items-center justify-center">
          <AnimatePresence mode="wait">
            {isSharp ? (
              <motion.div
                key="sharp"
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.6, opacity: 0 }}
                className="flex items-center justify-center w-6 h-6 rounded-full bg-current/15"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
              </motion.div>
            ) : (
              <motion.span
                key="pct"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-[10px] font-semibold tabular-nums text-white/85"
              >
                {pct}%
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        {/* Locked pill */}
        {locked && (
          <motion.div
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-sm bg-scoring-excellent text-white text-[8px] font-bold tracking-wider flex items-center gap-0.5"
          >
            <Lock className="w-2 h-2" />
            LOCK
          </motion.div>
        )}
      </div>

      {/* Focus bar */}
      <div className="w-20">
        <div className="relative h-1 rounded-full bg-white/15 overflow-visible">
          <div className="absolute inset-y-0 left-1/3 w-px bg-white/25" />
          <div className="absolute inset-y-0 left-2/3 w-px bg-white/25" />
          <motion.div
            className={cn("absolute top-1/2 -translate-y-1/2 w-2 h-2 rounded-full shadow", isSharp ? "bg-scoring-excellent" : "bg-current")}
            animate={{ left: `calc(${pct}% - 4px)` }}
            transition={{ type: "spring", stiffness: 180, damping: 22 }}
          />
        </div>
        <div className="flex justify-between mt-0.5 text-[8px] uppercase tracking-wider text-white/40">
          <span>Soft</span>
          <span>Almost</span>
          <span>Sharp</span>
        </div>
      </div>
    </div>
  );
};

export const CinemaScanLayout = ({
  selectedCategory,
  onSelectCategory,
  onSuccess,
  onBack,
  isLoading = false,
}: CinemaScanLayoutProps) => {
  const webcamRef = useRef<Webcam>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sampleCanvasRef = useRef<HTMLCanvasElement>(null);
  const brightnessHistory = useRef<number[]>([]);
  const sharpnessHistory = useRef<number[]>([]);
  const sharpHoldStart = useRef<number | null>(null);

  const [facingMode, setFacingMode] = useState<"user" | "environment">(() => defaultFacingFor(selectedCategory));
  const zoomCtl = useCameraControls(webcamRef, facingMode);
  useEffect(() => { setFacingMode(defaultFacingFor(selectedCategory)); }, [selectedCategory]);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [stage, setStage] = useState<"uploading" | "analyzing" | "complete" | "error">("uploading");
  const [progress, setProgress] = useState(0);
  const [quality, setQuality] = useState<FrameQuality>(DEFAULT_QUALITY);
  const [focusLocked, setFocusLocked] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [tapHintVisible, setTapHintVisible] = useState(false);
  const [flashKey, setFlashKey] = useState(0);
  const [flashMode, setFlashMode] = useState<"off" | "on" | "auto">(() => {
    try {
      const v = localStorage.getItem("scan-flash-mode");
      return v === "on" || v === "auto" ? (v as "on" | "auto") : "off";
    } catch { return "off"; }
  });
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [gridVisible, setGridVisible] = useState<boolean>(() => {
    try { return localStorage.getItem("scan-grid-visible") === "1"; } catch { return false; }
  });
  const [blurWarnVisible, setBlurWarnVisible] = useState(false);
  const [guideHighlight, setGuideHighlight] = useState(false);
  const blurHoldStart = useRef<number | null>(null);
  const lowLightHoldStart = useRef<number | null>(null);
  const reduceMotion = useReducedMotion() ?? false;

  const { toast } = useToast();
  const { isProcessing, handleFileUpload } = useImageUpload(onSuccess, selectedCategory);
  const busy = isProcessing || isLoading || isScanning;

  const current = CATEGORIES.find((c) => c.id === selectedCategory) ?? CATEGORIES[0];
  const accent = CATEGORY_ACCENT[selectedCategory as string] ?? CATEGORY_ACCENT.medicine;
  const guideContent = CATEGORY_GUIDELINES[selectedCategory as string] ?? CATEGORY_GUIDELINES.medicine;
  const guideStorageKey = `scan-guide-dismissed-${selectedCategory}`;
  const frameShape = CATEGORY_SHAPE[selectedCategory as string] ?? CATEGORY_SHAPE.medicine;

  // Torch helpers (uses MediaStreamTrack capabilities)
  const getVideoTrack = (): MediaStreamTrack | null => {
    const stream = (webcamRef.current?.video as HTMLVideoElement | null)?.srcObject as MediaStream | null;
    return stream?.getVideoTracks()[0] ?? null;
  };

  const detectTorchSupport = () => {
    try {
      const track = getVideoTrack();
      const caps = (track?.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { torch?: boolean };
      setTorchSupported(Boolean(caps.torch));
    } catch { setTorchSupported(false); }
  };

  const setTorch = async (on: boolean) => {
    const track = getVideoTrack();
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet & { torch?: boolean }] });
      setTorchOn(on);
    } catch {
      setTorchOn(false);
    }
  };

  const cycleFlashMode = () => {
    setFlashMode((m) => {
      const next: "off" | "on" | "auto" = m === "off" ? "on" : m === "on" ? "auto" : "off";
      try { localStorage.setItem("scan-flash-mode", next); } catch { /* ignore */ }
      return next;
    });
  };

  const toggleGrid = () => {
    setGridVisible((v) => {
      const next = !v;
      try { localStorage.setItem("scan-grid-visible", next ? "1" : "0"); } catch { /* ignore */ }
      return next;
    });
  };

  const handleCapture = async () => {

    if (!webcamRef.current) {
      toast({
        title: "Camera not ready",
        description: "Please grant camera access and try again.",
        variant: "destructive",
      });
      return;
    }
    const shot = await zoomCtl.applyZoomToShot(webcamRef.current.getScreenshot({ width: 1280, height: 720 }));
    if (!shot) {
      toast({ title: "Capture failed", description: "Try again.", variant: "destructive" });
      return;
    }
    setCapturedImage(shot);
    setIsScanning(true);
    setStage("uploading");
    setProgress(20);

    fetch(shot)
      .then((r) => r.blob())
      .then((blob) => {
        const file = new File([blob], `capture-${Date.now()}.jpg`, { type: "image/jpeg" });
        setStage("analyzing");
        setProgress(60);
        return handleFileUpload(file);
      })
      .catch(() => {
        setStage("error");
        toast({
          title: "Capture error",
          description: "Failed to process image. Please retry.",
          variant: "destructive",
        });
      });
  };

  const handleUploadClick = () => fileInputRef.current?.click();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsScanning(true);
    setStage("uploading");
    setProgress(30);
    setTimeout(() => {
      setStage("analyzing");
      setProgress(70);
    }, 800);
    handleFileUpload(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleRetry = () => {
    setCapturedImage(null);
    setIsScanning(false);
    setStage("uploading");
    setProgress(0);
  };

  const handleSwitchCamera = () => {
    setFacingMode((m) => (m === "environment" ? "user" : "environment"));
  };

  // Bluetooth selfie-stick / volume-key shutter support.
  useHardwareShutter(handleCapture, { enabled: !busy && !capturedImage && cameraReady });



  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.code === "Space") {
        e.preventDefault();
        if (!busy && !capturedImage) handleCapture();
      } else if (/^[1-5]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        const next = CATEGORIES[idx];
        if (next) onSelectCategory(next.id);
      } else if (e.key === "Escape") {
        if (showGuide) setShowGuide(false);
        else if (capturedImage) handleRetry();
      } else if (e.key === "?" || (e.shiftKey && e.key === "/")) {
        e.preventDefault();
        setShowGuide((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy, capturedImage, selectedCategory, showGuide]);

  // Auto-show category guide when camera becomes ready (or category changes), unless dismissed
  useEffect(() => {
    if (!cameraReady || capturedImage) return;
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(guideStorageKey) === "1";
    } catch { /* ignore */ }
    if (dismissed) return;
    setShowGuide(true);
    const t = window.setTimeout(() => setShowGuide(false), 6000);
    return () => window.clearTimeout(t);
  }, [cameraReady, selectedCategory, capturedImage, guideStorageKey]);

  // Show "tap anywhere to capture" hint briefly when camera ready and no guide visible
  useEffect(() => {
    if (!cameraReady || capturedImage || showGuide) {
      setTapHintVisible(false);
      return;
    }
    setTapHintVisible(true);
    const t = window.setTimeout(() => setTapHintVisible(false), 4000);
    return () => window.clearTimeout(t);
  }, [cameraReady, capturedImage, showGuide]);

  const handleViewfinderTap = () => {
    if (showGuide) { setShowGuide(false); return; }
    if (busy || capturedImage || !cameraReady) return;
    setFlashKey((k) => k + 1);
    handleCapture();
  };

  const handleDismissGuide = (dontShowAgain = false) => {
    setShowGuide(false);
    if (dontShowAgain) {
      try { localStorage.setItem(guideStorageKey, "1"); } catch { /* ignore */ }
    }
  };

  // Highlight the new frame guide briefly when the coachmark is dismissed
  useEffect(() => {
    if (!showGuide && cameraReady && !capturedImage) {
      setGuideHighlight(true);
      const t = window.setTimeout(() => setGuideHighlight(false), 1100);
      return () => window.clearTimeout(t);
    }
  }, [showGuide, cameraReady, capturedImage]);

  // Disable torch on front-cam, on category change, on capture, and on unmount
  useEffect(() => {
    if (facingMode === "user") {
      setTorchSupported(false);
      if (torchOn) void setTorch(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facingMode]);

  useEffect(() => {
    if (capturedImage && torchOn) void setTorch(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capturedImage]);

  useEffect(() => {
    return () => {
      if (torchOn) void setTorch(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Apply torch based on flashMode + brightness
  useEffect(() => {
    if (!torchSupported || !cameraReady || capturedImage) return;
    if (flashMode === "on") {
      if (!torchOn) void setTorch(true);
    } else if (flashMode === "off") {
      if (torchOn) void setTorch(false);
    } else {
      const wantOn = quality.brightnessBand === "too-dark";
      if (wantOn !== torchOn) void setTorch(wantOn);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flashMode, torchSupported, cameraReady, quality.brightnessBand, capturedImage]);

  // Track sustained low light for "suggest flash" pulse on the flash button
  const [suggestFlash, setSuggestFlash] = useState(false);
  useEffect(() => {
    if (!torchSupported || flashMode !== "off" || capturedImage || !cameraReady) {
      lowLightHoldStart.current = null;
      setSuggestFlash(false);
      return;
    }
    if (quality.brightnessBand === "too-dark" || quality.brightnessBand === "low") {
      if (lowLightHoldStart.current == null) lowLightHoldStart.current = performance.now();
      if (performance.now() - lowLightHoldStart.current >= 1500) setSuggestFlash(true);
    } else {
      lowLightHoldStart.current = null;
      setSuggestFlash(false);
    }
  }, [quality.brightnessBand, torchSupported, flashMode, capturedImage, cameraReady]);

  // Track sustained blur for the warning chip
  useEffect(() => {
    if (capturedImage || !cameraReady) {
      blurHoldStart.current = null;
      setBlurWarnVisible(false);
      return;
    }
    if (quality.focusBand === "blurry") {
      if (blurHoldStart.current == null) blurHoldStart.current = performance.now();
      if (performance.now() - blurHoldStart.current >= 1200) setBlurWarnVisible(true);
    } else {
      blurHoldStart.current = null;
      setBlurWarnVisible(false);
    }
  }, [quality.focusBand, capturedImage, cameraReady]);

  // Real-time frame quality analyzer
  useEffect(() => {
    if (capturedImage || busy || !cameraReady) return;
    const canvas = sampleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    let cancelled = false;

    const tick = () => {
      if (cancelled) return;
      const video = webcamRef.current?.video as HTMLVideoElement | null;
      if (!video || video.readyState < 2 || !video.videoWidth) return;

      try {
        ctx.drawImage(video, 0, 0, SAMPLE_W, SAMPLE_H);
        const { data } = ctx.getImageData(0, 0, SAMPLE_W, SAMPLE_H);

        // Build grayscale luminance buffer
        const lum = new Float32Array(SAMPLE_W * SAMPLE_H);
        let sum = 0;
        for (let i = 0, j = 0; i < data.length; i += 4, j += 1) {
          const y = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          lum[j] = y;
          sum += y;
        }
        const mean = sum / lum.length;

        // Center 40% region mean (used for "uneven" + center alignment)
        const cxStart = Math.floor(SAMPLE_W * 0.3);
        const cxEnd = Math.floor(SAMPLE_W * 0.7);
        const cyStart = Math.floor(SAMPLE_H * 0.3);
        const cyEnd = Math.floor(SAMPLE_H * 0.7);
        let cSum = 0;
        let cCount = 0;
        for (let y = cyStart; y < cyEnd; y++) {
          for (let x = cxStart; x < cxEnd; x++) {
            cSum += lum[y * SAMPLE_W + x];
            cCount += 1;
          }
        }
        const centerMean = cCount ? cSum / cCount : mean;

        // Laplacian variance for sharpness (skip border pixels)
        let lapSum = 0;
        let lapSqSum = 0;
        let lapN = 0;
        for (let y = 1; y < SAMPLE_H - 1; y++) {
          for (let x = 1; x < SAMPLE_W - 1; x++) {
            const idx = y * SAMPLE_W + x;
            const v =
              -lum[idx - SAMPLE_W] -
              lum[idx - 1] +
              4 * lum[idx] -
              lum[idx + 1] -
              lum[idx + SAMPLE_W];
            lapSum += v;
            lapSqSum += v * v;
            lapN += 1;
          }
        }
        const lapMean = lapN ? lapSum / lapN : 0;
        const variance = lapN ? lapSqSum / lapN - lapMean * lapMean : 0;
        const sharpness = Math.max(0, variance / 12); // scale to roughly 0..50

        // Smooth with rolling history
        brightnessHistory.current.push(mean);
        if (brightnessHistory.current.length > 3) brightnessHistory.current.shift();
        sharpnessHistory.current.push(sharpness);
        if (sharpnessHistory.current.length > 5) sharpnessHistory.current.shift();

        const smoothBrightness =
          brightnessHistory.current.reduce((a, b) => a + b, 0) /
          brightnessHistory.current.length;
        const smoothSharpness =
          sharpnessHistory.current.reduce((a, b) => a + b, 0) /
          sharpnessHistory.current.length;

        const brightnessBand = classifyBrightness(smoothBrightness);
        const focusBand = classifyFocus(smoothSharpness);
        const uneven = Math.abs(centerMean - mean) > 38;
        const centered = !uneven && centerMean > 50 && centerMean < 230;
        const ready = brightnessBand === "good" && focusBand === "sharp" && !uneven;

        // Focus lock: stable sharp for ≥1.2s
        if (focusBand === "sharp") {
          if (sharpHoldStart.current == null) sharpHoldStart.current = performance.now();
          if (performance.now() - sharpHoldStart.current >= 1200) {
            setFocusLocked(true);
          }
        } else {
          sharpHoldStart.current = null;
          setFocusLocked(false);
        }

        setQuality({
          brightness: smoothBrightness,
          brightnessBand,
          sharpness: smoothSharpness,
          focusBand,
          uneven,
          centered,
          ready,
        });
      } catch {
        // Ignore transient draw/read errors (e.g. tab not visible)
      }
    };

    const id = window.setInterval(tick, 400);
    tick();
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [capturedImage, busy, cameraReady, facingMode]);

  // Reset histories when camera changes or capture state flips
  useEffect(() => {
    brightnessHistory.current = [];
    sharpnessHistory.current = [];
    sharpHoldStart.current = null;
    setFocusLocked(false);
    if (capturedImage || !cameraReady) setQuality(DEFAULT_QUALITY);
  }, [facingMode, capturedImage, cameraReady]);

  // Coaching message
  const coaching = useMemo(() => {
    if (!cameraReady) return null;
    const { brightnessBand, focusBand, uneven, centered, ready } = quality;
    if (brightnessBand === "too-dark")
      return { text: "Too dark — move to a brighter spot or add light.", tone: "critical" as const };
    if (brightnessBand === "too-bright")
      return { text: "Overexposed — reduce direct light or move back.", tone: "critical" as const };
    if (brightnessBand === "low")
      return { text: "Low light — try facing a window or lamp.", tone: "warn" as const };
    if (brightnessBand === "bright")
      return { text: "A bit bright — soften the light if possible.", tone: "warn" as const };
    if (focusBand === "blurry")
      return { text: "Hold steady — bring the subject into focus.", tone: "warn" as const };
    if (uneven)
      return { text: "Uneven lighting — even out shadows on the subject.", tone: "warn" as const };
    if (!centered)
      return { text: "Center the subject inside the target ring.", tone: "warn" as const };
    if (focusBand === "soft")
      return { text: "Almost sharp — hold a moment longer.", tone: "warn" as const };
    if (ready)
      return { text: "Looks great — tap capture.", tone: "good" as const };
    return null;
  }, [quality, cameraReady]);

  const brightnessLabel: Record<BrightnessBand, string> = {
    "too-dark": "Too dark",
    low: "Low light",
    good: "Good light",
    bright: "Bright",
    "too-bright": "Overexposed",
  };

  const brightnessTone: Record<BrightnessBand, string> = {
    "too-dark": "text-scoring-critical",
    low: "text-scoring-average",
    good: "text-scoring-excellent",
    bright: "text-scoring-average",
    "too-bright": "text-scoring-critical",
  };

  const brightnessSegmentIdx: Record<BrightnessBand, number> = {
    "too-dark": 0,
    low: 1,
    good: 2,
    bright: 3,
    "too-bright": 4,
  };

  const focusLabel: Record<FocusBand, string> = {
    blurry: "Hold steady…",
    soft: "Almost sharp",
    sharp: "In focus",
  };

  const focusTone: Record<FocusBand, string> = {
    blurry: "text-scoring-average",
    soft: "text-scoring-average",
    sharp: "text-scoring-excellent",
  };

  // Sharpness fill 0..1 for the focus ring
  const focusFill = Math.max(0, Math.min(1, quality.sharpness / 35));

  return (
    <div className="relative min-h-screen overflow-hidden bg-neutral-950 text-white">
      {/* Ambient gradient backdrop */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at top left, hsl(var(--wellness-hero-from) / 0.18), transparent 55%), radial-gradient(ellipse at bottom right, hsl(var(--category-hair) / 0.14), transparent 55%)",
        }}
      />

      <input
        type="file"
        ref={fileInputRef}
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Hidden sampling canvas for frame quality */}
      <canvas
        ref={sampleCanvasRef}
        width={SAMPLE_W}
        height={SAMPLE_H}
        className="hidden"
        aria-hidden="true"
      />

      {/* Top bar */}
      <div className="relative z-20 h-14 flex items-center justify-between px-6 border-b border-white/10">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="text-white/60 hover:text-white text-sm flex items-center gap-1.5 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <span className="text-white/20">|</span>
          <span className="text-sm text-white/70 flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
            AI Scanner
          </span>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 bg-white/5 backdrop-blur rounded-full border border-white/10">
          <div
            className={cn(
              "w-2 h-2 rounded-full",
              cameraReady ? "bg-emerald-400 animate-pulse" : "bg-amber-400",
            )}
          />
          <span className="text-xs text-white/70">
            {cameraReady ? "Camera ready" : "Initializing camera…"}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="relative z-10 flex flex-col items-center px-6 py-8">
        {/* Category pill nav */}
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex flex-wrap justify-center p-1 bg-white/5 backdrop-blur border border-white/10 rounded-full mb-4 gap-1"
        >
          {CATEGORIES.map((c) => {
            const Icon = c.icon;
            const active = c.id === selectedCategory;
            return (
              <button
                key={c.id}
                onClick={() => !busy && onSelectCategory(c.id)}
                disabled={busy}
                className={cn(
                  "px-4 py-2 rounded-full text-sm flex items-center gap-2 transition disabled:opacity-50",
                  active
                    ? "bg-white text-neutral-900 font-semibold shadow"
                    : "text-white/70 hover:bg-white/10",
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                {c.label}
              </button>
            );
          })}
        </motion.div>

        {/* Coaching banner */}
        <div className="h-7 mb-3 flex items-center justify-center">
          <AnimatePresence mode="wait">
            {coaching && !capturedImage && (
              <motion.div
                key={coaching.text}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className={cn(
                  "inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium border backdrop-blur",
                  coaching.tone === "good" &&
                    "bg-scoring-excellent/15 text-scoring-excellent border-scoring-excellent/30",
                  coaching.tone === "warn" &&
                    "bg-scoring-average/15 text-scoring-average border-scoring-average/30",
                  coaching.tone === "critical" &&
                    "bg-scoring-critical/15 text-scoring-critical border-scoring-critical/30",
                )}
              >
                {coaching.tone === "good" ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5" />
                )}
                {coaching.text}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Viewfinder */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4 }}
          className={cn(
            "relative w-full max-w-5xl aspect-[16/10] rounded-[2rem] overflow-hidden border border-white/10 bg-neutral-900 transition-shadow duration-500",
            quality.ready && !capturedImage ? accent.glow : "shadow-[0_30px_80px_-20px_rgba(0,0,0,0.5)]",
          )}
        >
          {capturedImage ? (
            <img src={capturedImage} alt="Captured" className="w-full h-full object-cover" />
          ) : (
            <Webcam
              audio={false}
              ref={webcamRef}
              screenshotFormat="image/jpeg"
              videoConstraints={{
                facingMode,
                width: { ideal: 1280 },
                height: { ideal: 720 },
              }}
              style={zoomCtl.videoStyle}
              onUserMedia={() => { setCameraReady(true); setTimeout(() => { detectTorchSupport(); zoomCtl.detect(); }, 80); }}
              onUserMediaError={(e) => {
                console.error('[scan] getUserMedia failed:', e);
                setCameraReady(false); setTorchSupported(false); setTorchOn(false);
              }}
              className="w-full h-full object-cover"
              mirrored={facingMode === "user"}
              key={facingMode}
            />
          )}

          {!capturedImage && cameraReady && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30">
              <ZoomPills zoom={zoomCtl.zoom} onChange={zoomCtl.setZoom} />
            </div>
          )}
          {/* Tap-anywhere capture surface (sits above video, below overlays via z-index) */}
          {!capturedImage && (
            <button
              {...zoomCtl.pinchHandlers}
              type="button"
              onClick={handleViewfinderTap}
              disabled={busy || !cameraReady}
              aria-label={showGuide ? "Dismiss guide" : "Tap to capture"}
              className="absolute inset-0 z-10 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            />
          )}

          {/* Shutter flash */}
          <AnimatePresence>
            {flashKey > 0 && (
              <motion.div
                key={flashKey}
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, flashMode === "on" ? 0.92 : 0.75, 0] }}
                transition={{ duration: 0.22, ease: "easeOut" }}
                className="pointer-events-none absolute inset-0 z-30 bg-white"
              />
            )}
          </AnimatePresence>

          {/* Optional rule-of-thirds grid (toggle from toolbar) */}
          {!capturedImage && gridVisible && (
            <div className="pointer-events-none absolute inset-0 z-20 grid grid-cols-3 grid-rows-3 opacity-[0.12]">
              {Array.from({ length: 9 }).map((_, i) => (
                <div key={i} className="border border-white/70" />
              ))}
            </div>
          )}

          {/* Category-aware frame guide (replaces alignment ring + brackets) */}
          {!capturedImage && (
            <FrameGuide
              shape={frameShape.shape}
              caption={frameShape.caption}
              ready={quality.ready}
              centered={quality.centered}
              accentTextClass={accent.text}
              reduceMotion={reduceMotion}
              highlight={guideHighlight}
            />
          )}

          {/* Top-left: status pill + Guide pill */}
          <div className="absolute top-5 left-5 z-20 flex items-center gap-2">
            <div className="px-3 py-1.5 rounded-full bg-black/40 backdrop-blur border border-white/10 text-xs flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {capturedImage ? "Image captured" : `${current.label} mode`}
            </div>
            {!capturedImage && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setShowGuide((v) => !v); }}
                className={cn(
                  "px-3 py-1.5 rounded-full backdrop-blur border text-xs flex items-center gap-1.5 transition",
                  showGuide
                    ? cn(accent.chip, accent.text, "border-white/20")
                    : "bg-black/40 border-white/10 text-white/80 hover:bg-black/60",
                )}
                aria-label="Toggle guidelines"
                title="Toggle guidelines (?)"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                Guide
              </button>
            )}
          </div>

          {/* Top-right toolbar: resolution · flash · grid (vertical stack) */}
          <div className="absolute top-5 right-5 z-20 flex flex-col items-end gap-2">
            <div className="px-3 py-1.5 rounded-full bg-black/40 backdrop-blur border border-white/10 text-xs text-white/80">
              {facingMode === "environment" ? "Rear" : "Front"} · 720p
            </div>

            {!capturedImage && torchSupported && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); cycleFlashMode(); }}
                className={cn(
                  "relative px-3 py-1.5 rounded-full backdrop-blur border text-xs flex items-center gap-1.5 transition",
                  flashMode === "on"
                    ? "bg-scoring-average/25 border-scoring-average/50 text-scoring-average shadow-[0_0_20px_hsl(var(--scoring-average)/0.45)]"
                    : flashMode === "auto"
                      ? "bg-black/40 border-white/15 text-white/85"
                      : "bg-black/40 border-white/10 text-white/70 hover:bg-black/60",
                  suggestFlash && flashMode === "off" && "animate-pulse",
                )}
                aria-label={`Flash ${flashMode}`}
                title={`Flash ${flashMode === "on" ? "on" : flashMode === "auto" ? "auto" : "off"}`}
              >
                {flashMode === "off" ? (
                  <ZapOff className="w-3.5 h-3.5" />
                ) : (
                  <Zap className={cn("w-3.5 h-3.5", flashMode === "on" && "fill-current")} />
                )}
                <span className="font-medium">
                  {flashMode === "on" ? "Flash" : flashMode === "auto" ? "Auto" : "Flash off"}
                </span>
                {flashMode === "auto" && (
                  <span className="ml-0.5 px-1 py-0 rounded bg-white/15 text-[8px] font-bold tracking-wider">A</span>
                )}
              </button>
            )}

            {!capturedImage && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); toggleGrid(); }}
                className={cn(
                  "px-3 py-1.5 rounded-full backdrop-blur border text-xs flex items-center gap-1.5 transition",
                  gridVisible
                    ? cn(accent.chip, accent.text, "border-white/20")
                    : "bg-black/40 border-white/10 text-white/70 hover:bg-black/60",
                )}
                aria-label="Toggle grid"
                title="Toggle rule-of-thirds grid"
              >
                <Grid3x3 className="w-3.5 h-3.5" />
                Grid
              </button>
            )}
          </div>

          {/* Bottom-left: light-only chip (focus moved to dedicated reticle) */}
          {!capturedImage && cameraReady && (
            <div className="absolute bottom-8 left-5 z-20 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/40 backdrop-blur border border-white/10 text-[11px]">
              <Sun className={cn("w-3.5 h-3.5", brightnessTone[quality.brightnessBand])} />
              <span className={cn("font-medium", brightnessTone[quality.brightnessBand])}>
                {brightnessLabel[quality.brightnessBand]}
              </span>
              <div className="flex items-center gap-0.5 ml-1">
                {[0, 1, 2, 3, 4].map((i) => {
                  const active = i === brightnessSegmentIdx[quality.brightnessBand];
                  return (
                    <div
                      key={i}
                      className={cn(
                        "w-0.5 h-2 rounded-sm transition-colors",
                        active
                          ? quality.brightnessBand === "good"
                            ? "bg-scoring-excellent"
                            : quality.brightnessBand === "low" || quality.brightnessBand === "bright"
                              ? "bg-scoring-average"
                              : "bg-scoring-critical"
                          : "bg-white/15",
                      )}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Bottom-right: dedicated focus / blur reticle */}
          {!capturedImage && cameraReady && (
            <div
              className="absolute bottom-8 right-5 z-20 px-3 py-2 rounded-2xl bg-black/40 backdrop-blur border border-white/10"
              onClick={(e) => e.stopPropagation()}
            >
              <FocusReticle
                focusBand={quality.focusBand}
                sharpness={quality.sharpness}
                locked={focusLocked}
                accentTextClass={accent.text}
                reduceMotion={reduceMotion}
              />
            </div>
          )}

          {/* Sustained-blur warning chip */}
          <AnimatePresence>
            {blurWarnVisible && !capturedImage && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.25 }}
                className="pointer-events-none absolute left-1/2 -translate-x-1/2 z-20 bottom-44 sm:bottom-48 px-3 py-1 rounded-full bg-scoring-critical/20 backdrop-blur border border-scoring-critical/40 text-[11px] text-scoring-critical flex items-center gap-1.5"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                Hold steady — image is blurry
              </motion.div>
            )}
          </AnimatePresence>

          {/* Tap-anywhere hint (auto-fades) */}
          <AnimatePresence>
            {tapHintVisible && !capturedImage && !blurWarnVisible && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.3 }}
                className="pointer-events-none absolute left-1/2 -translate-x-1/2 z-20 bottom-32 sm:bottom-36 px-3 py-1.5 rounded-full bg-black/55 backdrop-blur border border-white/15 text-[11px] text-white/90 flex items-center gap-1.5"
              >
                <Hand className="w-3.5 h-3.5" />
                Tap anywhere to capture
              </motion.div>
            )}
          </AnimatePresence>

          {/* Category Guidelines Coachmark */}
          <AnimatePresence>
            {showGuide && !capturedImage && (
              <motion.div
                key="guide"
                initial={{ opacity: 0, y: 40, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 20, scale: 0.97 }}
                transition={{ type: "spring", stiffness: 220, damping: 24 }}
                className="absolute z-40 left-1/2 -translate-x-1/2 top-20 sm:top-24 w-[min(420px,calc(100%-2.5rem))]"
              >
                <div className="rounded-3xl bg-white/[0.07] backdrop-blur-2xl border border-white/15 shadow-2xl overflow-hidden">
                  {/* Header */}
                  <div className="flex items-start gap-3 p-4 pb-3">
                    <div className={cn("w-10 h-10 rounded-2xl flex items-center justify-center shrink-0", accent.bg)}>
                      <current.icon className={cn("w-5 h-5", accent.text)} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className={cn("text-sm font-semibold leading-tight", accent.text)}>
                        {guideContent.title}
                      </div>
                      <div className="text-[11px] text-white/60 mt-0.5">
                        Quick tips for the best scan
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setShowGuide(false); }}
                      className="text-white/50 hover:text-white p-1 rounded-full hover:bg-white/10 transition"
                      aria-label="Close"
                    >
                      <XIcon className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Animated demo strip */}
                  <div className="mx-4 mb-3 h-16 rounded-2xl bg-black/30 border border-white/10 relative overflow-hidden">
                    <svg viewBox="0 0 200 60" className="w-full h-full">
                      <rect x="40" y="10" width="120" height="40" rx="6" fill="none" stroke="hsl(var(--border))" strokeOpacity="0.2" strokeDasharray="3 3" />
                      {/* Animated corner brackets */}
                      {[
                        { x: 40, y: 10, d: "M0 8 L0 0 L8 0" },
                        { x: 160, y: 10, d: "M-8 0 L0 0 L0 8" },
                        { x: 40, y: 50, d: "M0 -8 L0 0 L8 0" },
                        { x: 160, y: 50, d: "M-8 0 L0 0 L0 -8" },
                      ].map((c, i) => (
                        <motion.path
                          key={i}
                          d={c.d}
                          transform={`translate(${c.x} ${c.y})`}
                          stroke="currentColor"
                          strokeWidth="2"
                          fill="none"
                          strokeLinecap="round"
                          className={accent.text}
                          animate={{ opacity: [0.3, 1, 0.3] }}
                          transition={{ duration: 1.6, repeat: Infinity, delay: i * 0.18 }}
                        />
                      ))}
                    </svg>
                    {/* Scan-line */}
                    <motion.div
                      initial={{ y: 0 }}
                      animate={{ y: [0, 60, 0] }}
                      transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                      className={cn("absolute left-[20%] right-[20%] h-px", accent.solid, "opacity-60")}
                    />
                  </div>

                  {/* Bullets */}
                  <div className="px-4 pb-3 space-y-2">
                    {guideContent.bullets.map((b, i) => (
                      <div key={i} className="flex items-start gap-2.5">
                        <div className={cn("mt-0.5 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0", accent.chip, accent.text)}>
                          {i + 1}
                        </div>
                        <div className="text-[13px] text-white/85 leading-snug">{b}</div>
                      </div>
                    ))}
                  </div>

                  {/* Footer */}
                  <div className="flex items-center justify-between px-4 py-3 border-t border-white/10 bg-black/20">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); handleDismissGuide(true); }}
                      className="text-[11px] text-white/55 hover:text-white/80 transition"
                    >
                      Don't show again
                    </button>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); handleDismissGuide(false); }}
                      className={cn(
                        "px-4 py-1.5 rounded-full text-xs font-semibold text-white transition hover:brightness-110",
                        accent.solid,
                      )}
                    >
                      Got it
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bottom controls */}
          <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2" onClick={(e) => e.stopPropagation()}>
            {/* Ready / adjust micro-chip */}
            {!capturedImage && cameraReady && (
              <AnimatePresence mode="wait">
                {quality.ready ? (
                  <motion.div
                    key="ready"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    className="px-2.5 py-0.5 rounded-full bg-scoring-excellent text-white text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 shadow-lg"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    Ready
                  </motion.div>
                ) : (
                  <motion.div
                    key="adjust"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    className="px-2.5 py-0.5 rounded-full bg-white/10 backdrop-blur border border-white/20 text-white/70 text-[10px] font-medium uppercase tracking-wider"
                  >
                    Adjust
                  </motion.div>
                )}
              </AnimatePresence>
            )}

            <div className="flex items-center gap-6">
              {capturedImage ? (
                <button
                  onClick={handleRetry}
                  disabled={busy}
                  className="px-5 h-14 rounded-2xl bg-white/10 backdrop-blur border border-white/20 hover:bg-white/20 disabled:opacity-50 flex items-center gap-2 text-sm font-medium"
                >
                  <RefreshCcw className="w-4 h-4" />
                  Retake
                </button>
              ) : (
                <>
                  <button
                    onClick={handleUploadClick}
                    disabled={busy}
                    className="w-14 h-14 rounded-2xl bg-white/10 backdrop-blur border border-white/20 flex items-center justify-center hover:bg-white/20 disabled:opacity-50 transition"
                    aria-label="Upload photo"
                    title="Upload photo"
                  >
                    <Upload className="w-5 h-5" />
                  </button>
                  <button
                    onClick={handleCapture}
                    disabled={busy || !cameraReady}
                    className={cn(
                      "relative w-24 h-24 rounded-full bg-white hover:scale-105 active:scale-95 transition disabled:opacity-50 disabled:hover:scale-100",
                      quality.ready ? accent.glow : "shadow-[0_0_30px_rgba(255,255,255,0.15)]",
                    )}
                    aria-label="Capture"
                  >
                    <span
                      className={cn(
                        "absolute inset-2 rounded-full flex items-center justify-center transition-all",
                        quality.ready ? accent.solid : "bg-gradient-to-br from-neutral-300 to-neutral-500",
                      )}
                    >
                      <Camera className="w-7 h-7 text-white" />
                    </span>
                  </button>
                  <button
                    onClick={handleSwitchCamera}
                    disabled={busy}
                    className="w-14 h-14 rounded-2xl bg-white/10 backdrop-blur border border-white/20 flex items-center justify-center hover:bg-white/20 disabled:opacity-50 transition"
                    aria-label="Switch camera"
                    title="Switch camera"
                  >
                    <RefreshCcw className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </motion.div>

        {/* Keyboard hints */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-white/50 text-xs">
          <Keyboard className="w-3.5 h-3.5" />
          <span className="flex items-center gap-1.5">
            <kbd className="px-1.5 py-0.5 bg-white/5 rounded border border-white/10 font-mono">Space</kbd>
            capture
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="px-1.5 py-0.5 bg-white/5 rounded border border-white/10 font-mono">1–5</kbd>
            switch category
          </span>
          {capturedImage && (
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 bg-white/5 rounded border border-white/10 font-mono">Esc</kbd>
              retake
            </span>
          )}
        </div>
      </div>

      <ProcessingOverlay
        isVisible={isScanning}
        category={selectedCategory}
        stage={stage}
        progress={progress}
      />
    </div>
  );
};
