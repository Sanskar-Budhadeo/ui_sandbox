import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Minus, AlertCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";

interface ProgressComparisonProps {
  comparison: {
    comparison_summary: string;
    key_improvements: string[];
    concerns: string[];
    metric_changes: Record<string, number>;
    confidence_score: number;
    baseline_session: {
      session_number: number;
      scan_image_url: string;
    };
    followup_session: {
      session_number: number;
      scan_image_url: string;
    };
  };
}

export const ProcedureProgressComparison = ({ comparison }: ProgressComparisonProps) => {
  const getChangeIcon = (value: number) => {
    if (value > 0) return <TrendingUp className="w-4 h-4 text-green-500" />;
    if (value < 0) return <TrendingDown className="w-4 h-4 text-red-500" />;
    return <Minus className="w-4 h-4 text-yellow-500" />;
  };

  const getChangeColor = (value: number) => {
    if (value > 0) return "text-green-600";
    if (value < 0) return "text-red-600";
    return "text-yellow-600";
  };

  return (
    <div className="space-y-6">
      {/* Overall Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Progress Summary</span>
            <Badge variant="outline">
              Confidence: {comparison.confidence_score}%
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">{comparison.comparison_summary}</p>
          <div className="mt-4">
            <Progress value={comparison.confidence_score} className="h-2" />
          </div>
        </CardContent>
      </Card>

      {/* Side-by-Side Image Comparison */}
      <Card>
        <CardHeader>
          <CardTitle>Visual Comparison</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="text-sm font-medium text-center">
                Session {comparison.baseline_session.session_number} (Baseline)
              </p>
              <img
                src={comparison.baseline_session.scan_image_url}
                alt="Baseline"
                className="w-full rounded-lg border"
              />
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium text-center">
                Session {comparison.followup_session.session_number} (Current)
              </p>
              <img
                src={comparison.followup_session.scan_image_url}
                alt="Follow-up"
                className="w-full rounded-lg border"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Metric Changes */}
      {Object.keys(comparison.metric_changes).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Metric Changes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {Object.entries(comparison.metric_changes).map(([metric, change]) => (
                <div key={metric} className="flex items-center justify-between">
                  <span className="text-sm font-medium capitalize">
                    {metric.replace(/_/g, ' ')}
                  </span>
                  <div className="flex items-center gap-2">
                    {getChangeIcon(change)}
                    <span className={`text-sm font-semibold ${getChangeColor(change)}`}>
                      {change > 0 ? '+' : ''}{change}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Key Improvements */}
      {comparison.key_improvements.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-green-500" />
              Key Improvements
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {comparison.key_improvements.map((improvement, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-green-500 mt-1">•</span>
                  <span className="text-sm">{improvement}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Concerns */}
      {comparison.concerns.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-yellow-500" />
              Areas Needing Attention
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {comparison.concerns.map((concern, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-yellow-500 mt-1">•</span>
                  <span className="text-sm">{concern}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
