import React, { useRef } from 'react';
import { motion } from 'framer-motion';
import { MediKnoLogo } from '@/components/mobile/MediknoLogo';
import { PremiumScoreGauge } from '@/components/reports/shared/PremiumScoreGauge';
import { Button } from '@/components/ui/button';
import { Printer, Calendar, User, Dna, Target, CheckCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { getScoringTextColor, getScoringBgColor } from '@/components/ui/scoring-colors';
import { safePrint } from '@/lib/print-utils';

interface PatientScopeDocumentProps {
  patientName: string;
  patientAge?: number;
  patientGender?: string;
  biologicalAge?: number;
  overallScore?: number;
  treatments?: { name: string; sessions?: number; timeline?: string }[];
  findings?: { label: string; score: number }[];
  packages?: { name: string; sessions: number; price?: string }[];
  doctorName?: string;
  clinicName?: string;
}

export const PatientScopeDocument: React.FC<PatientScopeDocumentProps> = ({
  patientName,
  patientAge,
  patientGender,
  biologicalAge,
  overallScore,
  treatments = [],
  findings = [],
  packages = [],
  doctorName,
  clinicName,
}) => {
  const printRef = useRef<HTMLDivElement>(null);

  const handlePrint = () => {
    safePrint({ documentTitle: `Treatment Scope - ${patientName}` });
  };

  return (
    <div className="space-y-4">
      {/* Action bar */}
      <div className="flex items-center justify-end gap-2 print:hidden">
        <Button variant="outline" size="sm" onClick={handlePrint}>
          <Printer className="w-4 h-4 mr-1.5" />
          Print
        </Button>
      </div>

      <div ref={printRef} className="premium-card p-0">
        {/* Header */}
        <div className="relative overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-primary via-primary/70 to-scoring-excellent" />
          <div className="gradient-mesh-bg px-8 py-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="p-2.5 rounded-xl bg-card/80 border border-border/50">
                  <MediKnoLogo size="sm" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-foreground">Treatment Scope</h1>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Personalized Care Plan · {format(new Date(), 'MMMM d, yyyy')}
                  </p>
                </div>
              </div>
              {clinicName && (
                <div className="text-right text-xs text-muted-foreground">
                  <p className="font-semibold text-foreground">{clinicName}</p>
                  {doctorName && <p>Dr. {doctorName}</p>}
                </div>
              )}
            </div>
          </div>
          <div className="premium-divider" />
        </div>

        {/* Patient Info */}
        <div className="px-8 py-5 border-b border-border/40">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2 text-sm">
              <User className="w-4 h-4 text-primary" />
              <span className="font-semibold text-foreground">{patientName}</span>
            </div>
            {patientAge && (
              <span className="text-sm text-muted-foreground">{patientAge} yrs</span>
            )}
            {patientGender && (
              <span className="text-sm text-muted-foreground capitalize">{patientGender}</span>
            )}
          </div>
        </div>

        {/* Score + Bio Age row */}
        <div className="px-8 py-6 grid md:grid-cols-2 gap-6 border-b border-border/40">
          {overallScore !== undefined && (
            <div className="flex items-center gap-6">
              <PremiumScoreGauge score={overallScore} size={120} label="Skin Health" />
              <div className="space-y-2">
                <p className="text-sm font-semibold text-foreground">Overall Assessment</p>
                <p className="text-xs text-muted-foreground">
                  Based on comprehensive AI analysis of facial skin parameters
                </p>
              </div>
            </div>
          )}
          {biologicalAge !== undefined && patientAge && (
            <div className="flex items-center gap-4 p-4 rounded-xl bg-muted/30">
              <Dna className="w-8 h-8 text-primary flex-shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground mb-1">Biological Skin Age</p>
                <div className="flex items-baseline gap-3">
                  <span className="text-3xl font-black text-foreground">{biologicalAge}</span>
                  <span className="text-sm text-muted-foreground">vs {patientAge} actual</span>
                </div>
                <p className={cn('text-xs font-semibold mt-1',
                  biologicalAge < patientAge ? 'text-scoring-excellent' : 'text-scoring-poor'
                )}>
                  {biologicalAge < patientAge
                    ? `${patientAge - biologicalAge} years younger`
                    : biologicalAge > patientAge
                      ? `${biologicalAge - patientAge} years older`
                      : 'Matches actual age'
                  }
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Key Findings */}
        {findings.length > 0 && (
          <div className="px-8 py-5 border-b border-border/40">
            <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
              <Target className="w-4 h-4 text-primary" />
              Key Findings
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {findings.map((f, i) => (
                <div
                  key={i}
                  className={cn(
                    'flex items-center justify-between px-3 py-2 rounded-lg border',
                    getScoringBgColor(f.score) + '/10',
                    'border-border/40'
                  )}
                >
                  <span className="text-xs font-medium text-foreground">{f.label}</span>
                  <span className={cn('text-sm font-bold tabular-nums', getScoringTextColor(f.score))}>
                    {f.score}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recommended Treatments */}
        {treatments.length > 0 && (
          <div className="px-8 py-5 border-b border-border/40">
            <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-scoring-excellent" />
              Recommended Treatment Plan
            </h3>
            <div className="space-y-2">
              {treatments.map((t, i) => (
                <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
                  <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center flex-shrink-0">
                    {i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <span className="text-sm font-semibold text-foreground">{t.name}</span>
                    {t.sessions && (
                      <span className="text-xs text-muted-foreground ml-2">
                        · {t.sessions} sessions
                      </span>
                    )}
                  </div>
                  {t.timeline && (
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {t.timeline}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Packages */}
        {packages.length > 0 && (
          <div className="px-8 py-5 border-b border-border/40">
            <h3 className="text-sm font-bold text-foreground mb-3">Recommended Packages</h3>
            <div className="grid md:grid-cols-2 gap-3">
              {packages.map((pkg, i) => (
                <div key={i} className="p-4 rounded-xl border border-primary/20 bg-primary/5">
                  <p className="text-sm font-bold text-foreground">{pkg.name}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {pkg.sessions} sessions
                    {pkg.price && ` · ${pkg.price}`}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-8 py-4 bg-muted/20">
          <div className="premium-divider mb-3" />
          <div className="flex items-center justify-between">
            <p className="text-[10px] text-muted-foreground">
              This treatment scope is a recommendation based on AI-assisted analysis. Actual results may vary.
            </p>
            <p className="text-[10px] font-medium text-muted-foreground/60 tracking-wide">
              Powered by MediKno AI
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
