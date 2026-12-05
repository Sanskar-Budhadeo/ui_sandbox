/**
 * LesionCountTracker Component
 * 
 * Displays quantified lesion counts per facial region with color-coded severity.
 * Used in Facial Analysis reports for precise treatment progress tracking.
 */

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { LESION_TYPES, getIgaScore, SEVERITY_SCALES } from '@/constants/clinical-terminology';
import { Circle, CircleDot, AlertTriangle, TrendingDown, TrendingUp, Minus } from 'lucide-react';

export interface LesionCount {
  open: number;
  closed: number;
}

export interface RegionLesionData {
  region: string;
  comedones: LesionCount;
  papules: number;
  pustules: number;
  nodules: number;
  cysts: number;
  pih?: number;
}

interface LesionCountTrackerProps {
  regions: RegionLesionData[];
  previousSession?: RegionLesionData[];
  showTrends?: boolean;
}

const getRegionLabel = (region: string): string => {
  const labels: Record<string, string> = {
    forehead: 'Forehead',
    right_cheek: 'Right Cheek',
    left_cheek: 'Left Cheek',
    nose: 'Nose',
    chin: 'Chin',
    jawline: 'Jawline'
  };
  return labels[region] || region;
};

const getTotalLesions = (data: RegionLesionData): number => {
  return (
    data.comedones.open +
    data.comedones.closed +
    data.papules +
    data.pustules +
    data.nodules +
    data.cysts
  );
};

const getInflammatoryCount = (data: RegionLesionData): number => {
  return data.papules + data.pustules + data.nodules + data.cysts;
};

const getSeverityFromTotal = (total: number): { color: string; label: string } => {
  if (total === 0) return { color: 'bg-scoring-excellent', label: 'Clear' };
  if (total <= 5) return { color: 'bg-scoring-good', label: 'Minimal' };
  if (total <= 15) return { color: 'bg-scoring-average', label: 'Moderate' };
  if (total <= 30) return { color: 'bg-scoring-poor', label: 'Significant' };
  return { color: 'bg-scoring-critical', label: 'Severe' };
};

const TrendIndicator: React.FC<{ current: number; previous: number }> = ({ current, previous }) => {
  const diff = current - previous;
  if (diff === 0) return <Minus className="w-3 h-3 text-muted-foreground" />;
  if (diff < 0) return <TrendingDown className="w-3 h-3 text-scoring-excellent" />;
  return <TrendingUp className="w-3 h-3 text-scoring-poor" />;
};

