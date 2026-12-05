import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Sun, Cloud, Droplets, Wind } from "lucide-react";
import { getScoringTextColor, getScoringBgColor } from "@/components/ui/scoring-colors";

interface EnvironmentalImpactData {
  uv_exposure?: number;
  pollution_level?: number;
  humidity_impact?: number;
  wind_damage?: number;
}

interface EnvironmentalImpactSectionProps {
  data?: EnvironmentalImpactData;
}

export const EnvironmentalImpactSection = ({ data = {} }: EnvironmentalImpactSectionProps) => {
  const impacts = [
    {
      name: 'UV Exposure',
      value: data.uv_exposure || 65,
      icon: Sun,
      description: 'Sun damage and photoaging effects',
      unit: 'impact level'
    },
    {
      name: 'Pollution Level',
      value: data.pollution_level || 45,
      icon: Cloud,
      description: 'Environmental pollutants exposure',
      unit: 'exposure level'
    },
    {
      name: 'Humidity Impact',
      value: data.humidity_impact || 30,
      icon: Droplets,
      description: 'Moisture environment effects',
      unit: 'stress level'
    },
    {
      name: 'Wind Damage',
      value: data.wind_damage || 25,
      icon: Wind,
      description: 'Mechanical stress from wind',
      unit: 'damage level'
    }
  ];

  const getImpactLevel = (value: number) => {
    if (value <= 30) return 'Low';
    if (value <= 60) return 'Moderate';
    return 'High';
  };

  const getImpactScore = (value: number) => {
    // Invert score for environmental impact (lower is better)
    return 100 - value;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl flex items-center gap-2">
          <Sun className="w-5 h-5 text-scoring-average" />
          Environmental Impact Assessment
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {impacts.map((impact, index) => {
            const Icon = impact.icon;
            const score = getImpactScore(impact.value);
            return (
              <div key={index} className="p-4 border rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Icon className="w-5 h-5 text-muted-foreground" />
                    <h3 className="font-medium">{impact.name}</h3>
                  </div>
                  <Badge 
                    className={`${getScoringTextColor(score)} ${getScoringBgColor(score)}`}
                  >
                    {getImpactLevel(impact.value)}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">{impact.description}</p>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Current {impact.unit}:</span>
                  <span className={`font-medium ${getScoringTextColor(score)}`}>
                    {impact.value}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
        
        <div className="mt-6 p-4 bg-muted rounded-lg">
          <h4 className="font-medium mb-2">Protection Recommendations</h4>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li>• Use UV protection products when outdoors</li>
            <li>• Consider protective hairstyles in windy conditions</li>
            <li>• Use humidity control products in high moisture environments</li>
            <li>• Regular deep conditioning to combat environmental stress</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
};