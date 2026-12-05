/**
 * MiniaturizationHeatMap Component
 * 
 * Visual scalp map showing hair miniaturization severity across regions.
 * Critical for AGA (Androgenetic Alopecia) diagnosis and treatment planning.
 */

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { getMiniaturizationGrade, MINIATURIZATION_GRADES, getSaltScore, SEVERITY_SCALES } from '@/constants/clinical-terminology';
import { Scan, AlertTriangle, Info } from 'lucide-react';

export interface RegionMiniaturization {
  region: 'frontal' | 'crown' | 'left_temporal' | 'right_temporal' | 'vertex' | 'occipital';
  miniaturizationPercentage: number;
  terminalVellusRatio: string; // e.g., "4:1"
  follicleCount?: number;
  progressionVelocity?: 'stable' | 'slow' | 'moderate' | 'rapid';
}

interface MiniaturizationHeatMapProps {
  regions: RegionMiniaturization[];
  overallMiniaturization?: number;
  classification?: string; // e.g., "Norwood III" or "Ludwig II"
}

const regionPositions: Record<string, { top: string; left: string; width: string; height: string }> = {
  frontal: { top: '8%', left: '30%', width: '40%', height: '18%' },
  crown: { top: '28%', left: '35%', width: '30%', height: '22%' },
  left_temporal: { top: '25%', left: '8%', width: '20%', height: '30%' },
  right_temporal: { top: '25%', left: '72%', width: '20%', height: '30%' },
  vertex: { top: '52%', left: '30%', width: '40%', height: '20%' },
  occipital: { top: '74%', left: '25%', width: '50%', height: '20%' }
};

const getRegionLabel = (region: string): string => {
  const labels: Record<string, string> = {
    frontal: 'Frontal',
    crown: 'Crown',
    left_temporal: 'Left Temple',
    right_temporal: 'Right Temple',
    vertex: 'Vertex',
    occipital: 'Occipital (Donor)'
  };
  return labels[region] || region;
};

const getHeatColor = (percentage: number): string => {
  if (percentage <= 15) return 'bg-scoring-excellent/70';
  if (percentage <= 30) return 'bg-scoring-good/70';
  if (percentage <= 50) return 'bg-scoring-average/70';
  if (percentage <= 75) return 'bg-scoring-poor/70';
  return 'bg-scoring-critical/70';
};

const getTextColor = (percentage: number): string => {
  if (percentage <= 15) return 'text-scoring-excellent';
  if (percentage <= 30) return 'text-scoring-good';
  if (percentage <= 50) return 'text-scoring-average';
  if (percentage <= 75) return 'text-scoring-poor';
  return 'text-scoring-critical';
};

