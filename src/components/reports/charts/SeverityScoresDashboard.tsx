import { Progress } from '@/components/ui/progress';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle, TrendingUp, Clock } from 'lucide-react';
import { getScoringTextColor, getScoringBgColor } from '@/components/ui/scoring-colors';

interface SeverityScoresDashboardProps {
  overall_severity: number;
  progression_risk: number;
  treatment_urgency: number;
}

export const SeverityScoresDashboard = ({ 
  overall_severity, 
  progression_risk, 
  treatment_urgency 
}: SeverityScoresDashboardProps) => {
  const scoreCards = [
    {
      title: 'Overall Severity',
      score: overall_severity,
      icon: AlertTriangle,
      description: 'Current condition severity'
    },
    {
      title: 'Progression Risk',
      score: progression_risk,
      icon: TrendingUp,
      description: 'Risk of condition worsening'
    },
    {
      title: 'Treatment Urgency',
      score: treatment_urgency,
      icon: Clock,
      description: 'Urgency for intervention'
    }
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {scoreCards.map((card) => {
        const Icon = card.icon;
        return (
          <Card key={card.title} className="relative overflow-hidden">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <Icon className="h-4 w-4" />
                {card.title}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <span className={`text-2xl font-bold ${getScoringTextColor(card.score)}`}>
                  {card.score}
                </span>
                <span className="text-sm text-muted-foreground">/ 100</span>
              </div>
              <Progress 
                value={card.score} 
                className={`h-2 ${
                  card.score >= 85 ? '[&>div]:bg-green-500' : 
                  card.score >= 70 ? '[&>div]:bg-amber-500' : 
                  card.score >= 50 ? '[&>div]:bg-orange-500' :
                  card.score >= 30 ? '[&>div]:bg-red-500' :
                  '[&>div]:bg-red-600'
                }`}
              />
              <p className="text-xs text-muted-foreground">{card.description}</p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};