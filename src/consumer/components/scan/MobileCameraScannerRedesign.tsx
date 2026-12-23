import { useCallback, useEffect, useRef, useState } from "react";
import Webcam from "react-webcam";
import { useCameraControls, defaultFacingFor } from "@/hooks/useCameraZoom";

export type ScannerMode =
  | "skin"
  | "hair"
  | "cosmetic"
  | "medicine"
  | "meal"
  | "label";

export interface ScannerTheme {
  accentDot: string;
  readyText: string;
  ovalBorder: string;
  frameBorder: string;
  bracketBorder: string;
  crosshair: string;
  scanLine?: string;
  shutterRing: string;
  shutterIcon: string;
  zoomActive: string;
  retryBtn: string;
}

export interface ScannerModeConfig {
  title: string;
  shutterAriaLabel: string;
  capturingToast: string;
  guideShape: "oval" | "tall-brackets" | "plate" | "scan-line" | "circle" | "rect" | "square";
  tips: string[];
  defaultFacing: "user" | "environment";
  theme: ScannerTheme;
}

const EMERALD_THEME: ScannerTheme = {
  accentDot: "bg-[#10b981]",
  readyText: "text-[#6ee7b7]",
  ovalBorder: "border-[#10b981]/85",
  frameBorder: "border-[#10b981]/25",
  bracketBorder: "border-[#10b981]",
  crosshair: "text-[#10b981]/80",
  shutterRing: "border-[#10b981]",
  shutterIcon: "text-[#006948]",
  zoomActive: "bg-[#10b981] text-[#042318] font-semibold",
  retryBtn: "bg-[#10b981] text-[#042318]",
};

const AMBER_THEME: ScannerTheme = {
  accentDot: "bg-[#f59e0b]",
  readyText: "text-[#fcd34d]",
  ovalBorder: "border-[#f59e0b]/85",
  frameBorder: "border-[#f59e0b]/25",
  bracketBorder: "border-[#f59e0b]",
  crosshair: "text-[#f59e0b]/85",
  shutterRing: "border-[#f59e0b]",
  shutterIcon: "text-[#b45309]",
  zoomActive: "bg-[#f59e0b] text-[#221402] font-semibold",
  retryBtn: "bg-[#f59e0b] text-[#221402]",
};

const MINT_THEME: ScannerTheme = {
  accentDot: "bg-[#34d399]",
  readyText: "text-[#6ee7b7]",
  ovalBorder: "border-[#34d399]/85",
  frameBorder: "border-[#34d399]/30",
  bracketBorder: "border-[#34d399]",
  crosshair: "text-[#34d399]/80",
  shutterRing: "border-[#34d399]",
  shutterIcon: "text-[#006948]",
  zoomActive: "bg-[#34d399] text-[#042318] font-semibold",
  retryBtn: "bg-[#34d399] text-[#042318]",
};

const TEAL_THEME: ScannerTheme = {
  accentDot: "bg-[#2dd4bf]",
  readyText: "text-[#99f6e4]",
  ovalBorder: "border-[#2dd4bf]/85",
  frameBorder: "border-[#2dd4bf]/25",
  bracketBorder: "border-[#2dd4bf]",
  crosshair: "text-[#2dd4bf]/80",
  scanLine: "via-[#2dd4bf]/80",
  shutterRing: "border-[#2dd4bf]",
  shutterIcon: "text-[#0f766e]",
  zoomActive: "bg-[#2dd4bf] text-[#042420] font-semibold",
  retryBtn: "bg-[#2dd4bf] text-[#042420]",
};

const SKY_THEME: ScannerTheme = {
  accentDot: "bg-[#38bdf8]",
  readyText: "text-[#bae6fd]",
  ovalBorder: "border-[#38bdf8]/85",
  frameBorder: "border-[#38bdf8]/25",
  bracketBorder: "border-[#38bdf8]",
  crosshair: "text-[#38bdf8]/85",
  shutterRing: "border-[#38bdf8]",
  shutterIcon: "text-[#0369a1]",
  zoomActive: "bg-[#38bdf8] text-[#041d2b] font-semibold",
  retryBtn: "bg-[#38bdf8] text-[#041d2b]",
};

