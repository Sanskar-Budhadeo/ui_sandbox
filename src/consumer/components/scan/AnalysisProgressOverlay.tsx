import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, Loader2, AlertTriangle, RotateCcw, Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STAGES = ["Uploading", "Reading image", "AI analysis", "Preparing report"];

interface Props {
  open: boolean;
  title?: string;
  error?: string | null;
  onRetry?: () => void;
  onRetake?: () => void;
}

/** Full-screen blocking overlay shown while an AI scan is processing. Locks nav + actions. */
export default function AnalysisProgressOverlay({ open, title = "Analyzing image…", error, onRetry, onRetake }: Props) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!open || error) return;
    setElapsed(0);
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [open, error]);

  useEffect(() => {
    if (!open) return;
    document.body.dataset.analysisLock = "1";
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { delete document.body.dataset.analysisLock; document.body.style.overflow = prev; };
  }, [open]);

  if (!open) return null;
  const stageIdx = Math.min(STAGES.length - 1, elapsed < 2 ? 0 : elapsed < 5 ? 1 : elapsed < 20 ? 2 : 3);

  return createPortal(
    <div role="alertdialog" aria-modal="true" aria-live="polite"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-background/85 backdrop-blur-md p-6">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-2xl space-y-5">
        {error ? (
          <>
            <div className="flex flex-col items-center text-center gap-2">
              <AlertTriangle className="h-10 w-10 text-destructive" />
              <h2 className="text-base font-semibold text-foreground">Analysis failed</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">{error}</p>
            </div>
            <div className="flex gap-2">
              {onRetake && <Button variant="outline" className="flex-1 h-11" onClick={onRetake}><Camera className="h-4 w-4 mr-1" />Retake</Button>}
              {onRetry && <Button className="flex-1 h-11" onClick={onRetry}><RotateCcw className="h-4 w-4 mr-1" />Retry</Button>}
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-col items-center text-center gap-2">
              <Loader2 className="h-10 w-10 animate-spin text-primary" />
              <h2 className="text-base font-semibold text-foreground">{title}</h2>
              <p className="text-sm text-muted-foreground">{elapsed}s elapsed · please keep the app open</p>
            </div>
            <ol className="space-y-2">
              {STAGES.map((s, i) => (
                <li key={s} className={cn("flex items-center gap-2 text-sm",
                  i < stageIdx ? "text-foreground" : i === stageIdx ? "text-primary font-medium" : "text-muted-foreground")}>
                  {i < stageIdx ? <CheckCircle2 className="h-4 w-4 text-primary" />
                    : i === stageIdx ? <Loader2 className="h-4 w-4 animate-spin" />
                    : <span className="h-4 w-4 rounded-full border border-border" />}
                  {s}
                </li>
              ))}
            </ol>
            {elapsed > 60 && (
              <p className="text-xs text-center text-muted-foreground">Taking longer than usual — still working…</p>
            )}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
