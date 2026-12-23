import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Camera, Image as ImageIcon, Loader2, X, ChevronDown, Lightbulb,
  AlertTriangle, CheckCircle2, Check, Plus, Minus, Sparkles, Utensils, ScanLine,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { DietTabBar } from "@/consumer/components/diet/DietTabBar";
import { cn } from "@/lib/utils";
import Webcam from "react-webcam";
import { useCameraControls, ZoomPills } from "@/hooks/useCameraZoom";
import { Zap, ZapOff } from "lucide-react";
import AnalysisProgressOverlay from "@/consumer/components/scan/AnalysisProgressOverlay";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { MobileCameraScannerRedesign } from "@/consumer/components/scan/MobileCameraScannerRedesign";


type Mode = "meal" | "label";

interface ScannedItem {
  name: string; quantity: number; unit: string;
  kcal: number; protein_g: number; carbs_g: number; fat_g: number;
  fiber_g: number; sugar_g: number; sodium_mg: number;
}
interface MealResultData {
  meal_name: string; cuisine?: string; items: ScannedItem[]; optimal_verdict?: string;
}
interface NutrientRow { name: string; value: string; dv_percent?: number; emoji?: string; }
interface Remedy { title: string; reason: string; recommendations: { food: string; portion: string; why: string }[]; }
interface LabelResultData {
  brand?: string; product: string; serving_size?: string; health_score?: number;
  per_serving: any;
  excessive: NutrientRow[]; limited: NutrientRow[]; optimal: NutrientRow[];
  remedies: Remedy[];
}

const MODE_META: Record<Mode, { title: string; subtitle: string; cta: string; tips: string[]; icon: typeof Utensils; accent: string; }> = {
  meal: {
    title: "Scan Meal",
    subtitle: "Snap your plate to log nutrition instantly",
    cta: "Analyze Meal",
    tips: ["Top-down angle", "Full plate in frame", "Good lighting"],
    icon: Utensils,
    accent: "from-category-skin to-category-hair",
  },
  label: {
    title: "Scan Label",
    subtitle: "Snap a nutrition label to decode it",
    cta: "Analyze Label",
    tips: ["Flat label", "Sharp focus on numbers", "Good lighting"],
    icon: ScanLine,
    accent: "from-category-cosmetic to-category-medicine",
  },
};

