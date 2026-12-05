import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MapPin, CheckCircle, XCircle, Clock, UserRound } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import type { DoctorVisit } from '@/hooks/useClinicPatientOverview';

interface Props {
  visits: DoctorVisit[];
}

const statusConfig: Record<string, { icon: any; color: string; label: string }> = {
  completed: { icon: CheckCircle, color: 'text-scoring-excellent', label: 'Completed' },
  confirmed: { icon: Clock, color: 'text-category-cosmetic', label: 'Confirmed' },
  checked_in: { icon: Clock, color: 'text-primary', label: 'Checked In' },
  cancelled: { icon: XCircle, color: 'text-scoring-poor', label: 'Cancelled' },
  no_show: { icon: XCircle, color: 'text-scoring-critical', label: 'No Show' },
  scheduled: { icon: Clock, color: 'text-scoring-average', label: 'Scheduled' },
};

export const PatientDoctorJourney: React.FC<Props> = ({ visits }) => {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
      <Card className="border-border rounded-xl overflow-hidden">
        <div className="h-1 bg-gradient-to-r from-primary via-category-cosmetic to-category-skin" />
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
              <MapPin className="w-4 h-4 text-primary" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">Doctor Visit Journey</h3>
            <Badge variant="secondary" className="text-[10px] ml-auto">{visits.length} visits</Badge>
          </div>

          {visits.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-6">No appointments recorded</p>
          ) : (
            <div className="relative">
              {/* Timeline line */}
              <div className="absolute left-[15px] top-4 bottom-4 w-px bg-border" />

              <div className="space-y-1">
                {visits.slice(0, 15).map((visit, idx) => {
                  const cfg = statusConfig[visit.status] || statusConfig.scheduled;
                  const StatusIcon = cfg.icon;

                  return (
                    <div key={visit.id} className="relative flex items-start gap-3 py-2.5 pl-0">
                      {/* Timeline dot */}
                      <div className={cn(
                        'w-[30px] h-[30px] rounded-full border-2 border-background flex items-center justify-center z-10 shrink-0',
                        visit.status === 'completed' ? 'bg-scoring-excellent/10' : 'bg-muted'
                      )}>
                        <StatusIcon className={cn('w-3.5 h-3.5', cfg.color)} />
                      </div>

                      <div className="flex-1 min-w-0 pt-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium text-foreground">
                            {visit.appointmentType.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                          </span>
                          <Badge variant="outline" className={cn('text-[10px]', cfg.color)}>
                            {cfg.label}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <UserRound className="w-3 h-3" />
                            {visit.doctorName}
                          </span>
                          {visit.serviceName && (
                            <span className="text-xs text-muted-foreground">• {visit.serviceName}</span>
                          )}
                        </div>
                        <span className="text-[10px] text-muted-foreground">
                          {format(new Date(visit.date), 'dd MMM yyyy, hh:mm a')}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {visits.length > 15 && (
                <p className="text-xs text-muted-foreground text-center pt-2">
                  +{visits.length - 15} more visits
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};
