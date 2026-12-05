import React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { AlertTriangle, CheckCircle2, RefreshCw, ShieldAlert, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CancerScreeningResult {
  diagnosis: string;
  confidence: number;
  risk_level: "low" | "moderate" | "high" | "urgent";
  biopsy_recommended: boolean;
  biopsy_rationale: string;
  rationale: string;
  abcde_findings?: Record<string, { present?: boolean; note?: string }>;
  seven_point_checklist?: { score?: number; features?: Record<string, boolean | string> };
  differential_diagnoses?: { name: string; confidence: number }[];
  red_flags?: string[];
  recommended_next_steps?: string[];
  image_quality?: string;
}

interface Props {
  result: CancerScreeningResult;
  imageUrl: string;
  consumerView?: boolean;
  onDone?: () => void;
  onRetake?: () => void;
}

const RISK_COLOR: Record<string, string> = {
  low: "bg-scoring-excellent text-white",
  moderate: "bg-scoring-average text-white",
  high: "bg-scoring-poor text-white",
  urgent: "bg-scoring-critical text-white",
};

export const CancerScreeningReport: React.FC<Props> = ({
  result,
  imageUrl,
  consumerView,
  onDone,
  onRetake,
}) => {
  const biopsy = result.biopsy_recommended;

  return (
    <div className="max-w-3xl mx-auto p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Screening Result</h2>
        <Badge className={cn("uppercase", RISK_COLOR[result.risk_level] ?? "bg-muted")}>
          {result.risk_level} risk
        </Badge>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <img src={imageUrl} alt="lesion" className="w-full rounded-lg border" />
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Primary impression</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <p className="text-lg font-semibold">{result.diagnosis}</p>
              <p className="text-xs text-muted-foreground mt-1">
                Confidence: {Math.round(result.confidence)}%
              </p>
              <Progress value={Math.round(result.confidence)} className="mt-1" />
            </div>
            {result.image_quality && (
              <p className="text-xs text-muted-foreground">Image quality: {result.image_quality}</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Biopsy verdict banner */}
      <Card
        className={cn(
          "border-2",
          biopsy ? "border-scoring-critical bg-scoring-critical/5" : "border-scoring-excellent bg-scoring-excellent/5",
        )}
      >
        <CardContent className="p-4 flex gap-3">
          {biopsy ? (
            <ShieldAlert className="w-8 h-8 text-scoring-critical shrink-0" />
          ) : (
            <ShieldCheck className="w-8 h-8 text-scoring-excellent shrink-0" />
          )}
          <div>
            <p className="font-semibold">
              {biopsy ? "Biopsy Recommended" : "Biopsy Not Required at this time"}
            </p>
            <p className="text-sm text-muted-foreground mt-1">{result.biopsy_rationale}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Why — clinical rationale</CardTitle></CardHeader>
        <CardContent><p className="text-sm">{result.rationale}</p></CardContent>
      </Card>

      {!consumerView && result.abcde_findings && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">ABCDE assessment</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
            {Object.entries(result.abcde_findings).map(([k, v]) => (
              <div key={k} className="flex items-start gap-2">
                {v?.present ? (
                  <AlertTriangle className="w-4 h-4 text-scoring-poor mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-scoring-excellent mt-0.5" />
                )}
                <div>
                  <p className="font-medium capitalize">{k}</p>
                  {v?.note && <p className="text-muted-foreground text-xs">{v.note}</p>}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {!consumerView && result.differential_diagnoses?.length ? (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Differential diagnoses</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {result.differential_diagnoses.map((d, i) => (
              <div key={i} className="flex items-center justify-between text-sm">
                <span>{d.name}</span>
                <Badge variant="outline">{Math.round(d.confidence)}%</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {result.red_flags?.length ? (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base text-scoring-poor">Red flags</CardTitle></CardHeader>
          <CardContent>
            <ul className="list-disc pl-5 text-sm space-y-1">
              {result.red_flags.map((r, i) => <li key={i}>{r}</li>)}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {result.recommended_next_steps?.length ? (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Recommended next steps</CardTitle></CardHeader>
          <CardContent>
            <ul className="list-disc pl-5 text-sm space-y-1">
              {result.recommended_next_steps.map((r, i) => <li key={i}>{r}</li>)}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      <div className="flex gap-2 pt-2">
        {onRetake && (
          <Button variant="outline" onClick={onRetake} className="gap-2">
            <RefreshCw className="w-4 h-4" /> Scan again
          </Button>
        )}
        {onDone && <Button onClick={onDone} className="flex-1">Done</Button>}
      </div>

      <p className="text-xs text-muted-foreground text-center pt-2">
        AI screening tool. Not a substitute for clinical examination by a qualified dermatologist.
      </p>
    </div>
  );
};

export default CancerScreeningReport;
