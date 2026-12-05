import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Stethoscope, CalendarCheck, FileWarning, BarChart3, Tag, ChevronRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface ClinicalInsightsCardProps {
  followUpsDue: number;
  incompleteSessions: number;
  avgSessionsPerPatient: number;
  topSessionType: string;
}

const AnimatedCount: React.FC<{ value: number | string }> = ({ value }) => {
  const [display, setDisplay] = useState(0);
  const numValue = typeof value === 'string' ? parseFloat(value) : value;

  useEffect(() => {
    if (numValue === 0 || isNaN(numValue)) { setDisplay(0); return; }
    const steps = 20;
    const increment = numValue / steps;
    let step = 0;
    const interval = setInterval(() => {
      step++;
      setDisplay(Math.min(step * increment, numValue));
      if (step >= steps) clearInterval(interval);
    }, 30);
    return () => clearInterval(interval);
  }, [numValue]);

  if (typeof value === 'string' && value.includes('.')) {
    return <>{display.toFixed(1)}</>;
  }
  return <>{Math.round(display)}</>;
};

export const ClinicalInsightsCard: React.FC<ClinicalInsightsCardProps> = ({
  followUpsDue,
  incompleteSessions,
  avgSessionsPerPatient,
  topSessionType,
}) => {
  const navigate = useNavigate();

  const insights = [
    {
      label: 'Follow-ups Due',
      value: followUpsDue,
      icon: CalendarCheck,
      color: followUpsDue > 0 ? 'text-scoring-average' : 'text-scoring-excellent',
      bgColor: followUpsDue > 0 ? 'bg-scoring-average/10' : 'bg-scoring-excellent/10',
      borderColor: followUpsDue > 0 ? 'border-l-scoring-average' : 'border-l-scoring-excellent',
      onClick: () => navigate('/doctor/calendar'),
      maxValue: 20,
    },
    {
      label: 'Incomplete Sessions',
      value: incompleteSessions,
      icon: FileWarning,
      color: incompleteSessions > 0 ? 'text-scoring-poor' : 'text-scoring-excellent',
      bgColor: incompleteSessions > 0 ? 'bg-scoring-poor/10' : 'bg-scoring-excellent/10',
      borderColor: incompleteSessions > 0 ? 'border-l-scoring-poor' : 'border-l-scoring-excellent',
      onClick: () => navigate('/doctor/sessions'),
      maxValue: 15,
    },
    {
      label: 'Avg Sessions / Patient',
      value: avgSessionsPerPatient.toFixed(1),
      icon: BarChart3,
      color: 'text-category-cosmetic',
      bgColor: 'bg-category-cosmetic/10',
      borderColor: 'border-l-category-cosmetic',
      onClick: () => navigate('/doctor/patients'),
      maxValue: 10,
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
      className="h-full"
    >
      <Card className="border-border/50 hover:shadow-md transition-shadow h-full">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <div className="w-8 h-8 rounded-lg bg-category-medicine/10 flex items-center justify-center">
              <Stethoscope className="w-4 h-4 text-category-medicine" />
            </div>
            Clinical Insights
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1.5">
          {insights.map((item, index) => {
            const Icon = item.icon;
            const numValue = typeof item.value === 'string' ? parseFloat(item.value) : item.value;
            const progressPercent = Math.min((numValue / item.maxValue) * 100, 100);
            return (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.25 + index * 0.06 }}
                onClick={item.onClick}
                className={cn(
                  'flex items-center gap-3 p-2.5 rounded-lg cursor-pointer',
                  'border-l-[3px]', item.borderColor,
                  'hover:bg-muted/50 active:scale-[0.98] transition-all group'
                )}
              >
                <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0', item.bgColor)}>
                  <Icon className={cn('w-4 h-4', item.color)} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-muted-foreground">{item.label}</p>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-foreground">
                      <AnimatedCount value={item.value} />
                    </p>
                    {/* Mini progress bar */}
                    <div className="flex-1 h-1 bg-muted rounded-full overflow-hidden max-w-[60px]">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${progressPercent}%` }}
                        transition={{ duration: 0.8, delay: 0.3 + index * 0.1 }}
                        className={cn('h-full rounded-full', item.bgColor.replace('/10', ''))}
                      />
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
              </motion.div>
            );
          })}

          {/* Top session type chip */}
          {topSessionType && (
            <div className="pt-2 border-t border-border/30 mt-2">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5">
                Top Session Type
              </p>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium">
                <Tag className="w-3 h-3" />
                {topSessionType}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};
