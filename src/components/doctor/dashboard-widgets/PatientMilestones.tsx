import React from 'react';
import { motion } from 'framer-motion';
import { Award, Star, CheckCircle, Calendar, ChevronRight, PartyPopper } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { MilestoneItem } from '@/hooks/useDoctorDashboardMetrics';

interface PatientMilestonesProps {
  milestones: MilestoneItem[];
}

export const PatientMilestones: React.FC<PatientMilestonesProps> = ({ milestones }) => {
  const navigate = useNavigate();

  const getIcon = (iconType: string) => {
    switch (iconType) {
      case 'award': return Award;
      case 'star': return Star;
      case 'check': return CheckCircle;
      case 'calendar': return Calendar;
      default: return Award;
    }
  };

  const getIconColor = (type: string) => {
    switch (type) {
      case 'completed_treatment': return 'text-scoring-good bg-scoring-good/10';
      case 'new_patient': return 'text-scoring-average bg-scoring-average/10';
      case 'follow_up_due': return 'text-category-cosmetic bg-category-cosmetic/10';
      case 'procedure_complete': return 'text-category-medicine bg-category-medicine/10';
      default: return 'text-primary bg-primary/10';
    }
  };

  if (milestones.length === 0) {
    return (
      <div className="bg-gradient-to-br from-card to-card/50 rounded-xl border border-border/50 p-5 shadow-sm">
        <h2 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
          <PartyPopper className="w-5 h-5 text-scoring-average" />
          Patient Milestones
        </h2>
        <div className="text-center py-8 text-muted-foreground">
          <Award className="w-10 h-10 mx-auto mb-2 opacity-20" />
          <p className="text-sm font-medium">No recent milestones</p>
          <p className="text-xs mt-1">Activity will appear here</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-card to-card/50 rounded-xl border border-border/50 p-5 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
          <PartyPopper className="w-5 h-5 text-scoring-average" />
          Patient Milestones
        </h2>
        <Button
          variant="ghost"
          size="sm"
          className="text-xs text-muted-foreground hover:text-foreground"
          onClick={() => navigate('/doctor/patients')}
        >
          View All
          <ChevronRight className="w-4 h-4 ml-1" />
        </Button>
      </div>

      <div className="space-y-2">
        {milestones.map((milestone, index) => {
          const Icon = getIcon(milestone.icon);
          const colorClass = getIconColor(milestone.type);

          return (
            <motion.div
              key={milestone.id}
              className="flex items-center gap-3 p-2.5 rounded-lg border border-border/30 hover:border-primary/30 hover:bg-primary/5 transition-all cursor-pointer group"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              onClick={() => milestone.patientId && navigate(`/doctor/patient/${milestone.patientId}`)}
            >
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${colorClass}`}>
                <Icon className="w-4 h-4" />
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground truncate group-hover:text-primary transition-colors">
                    {milestone.patientName}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground truncate capitalize">
                  {milestone.description}
                </p>
              </div>

              <span className="text-[10px] text-muted-foreground flex-shrink-0">
                {formatDistanceToNow(new Date(milestone.date), { addSuffix: true })}
              </span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
