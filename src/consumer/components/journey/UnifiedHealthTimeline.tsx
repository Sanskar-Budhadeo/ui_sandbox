import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TimelineEvent } from "@/consumer/hooks/usePatientJourneyData";
import { getScoringTextColor, getScoringBgColor } from "@/components/ui/scoring-colors";
import { cn } from "@/lib/utils";
import { 
  Clock, 
  Scan, 
  Sparkles, 
  Pill, 
  Stethoscope,
  ChevronDown,
  ChevronUp,
  Filter,
  Utensils
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";

interface UnifiedHealthTimelineProps {
  events: TimelineEvent[];
}

type FilterType = 'all' | 'scan' | 'analysis' | 'appointment' | 'prescription' | 'procedure' | 'diet';

export const UnifiedHealthTimeline: React.FC<UnifiedHealthTimelineProps> = ({ events }) => {
  const [filter, setFilter] = useState<FilterType>('all');
  const [showAll, setShowAll] = useState(false);

  const getEventIcon = (type: TimelineEvent['type']) => {
    switch (type) {
      case 'scan': return <Scan className="h-4 w-4" />;
      case 'analysis': return <Sparkles className="h-4 w-4" />;
      case 'prescription': return <Pill className="h-4 w-4" />;
      case 'appointment': return <Stethoscope className="h-4 w-4" />;
      case 'procedure': return <Stethoscope className="h-4 w-4" />;
      case 'diet': return <Utensils className="h-4 w-4" />;
      default: return <Clock className="h-4 w-4" />;
    }
  };

  const getEventColor = (type: TimelineEvent['type']) => {
    switch (type) {
      case 'scan': return 'bg-blue-500';
      case 'analysis': return 'bg-green-500';
      case 'prescription': return 'bg-purple-500';
      case 'appointment': return 'bg-orange-500';
      case 'procedure': return 'bg-pink-500';
      case 'diet': return 'bg-scoring-good';
      default: return 'bg-gray-500';
    }
  };

  const filteredEvents = filter === 'all' 
    ? events 
    : events.filter(e => e.type === filter);

  const displayedEvents = showAll ? filteredEvents : filteredEvents.slice(0, 5);

  const filters: { key: FilterType; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'scan', label: 'Scans' },
    { key: 'analysis', label: 'Analyses' },
    { key: 'diet', label: 'Diet' },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 }}
    >
      <Card className="border-none shadow-md">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">Activity Timeline</CardTitle>
            </div>
            <div className="flex items-center gap-1">
              <Filter className="h-4 w-4 text-muted-foreground mr-1" />
              {filters.map((f) => (
                <Button
                  key={f.key}
                  variant={filter === f.key ? "default" : "ghost"}
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() => setFilter(f.key)}
                >
                  {f.label}
                </Button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {displayedEvents.length > 0 ? (
            <>
              <div className="space-y-4">
                <AnimatePresence mode="popLayout">
                  {displayedEvents.map((event, index) => (
                    <motion.div
                      key={event.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ delay: index * 0.05 }}
                      className="flex gap-3"
                    >
                      {/* Timeline indicator */}
                      <div className="flex flex-col items-center">
                        <div className={cn(
                          "w-8 h-8 rounded-full flex items-center justify-center text-white",
                          getEventColor(event.type)
                        )}>
                          {getEventIcon(event.type)}
                        </div>
                        {index < displayedEvents.length - 1 && (
                          <div className="w-0.5 h-full bg-border mt-2 min-h-[20px]" />
                        )}
                      </div>

                      {/* Event content */}
                      <div className="flex-1 pb-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="font-medium text-foreground">{event.title}</h4>
                            <p className="text-sm text-muted-foreground">{event.description}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-xs text-muted-foreground">
                              {formatDistanceToNow(new Date(event.date), { addSuffix: true })}
                            </p>
                            <p className="text-xs text-muted-foreground/70">
                              {format(new Date(event.date), 'MMM d, yyyy')}
                            </p>
                          </div>
                        </div>
                        
                        {/* Score badge if available */}
                        {event.scoreChange !== undefined && (
                          <Badge 
                            className={cn(
                              "mt-2 text-xs",
                              getScoringBgColor(event.scoreChange),
                              "text-white"
                            )}
                          >
                            Score: {event.scoreChange}%
                          </Badge>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>

              {filteredEvents.length > 5 && (
                <Button
                  variant="ghost"
                  className="w-full mt-4"
                  onClick={() => setShowAll(!showAll)}
                >
                  {showAll ? (
                    <>
                      <ChevronUp className="h-4 w-4 mr-2" />
                      Show Less
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-4 w-4 mr-2" />
                      Show All ({filteredEvents.length} events)
                    </>
                  )}
                </Button>
              )}
            </>
          ) : (
            <div className="text-center py-8">
              <Clock className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
              <p className="text-muted-foreground">No activity yet</p>
              <p className="text-sm text-muted-foreground/70">Start scanning products or complete an analysis</p>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};
