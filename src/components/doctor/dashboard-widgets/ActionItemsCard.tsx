import React from 'react';
import { motion } from 'framer-motion';
import { CalendarCheck, FileWarning, Syringe, Tag, ChevronRight, ClipboardList } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { format, formatDistanceToNow } from 'date-fns';
import { UpcomingProcedure } from '@/hooks/useDoctorDashboardMetrics';

interface ActionItemsCardProps {
  followUpsDue: number;
  incompleteSessions: number;
  topSessionType: string;
  upcomingProcedures: UpcomingProcedure[];
}

export const ActionItemsCard: React.FC<ActionItemsCardProps> = ({
  followUpsDue,
  incompleteSessions,
  topSessionType,
  upcomingProcedures,
}) => {
  const navigate = useNavigate();

  const actionItems = [
    {
      label: 'Follow-ups Due',
      value: followUpsDue,
      icon: CalendarCheck,
      color: followUpsDue > 0 ? 'text-scoring-average' : 'text-scoring-excellent',
      bgColor: followUpsDue > 0 ? 'bg-scoring-average/10' : 'bg-scoring-excellent/10',
      onClick: () => navigate('/doctor/calendar'),
    },
    {
      label: 'Incomplete Sessions',
      value: incompleteSessions,
      icon: FileWarning,
      color: incompleteSessions > 0 ? 'text-scoring-poor' : 'text-scoring-excellent',
      bgColor: incompleteSessions > 0 ? 'bg-scoring-poor/10' : 'bg-scoring-excellent/10',
      onClick: () => navigate('/doctor/sessions'),
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15 }}
      className="h-full"
    >
      <Card className="border-border/50 h-full">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <ClipboardList className="w-4 h-4 text-primary" />
            </div>
            Action Items
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1.5">
          {actionItems.map((item, index) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 + index * 0.06 }}
                onClick={item.onClick}
                className="flex items-center gap-3 p-2.5 rounded-lg cursor-pointer hover:bg-muted/50 active:scale-[0.98] transition-all group"
              >
                <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0', item.bgColor)}>
                  <Icon className={cn('w-4 h-4', item.color)} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-muted-foreground">{item.label}</p>
                  <p className="text-sm font-bold text-foreground">{item.value}</p>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
              </motion.div>
            );
          })}

          {upcomingProcedures.length > 0 && (
            <div className="pt-2 border-t border-border/30 mt-2 space-y-1.5">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1">
                Upcoming Procedures
              </p>
              {upcomingProcedures.map((proc, i) => (
                <motion.div
                  key={proc.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.35 + i * 0.06 }}
                  onClick={() => proc.patientId ? navigate(`/doctor/patient/${proc.patientId}`) : navigate('/doctor/calendar')}
                  className="flex items-center gap-3 p-2 rounded-lg cursor-pointer hover:bg-muted/50 transition-all group"
                >
                  <div className="w-8 h-8 rounded-lg bg-category-medicine/10 flex items-center justify-center flex-shrink-0">
                    <Syringe className="w-4 h-4 text-category-medicine" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">{proc.patientName}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {proc.procedureName} • S{proc.sessionNumber} • {format(new Date(proc.scheduledDate), 'MMM d')}
                    </p>
                  </div>
                  <span className="text-[10px] text-muted-foreground">
                    {formatDistanceToNow(new Date(proc.scheduledDate), { addSuffix: true })}
                  </span>
                </motion.div>
              ))}
            </div>
          )}

          {topSessionType && topSessionType !== 'N/A' && (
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
