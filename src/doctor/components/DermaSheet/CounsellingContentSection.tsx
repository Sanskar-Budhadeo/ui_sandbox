import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2, Sparkles, AlertTriangle, CheckCircle, HelpCircle, Clock, ShieldAlert } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { CollapsibleSection } from '@/components/ui/CollapsibleSection';

interface CounsellingContentSectionProps {
  caseSheetId?: string;
  counsellingContent: any;
  diagnosis?: string;
  treatmentPlan?: string;
  proceduresPlanned?: string;
  patientName?: string;
  onContentGenerated: (content: any) => void;
}

export const CounsellingContentSection: React.FC<CounsellingContentSectionProps> = ({
  caseSheetId,
  counsellingContent,
  diagnosis,
  treatmentPlan,
  proceduresPlanned,
  patientName,
  onContentGenerated
}) => {
  const [generating, setGenerating] = useState(false);

  const handleGenerate = async () => {
    if (!caseSheetId) {
      toast.error('Please save the case sheet first');
      return;
    }

    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-counselling-content', {
        body: {
          case_sheet_id: caseSheetId,
          diagnosis,
          treatment_plan: treatmentPlan,
          procedures_planned: proceduresPlanned,
          patient_name: patientName
        }
      });

      if (error) throw error;
      if (data?.counselling_content) {
        onContentGenerated(data.counselling_content);
        toast.success('Counselling content generated');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to generate counselling content');
    } finally {
      setGenerating(false);
    }
  };

  if (!counsellingContent) {
    return (
      <div className="text-center py-6 space-y-3">
        <Sparkles className="h-8 w-8 text-muted-foreground mx-auto" />
        <p className="text-sm text-muted-foreground">No counselling content generated yet</p>
        <Button onClick={handleGenerate} disabled={generating || !caseSheetId} size="sm">
          {generating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Sparkles className="h-4 w-4 mr-2" />}
          Generate AI Counselling Content
        </Button>
        {!caseSheetId && <p className="text-xs text-muted-foreground">Save the case sheet first</p>}
      </div>
    );
  }

  const content = counsellingContent;

  return (
    <div className="space-y-4">
      {/* Regenerate button */}
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={handleGenerate} disabled={generating}>
          {generating ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Sparkles className="h-3 w-3 mr-1" />}
          Regenerate
        </Button>
      </div>

      {/* Procedure Explanation */}
      {content.procedure_explanation && (
        <Card className="border">
          <CardContent className="p-4">
            <h4 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-scoring-excellent" />
              Procedure Explanation
            </h4>
            <p className="text-sm text-muted-foreground whitespace-pre-line">{content.procedure_explanation}</p>
          </CardContent>
        </Card>
      )}

      {/* Expected Outcomes */}
      {content.expected_outcomes && (
        <Card className="border">
          <CardContent className="p-4">
            <h4 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              Expected Outcomes
            </h4>
            <div className="space-y-2 text-sm">
              {content.expected_outcomes.timeline && (
                <div><span className="font-medium">Timeline:</span> <span className="text-muted-foreground">{content.expected_outcomes.timeline}</span></div>
              )}
              {content.expected_outcomes.results && (
                <div><span className="font-medium">Results:</span> <span className="text-muted-foreground">{content.expected_outcomes.results}</span></div>
              )}
              {content.expected_outcomes.success_rate && (
                <div><span className="font-medium">Success Rate:</span> <span className="text-muted-foreground">{content.expected_outcomes.success_rate}</span></div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Risks */}
      {content.risks_and_side_effects?.length > 0 && (
        <Card className="border">
          <CardContent className="p-4">
            <h4 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-scoring-average" />
              Risks & Side Effects
            </h4>
            <div className="space-y-2">
              {content.risks_and_side_effects.map((risk: any, i: number) => (
                <div key={i} className="flex items-start gap-2 text-sm">
                  <Badge variant={risk.severity === 'serious' ? 'destructive' : risk.severity === 'moderate' ? 'secondary' : 'outline'} className="text-[10px] mt-0.5 shrink-0">
                    {risk.severity}
                  </Badge>
                  <span className="text-muted-foreground">{risk.risk}{risk.frequency ? ` (${risk.frequency})` : ''}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Pre & Post Procedure */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {content.pre_procedure_instructions?.length > 0 && (
          <Card className="border">
            <CardContent className="p-4">
              <h4 className="text-sm font-semibold text-foreground mb-2">Pre-Procedure</h4>
              <ul className="space-y-1">
                {content.pre_procedure_instructions.map((item: string, i: number) => (
                  <li key={i} className="text-sm text-muted-foreground flex items-start gap-1.5">
                    <span className="text-primary mt-1">•</span>{item}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
        {content.post_procedure_care?.length > 0 && (
          <Card className="border">
            <CardContent className="p-4">
              <h4 className="text-sm font-semibold text-foreground mb-2">Post-Procedure Care</h4>
              <ul className="space-y-1">
                {content.post_procedure_care.map((item: string, i: number) => (
                  <li key={i} className="text-sm text-muted-foreground flex items-start gap-1.5">
                    <span className="text-scoring-excellent mt-1">•</span>{item}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>

      {/* FAQs */}
      {content.faqs?.length > 0 && (
        <Card className="border">
          <CardContent className="p-4">
            <h4 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-primary" />
              FAQs
            </h4>
            <div className="space-y-3">
              {content.faqs.map((faq: any, i: number) => (
                <div key={i}>
                  <p className="text-sm font-medium text-foreground">Q: {faq.question}</p>
                  <p className="text-sm text-muted-foreground mt-0.5">A: {faq.answer}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {content.generated_at && (
        <p className="text-xs text-muted-foreground text-right">
          Generated: {new Date(content.generated_at).toLocaleString()}
        </p>
      )}
    </div>
  );
};
