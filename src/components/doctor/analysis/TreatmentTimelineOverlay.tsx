import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { 
  Calendar, 
  TrendingUp, 
  Activity, 
  CheckCircle2, 
  Clock, 
  Target,
  Zap,
  BarChart3
} from 'lucide-react';

interface TreatmentEvent {
  id: string;
  date: string;
  type: 'treatment' | 'assessment' | 'follow_up';
  title: string;
  description: string;
  effectiveness_score?: number;
  medications?: string[];
  procedures?: string[];
  notes?: string;
}

interface TreatmentTimelineProps {
  events: TreatmentEvent[];
  overallProgress: {
    improvement_score: number;
    treatment_effectiveness: string;
    next_assessment_date?: string;
  };
}

export const TreatmentTimelineOverlay = ({
  events,
  overallProgress
}: TreatmentTimelineProps) => {
  const getEventIcon = (type: string) => {
    switch (type) {
      case 'treatment':
        return <Zap className="w-4 h-4 text-category-medicine" />;
      case 'assessment':
        return <BarChart3 className="w-4 h-4 text-category-cosmetic" />;
      case 'follow_up':
        return <CheckCircle2 className="w-4 h-4 text-category-skin" />;
      default:
        return <Activity className="w-4 h-4 text-muted-foreground" />;
    }
  };

  const getEventColor = (type: string) => {
    switch (type) {
      case 'treatment':
        return 'border-category-medicine bg-category-medicine-light';
      case 'assessment':
        return 'border-category-cosmetic bg-category-cosmetic-light';
      case 'follow_up':
        return 'border-category-skin bg-category-skin-light';
      default:
        return 'border-muted bg-muted/20';
    }
  };

  const getProgressColor = (score: number) => {
    if (score >= 80) return 'bg-scoring-excellent';
    if (score >= 60) return 'bg-scoring-good';
    if (score >= 40) return 'bg-scoring-average';
    if (score >= 20) return 'bg-scoring-poor';
    return 'bg-scoring-critical';
  };

  const getProgressTextColor = (score: number) => {
    if (score >= 80) return 'text-scoring-excellent';
    if (score >= 60) return 'text-scoring-good';
    if (score >= 40) return 'text-scoring-average';
    if (score >= 20) return 'text-scoring-poor';
    return 'text-scoring-critical';
  };

  const sortedEvents = [...events].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  return (
    <div className="space-y-6">
      {/* Overall Progress */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            Treatment Progress Overview
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Improvement Score */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Overall Improvement</span>
                <span className={`text-sm font-bold ${getProgressTextColor(overallProgress.improvement_score)}`}>
                  {overallProgress.improvement_score}%
                </span>
              </div>
              <Progress 
                value={overallProgress.improvement_score} 
                className="h-2"
              />
            </div>

            {/* Treatment Effectiveness */}
            <div className="space-y-2">
              <span className="text-sm font-medium">Treatment Effectiveness</span>
              <Badge variant="secondary" className="w-full justify-center">
                {overallProgress.treatment_effectiveness}
              </Badge>
            </div>

            {/* Next Assessment */}
            {overallProgress.next_assessment_date && (
              <div className="space-y-2">
                <span className="text-sm font-medium">Next Assessment</span>
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm">
                    {new Date(overallProgress.next_assessment_date).toLocaleDateString()}
                  </span>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Treatment Timeline */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-primary" />
            Treatment Timeline
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="relative">
            {/* Timeline Line */}
            <div className="absolute left-6 top-0 bottom-0 w-px bg-border"></div>

            {/* Timeline Events */}
            <div className="space-y-6">
              {sortedEvents.map((event, index) => (
                <div key={event.id} className="relative flex items-start gap-4">
                  {/* Event Icon */}
                  <div className={`
                    relative z-10 flex items-center justify-center w-12 h-12 rounded-full border-2
                    ${getEventColor(event.type)}
                  `}>
                    {getEventIcon(event.type)}
                  </div>

                  {/* Event Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-sm font-medium">{event.title}</h4>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Clock className="w-3 h-3" />
                        {new Date(event.date).toLocaleDateString()}
                      </div>
                    </div>

                    <p className="text-sm text-muted-foreground mb-3">
                      {event.description}
                    </p>

                    {/* Event Details */}
                    <div className="space-y-3">
                      {/* Effectiveness Score */}
                      {event.effectiveness_score !== undefined && (
                        <div className="flex items-center gap-3">
                          <Target className="w-4 h-4 text-muted-foreground" />
                          <div className="flex-1">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-medium">Effectiveness</span>
                              <span className={`text-xs font-bold ${getProgressTextColor(event.effectiveness_score)}`}>
                                {event.effectiveness_score}%
                              </span>
                            </div>
                            <Progress value={event.effectiveness_score} className="h-1" />
                          </div>
                        </div>
                      )}

                      {/* Medications */}
                      {event.medications && event.medications.length > 0 && (
                        <div className="space-y-1">
                          <span className="text-xs font-medium text-muted-foreground">Medications:</span>
                          <div className="flex flex-wrap gap-1">
                            {event.medications.map((medication, idx) => (
                              <Badge key={idx} variant="outline" className="text-xs">
                                {medication}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Procedures */}
                      {event.procedures && event.procedures.length > 0 && (
                        <div className="space-y-1">
                          <span className="text-xs font-medium text-muted-foreground">Procedures:</span>
                          <div className="flex flex-wrap gap-1">
                            {event.procedures.map((procedure, idx) => (
                              <Badge key={idx} variant="secondary" className="text-xs">
                                {procedure}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Notes */}
                      {event.notes && (
                        <div className="p-2 bg-muted/50 rounded text-xs">
                          <span className="font-medium">Notes: </span>
                          {event.notes}
                        </div>
                      )}
                    </div>

                    {/* Separator */}
                    {index < sortedEvents.length - 1 && (
                      <Separator className="mt-4" />
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* No Events Message */}
            {sortedEvents.length === 0 && (
              <div className="text-center py-8">
                <Activity className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">No Treatment Events</h3>
                <p className="text-muted-foreground">
                  Treatment timeline will appear here once events are recorded.
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};