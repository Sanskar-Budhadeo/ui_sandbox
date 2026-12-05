import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Link } from 'react-router-dom';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { AnalyseReportButton } from '@/components/reports/AnalyseReportButton';
import { CalendarDays, Info, TrendingUp, Activity, Zap, Clock } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface TimelineEvent {
  id: string;
  title: string;
  date: string;
  category: string;
  key_metrics: { label: string; value: string | number }[];
  link: string;
  reportData?: any; // Additional data for analysis
}

interface AnalysisTimelineProps {
  events: TimelineEvent[];
}

export const AnalysisTimeline = ({ events }: AnalysisTimelineProps) => {
  const safeEvents = Array.isArray(events) ? events : [];

  const sortedEvents = [...safeEvents].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const getCategoryIcon = (category: string) => {
    switch(category.toLowerCase()) {
      case 'medicine': return Activity;
      case 'cosmetic': return Zap;
      case 'skin': return TrendingUp;
      case 'hair': return Activity;
      default: return Activity;
    }
  };

  const getCategoryColor = (category: string) => {
    switch(category.toLowerCase()) {
      case 'medicine': return '#8B5CF6';
      case 'cosmetic': return '#3B82F6';
      case 'skin': return '#10B981';
      case 'hair': return '#F59E0B';
      default: return '#64748B';
    }
  };
  
  const getCategoryBadgeClass = (category: string) => {
    switch(category.toLowerCase()) {
      case 'medicine': return 'bg-purple-500 text-white';
      case 'cosmetic': return 'bg-blue-500 text-white';
      case 'skin': return 'bg-emerald-500 text-white';
      case 'hair': return 'bg-amber-500 text-white';
      default: return 'bg-gray-500 text-white';
    }
  };

  const formatDate = (dateString: string) => {
    return formatDistanceToNow(new Date(dateString), { addSuffix: true });
  };

  return (
    <div className="w-full">
      {sortedEvents.length > 0 ? (
        <div className="relative">
          <div className="relative border-l-2 border-gray-200 ml-4">
            {sortedEvents.map((event, idx) => {
              const CategoryIcon = getCategoryIcon(event.category);
              const categoryColor = getCategoryColor(event.category);
              
              return (
                <div key={`${event.id}-${idx}`} className="mb-4 ml-6 relative">
                  <div 
                    className="absolute -left-10 w-8 h-8 rounded-full border-4 border-white shadow-lg flex items-center justify-center"
                    style={{ backgroundColor: categoryColor }}
                  >
                    <CategoryIcon className="h-4 w-4 text-white" />
                  </div>
                  
                  {/* Common Timeline Card for both mobile and desktop */}
                  <Link to={event.link} className="block transition-all group">
                    <Card className="hover:shadow-lg transition-shadow duration-200 border-l-4 group-hover:border-l-[6px] group-hover:-translate-y-1" style={{ borderLeftColor: categoryColor }}>
                      <CardContent className="p-3 md:p-4">
                        <div className="flex justify-between items-start mb-2">
                          <div className="flex-1">
                            <div className="flex flex-col md:flex-row md:items-center gap-x-2 gap-y-1 mb-2">
                              <Badge className={`${getCategoryBadgeClass(event.category)} text-xs px-2 py-0.5`}>
                                {event.category}
                              </Badge>
                              <div className="text-xs text-gray-500 font-medium flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {formatDate(event.date)}
                              </div>
                            </div>
                            <h3 className="font-semibold text-sm md:text-base text-gray-800 group-hover:text-black line-clamp-2">{event.title}</h3>
                          </div>
                        </div>
                        
                         {event.key_metrics && event.key_metrics.length > 0 && (
                           <div className="mt-3 grid grid-cols-2 md:grid-cols-3 gap-2">
                             {event.key_metrics.slice(0, 3).map((metric, i) => (
                               <TooltipProvider key={i}>
                                 <Tooltip>
                                   <TooltipTrigger asChild>
                                     <div className="bg-gray-50/80 p-2 rounded-lg text-center border border-gray-200/60">
                                       <span className="text-sm font-bold block" style={{ color: categoryColor }}>{metric.value}</span>
                                       <span className="text-xs text-gray-600 block truncate">{metric.label}</span>
                                     </div>
                                   </TooltipTrigger>
                                   <TooltipContent>
                                     <p>{metric.label}: {metric.value}</p>
                                   </TooltipContent>
                                 </Tooltip>
                               </TooltipProvider>
                             ))}
                           </div>
                         )}
                         
                         {/* Analyze Button for Timeline */}
                         <div className="mt-3 flex justify-end">
                           <AnalyseReportButton
                             reportId={event.id}
                             category={event.category as 'medicine' | 'cosmetic' | 'skin' | 'hair'}
                             reportName={event.title}
                             analysisData={event.reportData}
                             variant="ghost"
                             size="sm"
                             className="text-xs"
                           />
                         </div>
                      </CardContent>
                    </Card>
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="text-center py-8 flex flex-col items-center">
          <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mb-3">
            <Info className="h-6 w-6 text-gray-400" />
          </div>
          <p className="text-gray-500 text-sm md:text-base">No analyses found in your history</p>
          <p className="text-xs md:text-sm text-gray-400 mt-1">Complete your first analysis to see your timeline</p>
        </div>
      )}
    </div>
  );
};