export const LesionCountTracker: React.FC<LesionCountTrackerProps> = ({
  regions,
  previousSession,
  showTrends = true
}) => {
  // Calculate totals
  const totalComedo = regions.reduce((sum, r) => sum + r.comedones.open + r.comedones.closed, 0);
  const totalInflammatory = regions.reduce((sum, r) => sum + getInflammatoryCount(r), 0);
  const totalAll = regions.reduce((sum, r) => sum + getTotalLesions(r), 0);
  
  // Get IGA score
  const igaScore = getIgaScore(totalAll, totalInflammatory);
  const igaDetails = SEVERITY_SCALES.IGA[igaScore as keyof typeof SEVERITY_SCALES.IGA];

  // Find previous totals for comparison
  const prevTotalAll = previousSession?.reduce((sum, r) => sum + getTotalLesions(r), 0) || 0;

  return (
    <Card className="border-border">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <CircleDot className="w-5 h-5 text-primary" />
            Lesion Quantification
          </CardTitle>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <Badge className={`${igaDetails.color === 'scoring-excellent' ? 'bg-scoring-excellent' : 
                  igaDetails.color === 'scoring-good' ? 'bg-scoring-good' : 
                  igaDetails.color === 'scoring-average' ? 'bg-scoring-average' : 'bg-scoring-poor'} text-white`}>
                  IGA {igaScore}: {igaDetails.label}
                </Badge>
              </TooltipTrigger>
              <TooltipContent>
                <p className="text-sm">{igaDetails.description}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Summary Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-3 bg-muted/50 rounded-lg">
          <div className="text-center">
            <div className="text-2xl font-bold text-foreground">{totalComedo}</div>
            <div className="text-xs text-muted-foreground">Comedones</div>
          </div>
          <div className="text-center border-x border-border">
            <div className="text-2xl font-bold text-foreground">{totalInflammatory}</div>
            <div className="text-xs text-muted-foreground">Inflammatory</div>
          </div>
          <div className="text-center">
            <div className="flex items-center justify-center gap-1">
              <span className="text-2xl font-bold text-foreground">{totalAll}</span>
              {showTrends && previousSession && (
                <TrendIndicator current={totalAll} previous={prevTotalAll} />
              )}
            </div>
            <div className="text-xs text-muted-foreground">Total Load</div>
          </div>
        </div>

        {/* Per-Region Breakdown */}
        <div className="space-y-3">
          {regions.map((region) => {
            const total = getTotalLesions(region);
            const severity = getSeverityFromTotal(total);
            const prevRegion = previousSession?.find(p => p.region === region.region);
            const prevTotal = prevRegion ? getTotalLesions(prevRegion) : 0;

            return (
              <div key={region.region} className="p-3 border border-border rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-sm">{getRegionLabel(region.region)}</span>
                  <div className="flex items-center gap-2">
                    {showTrends && prevRegion && (
                      <TrendIndicator current={total} previous={prevTotal} />
                    )}
                    <Badge variant="outline" className={`${severity.color} text-white text-xs`}>
                      {severity.label}
                    </Badge>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-1 text-xs">
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger className="text-center p-1.5 bg-muted rounded">
                        <div className="font-semibold">{region.comedones.open}</div>
                        <div className="text-muted-foreground text-[10px]">Open</div>
                      </TooltipTrigger>
                      <TooltipContent>Open Comedones (Blackheads)</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger className="text-center p-1.5 bg-muted rounded">
                        <div className="font-semibold">{region.comedones.closed}</div>
                        <div className="text-muted-foreground text-[10px]">Closed</div>
                      </TooltipTrigger>
                      <TooltipContent>Closed Comedones (Whiteheads)</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger className="text-center p-1.5 bg-muted rounded">
                        <div className="font-semibold">{region.papules}</div>
                        <div className="text-muted-foreground text-[10px]">Pap</div>
                      </TooltipTrigger>
                      <TooltipContent>Papules (Small raised bumps)</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger className="text-center p-1.5 bg-muted rounded">
                        <div className="font-semibold">{region.pustules}</div>
                        <div className="text-muted-foreground text-[10px]">Pus</div>
                      </TooltipTrigger>
                      <TooltipContent>Pustules (Pus-filled lesions)</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger className="text-center p-1.5 bg-muted rounded">
                        <div className="font-semibold">{region.nodules}</div>
                        <div className="text-muted-foreground text-[10px]">Nod</div>
                      </TooltipTrigger>
                      <TooltipContent>Nodules (Deep, painful bumps)</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger className="text-center p-1.5 bg-muted rounded">
                        <div className="font-semibold">{region.cysts}</div>
                        <div className="text-muted-foreground text-[10px]">Cyst</div>
                      </TooltipTrigger>
                      <TooltipContent>Cysts (Deep pus-filled lesions)</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>

                {/* Progress bar showing lesion load */}
                <div className="mt-2">
                  <Progress 
                    value={Math.min((total / 50) * 100, 100)} 
                    className="h-1.5"
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* PIH Summary if present */}
        {regions.some(r => r.pih && r.pih > 0) && (
          <div className="p-3 bg-category-skin-light/30 border border-category-skin/20 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="w-4 h-4 text-category-skin" />
              <span className="font-medium text-sm">Post-Inflammatory Hyperpigmentation (PIH)</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {regions.filter(r => r.pih && r.pih > 0).map(region => (
                <Badge key={region.region} variant="outline" className="text-xs">
                  {getRegionLabel(region.region)}: {region.pih} spots
                </Badge>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