const ScanDiet = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const webcamRef = useRef<Webcam>(null);
  const { isMobile } = useMobileDetection();

  // File handed off from MobileScanRedesign's gallery sheet (via location.state).
  const handledPreselectedRef = useRef(false);
  const preselectedFile = (location.state as { preselectedFile?: File } | null)
    ?.preselectedFile;

  const initialMode = (params.get("mode") === "label" ? "label" : "meal") as Mode;
  const [mode, setMode] = useState<Mode>(initialMode);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [mealResult, setMealResult] = useState<MealResultData | null>(null);
  const [labelResult, setLabelResult] = useState<LabelResultData | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("environment");
  const cam = useCameraControls(webcamRef, facingMode);
  const [savedMealId, setSavedMealId] = useState<string | null>(null);

  const hasResult = (mode === "meal" && !!mealResult) || (mode === "label" && !!labelResult);

  // Bare /diet/scan (no mode) → redirect to the redesigned /scan hub.
  // Preserves deep links like /diet/scan?mode=meal and /diet/scan?mode=label.
  useEffect(() => {
    if (!params.get("mode")) {
      navigate("/scan", { replace: true });
    }
  }, [params, navigate]);

  useEffect(() => {
    const m = params.get("mode");
    if (m === "label" || m === "meal") setMode(m);
  }, [params]);

  useEffect(() => {
    if (!cameraActive) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [cameraActive]);

  const handleModeChange = (next: Mode) => {
    if (next === mode) return;
    if (hasResult || imageDataUrl) {
      if (!window.confirm("Switching will clear the current scan. Continue?")) return;
    }
    setMode(next);
    setImageDataUrl(null);
    setImageFile(null);
    setMealResult(null);
    setLabelResult(null);
    setOpen({});
    setSavedMealId(null);
    const p = new URLSearchParams(params);
    p.set("mode", next);
    setParams(p, { replace: true });
  };

  const handleFile = (file: File) => {
    setImageFile(file);
    const r = new FileReader();
    r.onload = () => setImageDataUrl(r.result as string);
    r.readAsDataURL(file);
  };

  // Ingest the file handed off from MobileScanRedesign's gallery sheet.
  // Runs once per mount — the ref guards against re-runs when handleFile
  // identity changes every render.
  useEffect(() => {
    if (preselectedFile && !handledPreselectedRef.current) {
      handledPreselectedRef.current = true;
      handleFile(preselectedFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectedFile]);

  const dataUrlToFile = (dataUrl: string, fileName: string) => {
    const [header, data] = dataUrl.split(",");
    const mime = header.match(/:(.*?);/)?.[1] || "image/jpeg";
    const binary = atob(data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new File([bytes], fileName, { type: mime });
  };

  const captureFromScanner = async () => {
    const shot = await cam.applyZoomToShot(webcamRef.current?.getScreenshot({ width: 1280, height: 1280 }) ?? null);
    if (cam.torchOn) void cam.setTorch(false);
    if (!shot) {
      toast({ title: "Camera not ready", description: "Please hold steady and try again.", variant: "destructive" });
      return;
    }
    setImageDataUrl(shot);
    setImageFile(dataUrlToFile(shot, `${mode}-scan-${Date.now()}.jpg`));
    setCameraActive(false);
    setCameraReady(false);
  };

  const analyzeMeal = async () => {
    if (!imageDataUrl) return;
    setAnalyzing(true);
    try {
      const base64 = imageDataUrl.split(",")[1];
      const { data, error } = await supabase.functions.invoke("diet-scan-thali", { body: { image_base64: base64 } });
      if (error) throw error;
      if (!data || data.error) throw new Error(data?.error || "Failed");
      setMealResult(data as MealResultData);
      // Auto-save to history with image + name so user always has a record
      if (user?.id) {
        try {
          let photoUrl: string | null = null;
          if (imageFile) {
            const path = `${user.id}/meals/${Date.now()}.jpg`;
            const up = await supabase.storage.from("diet-photos").upload(path, imageFile, { contentType: imageFile.type });
            if (!up.error) {
              const { data: signed } = await supabase.storage.from("diet-photos").createSignedUrl(path, 60 * 60 * 24 * 365);
              photoUrl = signed?.signedUrl || null;
            }
          }
          const totals = (data.items || []).reduce(
            (a: any, i: any) => ({
              kcal: a.kcal + (i.kcal || 0),
              protein: a.protein + (i.protein_g || 0),
              carbs: a.carbs + (i.carbs_g || 0),
              fat: a.fat + (i.fat_g || 0),
              fiber: a.fiber + (i.fiber_g || 0),
              sugar: a.sugar + (i.sugar_g || 0),
              sodium: a.sodium + (i.sodium_mg || 0),
            }),
            { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 }
          );
          const { data: meal, error: mErr } = await supabase
            .from("diet_meals")
            .insert({
              user_id: user.id,
              source: "thali_scan",
              name: data.meal_name,
              cuisine: data.cuisine,
              photo_url: photoUrl,
              total_kcal: totals.kcal,
              total_protein_g: totals.protein,
              total_carbs_g: totals.carbs,
              total_fat_g: totals.fat,
              total_fiber_g: totals.fiber,
              total_sugar_g: totals.sugar,
              total_sodium_mg: totals.sodium,
              optimal_verdict: data.optimal_verdict || null,
            })
            .select()
            .single();

          if (mErr) throw mErr;
          setSavedMealId(meal.id);

          const sourceItems = (data.items && data.items.length > 0)
            ? data.items
            : [{
                name: data.meal_name || "Meal",
                quantity: 1,
                unit: "serving",
                kcal: totals.kcal,
                protein_g: totals.protein,
                carbs_g: totals.carbs,
                fat_g: totals.fat,
                fiber_g: totals.fiber,
                sugar_g: totals.sugar,
                sodium_mg: totals.sodium,
              }];

          const items = sourceItems.map((i: any) => ({
            meal_id: meal.id,
            user_id: user.id,
            name: i.name,
            quantity: i.quantity ?? 1,
            unit: i.unit ?? "serving",
            kcal: i.kcal ?? 0,
            protein_g: i.protein_g ?? 0,
            carbs_g: i.carbs_g ?? 0,
            fat_g: i.fat_g ?? 0,
            fiber_g: i.fiber_g ?? 0,
            sugar_g: i.sugar_g ?? 0,
            sodium_mg: i.sodium_mg ?? 0,
          }));
          await supabase.from("diet_meal_items").insert(items);


          qc.invalidateQueries({ queryKey: ["diet-today"] });
        } catch (saveErr) {
          console.error("Auto-save meal failed", saveErr);
        }
      }
    } catch (e: any) {
      setAnalysisError(e?.message || "Something went wrong. Please try again.");
    } finally {
      setAnalyzing(false);
    }
  };

  const analyzeLabel = async () => {
    if (!imageDataUrl) return;
    setAnalyzing(true);
    try {
      const base64 = imageDataUrl.split(",")[1];
      const { data, error } = await supabase.functions.invoke("diet-scan-label", { body: { image_base64: base64 } });
      if (error) throw error;
      if (!data || data.error) throw new Error(data?.error || "Failed");
      setLabelResult(data as LabelResultData);
      if (user?.id) {
        let photoUrl: string | null = null;
        if (imageFile) {
          const path = `${user.id}/labels/${Date.now()}.jpg`;
          const up = await supabase.storage.from("diet-photos").upload(path, imageFile, { contentType: imageFile.type });
          if (!up.error) {
            const { data: signed } = await supabase.storage.from("diet-photos").createSignedUrl(path, 60 * 60 * 24 * 365);
            photoUrl = signed?.signedUrl || null;
          }
        }
        await supabase.from("diet_label_scans").insert({
          user_id: user.id,
          brand: data.brand || null,
          product: data.product,
          serving_size: data.serving_size || null,
          photo_url: photoUrl,
          per_serving: data.per_serving || {},
          excessive: data.excessive || [],
          limited: data.limited || [],
          optimal: data.optimal || [],
          remedies: data.remedies || [],
          health_score: data.health_score || null,
        });
      }
    } catch (e: any) {
      setAnalysisError(e?.message || "Something went wrong. Please try again.");
    } finally {
      setAnalyzing(false);
    }
  };

  const analyze = () => { setAnalysisError(null); return mode === "meal" ? analyzeMeal() : analyzeLabel(); };
  const discardCapture = () => {
    if (window.confirm("Discard this photo?")) { setImageDataUrl(null); setImageFile(null); setAnalysisError(null); }
  };

  const updateQty = (idx: number, delta: number) => {
    if (!mealResult) return;
    const next = { ...mealResult };
    const cur = next.items[idx];
    const oldQ = cur.quantity || 1;
    const newQ = Math.max(0.25, +(oldQ + delta).toFixed(2));
    const ratio = newQ / oldQ;
    next.items[idx] = {
      ...cur,
      quantity: newQ,
      kcal: +(cur.kcal * ratio).toFixed(1),
      protein_g: +(cur.protein_g * ratio).toFixed(1),
      carbs_g: +(cur.carbs_g * ratio).toFixed(1),
      fat_g: +(cur.fat_g * ratio).toFixed(1),
      fiber_g: +((cur.fiber_g || 0) * ratio).toFixed(1),
      sugar_g: +((cur.sugar_g || 0) * ratio).toFixed(1),
      sodium_mg: +((cur.sodium_mg || 0) * ratio).toFixed(0),
    };
    setMealResult(next);
  };
  const removeItem = (idx: number) => {
    if (!mealResult) return;
    setMealResult({ ...mealResult, items: mealResult.items.filter((_, i) => i !== idx) });
  };

  const saveMealToToday = async () => {
    if (!mealResult || !user?.id) return;
    setSaving(true);
    try {
      const totals = mealResult.items.reduce(
        (a, i) => ({
          kcal: a.kcal + i.kcal,
          protein: a.protein + i.protein_g,
          carbs: a.carbs + i.carbs_g,
          fat: a.fat + i.fat_g,
          fiber: a.fiber + (i.fiber_g || 0),
          sugar: a.sugar + (i.sugar_g || 0),
          sodium: a.sodium + (i.sodium_mg || 0),
        }),
        { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 }
      );

      let mealId = savedMealId;
      if (mealId) {
        // Update existing auto-saved meal record
        const { error: mErr } = await supabase
          .from("diet_meals")
          .update({
            name: mealResult.meal_name,
            cuisine: mealResult.cuisine,
            total_kcal: totals.kcal,
            total_protein_g: totals.protein,
            total_carbs_g: totals.carbs,
            total_fat_g: totals.fat,
            total_fiber_g: totals.fiber,
            total_sugar_g: totals.sugar,
            total_sodium_mg: totals.sodium,
            optimal_verdict: mealResult.optimal_verdict || null,
          })
          .eq("id", mealId);
        if (mErr) throw mErr;

        // Delete old items so we can re-insert updated ones
        await supabase.from("diet_meal_items").delete().eq("meal_id", mealId);
      } else {
        // Fallback: Create new meal
        let photoUrl: string | null = null;
        if (imageFile) {
          const path = `${user.id}/meals/${Date.now()}.jpg`;
          const up = await supabase.storage.from("diet-photos").upload(path, imageFile, { contentType: imageFile.type });
          if (!up.error) {
            const { data: signed } = await supabase.storage.from("diet-photos").createSignedUrl(path, 60 * 60 * 24 * 365);
            photoUrl = signed?.signedUrl || null;
          }
        }
        const { data: meal, error: mErr } = await supabase
          .from("diet_meals")
          .insert({
            user_id: user.id,
            source: "thali_scan",
            name: mealResult.meal_name,
            cuisine: mealResult.cuisine,
            photo_url: photoUrl,
            total_kcal: totals.kcal,
            total_protein_g: totals.protein,
            total_carbs_g: totals.carbs,
            total_fat_g: totals.fat,
            total_fiber_g: totals.fiber,
            total_sugar_g: totals.sugar,
            total_sodium_mg: totals.sodium,
            optimal_verdict: mealResult.optimal_verdict || null,
          })
          .select()
          .single();
        if (mErr) throw mErr;
        mealId = meal.id;
      }

      // Insert/re-insert items
      const items = mealResult.items.map((i) => ({
        meal_id: mealId,
        user_id: user.id,
        name: i.name,
        quantity: i.quantity,
        unit: i.unit,
        kcal: i.kcal,
        protein_g: i.protein_g,
        carbs_g: i.carbs_g,
        fat_g: i.fat_g,
        fiber_g: i.fiber_g || 0,
        sugar_g: i.sugar_g || 0,
        sodium_mg: i.sodium_mg || 0,
      }));
      await supabase.from("diet_meal_items").insert(items);

      qc.invalidateQueries({ queryKey: ["diet-today"] });
      toast({ title: "Added to today's intake" });
      navigate("/diet");
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const resetAll = () => {
    setImageDataUrl(null); setImageFile(null); setMealResult(null); setLabelResult(null); setOpen({});
    setSavedMealId(null);
  };

  const meta = MODE_META[mode];
  const ModeIcon = meta.icon;

  const lockScroll = !imageDataUrl && !hasResult;

  // Mobile flow: show the fullscreen redesigned scanner until a photo exists —
  // either captured in-app or handed off from MobileScanRedesign's gallery sheet.
  if (
    isMobile &&
    !imageDataUrl &&
    !preselectedFile &&
    !mealResult &&
    !labelResult
  ) {
    return (
      <MobileCameraScannerRedesign
        mode={mode}
        isProcessing={analyzing}
        onBack={() => navigate("/scan")}
        onCapture={(dataUrl, file) => {
          if (file) {
            handleFile(file);
          } else {
            setImageDataUrl(dataUrl);
          }
        }}
      />
    );
  }

  return (
    <div
      className={cn(
        "bg-background",
        lockScroll ? "h-[100dvh] overflow-hidden overscroll-none touch-none" : "w-full pb-28"
      )}
    >

      {/* Mode switcher */}
      <div className="px-4 pt-4">
        <div className="rounded-2xl bg-muted p-1 grid grid-cols-2 gap-1">
          {(["meal", "label"] as Mode[]).map((m) => {
            const Icon = MODE_META[m].icon;
            const active = mode === m;
            return (
              <button
                key={m}
                onClick={() => handleModeChange(m)}
                className={cn(
                  "flex items-center justify-center gap-1.5 py-2 rounded-xl text-sm font-medium transition-all",
                  active ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
                )}
              >
                <Icon className="h-4 w-4" />
                {m === "meal" ? "Meal" : "Label"}
              </button>
            );
          })}
        </div>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
      />

      {/* In-app scanner state — fullscreen overlay */}
      {cameraActive && !imageDataUrl && (
        <div
          className="fixed inset-0 z-[60] bg-foreground text-background flex flex-col"
          style={{
            paddingTop: "env(safe-area-inset-top)",
            paddingBottom: "env(safe-area-inset-bottom)",
          }}
        >
          <div className="flex items-center justify-between px-4 py-3 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <ModeIcon className="h-4 w-4 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">{meta.title}</div>
                <div className="text-xs text-background/70 truncate">Align inside the frame</div>
              </div>
            </div>
            <button
              onClick={() => { setCameraActive(false); setCameraReady(false); }}
              className="h-9 w-9 rounded-full bg-background/10 flex items-center justify-center"
              aria-label="Close scanner"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="relative flex-1 overflow-hidden bg-black">
            <Webcam
              ref={webcamRef}
              audio={false}
              screenshotFormat="image/jpeg"
              videoConstraints={{ facingMode, width: { ideal: 1280 }, height: { ideal: 1280 } }}
              style={cam.videoStyle}
              onUserMedia={() => { setCameraReady(true); setTimeout(cam.detect, 80); }}
              onUserMediaError={() => {
                setCameraReady(false);
                toast({ title: "Camera unavailable", description: "Please allow camera access or choose Gallery.", variant: "destructive" });
              }}
              className="h-full w-full object-cover"
              mirrored={facingMode === "user"}
              key={facingMode}
            />
            <div className="absolute inset-0" {...cam.pinchHandlers} />
            <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2">
              <ZoomPills zoom={cam.zoom} onChange={cam.setZoom} />
              {cam.torchSupported && (
                <button type="button" onClick={() => cam.setTorch(!cam.torchOn)} aria-label="Toggle flash"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm">
                  {cam.torchOn ? <Zap className="h-4 w-4 fill-current" /> : <ZapOff className="h-4 w-4" />}
                </button>
              )}
            </div>
            <div className="pointer-events-none absolute inset-6 rounded-3xl border-2 border-background/80 shadow-[0_0_0_999px_hsl(var(--foreground)/0.35)]">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-background/90 px-3 py-1 text-[11px] font-medium text-foreground">
                {cameraReady ? "Ready" : "Starting camera…"}
              </div>
            </div>
          </div>

          <div className="px-4 pt-3 pb-4 space-y-3 shrink-0">
            <div className="flex flex-wrap justify-center gap-1.5">
              {meta.tips.map((t) => (
                <span key={t} className="px-2.5 py-1 rounded-full bg-background/10 text-[11px] font-medium text-background/80">
                  {t}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <Button variant="outline" className="h-11 bg-background text-foreground" onClick={() => fileRef.current?.click()}>
                <ImageIcon className="h-4 w-4 mr-2" /> Gallery
              </Button>
              <button
                onClick={captureFromScanner}
                disabled={!cameraReady}
                className="h-16 w-16 rounded-full bg-background text-foreground ring-4 ring-background/30 flex items-center justify-center disabled:opacity-50"
                aria-label="Capture photo"
              >
                <Camera className="h-7 w-7" />
              </button>
              <Button variant="outline" className="h-11 bg-background text-foreground" onClick={() => setFacingMode((m) => m === "environment" ? "user" : "environment")}>
                Switch
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Empty state */}
      {!imageDataUrl && !cameraActive && (
        <div className="mx-4 mt-4">
          <div className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-card via-card to-muted/40 p-6 text-center shadow-sm">
            <div className={cn("mx-auto h-16 w-16 rounded-2xl bg-gradient-to-br flex items-center justify-center mb-4 shadow-lg", meta.accent)}>
              <Camera className="h-7 w-7 text-white" />
            </div>
            <h2 className="text-lg font-semibold text-foreground">{meta.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{meta.subtitle}</p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <Button onClick={() => setCameraActive(true)} className="h-12">
                <Camera className="h-4 w-4 mr-2" /> Take Photo
              </Button>
              <Button variant="outline" onClick={() => fileRef.current?.click()} className="h-12">
                <ImageIcon className="h-4 w-4 mr-2" /> Gallery
              </Button>
            </div>
            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {meta.tips.map((t) => (
                <span key={t} className="px-2.5 py-1 rounded-full bg-muted text-[11px] font-medium text-muted-foreground">
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Preview state */}
      {imageDataUrl && !hasResult && (
        <div className="mx-4 mt-4 space-y-3">
          <div className="rounded-3xl overflow-hidden border border-border shadow-sm ring-1 ring-border/50">
            <img src={imageDataUrl} alt={mode} className="w-full max-h-80 object-cover" />
          </div>
          {!analyzing && (
          <div className="flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-scoring-good" />
            <ModeIcon className="h-3.5 w-3.5" />
            <span>Ready to analyze</span>
          </div>
          )}
          <AnalysisProgressOverlay
            open={analyzing || !!analysisError}
            title={mode === "meal" ? "Analyzing your meal…" : "Reading the label…"}
            error={analyzing ? null : analysisError}
            onRetry={analyze}
            onRetake={() => { setAnalysisError(null); setImageDataUrl(null); setImageFile(null); }}
          />
          {/* Inline action bar — always visible, no fixed positioning */}
          <div className="flex gap-2 pt-1">
            <Button variant="outline" className="h-12" disabled={analyzing} onClick={discardCapture}>
              <X className="h-4 w-4 mr-1" /> Retake
            </Button>
            <Button onClick={analyze} disabled={analyzing} className="flex-1 h-12">
              {analyzing
                ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Analyzing…</>
                : <>{meta.cta}</>}
            </Button>
          </div>
        </div>
      )}

      {/* Result: Meal */}
      {mode === "meal" && mealResult && (
        <MealResult
          result={mealResult}
          imageDataUrl={imageDataUrl}
          onUpdateQty={updateQty}
          onRemove={removeItem}
          onSave={saveMealToToday}
          saving={saving}
        />
      )}

      {/* Result: Label */}
      {mode === "label" && labelResult && (
        <LabelResult
          result={labelResult}
          open={open}
          setOpen={setOpen}
          onReset={resetAll}
        />
      )}

      <DietTabBar />
    </div>
  );
};

/* ---------------- Meal Result ---------------- */
const MealResult = ({
  result, imageDataUrl, onUpdateQty, onRemove, onSave, saving,
}: {
  result: MealResultData;
  imageDataUrl: string | null;
  onUpdateQty: (i: number, d: number) => void;
  onRemove: (i: number) => void;
  onSave: () => void;
  saving: boolean;
}) => {
  const totals = result.items.reduce(
    (a, i) => ({
      kcal: a.kcal + i.kcal,
      p: a.p + i.protein_g,
      c: a.c + i.carbs_g,
      f: a.f + i.fat_g,
      fib: a.fib + (i.fiber_g || 0),
      sug: a.sug + (i.sugar_g || 0),
      sod: a.sod + (i.sodium_mg || 0),
    }),
    { kcal: 0, p: 0, c: 0, f: 0, fib: 0, sug: 0, sod: 0 }
  );
  return (
    <div className="mx-4 mt-4 space-y-4">
      {imageDataUrl && (
        <div className="relative rounded-3xl overflow-hidden border border-border shadow-sm">
          <img src={imageDataUrl} alt="" className="w-full h-44 object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-4">
            <h2 className="text-xl font-bold text-foreground">{result.meal_name}</h2>
            {result.cuisine && <p className="text-xs text-muted-foreground">{result.cuisine}</p>}
          </div>
        </div>
      )}

      {result.optimal_verdict && (
        <div className="rounded-xl bg-scoring-good/10 border border-scoring-good/20 px-3 py-2 text-sm text-scoring-good">
          {result.optimal_verdict}
        </div>
      )}

      <div className="grid grid-cols-4 gap-2">
        <Stat label="kcal" value={Math.round(totals.kcal)} tone="text-foreground" />
        <Stat label="Protein" value={`${totals.p.toFixed(0)}g`} tone="text-category-medicine" />
        <Stat label="Carbs" value={`${totals.c.toFixed(0)}g`} tone="text-category-hair" />
        <Stat label="Fat" value={`${totals.f.toFixed(0)}g`} tone="text-category-cosmetic" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Fiber" value={`${totals.fib.toFixed(0)}g`} tone="text-scoring-good" />
        <Stat label="Sugar" value={`${totals.sug.toFixed(0)}g`} tone="text-scoring-average" />
        <Stat label="Sodium" value={`${Math.round(totals.sod)}mg`} tone="text-scoring-poor" />
      </div>

      <div className="space-y-2">
        {result.items.map((item, idx) => (
          <div key={idx} className="rounded-2xl border border-border bg-card p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-10 w-10 shrink-0 rounded-xl bg-muted flex items-center justify-center text-lg">🍽️</div>
                <div className="min-w-0">
                  <div className="font-semibold text-foreground truncate">{item.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {item.quantity} {item.unit} • {Math.round(item.kcal)} kcal
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <div className="flex items-center bg-muted rounded-lg overflow-hidden">
                  <button onClick={() => onUpdateQty(idx, -0.5)} className="p-1.5 hover:bg-muted-foreground/10">
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="text-[11px] font-medium px-1 min-w-[28px] text-center">{item.quantity}</span>
                  <button onClick={() => onUpdateQty(idx, 0.5)} className="p-1.5 hover:bg-muted-foreground/10">
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
                <button onClick={() => onRemove(idx)} className="p-1.5 text-muted-foreground hover:text-scoring-poor">
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
              <span className="px-2 py-0.5 rounded-full bg-category-medicine-light/50 text-category-medicine">P {item.protein_g.toFixed(0)}g</span>
              <span className="px-2 py-0.5 rounded-full bg-category-hair-light/50 text-category-hair">C {item.carbs_g.toFixed(0)}g</span>
              <span className="px-2 py-0.5 rounded-full bg-category-cosmetic-light/50 text-category-cosmetic">F {item.fat_g.toFixed(0)}g</span>
              <span className="px-2 py-0.5 rounded-full bg-scoring-good/10 text-scoring-good">Fib {(item.fiber_g || 0).toFixed(0)}g</span>
              <span className="px-2 py-0.5 rounded-full bg-scoring-average/10 text-scoring-average">Sug {(item.sugar_g || 0).toFixed(0)}g</span>
              <span className="px-2 py-0.5 rounded-full bg-scoring-poor/10 text-scoring-poor">Na {Math.round(item.sodium_mg || 0)}mg</span>
            </div>
          </div>
        ))}
      </div>

      <div className="fixed bottom-16 inset-x-0 z-40 px-4 pt-3 pb-2 bg-gradient-to-t from-background via-background to-transparent">
        <Button onClick={onSave} disabled={saving} className="w-full h-12" size="lg">
          {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Check className="h-4 w-4 mr-2" />}
          Add to today's intake
        </Button>
      </div>
    </div>
  );
};

const Stat = ({ label, value, tone }: { label: string; value: any; tone: string }) => (
  <div className="rounded-xl border border-border bg-card p-2 text-center">
    <div className={cn("text-base font-bold", tone)}>{value}</div>
    <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
  </div>
);

/* ---------------- Label Result ---------------- */
const LabelResult = ({
  result, open, setOpen, onReset,
}: {
  result: LabelResultData;
  open: Record<string, boolean>;
  setOpen: (v: Record<string, boolean>) => void;
  onReset: () => void;
}) => {
  const score = result.health_score ?? null;
  const scoreTone =
    score == null ? "text-muted-foreground bg-muted" :
    score >= 85 ? "text-scoring-excellent bg-scoring-excellent/10" :
    score >= 70 ? "text-scoring-good bg-scoring-good/10" :
    score >= 50 ? "text-scoring-average bg-scoring-average/10" :
    score >= 30 ? "text-scoring-poor bg-scoring-poor/10" :
    "text-scoring-critical bg-scoring-critical/10";

  return (
    <div className="mx-4 mt-4 space-y-5">
      <div className="rounded-2xl border border-border bg-card p-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          {result.brand && <div className="text-xs text-muted-foreground">{result.brand}</div>}
          <h2 className="text-lg font-bold text-foreground truncate">{result.product}</h2>
          {result.serving_size && <div className="text-xs text-muted-foreground mt-0.5">Per {result.serving_size}</div>}
        </div>
        {score != null && (
          <div className={cn("h-14 w-14 shrink-0 rounded-full flex flex-col items-center justify-center font-bold", scoreTone)}>
            <span className="text-base leading-none">{score}</span>
            <span className="text-[9px] uppercase mt-0.5 opacity-80">score</span>
          </div>
        )}
      </div>

      {result.excessive?.length > 0 && (
        <Section title="Excessive" tone="poor" icon={AlertTriangle}>
          {result.excessive.map((n, i) => (
            <NutrientCard key={i} row={n} tone="poor" open={open[`e${i}`]} toggle={() => setOpen({ ...open, [`e${i}`]: !open[`e${i}`] })} />
          ))}
        </Section>
      )}

      {result.limited?.length > 0 && (
        <Section title="Limited" tone="average" icon={AlertTriangle}>
          {result.limited.map((n, i) => (
            <NutrientCard key={i} row={n} tone="average" open={open[`l${i}`]} toggle={() => setOpen({ ...open, [`l${i}`]: !open[`l${i}`] })} />
          ))}
        </Section>
      )}

      {result.optimal?.length > 0 && (
        <Section title="Optimal" tone="good" icon={CheckCircle2}>
          {result.optimal.map((n, i) => (
            <NutrientCard key={i} row={n} tone="good" open={open[`o${i}`]} toggle={() => setOpen({ ...open, [`o${i}`]: !open[`o${i}`] })} />
          ))}
        </Section>
      )}

      {result.remedies?.length > 0 && (
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-scoring-good/10 text-scoring-good text-xs font-bold mb-2">
            <Lightbulb className="h-3.5 w-3.5" /> REMEDIES
          </div>
          <div className="space-y-3">
            {result.remedies.map((r, i) => (
              <div key={i} className="rounded-2xl border border-border bg-card p-4 border-l-4 border-l-scoring-good">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-scoring-poor" />
                  <h3 className="font-semibold text-foreground">{r.title}</h3>
                </div>
                <p className="text-sm text-muted-foreground mt-2">{r.reason}</p>
                <div className="mt-3">
                  <div className="text-xs font-semibold text-scoring-good mb-2 flex items-center gap-1">
                    RECOMMENDATIONS <CheckCircle2 className="h-3 w-3" />
                  </div>
                  <div className="space-y-2">
                    {r.recommendations?.map((rec, j) => (
                      <div key={j} className="rounded-xl bg-muted/40 p-3">
                        <div className="text-sm font-medium text-foreground">🌿 {rec.food} • {rec.portion}</div>
                        <div className="text-xs text-muted-foreground mt-1">{rec.why}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <Button variant="outline" className="w-full" onClick={onReset}>
        <Plus className="h-4 w-4 mr-2" /> Scan another
      </Button>
    </div>
  );
};

const Section = ({ title, tone, icon: Icon, children }: any) => {
  const cls =
    tone === "poor" ? "bg-scoring-poor/10 text-scoring-poor" :
    tone === "average" ? "bg-scoring-average/10 text-scoring-average" :
    "bg-scoring-good/10 text-scoring-good";
  return (
    <div>
      <div className={cn("inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold mb-2", cls)}>
        <Icon className="h-3.5 w-3.5" /> {title.toUpperCase()}
      </div>
      <div className="rounded-2xl border border-border bg-card divide-y divide-border">{children}</div>
    </div>
  );
};

const NutrientCard = ({ row, tone, open, toggle }: { row: NutrientRow; tone: string; open: boolean; toggle: () => void }) => {
  const dotCls =
    tone === "poor" ? "bg-scoring-poor" :
    tone === "average" ? "bg-scoring-average" :
    "bg-scoring-good";
  const chipCls =
    tone === "poor" ? "bg-scoring-poor/10 text-scoring-poor" :
    tone === "average" ? "bg-scoring-average/10 text-scoring-average" :
    "bg-scoring-good/10 text-scoring-good";
  return (
    <button onClick={toggle} className="w-full p-3 flex items-center justify-between text-left">
      <div className="flex items-center gap-2.5 min-w-0">
        <span className={cn("h-2 w-2 rounded-full shrink-0", dotCls)} />
        <div className="min-w-0">
          <div className="font-semibold text-foreground truncate">{row.emoji || ""} {row.name}</div>
          <div className="text-xs text-muted-foreground">{row.value}</div>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {row.dv_percent != null && (
          <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full", chipCls)}>{row.dv_percent}% DV</span>
        )}
        <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </div>
    </button>
  );
};

export default ScanDiet;