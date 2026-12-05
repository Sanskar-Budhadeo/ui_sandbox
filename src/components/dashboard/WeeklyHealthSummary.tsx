import React from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, BarChart3, Sparkles, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useWeeklySummary } from '@/hooks/useWeeklySummary';
import { cn } from '@/lib/utils';

interface WeeklyHealthSummaryProps {
  skinAnalyses: any[];
  hairAnalyses: any[];
  medicineScans: any[];
  cosmeticScans: any[];
  className?: string;
  compact?: boolean;
}


export const WeeklyHealthSummary: React.FC<WeeklyHealthSummaryProps> = ({
  skinAnalyses,
  hairAnalyses,
  medicineScans,
  cosmeticScans,
  className,
  compact = false,
}) => {
  const navigate = useNavigate();
  const summary = useWeeklySummary({
    skinAnalyses,
    hairAnalyses,
    medicineScans,
    cosmeticScans
  });

  if (!summary.hasData) return null;

  const ScoreChange = ({ change, label }: { change: number | null; label: string }) => {
    if (change === null) return (
      <div className="text-center">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium text-muted-foreground">—</p>
      </div>
    );
    
    const isPositive = change >= 0;
    return (
      <div className="text-center">
        <p className="text-xs text-muted-foreground">{label}</p>
        <div className={cn(
          "flex items-center justify-center gap-0.5 text-sm font-semibold",
          isPositive ? "text-scoring-excellent" : "text-scoring-poor"
        )}>
          {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
          {isPositive ? '+' : ''}{change}%
        </div>
      </div>
    );
  };

  if (compact) {
    return (
      <div className={cn("p-3", className)}>
        <div className="flex items-center justify-between mb-2">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">
            📊 This week
          </div>
          <button
            onClick={() => navigate('/reports')}
            className="text-[10px] text-muted-foreground hover:text-foreground"
          >
            Full →
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-center">
          <div>
            <p className="text-[10px] text-muted-foreground">Scans</p>
            <p className="text-base font-bold text-foreground">{summary.totalScansThisWeek}</p>
          </div>
          <ScoreChange change={summary.skinScoreChange} label="Skin" />
          <ScoreChange change={summary.hairScoreChange} label="Hair" />
        </div>
        {summary.topImprovement && summary.topImprovement.improvement > 0 && (
          <p className="text-[10px] text-scoring-excellent mt-1.5 truncate">
            ✨ {summary.topImprovement.label} +{summary.topImprovement.improvement}%
          </p>
        )}
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.1 }}
    >
      <Card className={cn("border border-border bg-card", className)}>
        <CardHeader className="pb-2 pt-3 px-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-primary/10">
                <BarChart3 className="h-4 w-4 text-primary" />
              </div>
              <span className="text-sm font-semibold text-foreground">This Week</span>
            </div>
            <Button 
              variant="ghost" 
              size="sm" 
              className="text-xs text-muted-foreground h-7"
              onClick={() => navigate('/reports')}
            >
              Full Report
              <ArrowRight className="ml-1 h-3 w-3" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 py-2 border-b border-border mb-3">
            <div className="text-center">
              <p className="text-xs text-muted-foreground">Scans</p>
              <p className="text-lg font-bold text-foreground">{summary.totalScansThisWeek}</p>
            </div>
            <ScoreChange change={summary.skinScoreChange} label="Skin" />
            <ScoreChange change={summary.hairScoreChange} label="Hair" />
          </div>

          {/* Top Improvement */}
          {summary.topImprovement && summary.topImprovement.improvement > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-scoring-excellent/10 border border-scoring-excellent/20">
              <Sparkles className="h-4 w-4 text-scoring-excellent flex-shrink-0" />
              <p className="text-xs text-foreground">
                <span className="font-medium">Best:</span>{' '}
                {summary.topImprovement.label} improved{' '}
                <span className="font-semibold text-scoring-excellent">
                  +{summary.topImprovement.improvement}%
                </span>
              </p>
            </div>
          )}

          {!summary.topImprovement && summary.totalScansThisWeek > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted">
              <BarChart3 className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              <p className="text-xs text-muted-foreground">
                Keep tracking to see your progress trends!
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};


export default WeeklyHealthSummary;
