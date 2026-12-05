import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Bell, Star, AlertTriangle, Info, AlertCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import type { PatientReminder, PatientFeedback } from '@/hooks/useClinicPatientOverview';

interface Props {
  reminders: PatientReminder[];
  feedback: PatientFeedback[];
}

const severityConfig: Record<string, { icon: any; className: string }> = {
  urgent: { icon: AlertTriangle, className: 'text-scoring-poor bg-scoring-poor/10 border-scoring-poor/20' },
  warning: { icon: AlertCircle, className: 'text-scoring-average bg-scoring-average/10 border-scoring-average/20' },
  info: { icon: Info, className: 'text-primary bg-primary/10 border-primary/20' },
};

export const PatientRemindersAndFeedback: React.FC<Props> = ({ reminders, feedback }) => {
  const avgRating = feedback.length > 0
    ? (feedback.reduce((s, f) => s + f.rating, 0) / feedback.length).toFixed(1)
    : null;

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
      <Card className="border-border rounded-xl overflow-hidden">
        <div className="h-1 bg-gradient-to-r from-scoring-average via-scoring-poor to-primary" />
        <CardContent className="p-4 space-y-4">
          {/* Reminders */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-7 h-7 rounded-lg bg-scoring-average/10 flex items-center justify-center">
                <Bell className="w-4 h-4 text-scoring-average" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Reminders</h3>
              {reminders.length > 0 && (
                <Badge variant="destructive" className="text-[10px] ml-auto">{reminders.length}</Badge>
              )}
            </div>

            {reminders.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-2">No pending reminders</p>
            ) : (
              <div className="space-y-2">
                {reminders.map((r) => {
                  const cfg = severityConfig[r.severity] || severityConfig.info;
                  const Icon = cfg.icon;
                  return (
                    <div key={r.id} className={cn('flex items-center gap-2 rounded-lg border p-2.5', cfg.className)}>
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="text-xs font-medium flex-1">{r.title}</span>
                      {r.dueDate && (
                        <span className="text-[10px] text-muted-foreground">
                          {format(new Date(r.dueDate), 'dd MMM')}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Feedback */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-7 h-7 rounded-lg bg-scoring-good/10 flex items-center justify-center">
                <Star className="w-4 h-4 text-scoring-good" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Patient Feedback</h3>
              {avgRating && (
                <Badge variant="outline" className="text-[10px] ml-auto border-scoring-good/30 text-scoring-good">
                  Avg: {avgRating} ★
                </Badge>
              )}
            </div>

            {feedback.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-2">No feedback recorded</p>
            ) : (
              <div className="space-y-2">
                {feedback.slice(0, 3).map((f) => (
                  <div key={f.id} className="flex items-start gap-2 rounded-lg bg-muted/30 border border-border/50 p-2.5">
                    <div className="flex items-center gap-0.5 shrink-0">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={cn('w-3 h-3', i < f.rating ? 'text-scoring-average fill-scoring-average' : 'text-muted-foreground/30')}
                        />
                      ))}
                    </div>
                    <div className="flex-1 min-w-0">
                      {f.comments && (
                        <p className="text-xs text-muted-foreground line-clamp-2">{f.comments}</p>
                      )}
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        {format(new Date(f.date), 'dd MMM yyyy')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};
