import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  Sparkles,
  Package,
  TrendingUp,
  ShieldAlert,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Target,
  Users,
  IndianRupee,
  AlertTriangle,
  Loader2,
  Lightbulb,
  ArrowRight,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface SalesIntelligence {
  recommended_packages: Array<{
    package_name: string;
    package_id?: string;
    reason: string;
    confidence: number;
  }>;
  cross_sell_treatments: Array<{
    treatment_name: string;
    reason: string;
    synergy_with?: string;
  }>;
  conversion_probability: {
    score: number;
    factors: string[];
    recommendation: string;
  };
  membership_upgrade?: {
    suggested: boolean;
    reason: string;
    estimated_savings?: string;
  };
  dynamic_pricing: {
    suggestion: string;
    discount_recommendation: number;
    rationale: string;
  };
  refund_risk: {
    score: number;
    factors: string[];
    mitigation: string;
  };
  repeat_visit_probability: {
    score: number;
    predicted_next_visit: string;
    engagement_tips: string[];
  };
  patient_summary?: string;
}

interface AiSalesInsightsPanelProps {
  patientId: string;
  clinicId: string;
  patientName?: string;
  onSelectPackage?: (packageId: string) => void;
  compact?: boolean;
}

function getScoreColor(score: number): string {
  if (score >= 75) return 'text-scoring-excellent';
  if (score >= 50) return 'text-scoring-good';
  if (score >= 30) return 'text-scoring-average';
  return 'text-scoring-poor';
}

function getScoreBg(score: number): string {
  if (score >= 75) return 'bg-scoring-excellent';
  if (score >= 50) return 'bg-scoring-good';
  if (score >= 30) return 'bg-scoring-average';
  return 'bg-scoring-poor';
}

function getScoreLabel(score: number): string {
  if (score >= 75) return 'High';
  if (score >= 50) return 'Moderate';
  if (score >= 30) return 'Low';
  return 'Very Low';
}

function getRiskBg(score: number): string {
  if (score >= 70) return 'bg-scoring-poor';
  if (score >= 40) return 'bg-scoring-average';
  return 'bg-scoring-excellent';
}

