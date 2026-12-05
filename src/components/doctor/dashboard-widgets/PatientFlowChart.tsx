import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CalendarDays } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PatientFlowChartProps {
  data: { week: number; day: number; count: number }[];
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const getIntensityClass = (count: number, max: number) => {
  if (count === 0) return 'bg-muted/40';
  const ratio = count / Math.max(max, 1);
  if (ratio > 0.75) return 'bg-scoring-excellent';
  if (ratio > 0.5) return 'bg-scoring-good';
  if (ratio > 0.25) return 'bg-scoring-average';
  return 'bg-primary/30';
};

export const PatientFlowChart: React.FC<PatientFlowChartProps> = ({ data }) => {
  const max = Math.max(...data.map((d) => d.count), 1);
  const weeks = [0, 1, 2, 3];

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
      <Card className="border-border/40 h-full">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarDays className="h-4 w-4 text-category-cosmetic" />
            Patient Flow Heatmap
          </CardTitle>
          <p className="text-xs text-muted-foreground">Sessions per day — last 4 weeks</p>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {/* Day labels row */}
            <div className="flex gap-2 pl-12">
              {DAY_LABELS.map((d) => (
                <div key={d} className="flex-1 text-center text-[10px] text-muted-foreground font-medium">
                  {d}
                </div>
              ))}
            </div>
            {weeks.map((week) => (
              <div key={week} className="flex items-center gap-2">
                <span className="w-10 text-right text-[10px] text-muted-foreground">
                  W{week + 1}
                </span>
                {DAY_LABELS.map((_, dayIdx) => {
                  const cell = data.find((d) => d.week === week && d.day === dayIdx);
                  const count = cell?.count || 0;
                  return (
                    <div
                      key={dayIdx}
                      title={`${count} session${count !== 1 ? 's' : ''}`}
                      className={cn(
                        'flex-1 aspect-square rounded-md flex items-center justify-center text-[10px] font-medium',
                        'transition-all duration-200 hover:scale-110 hover:z-10 cursor-default',
                        getIntensityClass(count, max),
                        count > 0 ? 'text-white shadow-sm' : 'text-muted-foreground/50'
                      )}
                    >
                      {count > 0 ? count : ''}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          {/* Legend */}
          <div className="flex items-center justify-end gap-1.5 mt-4">
            <span className="text-[10px] text-muted-foreground mr-1">Less</span>
            <div className="h-3.5 w-3.5 rounded-md bg-muted/40" />
            <div className="h-3.5 w-3.5 rounded-md bg-primary/30" />
            <div className="h-3.5 w-3.5 rounded-md bg-scoring-average" />
            <div className="h-3.5 w-3.5 rounded-md bg-scoring-good" />
            <div className="h-3.5 w-3.5 rounded-md bg-scoring-excellent" />
            <span className="text-[10px] text-muted-foreground ml-1">More</span>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};
