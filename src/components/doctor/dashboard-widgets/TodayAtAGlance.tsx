import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Calendar, Syringe, FileText, Clock, ChevronLeft, ChevronRight, Sun, Sunset, Moon } from 'lucide-react';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { TodayActivity } from '@/hooks/useDoctorDashboardMetrics';

interface TimeGroup {
  label: string;
  icon: React.ElementType;
  activities: TodayActivity[];
  color: string;
}

interface TodayAtAGlanceProps {
  activities: TodayActivity[];
}

const ITEMS_PER_PAGE = 6;

export const TodayAtAGlance: React.FC<TodayAtAGlanceProps> = ({ activities }) => {
  const [currentPage, setCurrentPage] = useState(0);
  const navigate = useNavigate();

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'appointment': return Calendar;
      case 'procedure': return Syringe;
      case 'session': return FileText;
      default: return Clock;
    }
  };

  const getActivityColor = (type: string) => {
    switch (type) {
      case 'appointment': return 'text-category-cosmetic bg-category-cosmetic/10 border-category-cosmetic/20';
      case 'procedure': return 'text-category-medicine bg-category-medicine/10 border-category-medicine/20';
      case 'session': return 'text-scoring-average bg-scoring-average/10 border-scoring-average/20';
      default: return 'text-muted-foreground bg-muted border-border';
    }
  };

  const groupActivitiesByTime = (items: TodayActivity[]): TimeGroup[] => {
    const morning: TodayActivity[] = [];
    const afternoon: TodayActivity[] = [];
    const evening: TodayActivity[] = [];

    items.forEach(activity => {
      const hour = new Date(activity.time).getHours();
      if (hour < 12) morning.push(activity);
      else if (hour < 17) afternoon.push(activity);
      else evening.push(activity);
    });

    return [
      { label: 'Morning', icon: Sun, activities: morning, color: 'text-scoring-average' },
      { label: 'Afternoon', icon: Sunset, activities: afternoon, color: 'text-category-cosmetic' },
      { label: 'Evening', icon: Moon, activities: evening, color: 'text-category-medicine' }
    ].filter(group => group.activities.length > 0);
  };

  if (activities.length === 0) {
    return (
      <div className="bg-gradient-to-br from-card to-card/50 rounded-xl border border-border/50 p-5 shadow-sm">
        <h2 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
          <Clock className="w-5 h-5 text-primary" />
          Today at a Glance
        </h2>
        <div className="text-center py-12 text-muted-foreground">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.3 }}
          >
            <Clock className="w-12 h-12 mx-auto mb-3 opacity-20" />
          </motion.div>
          <p className="text-sm font-medium">No activities scheduled for today</p>
          <p className="text-xs mt-1">Enjoy your peaceful day!</p>
        </div>
      </div>
    );
  }

  const timeGroups = groupActivitiesByTime(activities);
  const totalPages = Math.ceil(activities.length / ITEMS_PER_PAGE);
  const paginatedActivities = activities.slice(
    currentPage * ITEMS_PER_PAGE,
    (currentPage + 1) * ITEMS_PER_PAGE
  );

  const currentHour = new Date().getHours();
  const currentTimeLabel = currentHour < 12 ? 'Morning' : currentHour < 17 ? 'Afternoon' : 'Evening';

  return (
    <div className="bg-gradient-to-br from-card to-card/50 rounded-xl border border-border/50 p-5 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
          <Clock className="w-5 h-5 text-primary" />
          Today at a Glance
          <span className="text-xs font-normal text-muted-foreground">({activities.length})</span>
        </h2>
        
        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setCurrentPage(p => Math.max(0, p - 1))}
              disabled={currentPage === 0}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-xs text-muted-foreground min-w-[40px] text-center">
              {currentPage + 1}/{totalPages}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setCurrentPage(p => Math.min(totalPages - 1, p + 1))}
              disabled={currentPage === totalPages - 1}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      {/* Time Group Headers */}
      <div className="flex items-center gap-3 mb-4 pb-3 border-b border-border/30">
        {timeGroups.map((group) => {
          const Icon = group.icon;
          const isCurrentTime = group.label === currentTimeLabel;
          return (
            <div 
              key={group.label}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-all ${
                isCurrentTime 
                  ? 'bg-primary/10 text-primary border border-primary/20' 
                  : 'bg-muted/50 text-muted-foreground'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{group.label}</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                isCurrentTime ? 'bg-primary/20' : 'bg-muted'
              }`}>
                {group.activities.length}
              </span>
            </div>
          );
        })}
      </div>

      {/* Timeline with activities */}
      <div className="relative space-y-2">
        <div className="absolute left-[19px] top-3 bottom-3 w-0.5 bg-gradient-to-b from-primary/40 via-primary/20 to-transparent" />
        
        {paginatedActivities.map((activity) => {
          const Icon = getActivityIcon(activity.type);
          const colorClass = getActivityColor(activity.type);
          const activityHour = new Date(activity.time).getHours();
          const isPast = activityHour < currentHour;
          const isCurrent = activityHour === currentHour;
          
          return (
            <div
              key={activity.id}
              className={`relative flex items-center gap-3 p-3 rounded-lg border transition-all duration-150 cursor-pointer group ${
                isCurrent 
                  ? 'border-primary/40 bg-primary/5 shadow-sm' 
                  : isPast
                    ? 'border-border/30 bg-muted/20 opacity-60'
                    : 'border-border/50 hover:border-primary/40 hover:bg-primary/5'
              }`}
              onClick={() => {
                if (activity.patientId) navigate(`/doctor/patient/${activity.patientId}`);
                else if (activity.type === 'appointment') navigate('/doctor/calendar');
                else if (activity.type === 'procedure') navigate('/doctor/calendar');
                else navigate('/doctor/sessions');
              }}
            >
              <div className={`relative z-10 w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border shadow-sm group-hover:shadow-md transition-shadow ${colorClass}`}>
                <Icon className="w-5 h-5" />
                {isCurrent && (
                  <motion.div 
                    className="absolute inset-0 rounded-xl border-2 border-primary"
                    animate={{ scale: [1, 1.1, 1], opacity: [1, 0.5, 1] }}
                    transition={{ duration: 2, repeat: Infinity }}
                  />
                )}
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                    isCurrent 
                      ? 'text-primary bg-primary/10' 
                      : 'text-muted-foreground bg-muted'
                  }`}>
                    {format(new Date(activity.time), 'HH:mm')}
                  </span>
                  <span className="text-sm font-bold text-foreground truncate">
                    {activity.patientName}
                  </span>
                  {isCurrent && (
                    <span className="text-[10px] font-medium text-primary bg-primary/10 px-1.5 py-0.5 rounded animate-pulse">
                      NOW
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground capitalize truncate">
                  {activity.description}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
