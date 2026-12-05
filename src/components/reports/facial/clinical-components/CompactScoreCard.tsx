import React from 'react';
import { motion } from 'framer-motion';
import { Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { scarSeverity } from '@/lib/reports/facialReportValues';

interface ScoreItem {
  score: number;
  assessment: string;
  confidence?: string;
}

interface CompactScoreCardProps {
  title: string;
  items: Array<{ key: string; label: string; data: ScoreItem }>;
  color?: string;
  scoringType?: 'health' | 'severity';
}

const toPercent = (score: number) => Math.max(0, Math.min(10, score)) * 10;

// Fixed: Higher score = better = green, Lower score = worse = red
const getLevelColor = (score: number) => {
  if (score >= 8.5) return 'bg-scoring-excellent';
  if (score >= 7) return 'bg-scoring-good';
  if (score >= 5) return 'bg-scoring-average';
  if (score >= 3) return 'bg-scoring-poor';
  return 'bg-scoring-critical';
};

const getLevel = (score: number) => {
  if (score >= 8.5) return 'Excellent';
  if (score >= 7) return 'Good';
  if (score >= 5) return 'Fair';
  if (score >= 3) return 'Poor';
  return 'Critical';
};

export const CompactScoreCard: React.FC<CompactScoreCardProps> = ({ title, items, scoringType = 'health' }) => {
  return (
    <motion.div
      className="bg-white rounded-xl border border-gray-200 p-4 hover:shadow-lg transition-shadow print:shadow-none print:border-gray-300"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <h3 className="font-bold text-gray-900 mb-3 text-sm">{title}</h3>
      <div className="space-y-2">
        {items.map(({ key, label, data }) => (
          <div key={key} className="flex items-center gap-2">
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-medium text-gray-700">{label}</span>
                  {data.assessment && (
                    <Popover>
                      <PopoverTrigger asChild>
                        <button 
                          className="print:hidden focus:outline-none focus:ring-2 focus:ring-primary/20 rounded"
                          aria-label={`View assessment for ${label}`}
                        >
                          <Info className="w-3.5 h-3.5 text-muted-foreground hover:text-foreground transition-colors" />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent className="max-w-xs p-3">
                        <p className="text-xs text-foreground">{data.assessment}</p>
                      </PopoverContent>
                    </Popover>
                  )}
                </div>
                <span className="text-xs font-bold text-gray-900">{data.score.toFixed(1)}/10</span>
              </div>
              <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <motion.div
                  className={cn('h-full rounded-full', scoringType === 'severity' ? scarSeverity(data.score).color : getLevelColor(data.score), 'print:bg-gray-700')}
                  initial={{ width: 0 }}
                  animate={{ width: `${toPercent(data.score)}%` }}
                  transition={{ duration: 0.8, ease: 'easeOut' }}
                />
              </div>
            </div>
            <span className="text-xs font-semibold text-gray-500 w-16 text-right print:text-gray-700">
              {scoringType === 'severity' ? scarSeverity(data.score).label : getLevel(data.score)}
            </span>
          </div>
          ))}
        </div>
    </motion.div>
  );
};