const VIOLET_THEME: ScannerTheme = {
  accentDot: "bg-[#a78bfa]",
  readyText: "text-[#ddd6fe]",
  ovalBorder: "border-[#a78bfa]/85",
  frameBorder: "border-[#a78bfa]/25",
  bracketBorder: "border-[#a78bfa]",
  crosshair: "text-[#a78bfa]/85",
  shutterRing: "border-[#a78bfa]",
  shutterIcon: "text-[#6d28d9]",
  zoomActive: "bg-[#a78bfa] text-[#1a0d38] font-semibold",
  retryBtn: "bg-[#a78bfa] text-[#1a0d38]",
};

export const SCANNER_CONFIGS: Record<ScannerMode, ScannerModeConfig> = {
  skin: {
    title: "Skin Scanner",
    shutterAriaLabel: "Capture skin scan",
    capturingToast: "Captured — analyzing skin...",
    guideShape: "oval",
    tips: ["Natural light", "Front-facing", "Clear skin"],
    defaultFacing: "user",
    theme: EMERALD_THEME,
  },
  hair: {
    title: "Hair Scanner",
    shutterAriaLabel: "Capture hair scan",
    capturingToast: "Captured — analyzing hair...",
    guideShape: "tall-brackets",
    tips: ["Good lighting", "Part hair gently", "Top angle"],
    defaultFacing: "environment",
    theme: AMBER_THEME,
  },
  meal: {
    title: "Meal Scanner",
    shutterAriaLabel: "Capture meal scan",
    capturingToast: "Captured — analyzing meal...",
    guideShape: "plate",
    tips: ["Top-down angle", "Full plate in frame", "Good lighting"],
    defaultFacing: "environment",
    theme: MINT_THEME,
  },
  label: {
    title: "Label Scanner",
    shutterAriaLabel: "Capture label scan",
    capturingToast: "Captured — reading label...",
    guideShape: "scan-line",
    tips: ["Flat label", "Sharp focus on numbers", "Good lighting"],
    defaultFacing: "environment",
    theme: TEAL_THEME,
  },
  cosmetic: {
    title: "Cosmetic Scanner",
    shutterAriaLabel: "Capture cosmetic scan",
    capturingToast: "Captured — checking formula...",
    guideShape: "tall-brackets",
    tips: ["Full ingredient list", "Flat surface", "No glare"],
    defaultFacing: "environment",
    theme: SKY_THEME,
  },
  medicine: {
    title: "Medicine Scanner",
    shutterAriaLabel: "Capture medicine scan",
    capturingToast: "Captured — checking medication...",
    guideShape: "tall-brackets",
    tips: ["Label & dosage visible", "Steady focus", "Good lighting"],
    defaultFacing: "environment",
    theme: VIOLET_THEME,
  },
};

interface MobileCameraScannerRedesignProps {
  mode: ScannerMode;
  onCapture: (dataUrl: string, file?: File) => Promise<void> | void;
  onBack: () => void;
  isProcessing?: boolean;
  initialSource?: "camera" | "gallery";
}

function dataUrlToFile(dataUrl: string, filename: string): File {
  const [header, data] = dataUrl.split(",");
  const mime = header?.match(/:(.*?);/)?.[1] || "image/jpeg";
  const bin = atob(data || "");
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new File([arr], filename, { type: mime });
}

const ZOOM_LEVELS = [1, 2, 3] as const;

