import React from 'react';
import { motion } from 'framer-motion';
import { LucideIcon, ArrowUpRight, ArrowDownRight, Plus, UserPlus, Calendar as CalendarIcon, Clock, User } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';

// ============= Stat Card Component =============
interface StatCardProps {
  title: string;
  value: number;
  change?: string;
  changeType?: 'positive' | 'negative' | 'neutral';
  icon: LucideIcon;
  gradient: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  change,
  changeType = 'neutral',
  icon: Icon,
  gradient,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      className="group"
    >
      <Card className="relative overflow-hidden border-border/40 hover:border-primary/20 hover:shadow-lg transition-all duration-300">
        <CardContent className="p-6">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <p className="text-sm font-medium text-muted-foreground mb-2">{title}</p>
              <div className="flex items-baseline gap-2">
                <h3 className="text-3xl font-bold tracking-tight">{value}</h3>
                {change && (
                  <span
                    className={cn(
                      "text-xs font-semibold flex items-center gap-0.5",
                      changeType === 'positive' && "text-scoring-excellent",
                      changeType === 'negative' && "text-scoring-poor",
                      changeType === 'neutral' && "text-muted-foreground"
                    )}
                  >
                    {changeType === 'positive' && <ArrowUpRight className="h-3 w-3" />}
                    {changeType === 'negative' && <ArrowDownRight className="h-3 w-3" />}
                    {change}
                  </span>
                )}
              </div>
            </div>
            <div className={cn(
              "p-3 rounded-xl group-hover:scale-110 transition-transform duration-300",
              gradient
            )}>
              <Icon className="h-5 w-5 text-white" />
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};

// ============= Quick Actions Grid =============
interface QuickAction {
  title: string;
  description: string;
  icon: LucideIcon;
  route: string;
  color: string;
}

export const QuickActionsGrid: React.FC = () => {
  const navigate = useNavigate();

  const actions: QuickAction[] = [
    {
      title: 'New Patient Session',
      description: 'Start a comprehensive skin analysis',
      icon: UserPlus,
      route: '/doctor/sessions/new',
      color: 'bg-category-medicine hover:bg-category-medicine/90',
    },
    {
      title: 'Schedule Appointment',
      description: 'Book a follow-up consultation',
      icon: CalendarIcon,
      route: '/doctor/appointments',
      color: 'bg-category-cosmetic hover:bg-category-cosmetic/90',
    },
    {
      title: 'Review Pending',
      description: 'Review and approve treatments',
      icon: Clock,
      route: '/doctor/sessions?status=pending',
      color: 'bg-scoring-average hover:bg-scoring-average/90',
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {actions.map((action, index) => (
        <motion.div
          key={action.title}
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: index * 0.1 }}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          <Button
            onClick={() => navigate(action.route)}
            className={cn(
              "w-full h-auto p-6 justify-start text-left",
              action.color,
              "text-white shadow-md hover:shadow-lg transition-all duration-300"
            )}
          >
            <div className="flex items-center gap-4 w-full">
              <div className="p-3 bg-white/20 rounded-lg backdrop-blur-sm">
                <action.icon className="h-6 w-6" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold mb-1">{action.title}</h3>
                <p className="text-xs text-white/80">{action.description}</p>
              </div>
            </div>
          </Button>
        </motion.div>
      ))}
    </div>
  );
};

// ============= Recent Patients Widget =============
// Re-export the working implementation
export { RecentPatientsWidget } from './dashboard-widgets/RecentPatientsWidget';

// ============= Upcoming Appointments Widget =============
interface UpcomingAppointmentsWidgetProps {
  doctorId: string;
}

export const UpcomingAppointmentsWidget: React.FC<UpcomingAppointmentsWidgetProps> = ({ doctorId }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 }}
    >
      <Card className="h-full border-border/40">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <CalendarIcon className="h-5 w-5 text-primary" />
            Upcoming Appointments
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <EmptyStateMessage
              title="No upcoming appointments"
              description="Schedule appointments to see them here"
              icon={CalendarIcon}
            />
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};

// ============= Empty State Message =============
interface EmptyStateMessageProps {
  title: string;
  description: string;
  icon: LucideIcon;
  action?: {
    label: string;
    onClick: () => void;
  };
}

export const EmptyStateMessage: React.FC<EmptyStateMessageProps> = ({
  title,
  description,
  icon: Icon,
  action,
}) => {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="p-4 bg-muted/50 rounded-full mb-4">
        <Icon className="h-8 w-8 text-muted-foreground" />
      </div>
      <h3 className="text-base font-semibold mb-2">{title}</h3>
      <p className="text-sm text-muted-foreground mb-4 max-w-sm">{description}</p>
      {action && (
        <Button onClick={action.onClick} size="sm" variant="outline">
          <Plus className="h-4 w-4 mr-2" />
          {action.label}
        </Button>
      )}
    </div>
  );
};
