import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Lightbulb, RefreshCw, UserPlus, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import type { UpsellRecommendation } from '@/hooks/useClinicPatientOverview';

interface Props {
  recommendations: UpsellRecommendation[];
}

const typeConfig: Record<string, { icon: any; color: string }> = {
  renewal: { icon: RefreshCw, color: 'text-scoring-excellent' },
  're-engage': { icon: UserPlus, color: 'text-scoring-average' },
  'cross-sell': { icon: Sparkles, color: 'text-category-cosmetic' },
  'follow-up': { icon: Lightbulb, color: 'text-primary' },
};

const priorityConfig: Record<string, string> = {
  high: 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/20',
  medium: 'bg-scoring-average/10 text-scoring-average border-scoring-average/20',
  low: 'bg-muted text-muted-foreground border-border',
};

export const PatientUpsellRecommendations: React.FC<Props> = ({ recommendations }) => {
  if (recommendations.length === 0) {
    return (
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
        <Card className="border-border rounded-xl">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-7 h-7 rounded-lg bg-category-cosmetic/10 flex items-center justify-center">
                <Lightbulb className="w-4 h-4 text-category-cosmetic" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Upsell Opportunities</h3>
            </div>
            <p className="text-xs text-muted-foreground text-center py-4">No recommendations at this time</p>
          </CardContent>
        </Card>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
      <Card className="border-border rounded-xl overflow-hidden">
        <div className="h-1 bg-gradient-to-r from-category-cosmetic via-scoring-average to-scoring-excellent" />
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-category-cosmetic/10 flex items-center justify-center">
              <Lightbulb className="w-4 h-4 text-category-cosmetic" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">Upsell Opportunities</h3>
            <Badge variant="secondary" className="text-[10px] ml-auto">{recommendations.length}</Badge>
          </div>

          {recommendations.map((rec) => {
            const cfg = typeConfig[rec.type] || typeConfig['follow-up'];
            const Icon = cfg.icon;
            return (
              <div key={rec.id} className="rounded-lg border border-border/50 bg-muted/20 p-3 space-y-2">
                <div className="flex items-start gap-2">
                  <Icon className={cn('w-4 h-4 mt-0.5 shrink-0', cfg.color)} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-sm font-medium text-foreground">{rec.title}</span>
                      <Badge variant="outline" className={cn('text-[10px]', priorityConfig[rec.priority])}>
                        {rec.priority}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{rec.rationale}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </motion.div>
  );
};
