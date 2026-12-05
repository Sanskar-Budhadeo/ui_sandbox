import React from "react";
import { motion } from "framer-motion";
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer } from "recharts";
import { HairAnalysis } from "@/types/hair-analysis";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Droplets, Shield, Zap, Activity, TestTube, Heart } from "lucide-react";

interface EnhancedScalpMetricsProps {
  analysis: HairAnalysis;
}

const EnhancedScalpMetrics: React.FC<EnhancedScalpMetricsProps> = ({ analysis }) => {
  const scalpMetrics = analysis.enhanced_scalp_metrics;

  if (!scalpMetrics) {
    return null;
  }

  // Transform scalp metrics for radar chart
  const radarData = [
    {
      metric: 'Oil Production',
      value: scalpMetrics.oil_production_balance,
      fullMark: 100,
      icon: Droplets
    },
    {
      metric: 'Inflammation Control',
      value: scalpMetrics.inflammation_markers,
      fullMark: 100,
      icon: Shield
    },
    {
      metric: 'Barrier Function',
      value: scalpMetrics.barrier_function,
      fullMark: 100,
      icon: Shield
    },
    {
      metric: 'Microbial Balance',
      value: scalpMetrics.microbial_balance,
      fullMark: 100,
      icon: Zap
    },
    {
      metric: 'pH Balance',
      value: scalpMetrics.ph_balance,
      fullMark: 100,
      icon: TestTube
    },
    {
      metric: 'Circulation',
      value: scalpMetrics.circulation_health,
      fullMark: 100,
      icon: Heart
    }
  ];

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-scoring-excellent';
    if (score >= 70) return 'text-scoring-good';
    if (score >= 50) return 'text-scoring-average';
    if (score >= 30) return 'text-scoring-poor';
    return 'text-scoring-critical';
  };

  const getScoreBg = (score: number) => {
    if (score >= 80) return 'bg-scoring-excellent';
    if (score >= 70) return 'bg-scoring-good';
    if (score >= 50) return 'bg-scoring-average';
    if (score >= 30) return 'bg-scoring-poor';
    return 'bg-scoring-critical';
  };

  return (
    <Card className="card-elevated">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity className="h-5 w-5" />
          Enhanced Scalp Health Metrics
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Radar Chart */}
          <div className="space-y-4">
            <h3 className="font-semibold text-center">Scalp Health Profile</h3>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid className="stroke-border/30" />
                  <PolarAngleAxis 
                    dataKey="metric" 
                    className="text-xs fill-muted-foreground"
                    tick={{ fontSize: 10 }}
                  />
                  <PolarRadiusAxis 
                    angle={90} 
                    domain={[0, 100]} 
                    className="text-xs fill-muted-foreground"
                    tick={{ fontSize: 8 }}
                  />
                  <Radar
                    name="Scalp Health"
                    dataKey="value"
                    stroke="hsl(var(--primary))"
                    fill="hsl(var(--primary))"
                    fillOpacity={0.2}
                    strokeWidth={2}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Detailed Metrics */}
          <div className="space-y-4">
            <h3 className="font-semibold">Detailed Assessment</h3>
            <div className="space-y-3">
              {radarData.map((item, index) => {
                const IconComponent = item.icon;
                return (
                  <motion.div
                    key={item.metric}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className="flex items-center justify-between p-3 bg-muted/30 rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <IconComponent className="h-5 w-5 text-primary" />
                      <span className="font-medium">{item.metric}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`font-bold ${getScoreColor(item.value)}`}>
                        {item.value}
                      </span>
                      <div className={`w-3 h-3 rounded-full ${getScoreBg(item.value)}`} />
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Overall Score */}
            <div className="mt-6 p-4 bg-gradient-to-r from-primary/10 to-primary/5 rounded-lg border border-primary/20">
              <div className="text-center">
                <div className={`text-3xl font-bold ${getScoreColor(scalpMetrics.overall_scalp_score)}`}>
                  {scalpMetrics.overall_scalp_score}
                </div>
                <div className="text-sm text-muted-foreground">Overall Scalp Health Score</div>
                <div className="mt-2 text-xs text-muted-foreground">
                  Based on comprehensive scalp assessment
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Health Recommendations */}
        <div className="mt-6 p-4 bg-muted/20 rounded-lg">
          <h4 className="font-semibold mb-3">Scalp Health Insights</h4>
          <div className="grid md:grid-cols-2 gap-4 text-sm">
            {scalpMetrics.oil_production_balance < 50 && (
              <div className="flex items-start gap-2">
                <Droplets className="h-4 w-4 text-category-cosmetic mt-0.5" />
                <span>Consider oil-balancing treatments to regulate sebum production</span>
              </div>
            )}
            {scalpMetrics.inflammation_markers < 70 && (
              <div className="flex items-start gap-2">
                <Shield className="h-4 w-4 text-scoring-poor mt-0.5" />
                <span>Anti-inflammatory treatments may help reduce scalp irritation</span>
              </div>
            )}
            {scalpMetrics.barrier_function < 60 && (
              <div className="flex items-start gap-2">
                <Shield className="h-4 w-4 text-category-skin mt-0.5" />
                <span>Focus on strengthening scalp barrier with gentle moisturizing</span>
              </div>
            )}
            {scalpMetrics.microbial_balance < 70 && (
              <div className="flex items-start gap-2">
                <Zap className="h-4 w-4 text-category-medicine mt-0.5" />
                <span>Probiotic or antimicrobial scalp treatments may restore balance</span>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default EnhancedScalpMetrics;