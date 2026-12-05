import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { 
  Eye, 
  FileText,
  Microscope,
  Camera,
  CheckCircle,
  Maximize2
} from "lucide-react";
import { getScoringLabel, getScoringTextColor } from "@/components/ui/scoring-colors";
import { extractRegionalMetrics } from "@/lib/hair-analysis-extractor";
import { marked } from "marked";
import DOMPurify from "dompurify";

interface IndividualImageAnalysisTabProps {
  regionName: string;
  analysis: any;
  imageUrl?: string;
}

export const IndividualImageAnalysisTab: React.FC<IndividualImageAnalysisTabProps> = ({ 
  regionName, 
  analysis, 
  imageUrl 
}) => {
  const [isImageExpanded, setIsImageExpanded] = useState(false);
  const healthScore = analysis?.region_health_score || analysis?.health_score || 75;
  const clinicalDescription = analysis?.clinical_description || analysis?.description || "";
  const keyFindings = analysis?.key_findings || analysis?.findings || [];
  const recommendations = analysis?.recommended_actions || analysis?.recommendations || [];
  
  // Extract regional metrics using centralized utility
  const metrics = extractRegionalMetrics(analysis);
  
  // Parse and sanitize markdown for clinical description
  const renderMarkdown = (text: string) => {
    if (!text) return "";
    const rawHtml = marked(text) as string;
    return DOMPurify.sanitize(rawHtml);
  };

  return (
    <div className="space-y-6">
      {/* Region Header with Image */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Camera className="h-5 w-5 text-category-hair" />
              {regionName} Region
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-2xl font-bold ${getScoringTextColor(healthScore)}`}>
                {healthScore}
              </span>
              <Badge className={`
                ${healthScore >= 85 ? 'bg-scoring-excellent text-white' : 
                  healthScore >= 70 ? 'bg-scoring-good text-white' : 
                  healthScore >= 50 ? 'bg-scoring-average text-white' :
                  healthScore >= 30 ? 'bg-scoring-poor text-white' :
                  'bg-scoring-critical text-white'}
              `}>
                {getScoringLabel(healthScore)}
              </Badge>
            </div>
          </CardTitle>
          <Progress value={healthScore} className="h-3" />
        </CardHeader>
        
        <CardContent className="space-y-4">
          {/* Image Display */}
          {imageUrl && (
            <div 
              className="relative cursor-pointer group"
              onClick={() => setIsImageExpanded(true)}
            >
              <img 
                src={imageUrl} 
                alt={`${regionName} clinical analysis`}
                className="w-full max-h-64 object-contain rounded-lg border bg-muted transition-opacity group-hover:opacity-80"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                  e.currentTarget.nextElementSibling?.classList.remove('hidden');
                }}
              />
              <div className="hidden w-full h-64 bg-muted rounded-lg border flex items-center justify-center">
                <div className="text-center">
                  <Eye className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-lg font-medium text-muted-foreground">Clinical Image</p>
                  <p className="text-sm text-muted-foreground">Image analysis performed</p>
                </div>
              </div>
              <Badge className="absolute top-3 right-3 bg-background/90 backdrop-blur-sm">
                Clinical Documentation
              </Badge>
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/20 rounded-lg">
                <div className="bg-white/90 rounded-full p-3">
                  <Maximize2 className="w-6 h-6 text-foreground" />
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Clinical Assessment */}
      {clinicalDescription && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-category-hair" />
              Clinical Assessment
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="bg-muted/50 p-6 rounded-lg">
              <div 
                className="text-sm leading-relaxed prose prose-sm max-w-none dark:prose-invert prose-p:my-2 prose-headings:my-3"
                dangerouslySetInnerHTML={{ __html: renderMarkdown(clinicalDescription) }}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Key Findings */}
      {keyFindings.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Microscope className="h-5 w-5 text-category-hair" />
              Key Findings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {keyFindings.map((finding: any, index: number) => (
                <div key={index} className="flex items-start gap-2 p-3 bg-muted/20 rounded-lg">
                  <Microscope className="h-4 w-4 mt-0.5 text-category-hair flex-shrink-0" />
                  <p className="text-sm">
                    {typeof finding === 'string' 
                      ? finding 
                      : finding?.name || finding?.description || JSON.stringify(finding)
                    }
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Regional Recommendations */}
      {recommendations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-category-hair" />
              Targeted Care Recommendations
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {recommendations.map((rec: any, index: number) => (
                <div key={index} className="flex items-start gap-2 p-3 bg-muted/20 rounded-lg">
                  <CheckCircle className="h-4 w-4 mt-0.5 text-scoring-good flex-shrink-0" />
                  <p className="text-sm">
                    {typeof rec === 'string' ? rec : rec?.recommendation || rec?.action || JSON.stringify(rec)}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Image Expansion Dialog */}
      <Dialog open={isImageExpanded} onOpenChange={setIsImageExpanded}>
        <DialogContent className="max-w-6xl p-0">
          <div className="relative w-full h-[90vh]">
            <img 
              src={imageUrl} 
              alt={`${regionName} clinical analysis - expanded view`}
              className="w-full h-full object-contain"
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
