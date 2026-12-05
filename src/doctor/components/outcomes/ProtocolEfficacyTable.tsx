import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getScoringTextColor, getScoringLabel } from '@/components/ui/scoring-colors';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { motion } from 'framer-motion';

interface ProtocolEfficacyTableProps {
  doctorId: string;
}

interface ProtocolRow {
  analysisType: string;
  patientCount: number;
  avgImprovement: number;
  avgConfidence: number;
  topChanges: string[];
}

export const ProtocolEfficacyTable: React.FC<ProtocolEfficacyTableProps> = ({ doctorId }) => {
  const { data: protocols, isLoading } = useQuery({
    queryKey: ['protocol-efficacy', doctorId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ai_analysis_comparisons')
        .select('analysis_type, improvement_score, comparison_confidence, key_changes, patient_id')
        .eq('doctor_id', doctorId);

      if (error) throw error;
      if (!data || data.length === 0) return [];

      const grouped: Record<string, { scores: number[]; confidences: number[]; patients: Set<string>; changes: string[] }> = {};

      for (const row of data) {
        const type = row.analysis_type || 'Unknown';
        if (!grouped[type]) {
          grouped[type] = { scores: [], confidences: [], patients: new Set(), changes: [] };
        }
        if (row.improvement_score != null) grouped[type].scores.push(row.improvement_score);
        if (row.comparison_confidence != null) grouped[type].confidences.push(row.comparison_confidence);
        if (row.patient_id) grouped[type].patients.add(row.patient_id);
        if (row.key_changes) grouped[type].changes.push(...(row.key_changes as string[]).slice(0, 2));
      }

      return Object.entries(grouped).map(([type, g]): ProtocolRow => ({
        analysisType: type,
        patientCount: g.patients.size,
        avgImprovement: g.scores.length ? Math.round(g.scores.reduce((a, b) => a + b, 0) / g.scores.length) : 0,
        avgConfidence: g.confidences.length ? Math.round(g.confidences.reduce((a, b) => a + b, 0) / g.confidences.length) : 0,
        topChanges: [...new Set(g.changes)].slice(0, 3),
      })).sort((a, b) => b.avgImprovement - a.avgImprovement);
    },
  });

  const getTrendIcon = (score: number) => {
    if (score >= 60) return <TrendingUp className="h-4 w-4 text-scoring-excellent" />;
    if (score >= 30) return <Minus className="h-4 w-4 text-scoring-average" />;
    return <TrendingDown className="h-4 w-4 text-scoring-poor" />;
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">Loading protocol data...</CardContent>
      </Card>
    );
  }

  if (!protocols || protocols.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          No protocol efficacy data available yet. Run AI comparisons to populate this view.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Protocol Efficacy by Analysis Type</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="text-left py-3 px-4 font-semibold text-foreground text-sm">Analysis Type</th>
                <th className="text-center py-3 px-4 font-semibold text-foreground text-sm">Patients</th>
                <th className="text-center py-3 px-4 font-semibold text-foreground text-sm">Avg Improvement</th>
                <th className="text-center py-3 px-4 font-semibold text-foreground text-sm">Avg Confidence</th>
                <th className="text-left py-3 px-4 font-semibold text-foreground text-sm">Top Changes</th>
              </tr>
            </thead>
            <tbody>
              {protocols.map((row, i) => (
                <motion.tr
                  key={row.analysisType}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.05 }}
                  className="border-b border-border last:border-b-0 hover:bg-muted/20 transition-colors"
                >
                  <td className="py-3 px-4">
                    <Badge variant="outline" className="capitalize">{row.analysisType.replace(/_/g, ' ')}</Badge>
                  </td>
                  <td className="py-3 px-4 text-center text-foreground font-medium">{row.patientCount}</td>
                  <td className="py-3 px-4 text-center">
                    <span className="inline-flex items-center gap-1.5">
                      {getTrendIcon(row.avgImprovement)}
                      <span className={`font-semibold ${getScoringTextColor(row.avgImprovement)}`}>
                        {row.avgImprovement}%
                      </span>
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center text-muted-foreground">{row.avgConfidence}%</td>
                  <td className="py-3 px-4">
                    <div className="flex flex-wrap gap-1">
                      {row.topChanges.length > 0
                        ? row.topChanges.map((c, j) => (
                            <span key={j} className="text-xs text-muted-foreground bg-muted rounded px-2 py-0.5">{c}</span>
                          ))
                        : <span className="text-xs text-muted-foreground">—</span>}
                    </div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
};
