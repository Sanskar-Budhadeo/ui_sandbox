import React from 'react';
import { motion } from 'framer-motion';
import { Bell, Calendar, Pill, Droplets, ArrowRight, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { differenceInDays } from 'date-fns';
import { cn } from '@/lib/utils';

interface SmartRemindersProps {
  lastSkinAnalysis?: Date;
  lastHairAnalysis?: Date;
  medicineCount?: number;
  cosmeticCount?: number;
  className?: string;
  compact?: boolean;
}

interface Reminder {
  id: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  action?: {
    label: string;
    path: string;
  };
}

export const SmartReminders: React.FC<SmartRemindersProps> = ({
  lastSkinAnalysis,
  lastHairAnalysis,
  medicineCount = 0,
  cosmeticCount = 0,
  className,
  compact = false,
}) => {
  const navigate = useNavigate();

  const reminders: Reminder[] = [];

  // Skin analysis reminder (if > 14 days)
  if (lastSkinAnalysis) {
    const daysSinceSkin = differenceInDays(new Date(), lastSkinAnalysis);
    if (daysSinceSkin > 14) {
      reminders.push({
        id: 'skin-check',
        icon: <Droplets className="h-4 w-4" />,
        title: 'Skin Check Due',
        description: `Last analysis: ${daysSinceSkin} days ago`,
        priority: daysSinceSkin > 30 ? 'high' : 'medium',
        action: { label: 'Analyze', path: '/scan?type=skin' }
      });
    }
  } else {
    reminders.push({
      id: 'skin-start',
      icon: <Droplets className="h-4 w-4" />,
      title: 'Start Skin Tracking',
      description: 'Get your first skin analysis',
      priority: 'low',
      action: { label: 'Start', path: '/scan?type=skin' }
    });
  }

  // Hair analysis reminder (if > 21 days)
  if (lastHairAnalysis) {
    const daysSinceHair = differenceInDays(new Date(), lastHairAnalysis);
    if (daysSinceHair > 21) {
      reminders.push({
        id: 'hair-check',
        icon: <Calendar className="h-4 w-4" />,
        title: 'Hair Check Due',
        description: `Last analysis: ${daysSinceHair} days ago`,
        priority: daysSinceHair > 45 ? 'high' : 'medium',
        action: { label: 'Analyze', path: '/scan?type=hair' }
      });
    }
  }

  // Medicine review reminder
  if (medicineCount > 0) {
    reminders.push({
      id: 'medicine-review',
      icon: <Pill className="h-4 w-4" />,
      title: 'Medicine Review',
      description: `${medicineCount} product${medicineCount > 1 ? 's' : ''} tracked`,
      priority: 'low',
      action: { label: 'Review', path: '/reports?filter=medicine' }
    });
  }

  // Time-based reminders
  const hour = new Date().getHours();
  if (hour >= 10 && hour <= 14) {
    reminders.push({
      id: 'sunscreen',
      icon: <Clock className="h-4 w-4" />,
      title: 'Sunscreen Reminder',
      description: 'Midday is peak UV time',
      priority: 'low'
    });
  }

  if (reminders.length === 0) return null;

  const priorityOrder = { high: 0, medium: 1, low: 2 };
  const sortedReminders = [...reminders].sort((a, b) => 
    priorityOrder[a.priority] - priorityOrder[b.priority]
  ).slice(0, 3);

  const priorityColors = {
    high: 'text-scoring-poor',
    medium: 'text-scoring-average',
    low: 'text-muted-foreground'
  };

  if (compact) {
    const dot: Record<'high' | 'medium' | 'low', string> = {
      high: 'bg-scoring-poor',
      medium: 'bg-scoring-average',
      low: 'bg-scoring-excellent',
    };
    return (
      <div className={cn("p-3", className)}>
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-2">
          🔔 Reminders
        </div>
        <div className="space-y-1.5">
          {sortedReminders.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => r.action && navigate(r.action.path)}
              className="w-full flex items-center gap-2 text-left text-[11px] hover:text-foreground transition-colors"
            >
              <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", dot[r.priority])} />
              <span className="text-foreground font-medium truncate">{r.title}</span>
              <span className="text-muted-foreground truncate">· {r.description}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.2 }}
    >
      <Card className={cn("border border-border bg-card", className)}>
        <CardHeader className="pb-2 pt-3 px-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-scoring-average/10">
                <Bell className="h-4 w-4 text-scoring-average" />
              </div>
              <span className="text-sm font-semibold text-foreground">Reminders</span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-4 pb-4 space-y-2">
          {sortedReminders.map((reminder) => (
            <div 
              key={reminder.id}
              className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors"
            >
              <div className={cn(
                "w-8 h-8 rounded-lg flex items-center justify-center bg-muted",
                priorityColors[reminder.priority]
              )}>
                {reminder.icon}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">
                  {reminder.title}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {reminder.description}
                </p>
              </div>
              {reminder.action && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs h-7 px-2 text-primary"
                  onClick={() => navigate(reminder.action!.path)}
                >
                  {reminder.action.label}
                  <ArrowRight className="ml-1 h-3 w-3" />
                </Button>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </motion.div>
  );
};

export default SmartReminders;