export const MiniaturizationHeatMap: React.FC<MiniaturizationHeatMapProps> = ({
  regions,
  overallMiniaturization,
  classification
}) => {
  // Calculate overall if not provided
  const calculatedOverall = overallMiniaturization ?? 
    Math.round(regions.reduce((sum, r) => sum + r.miniaturizationPercentage, 0) / regions.length);
  
  const overallGrade = getMiniaturizationGrade(calculatedOverall);
  const saltScore = getSaltScore(calculatedOverall);
  const saltDetails = SEVERITY_SCALES.SALT[saltScore];

  // Find regions requiring attention
  const concerningRegions = regions.filter(r => r.miniaturizationPercentage > 30);
  const rapidProgression = regions.filter(r => r.progressionVelocity === 'rapid');

  return (
    <Card className="border-border">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <Scan className="w-5 h-5 text-category-hair" />
            Follicle Miniaturization Map
          </CardTitle>
          <div className="flex items-center gap-2">
            {classification && (
              <Badge variant="outline" className="text-xs">
                {classification}
              </Badge>
            )}
            <Badge className={`${saltDetails.color === 'scoring-excellent' ? 'bg-scoring-excellent' : 
              saltDetails.color === 'scoring-good' ? 'bg-scoring-good' : 
              saltDetails.color === 'scoring-average' ? 'bg-scoring-average' : 
              saltDetails.color === 'scoring-poor' ? 'bg-scoring-poor' : 'bg-scoring-critical'} text-white`}>
              SALT {saltScore}
            </Badge>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Overall Summary */}
        <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
          <div>
            <div className="text-sm text-muted-foreground">Overall Miniaturization</div>
            <div className={`text-2xl font-bold ${getTextColor(calculatedOverall)}`}>
              {calculatedOverall}%
            </div>
            <div className="text-xs text-muted-foreground">{overallGrade.label}</div>
          </div>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <Info className="w-4 h-4 text-muted-foreground" />
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">
                <p className="text-sm">{overallGrade.description}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        {/* Scalp Heat Map Visualization */}
        <div className="relative w-full aspect-[1.2/1] bg-muted/30 rounded-lg overflow-hidden">
          {/* Scalp outline (simplified) */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-[70%] h-[90%] rounded-[50%_50%_45%_45%] border-2 border-border bg-background/50" />
          </div>
          
          {/* Region heat zones */}
          {regions.map((region) => {
            const position = regionPositions[region.region];
            if (!position) return null;
            
            const grade = getMiniaturizationGrade(region.miniaturizationPercentage);
            
            return (
              <TooltipProvider key={region.region}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div
                      className={`absolute ${getHeatColor(region.miniaturizationPercentage)} rounded-lg border border-white/30 cursor-pointer hover:scale-105 transition-transform flex items-center justify-center`}
                      style={{
                        top: position.top,
                        left: position.left,
                        width: position.width,
                        height: position.height
                      }}
                    >
                      <div className="text-center">
                        <div className={`text-sm font-bold ${region.miniaturizationPercentage > 50 ? 'text-white' : 'text-foreground'}`}>
                          {region.miniaturizationPercentage}%
                        </div>
                        <div className={`text-[10px] ${region.miniaturizationPercentage > 50 ? 'text-white/80' : 'text-muted-foreground'}`}>
                          {region.terminalVellusRatio}
                        </div>
                      </div>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    <div className="space-y-1">
                      <p className="font-semibold">{getRegionLabel(region.region)}</p>
                      <p className="text-sm">Miniaturization: {region.miniaturizationPercentage}%</p>
                      <p className="text-sm">T:V Ratio: {region.terminalVellusRatio}</p>
                      {region.follicleCount && (
                        <p className="text-sm">Follicles: {region.follicleCount}/cm²</p>
                      )}
                      {region.progressionVelocity && (
                        <p className="text-sm">Progression: {region.progressionVelocity}</p>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">{grade.description}</p>
                    </div>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
          {Object.entries(MINIATURIZATION_GRADES).map(([key, grade]) => (
            <div key={key} className="flex items-center gap-1">
              <div className={`w-3 h-3 rounded ${
                grade.color === 'scoring-excellent' ? 'bg-scoring-excellent' :
                grade.color === 'scoring-good' ? 'bg-scoring-good' :
                grade.color === 'scoring-average' ? 'bg-scoring-average' :
                grade.color === 'scoring-poor' ? 'bg-scoring-poor' : 'bg-scoring-critical'
              }`} />
              <span className="text-muted-foreground">{grade.range}</span>
            </div>
          ))}
        </div>

        {/* Alerts */}
        {(concerningRegions.length > 0 || rapidProgression.length > 0) && (
          <div className="space-y-2">
            {rapidProgression.length > 0 && (
              <div className="flex items-start gap-2 p-2 bg-scoring-poor/10 border border-scoring-poor/20 rounded-lg">
                <AlertTriangle className="w-4 h-4 text-scoring-poor flex-shrink-0 mt-0.5" />
                <div className="text-xs">
                  <span className="font-medium text-scoring-poor">Rapid Progression Detected: </span>
                  <span className="text-muted-foreground">
                    {rapidProgression.map(r => getRegionLabel(r.region)).join(', ')}
                  </span>
                </div>
              </div>
            )}
            
            {concerningRegions.length > 0 && (
              <div className="flex items-start gap-2 p-2 bg-scoring-average/10 border border-scoring-average/20 rounded-lg">
                <Info className="w-4 h-4 text-scoring-average flex-shrink-0 mt-0.5" />
                <div className="text-xs">
                  <span className="font-medium text-scoring-average">Treatment Priority: </span>
                  <span className="text-muted-foreground">
                    {concerningRegions.map(r => `${getRegionLabel(r.region)} (${r.miniaturizationPercentage}%)`).join(', ')}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
