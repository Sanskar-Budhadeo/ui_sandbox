import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { 
  Sparkles, 
  RefreshCw, 
  ChevronDown, 
  ChevronUp,
  ExternalLink,
  AlertCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface AnalysisSummary {
  type: 'facial' | 'hair' | 'skin';
  id: string;
  date: string;
  primaryDiagnosis?: string;
  severity?: string;
  healthScore?: number;
  conditions?: string[];
  keyFindings?: string[];
}

interface PatientMedicalSummaryProps {
  patientId: string;
  latestAnalyses: {
    facial?: {
      id: string;
      date: string;
      primaryDiagnosis?: string;
      severity?: string;
      conditions?: string[];
      keyFindings?: string[];
    };
    hair?: {
      id: string;
      date: string;
      healthScore?: number;
      primaryCondition?: string;
      keyFindings?: string[];
    };
    skin?: {
      id: string;
      date: string;
      healthScore?: number;
      primaryCondition?: string;
    };
  };
  onViewDermaSheet?: () => void;
}

export const PatientMedicalSummary: React.FC<PatientMedicalSummaryProps> = ({
  patientId,
  latestAnalyses,
  onViewDermaSheet,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [consolidatedSummary, setConsolidatedSummary] = useState<string | null>(null);

  // Build analysis list
  const analyses: AnalysisSummary[] = [];
  if (latestAnalyses.facial) {
    analyses.push({
      type: 'facial',
      id: latestAnalyses.facial.id,
      date: latestAnalyses.facial.date,
      primaryDiagnosis: latestAnalyses.facial.primaryDiagnosis,
      severity: latestAnalyses.facial.severity,
      conditions: latestAnalyses.facial.conditions,
      keyFindings: latestAnalyses.facial.keyFindings,
    });
  }
  if (latestAnalyses.hair) {
    analyses.push({
      type: 'hair',
      id: latestAnalyses.hair.id,
      date: latestAnalyses.hair.date,
      primaryDiagnosis: latestAnalyses.hair.primaryCondition,
      healthScore: latestAnalyses.hair.healthScore,
      keyFindings: latestAnalyses.hair.keyFindings,
    });
  }
  if (latestAnalyses.skin) {
    analyses.push({
      type: 'skin',
      id: latestAnalyses.skin.id,
      date: latestAnalyses.skin.date,
      primaryDiagnosis: latestAnalyses.skin.primaryCondition,
      healthScore: latestAnalyses.skin.healthScore,
    });
  }

  const handleGenerateSummary = async () => {
    if (analyses.length === 0) {
      toast.error('No analyses available to summarize');
      return;
    }

    setGenerating(true);
    try {
      const analysisContext = analyses.map(a => ({
        type: a.type,
        date: a.date,
        diagnosis: a.primaryDiagnosis,
        conditions: a.conditions,
        severity: a.severity,
        score: a.healthScore,
        findings: a.keyFindings
      }));

      const { data, error } = await supabase.functions.invoke('medikno-assistant', {
        body: {
          message: `Based on these patient analysis reports, generate a brief clinical summary with: 1) Primary diagnosis 2) Key findings 3) Severity assessment 4) Treatment considerations. Keep it concise and clinically relevant.

Analysis Reports:
${JSON.stringify(analysisContext, null, 2)}`
        }
      });

      if (error) throw error;
      setConsolidatedSummary(data.content || '');
      toast.success('Summary generated');
    } catch (error: any) {
      toast.error('Failed to generate summary');
      console.error(error);
    } finally {
      setGenerating(false);
    }
  };

  if (analyses.length === 0) {
    return (
      <Card className="border-border/50">
        <CardContent className="py-8 text-center">
          <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mx-auto mb-3">
            <AlertCircle className="w-6 h-6 text-muted-foreground" />
          </div>
          <p className="text-sm font-medium text-foreground">No AI Analyses Yet</p>
          <p className="text-xs text-muted-foreground mt-1">
            Start a scan session to generate AI-powered clinical insights
          </p>
        </CardContent>
      </Card>
    );
  }

  const getBadgeVariant = (type: string) => {
    switch (type) {
      case 'facial': return 'bg-category-skin-light text-category-skin';
      case 'hair': return 'bg-category-hair-light text-category-hair';
      case 'skin': return 'bg-category-cosmetic-light text-category-cosmetic';
      default: return '';
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 85) return 'text-scoring-excellent';
    if (score >= 70) return 'text-scoring-good';
    if (score >= 50) return 'text-scoring-average';
    return 'text-scoring-poor';
  };

  return (
    <Card className="border-primary/20 bg-primary/5">
      <CardHeader className="py-3 px-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <CardTitle className="text-sm font-medium">AI Clinical Summary</CardTitle>
            <Badge variant="secondary" className="text-xs">
              {analyses.length} report{analyses.length > 1 ? 's' : ''}
            </Badge>
          </div>
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-7 w-7"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </div>
      </CardHeader>

      {expanded && (
        <CardContent className="pt-0 px-4 pb-4 space-y-3">
          {/* Individual Analyses */}
          <div className="grid gap-2">
            {analyses.map((analysis) => (
              <div 
                key={analysis.id}
                className="p-3 rounded-lg bg-background border text-sm"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <Badge className={cn('text-xs capitalize', getBadgeVariant(analysis.type))}>
                    {analysis.type}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {new Date(analysis.date).toLocaleDateString()}
                  </span>
                </div>
                {analysis.primaryDiagnosis && (
                  <p className="font-medium text-foreground">{analysis.primaryDiagnosis}</p>
                )}
                {analysis.healthScore !== undefined && (
                  <p className="text-sm">
                    <span className="text-muted-foreground">Score: </span>
                    <span className={cn('font-semibold', getScoreColor(analysis.healthScore))}>
                      {analysis.healthScore}%
                    </span>
                  </p>
                )}
                {analysis.severity && (
                  <p className="text-xs text-muted-foreground">
                    Severity: <span className="font-medium">{analysis.severity}</span>
                  </p>
                )}
                {analysis.conditions && analysis.conditions.length > 0 && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Also: {analysis.conditions.slice(0, 2).join(', ')}
                  </p>
                )}
              </div>
            ))}
          </div>

          {/* Consolidated Summary */}
          {consolidatedSummary && (
            <div className="p-3 rounded-lg bg-background border border-primary/30">
              <p className="font-medium text-sm mb-2 text-foreground">AI Summary</p>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                {consolidatedSummary}
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2">
            <Button 
              variant="default" 
              size="sm" 
              className="flex-1"
              onClick={handleGenerateSummary}
              disabled={generating}
            >
              {generating ? (
                <RefreshCw className="h-3 w-3 mr-1.5 animate-spin" />
              ) : (
                <Sparkles className="h-3 w-3 mr-1.5" />
              )}
              {generating ? 'Generating...' : consolidatedSummary ? 'Regenerate' : 'Generate Summary'}
            </Button>
            {onViewDermaSheet && (
              <Button variant="outline" size="sm" onClick={onViewDermaSheet}>
                <ExternalLink className="h-3 w-3 mr-1.5" />
                DermaSheet
              </Button>
            )}
          </div>
        </CardContent>
      )}
    </Card>
  );
};
