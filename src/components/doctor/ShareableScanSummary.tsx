import React, { useRef } from 'react';
import { motion } from 'framer-motion';
import { PremiumScoreGauge } from '@/components/reports/shared/PremiumScoreGauge';
import { MediKnoLogo } from '@/components/mobile/MediknoLogo';
import { Button } from '@/components/ui/button';
import { Printer, Share2, CalendarClock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getScoringTextColor, getScoringBgColor } from '@/components/ui/scoring-colors';
import { safePrint } from '@/lib/print-utils';

interface ShareableScanSummaryProps {
  patientName: string;
  overallScore: number;
  scanDate?: string;
  findings?: { label: string; score: number }[];
  recommendations?: string[];
  nextScanWeeks?: number;
}

export const ShareableScanSummary: React.FC<ShareableScanSummaryProps> = ({
  patientName,
  overallScore,
  scanDate,
  findings = [],
  recommendations = [],
  nextScanWeeks = 4,
}) => {
  const printRef = useRef<HTMLDivElement>(null);

  const handlePrint = () => {
    safePrint({ documentTitle: `Scan Summary - ${patientName}` });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end gap-2 print:hidden">
        <Button variant="outline" size="sm" onClick={handlePrint}>
          <Printer className="w-4 h-4 mr-1.5" />
          Print
        </Button>
      </div>

      <div ref={printRef} className="premium-card p-0 max-w-lg mx-auto">
        {/* Top gradient */}
        <div className="h-1.5 bg-gradient-to-r from-primary via-primary/70 to-scoring-excellent" />

        {/* Header */}
        <div className="px-6 pt-5 pb-4 text-center border-b border-border/40">
          <div className="flex justify-center mb-3">
            <div className="p-2 rounded-xl bg-primary/8 border border-primary/15">
              <MediKnoLogo size="sm" />
            </div>
          </div>
          <h2 className="text-lg font-bold text-foreground">AI Skin Analysis Summary</h2>
          <p className="text-xs text-muted-foreground mt-1">
            {patientName} · {scanDate || new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>

        {/* Score gauge */}
        <div className="py-6 flex justify-center">
          <PremiumScoreGauge score={overallScore} size={160} label="Overall Skin Health" />
        </div>

        {/* Findings */}
        {findings.length > 0 && (
          <div className="px-6 pb-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
              Key Findings
            </h3>
            <div className="flex flex-wrap gap-2">
              {findings.slice(0, 6).map((f, i) => (
                <motion.span
                  key={i}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.5 + i * 0.08 }}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border',
                    getScoringBgColor(f.score) + '/10',
                    getScoringTextColor(f.score),
                    'border-current/20'
                  )}
                >
                  <span className={cn('w-2 h-2 rounded-full', getScoringBgColor(f.score))} />
                  {f.label}: {f.score}
                </motion.span>
              ))}
            </div>
          </div>
        )}

        {/* Recommendations */}
        {recommendations.length > 0 && (
          <div className="px-6 pb-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
              Recommendations
            </h3>
            <div className="space-y-2">
              {recommendations.slice(0, 4).map((rec, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.7 + i * 0.1 }}
                  className="flex items-start gap-2 p-2.5 rounded-lg bg-muted/30"
                >
                  <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-[10px] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <span className="text-xs text-foreground leading-relaxed">{rec}</span>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* Next scan CTA */}
        <div className="mx-6 mb-4 p-3 rounded-xl bg-primary/5 border border-primary/15 flex items-center gap-3">
          <CalendarClock className="w-5 h-5 text-primary flex-shrink-0" />
          <div>
            <p className="text-xs font-semibold text-foreground">
              Next recommended scan in {nextScanWeeks} weeks
            </p>
            <p className="text-[10px] text-muted-foreground">
              Track your progress and measure improvement
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-muted/20 rounded-b-2xl">
          <div className="premium-divider mb-2" />
          <p className="text-[9px] text-muted-foreground/60 text-center font-medium tracking-wide">
            Powered by MediKno AI · For professional use only
          </p>
        </div>
      </div>
    </div>
  );
};
