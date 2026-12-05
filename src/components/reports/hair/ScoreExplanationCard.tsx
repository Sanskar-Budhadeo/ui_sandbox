import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Info, TrendingUp, AlertCircle, CheckCircle } from "lucide-react";
import { HairAnalysis } from "@/types/hair-analysis";

interface ScoreExplanationCardProps {
  analysis: HairAnalysis;
}

export const ScoreExplanationCard = ({ analysis }: ScoreExplanationCardProps) => {
  const { score_explanations, section_rationales, actionable_insights } = analysis;

  if (!score_explanations && !section_rationales && !actionable_insights) {
    return null;
  }

  return (
    <div className="space-y-4">
      {/* Score Explanations */}
      {score_explanations && (
        <Card className="card-minimal">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Info className="h-5 w-5 text-category-hair" />
              What Your Scores Mean
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3">
              <div className="p-3 rounded-lg bg-muted/30">
                <h4 className="font-medium text-sm mb-1">Overall Health ({analysis.overall_health_score}%)</h4>
                <p className="text-sm text-muted-foreground">{score_explanations.overall_health_explanation}</p>
              </div>
              
              {score_explanations.porosity_explanation && (
                <div className="p-3 rounded-lg bg-muted/30">
                  <h4 className="font-medium text-sm mb-1">Porosity</h4>
                  <p className="text-sm text-muted-foreground">{score_explanations.porosity_explanation}</p>
                </div>
              )}
              
              {score_explanations.elasticity_explanation && (
                <div className="p-3 rounded-lg bg-muted/30">
                  <h4 className="font-medium text-sm mb-1">Elasticity</h4>
                  <p className="text-sm text-muted-foreground">{score_explanations.elasticity_explanation}</p>
                </div>
              )}
              
              {score_explanations.scalp_explanation && (
                <div className="p-3 rounded-lg bg-muted/30">
                  <h4 className="font-medium text-sm mb-1">Scalp Condition</h4>
                  <p className="text-sm text-muted-foreground">{score_explanations.scalp_explanation}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Assessment Rationale */}
      {section_rationales && (
        <Card className="card-minimal">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <AlertCircle className="h-5 w-5 text-category-hair" />
              Why You Got These Scores
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground mb-3">{section_rationales.assessment_reasoning}</p>
            </div>
            
            <div className="grid md:grid-cols-2 gap-4">
              {section_rationales.positive_aspects && section_rationales.positive_aspects.length > 0 && (
                <div>
                  <h4 className="flex items-center gap-2 font-medium text-sm mb-2">
                    <CheckCircle className="h-4 w-4 text-scoring-good" />
                    Positive Aspects
                  </h4>
                  <div className="space-y-1">
                    {section_rationales.positive_aspects.map((aspect, index) => (
                      <Badge key={index} variant="outline" className="text-xs bg-scoring-good/10 border-scoring-good/20">
                        {aspect}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              
              {section_rationales.improvement_areas && section_rationales.improvement_areas.length > 0 && (
                <div>
                  <h4 className="flex items-center gap-2 font-medium text-sm mb-2">
                    <TrendingUp className="h-4 w-4 text-category-hair" />
                    Areas for Improvement
                  </h4>
                  <div className="space-y-1">
                    {section_rationales.improvement_areas.map((area, index) => (
                      <Badge key={index} variant="outline" className="text-xs bg-category-hair-light border-category-hair/20">
                        {area}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Actionable Insights */}
      {actionable_insights && (
        <Card className="card-minimal">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <TrendingUp className="h-5 w-5 text-category-hair" />
              Your Action Plan
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4">
              {actionable_insights.immediate_actions && actionable_insights.immediate_actions.length > 0 && (
                <div>
                  <h4 className="font-medium text-sm mb-2">Start Today</h4>
                  <ul className="space-y-1">
                    {actionable_insights.immediate_actions.map((action, index) => (
                      <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                        <span className="w-1.5 h-1.5 bg-category-hair rounded-full mt-2 flex-shrink-0" />
                        {action}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              
              {actionable_insights.long_term_goals && actionable_insights.long_term_goals.length > 0 && (
                <div>
                  <h4 className="font-medium text-sm mb-2">Long-term Goals</h4>
                  <ul className="space-y-1">
                    {actionable_insights.long_term_goals.map((goal, index) => (
                      <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                        <span className="w-1.5 h-1.5 bg-scoring-good rounded-full mt-2 flex-shrink-0" />
                        {goal}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};