export function MobileCameraScannerRedesign({
  mode,
  onCapture,
  onBack,
  isProcessing = false,
  initialSource = "camera",
}: MobileCameraScannerRedesignProps) {
  const config = SCANNER_CONFIGS[mode];
  const { theme } = config;
  const webcamRef = useRef<Webcam | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const retryCountRef = useRef(0);
  const didTriggerGalleryRef = useRef(false);

  const [facingMode, setFacingMode] = useState<"user" | "environment">(() => {
    if (mode === "meal" || mode === "label") return config.defaultFacing;
    return defaultFacingFor(mode as Parameters<typeof defaultFacingFor>[0]);
  });
  const [webcamKey, setWebcamKey] = useState(0);
  const [cameraStatus, setCameraStatus] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const [showTips, setShowTips] = useState(false);
  const [flashEnabled, setFlashEnabled] = useState(false);
  const [captureFlash, setCaptureFlash] = useState(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  const cam = useCameraControls(webcamRef, facingMode);

  useEffect(() => {
    const nextFacing =
      mode === "meal" || mode === "label"
        ? SCANNER_CONFIGS[mode].defaultFacing
        : defaultFacingFor(mode as Parameters<typeof defaultFacingFor>[0]);
    setFacingMode(nextFacing);
    setCameraStatus("loading");
    setWebcamKey((k) => k + 1);
  }, [mode]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (initialSource === "gallery" && !didTriggerGalleryRef.current) {
      didTriggerGalleryRef.current = true;
      const t = window.setTimeout(() => {
        galleryInputRef.current?.click();
      }, 150);
      return () => window.clearTimeout(t);
    }
  }, [initialSource]);

  const showToastMessage = useCallback((msg: string, duration = 1400) => {
    setStatusToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setStatusToast(null);
    }, duration);
  }, []);

  const handleFlipCamera = () => {
    const next: "user" | "environment" =
      facingMode === "user" ? "environment" : "user";
    setFacingMode(next);
    setCameraStatus("loading");
    setWebcamKey((k) => k + 1);
    showToastMessage(
      next === "user" ? "Front camera active" : "Rear camera active"
    );
  };

  const handleToggleFlash = async () => {
    const next = !flashEnabled;
    setFlashEnabled(next);
    if (cam.torchSupported) {
      try {
        await cam.setTorch(next);
      } catch {
        // Fallback to screen flash on capture
      }
    }
  };

  const handleCapture = async () => {
    if (isProcessing || cameraStatus !== "ready") return;
    const rawShot = webcamRef.current?.getScreenshot();
    if (!rawShot) {
      showToastMessage("Camera not ready — try Gallery or Upload", 1800);
      return;
    }

    setCaptureFlash(true);
    window.setTimeout(
      () => setCaptureFlash(false),
      flashEnabled && !cam.torchOn ? 240 : 140
    );
    showToastMessage(config.capturingToast, 1800);

    try {
      const processed = cam.applyZoomToShot
        ? await cam.applyZoomToShot(rawShot)
        : rawShot;
      if (cam.torchOn) {
        await cam.setTorch(false).catch(() => {});
        setFlashEnabled(false);
      }
      const file = dataUrlToFile(processed, `${mode}-scan-${Date.now()}.jpg`);
      await onCapture(processed, file);
    } catch {
      const file = dataUrlToFile(rawShot, `${mode}-scan-${Date.now()}.jpg`);
      await onCapture(rawShot, file);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl) return;
      showToastMessage(config.capturingToast, 1800);
      await onCapture(dataUrl, file);
    };
    reader.readAsDataURL(file);
  };

  const activeZoomPill = cam.zoom >= 2.5 ? 3 : cam.zoom >= 1.5 ? 2 : 1;

  const guideScale =
    activeZoomPill === 3
      ? "scale-[1.12]"
      : activeZoomPill === 2
      ? "scale-[1.06]"
      : "scale-100";

  const statusLabel = isProcessing
    ? "Analyzing"
    : cameraStatus === "ready"
    ? "Ready"
    : cameraStatus === "loading"
    ? "Starting"
    : "Unavailable";

  const statusDotColor =
    cameraStatus === "error"
      ? "bg-[#ef4444]"
      : cameraStatus === "loading"
      ? "bg-white/60"
      : theme.accentDot;

  // Longer titles ("Cosmetic Scanner", "Medicine Scanner") need tighter spacing
  // so the center pill doesn't crowd the Tips / Flip controls.
  const isCompactTitle = config.title.length > 13;

  const renderGuide = () => {
    if (config.guideShape === "oval") {
      return (
        <div
          className={`w-64 h-80 rounded-full border-[1.5px] ${theme.ovalBorder} flex items-center justify-center relative transition-transform duration-300 ${guideScale}`}
        >
          <svg
            className={`w-6 h-6 ${theme.crosshair}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            viewBox="0 0 24 24"
          >
            <path d="M12 5v14M5 12h14" strokeLinecap="round" />
          </svg>
        </div>
      );
    }

    if (config.guideShape === "circle") {
      return (
        <div
          className={`w-64 h-64 rounded-full border-[1.5px] ${theme.ovalBorder} flex items-center justify-center relative transition-transform duration-300 ${guideScale}`}
        >
          <svg
            className={`w-6 h-6 ${theme.crosshair}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            viewBox="0 0 24 24"
          >
            <path d="M12 5v14M5 12h14" strokeLinecap="round" />
          </svg>
        </div>
      );
    }

    if (config.guideShape === "plate") {
      return (
        <div
          className={`w-72 h-80 rounded-[2rem] border ${theme.frameBorder} flex items-center justify-center relative transition-transform duration-300 ${guideScale}`}
        >
          <span
            className={`absolute top-0 left-0 w-7 h-7 border-t-2 border-l-2 ${theme.bracketBorder} rounded-tl-[1.5rem]`}
          />
          <span
            className={`absolute top-0 right-0 w-7 h-7 border-t-2 border-r-2 ${theme.bracketBorder} rounded-tr-[1.5rem]`}
          />
          <span
            className={`absolute bottom-0 left-0 w-7 h-7 border-b-2 border-l-2 ${theme.bracketBorder} rounded-bl-[1.5rem]`}
          />
          <span
            className={`absolute bottom-0 right-0 w-7 h-7 border-b-2 border-r-2 ${theme.bracketBorder} rounded-br-[1.5rem]`}
          />
          <div className="w-48 h-48 rounded-full border border-dashed border-[#34d399]/40 flex items-center justify-center">
            <svg
              className={`w-5 h-5 ${theme.crosshair}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              viewBox="0 0 24 24"
            >
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
          </div>
        </div>
      );
    }

    if (config.guideShape === "scan-line") {
      return (
        <div
          className={`w-72 h-96 rounded-[1.5rem] border ${theme.frameBorder} flex items-center justify-center relative transition-transform duration-300 ${guideScale}`}
        >
          <span
            className={`absolute top-0 left-0 w-7 h-7 border-t-2 border-l-2 ${theme.bracketBorder} rounded-tl-[1.25rem]`}
          />
          <span
            className={`absolute top-0 right-0 w-7 h-7 border-t-2 border-r-2 ${theme.bracketBorder} rounded-tr-[1.25rem]`}
          />
          <span
            className={`absolute bottom-0 left-0 w-7 h-7 border-b-2 border-l-2 ${theme.bracketBorder} rounded-bl-[1.25rem]`}
          />
          <span
            className={`absolute bottom-0 right-0 w-7 h-7 border-b-2 border-r-2 ${theme.bracketBorder} rounded-br-[1.25rem]`}
          />
          <div
            className={`w-56 h-[1.5px] bg-gradient-to-r from-transparent ${
              theme.scanLine || "via-[#2dd4bf]/80"
            } to-transparent`}
          />
        </div>
      );
    }

    const heightClass =
      config.guideShape === "tall-brackets"
        ? "h-96"
        : config.guideShape === "square"
        ? "h-72"
        : "h-56";

    return (
      <div
        className={`w-72 ${heightClass} rounded-[2rem] border ${theme.frameBorder} flex items-center justify-center relative transition-transform duration-300 ${guideScale}`}
      >
        <span
          className={`absolute top-0 left-0 w-7 h-7 border-t-2 border-l-2 ${theme.bracketBorder} rounded-tl-[1.5rem]`}
        />
        <span
          className={`absolute top-0 right-0 w-7 h-7 border-t-2 border-r-2 ${theme.bracketBorder} rounded-tr-[1.5rem]`}
        />
        <span
          className={`absolute bottom-0 left-0 w-7 h-7 border-b-2 border-l-2 ${theme.bracketBorder} rounded-bl-[1.5rem]`}
        />
        <span
          className={`absolute bottom-0 right-0 w-7 h-7 border-b-2 border-r-2 ${theme.bracketBorder} rounded-br-[1.5rem]`}
        />
        <svg
          className={`w-6 h-6 ${theme.crosshair}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          viewBox="0 0 24 24"
        >
          <path d="M12 5v14M5 12h14" strokeLinecap="round" />
        </svg>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#09110e] font-sans text-white antialiased select-none overflow-hidden">
      {/* Live Camera Feed */}
      <Webcam
        key={`${facingMode}-${webcamKey}`}
        ref={webcamRef}
        audio={false}
        mirrored={false}
        screenshotFormat="image/jpeg"
        videoConstraints={{
          facingMode,
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        }}
        style={cam.videoStyle}
        onUserMedia={() => {
          retryCountRef.current = 0;
          setCameraStatus("ready");
          window.setTimeout(() => cam.detect(), 80);
        }}
        onUserMediaError={() => {
          if (retryCountRef.current < 2) {
            retryCountRef.current += 1;
            window.setTimeout(
              () => setWebcamKey((k) => k + 1),
              400 * retryCountRef.current
            );
          } else {
            setCameraStatus("error");
          }
        }}
        className="absolute inset-0 w-full h-full object-cover"
      />

      {/* Subtle Vignette for HUD Contrast */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#09110e]/70 via-transparent to-[#09110e]/85" />

      {/* Capture Flash Overlay */}
      {captureFlash && (
        <div className="pointer-events-none fixed inset-0 z-50 bg-white/75" />
      )}

      {/* Hidden File Inputs */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileInput}
      />
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        capture={facingMode === "user" ? "user" : "environment"}
        className="hidden"
        onChange={handleFileInput}
      />

      {/* Studio HUD Container */}
      <div className="relative z-10 h-full w-full max-w-md mx-auto flex flex-col justify-between px-4 pt-[env(safe-area-inset-top,12px)] pb-[env(safe-area-inset-bottom,16px)]">
        {/* Top Studio Bar */}
        <header className="pt-3 pb-2 flex items-center justify-between gap-2 z-20">
          <button
            type="button"
            onClick={onBack}
            aria-label="Close scanner"
            className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-xl flex items-center justify-center text-white hover:bg-white/20 active:scale-95 transition-all flex-shrink-0"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                d="M18 6L6 18M6 6l12 12"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          <div
            className={`${
              isCompactTitle ? "px-3 gap-1.5" : "px-3.5 gap-2"
            } py-2 rounded-full bg-white/10 backdrop-blur-xl flex items-center min-w-0`}
          >
            <span
              className={`w-2 h-2 rounded-full flex-shrink-0 ${statusDotColor}`}
            />
            <span
              className={`${
                isCompactTitle ? "text-[12px]" : "text-[13px]"
              } font-semibold tracking-tight text-white whitespace-nowrap`}
            >
              {config.title}
            </span>
            <span
              className={`text-[10px] font-medium whitespace-nowrap ${theme.readyText}`}
            >
              {statusLabel}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              aria-expanded={showTips}
              onClick={() => setShowTips((prev) => !prev)}
              className={`px-3 h-10 rounded-full backdrop-blur-xl text-[12px] font-medium text-white/90 hover:bg-white/20 active:scale-95 transition-all ${
                showTips ? "bg-white/25" : "bg-white/10"
              }`}
            >
              Tips
            </button>

            <button
              type="button"
              onClick={handleFlipCamera}
              aria-label="Switch camera"
              className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-xl flex items-center justify-center text-white hover:bg-white/20 active:scale-95 transition-all"
            >
              <svg
                className={`w-4 h-4 transition-transform duration-300 ${
                  facingMode === "user" ? "rotate-180" : ""
                }`}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                viewBox="0 0 24 24"
              >
                <path
                  d="M20 7h-3.5l-1.5-2h-6L7.5 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z"
                  strokeLinejoin="round"
                />
                <path
                  d="M9.5 13.5a2.5 2.5 0 0 1 4.4-1.6M14.5 13.5a2.5 2.5 0 0 1-4.4 1.6"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        </header>

        {/* Viewfinder Area */}
        <main
          {...cam.pinchHandlers}
          className="flex-1 flex flex-col items-center justify-center relative py-4 z-10"
        >
          {statusToast && (
            <div className="absolute top-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-[11px] font-medium text-white">
              {statusToast}
            </div>
          )}

          {cameraStatus === "error" ? (
            <div className="px-5 py-4 rounded-3xl bg-white/10 backdrop-blur-xl text-center max-w-[260px] flex flex-col items-center gap-2.5">
              <p className="text-[13px] font-medium text-white">
                Camera access unavailable
              </p>
              <p className="text-[11px] text-white/75 leading-relaxed">
                Allow camera permission or use Gallery / Upload below.
              </p>
              <button
                type="button"
                onClick={() => {
                  retryCountRef.current = 0;
                  setCameraStatus("loading");
                  setWebcamKey((k) => k + 1);
                }}
                className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold active:scale-95 transition-transform ${theme.retryBtn}`}
              >
                Retry Camera
              </button>
            </div>
          ) : (
            renderGuide()
          )}

          {showTips && (
            <div className="mt-5 w-full">
              <div className="flex items-center justify-center flex-wrap gap-1.5">
                {config.tips.map((tip) => (
                  <span
                    key={tip}
                    className="px-2.5 py-1 rounded-full bg-white/10 backdrop-blur-md text-[11px] font-medium text-white/90"
                  >
                    {tip}
                  </span>
                ))}
              </div>
            </div>
          )}
        </main>

        {/* Bottom Camera Controls */}
        <footer className="pb-5 flex flex-col gap-3.5 z-20">
          <div className="rounded-[2rem] bg-white/[0.08] backdrop-blur-xl px-5 py-3.5 grid grid-cols-3 items-center">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => galleryInputRef.current?.click()}
              className="justify-self-start px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95 disabled:opacity-50 transition-all flex items-center gap-2 text-white"
            >
              <svg
                className="w-4 h-4 flex-shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                viewBox="0 0 24 24"
              >
                <rect x="3" y="4" width="18" height="16" rx="2.5" />
                <circle cx="8.5" cy="9.5" r="1.5" />
                <path
                  d="M21 15l-4.5-4.5L7 20"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="text-[12px] font-medium">Gallery</span>
            </button>

            <button
              type="button"
              disabled={isProcessing || cameraStatus !== "ready"}
              onClick={handleCapture}
              aria-label={config.shutterAriaLabel}
              className="justify-self-center w-[66px] h-[66px] rounded-full bg-white p-1 flex items-center justify-center active:scale-95 disabled:opacity-50 transition-transform shadow-lg"
            >
              <span
                className={`w-full h-full rounded-full border-[2.5px] ${theme.shutterRing} flex items-center justify-center ${theme.shutterIcon}`}
              >
                <svg
                  className="w-6 h-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  viewBox="0 0 24 24"
                >
                  <path
                    d="M4 8h3l1.5-2h7L17 8h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z"
                    strokeLinejoin="round"
                  />
                  <circle cx="12" cy="13.5" r="3" />
                </svg>
              </span>
            </button>

            <button
              type="button"
              disabled={isProcessing}
              onClick={() => uploadInputRef.current?.click()}
              className="justify-self-end px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95 disabled:opacity-50 transition-all flex items-center gap-2 text-white"
            >
              <svg
                className="w-4 h-4 flex-shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                viewBox="0 0 24 24"
              >
                <path
                  d="M12 15V4m0 0l-4 4m4-4l4 4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"
                  strokeLinecap="round"
                />
              </svg>
              <span className="text-[12px] font-medium">Upload</span>
            </button>
          </div>

          <div className="flex items-center justify-center gap-2.5">
            <div
              className="p-1 rounded-full bg-white/10 backdrop-blur-xl flex items-center gap-1"
              role="group"
              aria-label="Camera zoom"
            >
              {ZOOM_LEVELS.map((z) => {
                const active = activeZoomPill === z;
                return (
                  <button
                    key={z}
                    type="button"
                    onClick={() => cam.setZoom(z)}
                    className={`px-3 py-1 rounded-full text-[11px] transition-colors ${
                      active
                        ? theme.zoomActive
                        : "text-white/80 hover:text-white font-medium"
                    }`}
                  >
                    {z}x
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-pressed={flashEnabled}
              onClick={handleToggleFlash}
              className={`px-3 py-1.5 rounded-full backdrop-blur-xl flex items-center gap-1.5 text-[11px] font-medium text-white/85 hover:bg-white/20 transition-colors ${
                flashEnabled ? "bg-white/25" : "bg-white/10"
              }`}
            >
              <svg
                className="w-3.5 h-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                viewBox="0 0 24 24"
              >
                <path
                  d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>{flashEnabled ? "Flash On" : "Flash Off"}</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}