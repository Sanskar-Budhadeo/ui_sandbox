import React from "react";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { VisitSummary } from "@/consumer/hooks/usePatientJourneyData";
import { getScoringTextColor, getScoringBgColor, getScoringLabel } from "@/components/ui/scoring-colors";
import { cn } from "@/lib/utils";
import { Calendar, User, FileText, ChevronRight } from "lucide-react";
import { format } from "date-fns";
import { MobileCard, MobileEmptyState, MobileSectionHeader } from "@/components/ui/mobile-card";
import { ExpandableText } from "@/components/ui/expandable-text";

interface VisitHistoryCardProps {
  visits: VisitSummary[];
}

export const VisitHistoryCard: React.FC<VisitHistoryCardProps> = ({ visits }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.5 }}
      className="space-y-3"
    >
      <MobileSectionHeader 
        title="Recent Visits" 
        action={
          visits.length > 0 && (
            <span className="text-xs text-muted-foreground">{visits.length} visits</span>
          )
        }
      />
      
      {visits.length > 0 ? (
        <div className="space-y-2">
          {visits.map((visit, index) => (
            <motion.div
              key={visit.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <MobileCard variant="interactive">
                <div className="flex items-center gap-3">
                  {/* Score indicator */}
                  {visit.score !== undefined && (
                    <div className={cn(
                      "w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-sm font-semibold",
                      getScoringBgColor(visit.score),
                      "text-white"
                    )}>
                      {visit.score}
                    </div>
                  )}

                  {/* Visit info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <h4 className="font-medium text-sm text-foreground truncate">{visit.type}</h4>
                      {visit.score !== undefined && (
                        <Badge 
                          variant="outline" 
                          className={cn("text-xs h-5 font-normal", getScoringTextColor(visit.score))}
                        >
                          {getScoringLabel(visit.score)}
                        </Badge>
                      )}
                    </div>
                    
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {format(new Date(visit.date), 'MMM d')}
                      </span>
                      <span className="flex items-center gap-1">
                        <User className="h-3 w-3" />
                        {visit.doctorName}
                      </span>
                    </div>

                    {visit.notes && (
                      <ExpandableText 
                        text={visit.notes}
                        maxLines={1}
                        className="mt-1"
                      />
                    )}
                  </div>

                  {/* Arrow */}
                  <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                </div>
              </MobileCard>
            </motion.div>
          ))}
        </div>
      ) : (
        <MobileEmptyState
          icon={<Calendar />}
          title="No visits yet"
          description="Complete an analysis to see your visit history"
        />
      )}
    </motion.div>
  );
};
