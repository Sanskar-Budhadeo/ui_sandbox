import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';
import { FileText, Calendar, Activity } from 'lucide-react';

interface PatientAnalysisModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  patientName: string;
}

export function PatientAnalysisModal({
  open,
  onOpenChange,
  patientId,
  patientName,
}: PatientAnalysisModalProps) {
  const [analysisFilter, setAnalysisFilter] = useState<string>('all');

  const { data: analyses, isLoading } = useQuery({
    queryKey: ['patient-analyses', patientId, analysisFilter],
    queryFn: async () => {
      let query = supabase
        .from('analysis_results')
        .select('*')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false });

      if (analysisFilter !== 'all') {
        query = query.eq('analysis_type', analysisFilter);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: open,
  });

  const { data: reports } = useQuery({
    queryKey: ['patient-reports', patientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinical_reports')
        .select('*')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: open,
  });

  const getAnalysisTypeBadge = (type: string) => {
    const variants: Record<string, string> = {
      'skin_facial': 'bg-category-skin-light text-category-skin',
      'hair': 'bg-category-hair-light text-category-hair',
      'medicine': 'bg-category-medicine-light text-category-medicine',
      'cosmetic': 'bg-category-cosmetic-light text-category-cosmetic',
    };
    return variants[type] || 'bg-muted text-muted-foreground';
  };

  const getContextBadge = (context: string) => {
    if (context === 'doctor_supervised') return 'default';
    if (context === 'doctor_comparison') return 'secondary';
    return 'outline';
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5" />
            Analysis History - {patientName}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <Select value={analysisFilter} onValueChange={setAnalysisFilter}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Filter by type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="skin_facial">Facial/Skin</SelectItem>
                <SelectItem value="hair">Hair</SelectItem>
                <SelectItem value="medicine">Medicine</SelectItem>
                <SelectItem value="cosmetic">Cosmetic</SelectItem>
              </SelectContent>
            </Select>

            <div className="flex gap-4 ml-auto">
              <div className="text-sm">
                <span className="text-muted-foreground">Total Analyses:</span>
                <span className="font-semibold ml-2">{analyses?.length || 0}</span>
              </div>
              <div className="text-sm">
                <span className="text-muted-foreground">Clinical Reports:</span>
                <span className="font-semibold ml-2">{reports?.length || 0}</span>
              </div>
            </div>
          </div>

          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading analyses...</div>
          ) : analyses && analyses.length > 0 ? (
            <div className="space-y-3">
              {analyses.map((analysis) => (
                <div
                  key={analysis.id}
                  className="border rounded-lg p-4 hover:bg-accent/50 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-2">
                        <Badge className={getAnalysisTypeBadge(analysis.analysis_type)}>
                          {analysis.analysis_type.replace('_', ' ').toUpperCase()}
                        </Badge>
                        <Badge variant={getContextBadge(analysis.analysis_context)}>
                          {analysis.analysis_context.replace('_', ' ')}
                        </Badge>
                        <Badge variant={analysis.status === 'completed' ? 'default' : 'secondary'}>
                          {analysis.status}
                        </Badge>
                      </div>

                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          {format(new Date(analysis.created_at), 'PPp')}
                        </div>
                        {analysis.overall_health_score && (
                          <div>
                            Health Score: <span className="font-semibold">{analysis.overall_health_score}</span>
                          </div>
                        )}
                        {analysis.confidence_score && (
                          <div>
                            Confidence: <span className="font-semibold">{Math.round(analysis.confidence_score)}%</span>
                          </div>
                        )}
                      </div>

                      {analysis.recommendations && analysis.recommendations.length > 0 && (
                        <div className="text-sm">
                          <span className="font-medium">Recommendations:</span>
                          <span className="text-muted-foreground ml-2">
                            {analysis.recommendations.length} items
                          </span>
                        </div>
                      )}
                    </div>

                    <Button variant="ghost" size="sm">
                      <FileText className="w-4 h-4 mr-2" />
                      View Details
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              No analyses found for this patient.
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
