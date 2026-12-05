import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Sprout, Pause, ArrowDown } from "lucide-react";

interface GrowthPhaseData {
  anagen?: number;
  catagen?: number;
  telogen?: number;
}

interface GrowthPhaseChartProps {
  data?: GrowthPhaseData;
}

export const GrowthPhaseChart = ({ data = {} }: GrowthPhaseChartProps) => {
  const anagen = data.anagen || 85;
  const catagen = data.catagen || 3;
  const telogen = data.telogen || 12;

  const phases = [
    {
      name: 'Anagen (Growth)',
      value: anagen,
      icon: Sprout,
      color: 'text-scoring-excellent',
      bgColor: 'bg-scoring-excellent',
      description: 'Active growth phase'
    },
    {
      name: 'Catagen (Transition)',
      value: catagen,
      icon: Pause,
      color: 'text-scoring-average',
      bgColor: 'bg-scoring-average',
      description: 'Transitional phase'
    },
    {
      name: 'Telogen (Rest)',
      value: telogen,
      icon: ArrowDown,
      color: 'text-scoring-poor',
      bgColor: 'bg-scoring-poor',
      description: 'Resting phase'
    }
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl flex items-center gap-2">
          <Sprout className="w-5 h-5 text-scoring-excellent" />
          Growth Phase Distribution
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {phases.map((phase, index) => {
            const Icon = phase.icon;
            return (
              <div key={index} className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Icon className={`w-4 h-4 ${phase.color}`} />
                    <span className="font-medium">{phase.name}</span>
                  </div>
                  <span className="text-sm font-medium">{phase.value}%</span>
                </div>
                <Progress value={phase.value} className="h-3" />
                <p className="text-xs text-muted-foreground">{phase.description}</p>
              </div>
            );
          })}
        </div>
        <div className="mt-6 p-4 bg-muted rounded-lg">
          <h4 className="font-medium mb-2">Analysis Summary</h4>
          <p className="text-sm text-muted-foreground">
            {anagen >= 80 
              ? "Healthy distribution with active growth phase dominant."
              : anagen >= 70
              ? "Moderate growth activity. Consider growth-promoting treatments."
              : "Low growth activity detected. Professional consultation recommended."
            }
          </p>
        </div>
      </CardContent>
    </Card>
  );
};