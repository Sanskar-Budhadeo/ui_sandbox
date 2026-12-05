import React from 'react';
import { motion } from 'framer-motion';
import { ChevronRight, Clock, Pill, Sparkles, Scan, Heart } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { cn } from '@/lib/utils';
import { getScoringBgColor } from '@/components/ui/scoring-colors';

interface RecentActivity {
  id: string;
  type: 'medicine' | 'cosmetic' | 'skin' | 'hair';
  title: string;
  score?: number;
  date: string;
  path: string;
}

interface RecentActivityCardProps {
  activities: RecentActivity[];
  className?: string;
  maxItems?: number;
}

const getActivityIcon = (type: string) => {
  switch (type) {
    case 'medicine': return <Pill className="h-4 w-4 text-category-medicine" />;
    case 'cosmetic': return <Sparkles className="h-4 w-4 text-category-cosmetic" />;
    case 'skin': return <Scan className="h-4 w-4 text-category-skin" />;
    case 'hair': return <Heart className="h-4 w-4 text-category-hair" />;
    default: return <Scan className="h-4 w-4 text-muted-foreground" />;
  }
};

const getActivityBg = (type: string) => {
  switch (type) {
    case 'medicine': return 'bg-category-medicine/10';
    case 'cosmetic': return 'bg-category-cosmetic/10';
    case 'skin': return 'bg-category-skin/10';
    case 'hair': return 'bg-category-hair/10';
    default: return 'bg-muted';
  }
};

export const RecentActivityCard: React.FC<RecentActivityCardProps> = ({
  activities,
  className,
  maxItems = 4
}) => {
  const navigate = useNavigate();
  const displayActivities = activities.slice(0, maxItems);

  if (displayActivities.length === 0) {
    return null;
  }

  return (
    <motion.div 
      className={cn("bg-card rounded-2xl border border-border/50 overflow-hidden shadow-sm", className)}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.2 }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/50">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-sm font-semibold text-foreground">Recent Activity</h3>
        </div>
        <button 
          onClick={() => navigate('/reports')}
          className="text-xs text-primary font-medium flex items-center gap-1"
        >
          View all
          <ChevronRight className="h-3 w-3" />
        </button>
      </div>

      {/* Activity List */}
      <div className="divide-y divide-border/30">
        {displayActivities.map((activity, index) => (
          <motion.button
            key={activity.id}
            onClick={() => navigate(activity.path)}
            className="w-full flex items-center gap-3 px-4 py-3 active:bg-muted/50 transition-colors text-left"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.05 + 0.3 }}
          >
            {/* Icon */}
            <div className={cn(
              "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
              getActivityBg(activity.type)
            )}>
              {getActivityIcon(activity.type)}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground truncate">
                {activity.title}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatDistanceToNow(new Date(activity.date), { addSuffix: true })}
              </p>
            </div>

            {/* Score */}
            {activity.score !== undefined && (
              <div className={cn(
                "w-9 h-9 rounded-lg flex items-center justify-center text-sm font-semibold text-white shrink-0",
                getScoringBgColor(activity.score)
              )}>
                {activity.score}
              </div>
            )}

            <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
          </motion.button>
        ))}
      </div>
    </motion.div>
  );
};

export default RecentActivityCard;
