/**
 * DonorAreaAssessment Component
 * 
 * Evaluates donor area suitability for hair transplant procedures.
 * Displays density, extractability score, and estimated graft yield.
 */

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { DONOR_EXTRACTABILITY } from '@/constants/clinical-terminology';
import { Scissors, AlertTriangle, CheckCircle2, Info, Target } from 'lucide-react';

export interface DonorAreaData {
  donorDensity: number; // follicles per cm²
  extractabilityScore: number; // 1-10
  estimatedGraftYield: number;
  depletionRisk: 'low' | 'moderate' | 'high';
  hairCaliberMicrons?: number;
  scarringPotential?: 'minimal' | 'moderate' | 'high';
  laxity?: 'tight' | 'normal' | 'loose';
  previousExtractions?: number;
  maxSafeExtractions?: number;
}

interface DonorAreaAssessmentProps {
  data: DonorAreaData;
  showTransplantRecommendation?: boolean;
}

const getExtractabilityGrade = (score: number) => {
  if (score >= 9) return DONOR_EXTRACTABILITY.excellent;
  if (score >= 7) return DONOR_EXTRACTABILITY.good;
  if (score >= 5) return DONOR_EXTRACTABILITY.moderate;
  if (score >= 3) return DONOR_EXTRACTABILITY.limited;
  return DONOR_EXTRACTABILITY.poor;
};

const getDensityStatus = (density: number): { label: string; color: string; description: string } => {
  if (density >= 100) return { label: 'Excellent', color: 'scoring-excellent', description: 'Optimal density for FUE/FUT' };
  if (density >= 80) return { label: 'Good', color: 'scoring-good', description: 'Suitable for most procedures' };
  if (density >= 60) return { label: 'Moderate', color: 'scoring-average', description: 'May require staged approach' };
  if (density >= 40) return { label: 'Limited', color: 'scoring-poor', description: 'Conservative extraction recommended' };
  return { label: 'Insufficient', color: 'scoring-critical', description: 'Alternative options should be considered' };
};

const getDepletionColor = (risk: string): string => {
  if (risk === 'low') return 'bg-scoring-excellent text-white';
  if (risk === 'moderate') return 'bg-scoring-average text-white';
  return 'bg-scoring-poor text-white';
};

