import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Activity, Heart, Zap, Shield } from 'lucide-react';
import { getScoringTextColor } from '@/components/ui/scoring-colors';

interface HealthScoreSummaryProps {
  skinScore: number;
  hairScore: number;
  medicineScore: number;
  cosmeticScore: number;
}

export const HealthScoreSummary: React.FC<HealthScoreSummaryProps> = ({
  skinScore,
  hairScore,
  medicineScore,
  cosmeticScore
}) => {
  const scores = [
    { 
      label: 'Skin Health', 
      value: skinScore, 
      icon: Heart, 
      color: 'text-category-skin',
      bgColor: 'bg-category-skin/10'
    },
    { 
      label: 'Hair Health', 
      value: hairScore, 
      icon: Zap, 
      color: 'text-category-hair',
      bgColor: 'bg-category-hair/10'
    },
    { 
      label: 'Medicine Safety', 
      value: medicineScore, 
      icon: Shield, 
      color: 'text-category-medicine',
      bgColor: 'bg-category-medicine/10'
    },
    { 
      label: 'Product Safety', 
      value: cosmeticScore, 
      icon: Shield, 
      color: 'text-category-cosmetic',
      bgColor: 'bg-category-cosmetic/10'
    }
  ];

  const averageScore = Math.round(
    scores.reduce((sum, s) => sum + s.value, 0) / scores.filter(s => s.value > 0).length
  );

  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
      {/* Overall Score - Larger */}
      <Card className="col-span-2 md:col-span-1 bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
        <CardContent className="p-4 text-center">
          <Activity className="h-6 w-6 text-primary mx-auto mb-2" />
          <div className={`text-3xl font-bold ${getScoringTextColor(averageScore)}`}>
            {averageScore}
          </div>
          <div className="text-xs text-muted-foreground mt-1">Overall Health</div>
        </CardContent>
      </Card>

      {/* Individual Scores */}
      {scores.map((score, index) => (
        score.value > 0 && (
          <Card key={index} className={`${score.bgColor} border-${score.color}/20`}>
            <CardContent className="p-3 text-center">
              <score.icon className={`h-4 w-4 ${score.color} mx-auto mb-1`} />
              <div className={`text-xl font-bold ${getScoringTextColor(score.value)}`}>
                {score.value}
              </div>
              <div className="text-xs text-muted-foreground mt-0.5 truncate">
                {score.label}
              </div>
            </CardContent>
          </Card>
        )
      ))}
    </div>
  );
};
