import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DatabaseComprehensiveHairAnalysis } from "@/types/database-hair-analysis";
import { normalizeRegion } from "@/utils/hair-analysis-normalizer";
import { MapPin, ZoomIn } from "lucide-react";

interface RegionalHealthVisualProps {
  analysis: DatabaseComprehensiveHairAnalysis;
}

interface RegionData {
  key: string;
  name: string;
  score: number;
  imageUrl?: string | null;
  position: { top: string; left: string };
  summary?: string;
}

export const RegionalHealthVisual: React.FC<RegionalHealthVisualProps> = ({ analysis }) => {
  const [selectedRegion, setSelectedRegion] = useState<RegionData | null>(null);

  const getScoreColor = (score: number) => {
    if (score >= 85) return 'bg-scoring-excellent';
    if (score >= 70) return 'bg-scoring-good';
    if (score >= 50) return 'bg-scoring-average';
    if (score >= 30) return 'bg-scoring-poor';
    return 'bg-scoring-critical';
  };

  const getScoreBorderColor = (score: number) => {
    if (score >= 85) return 'ring-scoring-excellent';
    if (score >= 70) return 'ring-scoring-good';
    if (score >= 50) return 'ring-scoring-average';
    if (score >= 30) return 'ring-scoring-poor';
    return 'ring-scoring-critical';
  };

  const regions: RegionData[] = [
    {
      key: 'frontal',
      name: 'Frontal',
      score: normalizeRegion(analysis.frontal_analysis)?.region_health_score || 75,
      imageUrl: analysis.frontal_image_url,
      position: { top: '15%', left: '50%' },
      summary: normalizeRegion(analysis.frontal_analysis)?.summary || '',
    },
    {
      key: 'crown',
      name: 'Crown',
      score: normalizeRegion(analysis.crown_analysis)?.region_health_score || 75,
      imageUrl: analysis.crown_image_url,
      position: { top: '35%', left: '50%' },
      summary: normalizeRegion(analysis.crown_analysis)?.summary || '',
    },
    {
      key: 'left',
      name: 'Left Side',
      score: normalizeRegion(analysis.left_side_analysis)?.region_health_score || 75,
      imageUrl: analysis.left_side_image_url,
      position: { top: '50%', left: '20%' },
      summary: normalizeRegion(analysis.left_side_analysis)?.summary || '',
    },
    {
      key: 'right',
      name: 'Right Side',
      score: normalizeRegion(analysis.right_side_analysis)?.region_health_score || 75,
      imageUrl: analysis.right_side_image_url,
      position: { top: '50%', left: '80%' },
      summary: normalizeRegion(analysis.right_side_analysis)?.summary || '',
    },
    {
      key: 'back',
      name: 'Back',
      score: normalizeRegion(analysis.back_analysis)?.region_health_score || 75,
      imageUrl: analysis.back_image_url,
      position: { top: '70%', left: '50%' },
      summary: normalizeRegion(analysis.back_analysis)?.summary || '',
    },
  ];

  // Find most affected region
  const mostAffected = regions.reduce((min, r) => r.score < min.score ? r : min, regions[0]);

  return (
    <>
      <Card className="border shadow-sm">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-semibold flex items-center gap-2">
              <MapPin className="h-5 w-5 text-primary" />
              Regional Health Map
            </CardTitle>
            <Badge variant="outline" className="text-xs">
              Most Affected: {mostAffected.name} ({mostAffected.score}/100)
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {/* Visual Scalp Map */}
          <div className="relative h-64 bg-gradient-to-b from-muted/50 to-muted/20 rounded-xl border border-border overflow-hidden">
            {/* Head outline shape */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-40 h-52 rounded-[50%] border-2 border-dashed border-muted-foreground/30" />
            </div>

            {/* Region nodes */}
            {regions.map((region) => (
              <button
                key={region.key}
                onClick={() => setSelectedRegion(region)}
                className="absolute transform -translate-x-1/2 -translate-y-1/2 group cursor-pointer"
                style={{ top: region.position.top, left: region.position.left }}
              >
                <div 
                  className={`
                    w-14 h-14 rounded-full flex flex-col items-center justify-center
                    ${getScoreColor(region.score)} text-white font-bold text-sm
                    ring-4 ${getScoreBorderColor(region.score)} ring-opacity-50
                    shadow-lg transition-all duration-200
                    hover:scale-110 hover:ring-opacity-100
                  `}
                >
                  <span>{region.score}</span>
                </div>
                <div className="absolute -bottom-5 left-1/2 transform -translate-x-1/2 whitespace-nowrap">
                  <span className="text-xs font-medium text-foreground bg-background/80 px-1 rounded">
                    {region.name}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* Legend */}
          <div className="flex items-center justify-center gap-4 mt-6 pt-4 border-t border-border">
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded-full bg-scoring-excellent" />
              <span className="text-xs text-muted-foreground">85+</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded-full bg-scoring-good" />
              <span className="text-xs text-muted-foreground">70-84</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded-full bg-scoring-average" />
              <span className="text-xs text-muted-foreground">50-69</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded-full bg-scoring-poor" />
              <span className="text-xs text-muted-foreground">&lt;50</span>
            </div>
            <div className="ml-4 text-xs text-muted-foreground italic">
              Click region for details
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Region Detail Modal */}
      <Dialog open={!!selectedRegion} onOpenChange={() => setSelectedRegion(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className={`w-4 h-4 rounded-full ${selectedRegion ? getScoreColor(selectedRegion.score) : ''}`} />
              {selectedRegion?.name} Region
              <Badge variant="outline">{selectedRegion?.score}/100</Badge>
            </DialogTitle>
          </DialogHeader>
          
          {selectedRegion && (
            <div className="space-y-4">
              {/* Region Image */}
              {selectedRegion.imageUrl && (
                <div className="relative rounded-lg overflow-hidden bg-muted aspect-video">
                  <img 
                    src={selectedRegion.imageUrl} 
                    alt={`${selectedRegion.name} region`}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-2 right-2">
                    <Badge className={getScoreColor(selectedRegion.score)}>
                      {selectedRegion.score}/100
                    </Badge>
                  </div>
                </div>
              )}
              
              {/* Summary */}
              {selectedRegion.summary && (
                <div className="p-3 bg-muted rounded-lg">
                  <p className="text-sm text-foreground">{selectedRegion.summary}</p>
                </div>
              )}

              {/* Score Interpretation */}
              <div className="p-3 border rounded-lg">
                <div className="text-sm font-medium mb-1">Score Interpretation</div>
                <p className="text-sm text-muted-foreground">
                  {selectedRegion.score >= 85 && "Excellent condition. Maintain current care routine."}
                  {selectedRegion.score >= 70 && selectedRegion.score < 85 && "Good condition with minor areas for improvement."}
                  {selectedRegion.score >= 50 && selectedRegion.score < 70 && "Moderate concerns detected. Consider targeted treatment."}
                  {selectedRegion.score < 50 && "Needs attention. Professional consultation recommended."}
                </p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};
