import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Loader2, Target, AlertTriangle, TrendingUp, Plus, MapPin } from 'lucide-react';
import { BODY_REGIONS, ANNOTATION_TYPES } from '@/hooks/useBodyMapAnnotations';

interface LesionTracker {
  id: string;
  patient_id: string;
  body_location: string;
  lesion_type: string;
  description: string | null;
  risk_level: string;
  image_url: string | null;
  tracked_since: string;
  last_measured_at: string | null;
  is_active: boolean;
  measurements: any;
}

const LesionTrackingDashboard = ({ patientId }: { patientId?: string }) => {
  const { user } = useAuth();

  const { data: lesions = [], isLoading } = useQuery({
    queryKey: ['lesion-tracker', patientId],
    queryFn: async () => {
      let query = supabase
        .from('patient_lesion_tracker')
        .select('*')
        .eq('is_active', true)
        .order('last_measured_at', { ascending: false, nullsFirst: false });

      if (patientId) {
        query = query.eq('patient_id', patientId);
      } else {
        query = query.eq('doctor_id', user?.id!);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as LesionTracker[];
    },
    enabled: !!user?.id,
  });

  const { data: measurements = [] } = useQuery({
    queryKey: ['lesion-measurements', lesions.map(l => l.id)],
    queryFn: async () => {
      if (!lesions.length) return [];
      const { data, error } = await supabase
        .from('lesion_measurements')
        .select('*')
        .in('lesion_id', lesions.map(l => l.id))
        .order('measured_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: lesions.length > 0,
  });

  const getRiskColor = (level: string) => {
    switch (level) {
      case 'high': return 'bg-scoring-poor/10 text-scoring-poor';
      case 'moderate': return 'bg-scoring-average/10 text-scoring-average';
      default: return 'bg-scoring-excellent/10 text-scoring-excellent';
    }
  };

  const analyzeLesion = async (lesionId: string, imageUrl: string) => {
    try {
      const lastMeasurement = measurements.find(m => m.lesion_id === lesionId);
      const { data, error } = await supabase.functions.invoke('ai-lesion-compare', {
        body: {
          lesion_id: lesionId,
          current_image_url: imageUrl,
          previous_image_url: lastMeasurement?.image_url || null,
        },
      });
      if (error) throw error;
      toast.success('Lesion analysis completed');
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  if (isLoading) {
    return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Lesion Tracker</h2>
          <p className="text-sm text-muted-foreground">Longitudinal monitoring of skin lesions with AI change detection</p>
        </div>
      </div>

      {lesions.length === 0 ? (
        <Card><CardContent className="py-8 text-center text-muted-foreground">
          <Target className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p>No lesions being tracked</p>
          <p className="text-sm">Add a lesion from the body map to begin monitoring</p>
        </CardContent></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {lesions.map(lesion => {
            const lesionMeasurements = measurements.filter(m => m.lesion_id === lesion.id);
            const latestMeasurement = lesionMeasurements[0];
            const regionLabel = BODY_REGIONS.find(r => r.value === lesion.body_location)?.label || lesion.body_location;

            return (
              <Card key={lesion.id}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      <CardTitle className="text-base">{regionLabel}</CardTitle>
                    </div>
                    <Badge className={getRiskColor(lesion.risk_level)}>
                      {lesion.risk_level} risk
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <span className="text-muted-foreground">Type: </span>
                      <span className="font-medium capitalize">{lesion.lesion_type}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Measurements: </span>
                      <span className="font-medium">{lesionMeasurements.length}</span>
                    </div>
                  </div>

                  {latestMeasurement && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      <div className="text-center p-2 bg-muted/50 rounded">
                        <p className="text-xs text-muted-foreground">Color</p>
                        <p className="font-semibold text-sm">{Number(latestMeasurement.color_score).toFixed(0)}</p>
                      </div>
                      <div className="text-center p-2 bg-muted/50 rounded">
                        <p className="text-xs text-muted-foreground">Border</p>
                        <p className="font-semibold text-sm">{Number(latestMeasurement.border_score).toFixed(0)}</p>
                      </div>
                      <div className="text-center p-2 bg-muted/50 rounded">
                        <p className="text-xs text-muted-foreground">Symmetry</p>
                        <p className="font-semibold text-sm">{Number(latestMeasurement.symmetry_score).toFixed(0)}</p>
                      </div>
                    </div>
                  )}

                  {latestMeasurement?.alert_triggered && (
                    <div className="flex items-center gap-2 p-2 bg-destructive/5 rounded text-sm text-destructive">
                      <AlertTriangle className="h-4 w-4" />
                      <span>Change detected ({Number(latestMeasurement.change_percentage).toFixed(1)}%)</span>
                    </div>
                  )}

                  {latestMeasurement?.ai_assessment && (
                    <p className="text-xs text-muted-foreground line-clamp-2">{latestMeasurement.ai_assessment}</p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default LesionTrackingDashboard;