export const DonorAreaAssessment: React.FC<DonorAreaAssessmentProps> = ({
  data,
  showTransplantRecommendation = true
}) => {
  const extractabilityGrade = getExtractabilityGrade(data.extractabilityScore);
  const densityStatus = getDensityStatus(data.donorDensity);
  
  // Calculate transplant candidacy score (0-100)
  const candidacyScore = Math.round(
    (data.extractabilityScore * 10) * 0.4 +
    Math.min((data.donorDensity / 100) * 100, 100) * 0.4 +
    (data.depletionRisk === 'low' ? 100 : data.depletionRisk === 'moderate' ? 60 : 30) * 0.2
  );

  const getCandidacyLabel = (score: number): string => {
    if (score >= 80) return 'Excellent Candidate';
    if (score >= 65) return 'Good Candidate';
    if (score >= 50) return 'Moderate Candidate';
    if (score >= 35) return 'Limited Candidate';
    return 'Poor Candidate';
  };

  const remainingGrafts = data.maxSafeExtractions 
    ? data.maxSafeExtractions - (data.previousExtractions || 0)
    : data.estimatedGraftYield;

  return (
    <Card className="border-border">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <Scissors className="w-5 h-5 text-category-hair" />
            Donor Area Assessment
          </CardTitle>
          <Badge className={getDepletionColor(data.depletionRisk)}>
            {data.depletionRisk.charAt(0).toUpperCase() + data.depletionRisk.slice(1)} Depletion Risk
          </Badge>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Key Metrics Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {/* Density */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="p-3 bg-muted/50 rounded-lg text-center cursor-help">
                  <div className="text-2xl font-bold text-foreground">{data.donorDensity}</div>
                  <div className="text-xs text-muted-foreground">FU/cm²</div>
                  <Badge variant="outline" className={`mt-1 text-[10px] text-${densityStatus.color}`}>
                    {densityStatus.label}
                  </Badge>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p className="text-sm">{densityStatus.description}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {/* Extractability */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="p-3 bg-muted/50 rounded-lg text-center cursor-help">
                  <div className="text-2xl font-bold text-foreground">{data.extractabilityScore}/10</div>
                  <div className="text-xs text-muted-foreground">Extractability</div>
                  <Badge variant="outline" className={`mt-1 text-[10px] text-${extractabilityGrade.color}`}>
                    {extractabilityGrade.label}
                  </Badge>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p className="text-sm">Expected yield: {extractabilityGrade.graftsPerCm2} grafts/cm²</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {/* Graft Yield */}
          <div className="p-3 bg-muted/50 rounded-lg text-center">
            <div className="text-2xl font-bold text-foreground">{data.estimatedGraftYield.toLocaleString()}</div>
            <div className="text-xs text-muted-foreground">Est. Grafts</div>
            <Badge variant="outline" className="mt-1 text-[10px]">
              Available
            </Badge>
          </div>

          {/* Hair Caliber (if available) */}
          {data.hairCaliberMicrons ? (
            <div className="p-3 bg-muted/50 rounded-lg text-center">
              <div className="text-2xl font-bold text-foreground">{data.hairCaliberMicrons}</div>
              <div className="text-xs text-muted-foreground">μm Caliber</div>
              <Badge variant="outline" className="mt-1 text-[10px]">
                {data.hairCaliberMicrons >= 70 ? 'Thick' : data.hairCaliberMicrons >= 50 ? 'Normal' : 'Fine'}
              </Badge>
            </div>
          ) : (
            <div className="p-3 bg-muted/50 rounded-lg text-center">
              <div className="text-2xl font-bold text-foreground">{remainingGrafts.toLocaleString()}</div>
              <div className="text-xs text-muted-foreground">Remaining</div>
              <Badge variant="outline" className="mt-1 text-[10px]">
                Capacity
              </Badge>
            </div>
          )}
        </div>

        {/* Transplant Candidacy Score */}
        {showTransplantRecommendation && (
          <div className="p-4 border border-border rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-primary" />
                <span className="font-medium text-sm">Transplant Candidacy</span>
              </div>
              <Badge className={`${
                candidacyScore >= 80 ? 'bg-scoring-excellent' :
                candidacyScore >= 65 ? 'bg-scoring-good' :
                candidacyScore >= 50 ? 'bg-scoring-average' : 'bg-scoring-poor'
              } text-white`}>
                {getCandidacyLabel(candidacyScore)}
              </Badge>
            </div>
            
            <Progress value={candidacyScore} className="h-2" />
            
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Score: {candidacyScore}/100</span>
              <span>Based on density, extractability, and depletion risk</span>
            </div>
          </div>
        )}

        {/* Additional Parameters */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          {data.laxity && (
            <div className="flex items-center gap-2 p-2 bg-muted/30 rounded text-xs">
              <span className="text-muted-foreground">Laxity:</span>
              <span className="font-medium capitalize">{data.laxity}</span>
            </div>
          )}
          
          {data.scarringPotential && (
            <div className="flex items-center gap-2 p-2 bg-muted/30 rounded text-xs">
              <span className="text-muted-foreground">Scarring:</span>
              <span className={`font-medium capitalize ${
                data.scarringPotential === 'minimal' ? 'text-scoring-excellent' :
                data.scarringPotential === 'moderate' ? 'text-scoring-average' : 'text-scoring-poor'
              }`}>
                {data.scarringPotential}
              </span>
            </div>
          )}
          
          {data.previousExtractions !== undefined && (
            <div className="flex items-center gap-2 p-2 bg-muted/30 rounded text-xs">
              <span className="text-muted-foreground">Prior Extractions:</span>
              <span className="font-medium">{data.previousExtractions.toLocaleString()}</span>
            </div>
          )}
        </div>

        {/* Warnings/Recommendations */}
        {data.depletionRisk === 'high' && (
          <div className="flex items-start gap-2 p-3 bg-scoring-poor/10 border border-scoring-poor/20 rounded-lg">
            <AlertTriangle className="w-4 h-4 text-scoring-poor flex-shrink-0 mt-0.5" />
            <div className="text-xs">
              <span className="font-medium text-scoring-poor">High Depletion Risk: </span>
              <span className="text-muted-foreground">
                Conservative extraction approach recommended. Consider alternative coverage options or staged procedures.
              </span>
            </div>
          </div>
        )}

        {candidacyScore >= 80 && (
          <div className="flex items-start gap-2 p-3 bg-scoring-excellent/10 border border-scoring-excellent/20 rounded-lg">
            <CheckCircle2 className="w-4 h-4 text-scoring-excellent flex-shrink-0 mt-0.5" />
            <div className="text-xs">
              <span className="font-medium text-scoring-excellent">Excellent Donor Characteristics: </span>
              <span className="text-muted-foreground">
                Patient is a suitable candidate for both FUE and FUT procedures with expected good outcomes.
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