export const AiSalesInsightsPanel: React.FC<AiSalesInsightsPanelProps> = ({
  patientId,
  clinicId,
  patientName,
  onSelectPackage,
  compact = false,
}) => {
  const [intelligence, setIntelligence] = useState<SalesIntelligence | null>(null);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(!compact);

  const generateInsights = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-sales-intelligence', {
        body: { patient_id: patientId, clinic_id: clinicId },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      setIntelligence(data.intelligence);
      setExpanded(true);
    } catch (err: any) {
      console.error('AI Sales Intelligence error:', err);
      toast.error(err.message || 'Failed to generate sales insights');
    } finally {
      setLoading(false);
    }
  };

  if (!intelligence) {
    return (
      <Card className="border-dashed border-primary/30">
        <CardContent className="flex flex-col items-center justify-center py-6 gap-3">
          <Sparkles className="h-8 w-8 text-primary/50" />
          <div className="text-center">
            <p className="font-medium text-sm">AI Sales Intelligence</p>
            <p className="text-xs text-muted-foreground mt-1">
              Get AI-powered package recommendations, conversion predictions & pricing insights
              {patientName && ` for ${patientName}`}
            </p>
          </div>
          <Button onClick={generateInsights} disabled={loading} size="sm" className="gap-2">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {loading ? 'Analyzing...' : 'Generate Insights'}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Collapsible open={expanded} onOpenChange={setExpanded}>
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              AI Sales Intelligence
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" onClick={generateInsights} disabled={loading} className="h-7 w-7">
                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              </Button>
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7">
                  {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </Button>
              </CollapsibleTrigger>
            </div>
          </div>
          {intelligence.patient_summary && (
            <p className="text-xs text-muted-foreground mt-1">{intelligence.patient_summary}</p>
          )}
        </CardHeader>

        {/* Quick metrics bar - always visible */}
        <CardContent className="pb-3 pt-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="text-center p-2 rounded-lg bg-muted/50">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Conversion</p>
              <p className={`text-lg font-bold ${getScoreColor(intelligence.conversion_probability.score)}`}>
                {intelligence.conversion_probability.score}%
              </p>
            </div>
            <div className="text-center p-2 rounded-lg bg-muted/50">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Refund Risk</p>
              <p className={`text-lg font-bold ${getScoreColor(100 - intelligence.refund_risk.score)}`}>
                {intelligence.refund_risk.score}%
              </p>
            </div>
            <div className="text-center p-2 rounded-lg bg-muted/50">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Repeat Visit</p>
              <p className={`text-lg font-bold ${getScoreColor(intelligence.repeat_visit_probability.score)}`}>
                {intelligence.repeat_visit_probability.score}%
              </p>
            </div>
          </div>
        </CardContent>

        <CollapsibleContent>
          <CardContent className="space-y-4 pt-0">
            {/* Recommended Packages */}
            {intelligence.recommended_packages.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold flex items-center gap-1.5">
                  <Package className="h-3.5 w-3.5 text-category-medicine" />
                  Recommended Packages
                </h4>
                <div className="space-y-2">
                  {intelligence.recommended_packages.map((pkg, i) => (
                    <div key={i} className="p-3 rounded-lg border bg-card hover:bg-muted/30 transition-colors">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-sm">{pkg.package_name}</span>
                            <Badge variant="outline" className={`text-[10px] ${getScoreColor(pkg.confidence)}`}>
                              {pkg.confidence}% match
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">{pkg.reason}</p>
                        </div>
                        {pkg.package_id && onSelectPackage && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="shrink-0 h-7 text-xs"
                            onClick={() => onSelectPackage(pkg.package_id!)}
                          >
                            Select <ArrowRight className="h-3 w-3 ml-1" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Cross-sell Treatments */}
            {intelligence.cross_sell_treatments.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold flex items-center gap-1.5">
                  <TrendingUp className="h-3.5 w-3.5 text-category-cosmetic" />
                  Cross-sell Opportunities
                </h4>
                <div className="space-y-1.5">
                  {intelligence.cross_sell_treatments.map((treatment, i) => (
                    <div key={i} className="p-2.5 rounded-lg bg-muted/30">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{treatment.treatment_name}</span>
                        {treatment.synergy_with && (
                          <Badge variant="secondary" className="text-[10px]">
                            + {treatment.synergy_with}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">{treatment.reason}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Conversion Strategy */}
            <div className="space-y-2">
              <h4 className="text-sm font-semibold flex items-center gap-1.5">
                <Target className="h-3.5 w-3.5 text-category-skin" />
                Conversion Strategy
              </h4>
              <div className="p-3 rounded-lg bg-muted/30">
                <div className="flex items-center gap-2 mb-2">
                  <Progress value={intelligence.conversion_probability.score} className="flex-1 h-2" />
                  <span className={`text-sm font-bold ${getScoreColor(intelligence.conversion_probability.score)}`}>
                    {intelligence.conversion_probability.score}%
                  </span>
                </div>
                <p className="text-xs mb-2">{intelligence.conversion_probability.recommendation}</p>
                <div className="flex flex-wrap gap-1">
                  {intelligence.conversion_probability.factors.map((f, i) => (
                    <Badge key={i} variant="outline" className="text-[10px]">{f}</Badge>
                  ))}
                </div>
              </div>
            </div>

            {/* Dynamic Pricing */}
            <div className="space-y-2">
              <h4 className="text-sm font-semibold flex items-center gap-1.5">
                <IndianRupee className="h-3.5 w-3.5 text-category-hair" />
                Pricing Strategy
              </h4>
              <div className="p-3 rounded-lg bg-muted/30">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-sm font-medium">{intelligence.dynamic_pricing.suggestion}</span>
                  {intelligence.dynamic_pricing.discount_recommendation > 0 && (
                    <Badge className={`${getScoreBg(100 - intelligence.dynamic_pricing.discount_recommendation * 3)} text-white text-[10px]`}>
                      {intelligence.dynamic_pricing.discount_recommendation}% discount
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">{intelligence.dynamic_pricing.rationale}</p>
              </div>
            </div>

            {/* Refund Risk */}
            <div className="space-y-2">
              <h4 className="text-sm font-semibold flex items-center gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5" />
                Risk Assessment
              </h4>
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-lg bg-muted/30">
                  <p className="text-[10px] text-muted-foreground uppercase">Refund Risk</p>
                  <div className="flex items-center gap-2 mt-1">
                    <Progress value={intelligence.refund_risk.score} className="flex-1 h-1.5" />
                    <span className={`text-xs font-bold ${getScoreColor(100 - intelligence.refund_risk.score)}`}>
                      {getScoreLabel(100 - intelligence.refund_risk.score)}
                    </span>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1">{intelligence.refund_risk.mitigation}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-muted/30">
                  <p className="text-[10px] text-muted-foreground uppercase">Repeat Visit</p>
                  <div className="flex items-center gap-2 mt-1">
                    <Progress value={intelligence.repeat_visit_probability.score} className="flex-1 h-1.5" />
                    <span className={`text-xs font-bold ${getScoreColor(intelligence.repeat_visit_probability.score)}`}>
                      {intelligence.repeat_visit_probability.score}%
                    </span>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    Next: {intelligence.repeat_visit_probability.predicted_next_visit}
                  </p>
                </div>
              </div>
            </div>

            {/* Engagement Tips */}
            {intelligence.repeat_visit_probability.engagement_tips?.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="text-sm font-semibold flex items-center gap-1.5">
                  <Lightbulb className="h-3.5 w-3.5 text-category-hair" />
                  Engagement Tips
                </h4>
                <ul className="space-y-1">
                  {intelligence.repeat_visit_probability.engagement_tips.map((tip, i) => (
                    <li key={i} className="text-xs text-muted-foreground flex items-start gap-1.5">
                      <span className="text-primary mt-0.5">•</span>
                      {tip}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Membership Upgrade */}
            {intelligence.membership_upgrade?.suggested && (
              <div className="p-3 rounded-lg border border-primary/20 bg-primary/5">
                <div className="flex items-center gap-2 mb-1">
                  <Users className="h-4 w-4 text-primary" />
                  <span className="text-sm font-semibold">Membership Upgrade Recommended</span>
                </div>
                <p className="text-xs text-muted-foreground">{intelligence.membership_upgrade.reason}</p>
                {intelligence.membership_upgrade.estimated_savings && (
                  <Badge variant="secondary" className="mt-1.5 text-[10px]">
                    Est. savings: {intelligence.membership_upgrade.estimated_savings}
                  </Badge>
                )}
              </div>
            )}
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
};
