import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { FileText, ArrowRight, Clock, CheckCircle, User, Stethoscope } from 'lucide-react';
import { format } from 'date-fns';

interface RecommendationsListProps {
  recommendations: any[];
  isLoading: boolean;
  onCreateQuotation: (rec: any) => void;
  clinicId: string;
}

export function RecommendationsList({ recommendations, isLoading, onCreateQuotation, clinicId }: RecommendationsListProps) {
  const queryClient = useQueryClient();

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await (supabase as any).from('doctor_recommendations').update({ status }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doctor-recommendations'] });
      toast.success('Status updated');
    },
  });

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      pending: 'bg-amber-100 text-amber-700',
      in_progress: 'bg-blue-100 text-blue-700',
      quoted: 'bg-green-100 text-green-700',
      converted: 'bg-purple-100 text-purple-700',
      declined: 'bg-red-100 text-red-700',
    };
    return <Badge className={map[status] || 'bg-muted'}>{status.replace('_', ' ')}</Badge>;
  };

  const priorityBadge = (priority: string) => {
    const map: Record<string, string> = {
      low: 'bg-gray-100 text-gray-600',
      normal: 'bg-blue-50 text-blue-600',
      high: 'bg-amber-100 text-amber-700',
      urgent: 'bg-red-100 text-red-700',
    };
    return <Badge variant="outline" className={map[priority] || ''}>{priority}</Badge>;
  };

  if (isLoading) {
    return <div className="text-center py-8 text-muted-foreground">Loading recommendations...</div>;
  }

  if (recommendations.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <Stethoscope className="w-10 h-10 mx-auto mb-3 opacity-40" />
          <p>No doctor recommendations yet</p>
          <p className="text-xs mt-1">Doctors can recommend procedures for patients that counsellors can then price</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {recommendations.map((rec: any) => (
        <Card key={rec.id} className="hover:shadow-sm transition-shadow">
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-muted-foreground" />
                  <span className="font-medium">{rec.patient?.full_name}</span>
                  {statusBadge(rec.status)}
                  {priorityBadge(rec.priority)}
                </div>
                <div className="text-sm text-muted-foreground flex items-center gap-2">
                  <Stethoscope className="w-3.5 h-3.5" />
                  Recommended by Dr. {rec.doctor?.full_name}
                  <span>·</span>
                  <Clock className="w-3.5 h-3.5" />
                  {format(new Date(rec.created_at), 'dd MMM yyyy')}
                  {rec.counsellor && (
                    <>
                      <span>·</span>
                      Assigned to {rec.counsellor.full_name}
                    </>
                  )}
                </div>
                {rec.notes && <p className="text-sm text-muted-foreground mt-1">{rec.notes}</p>}

                {/* Procedures */}
                {rec.procedures?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {rec.procedures.map((p: any) => (
                      <Badge key={p.id} variant="secondary" className="text-xs">
                        {p.procedure_name}
                        {p.suggested_sessions > 1 && ` × ${p.suggested_sessions} sessions`}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {rec.status === 'pending' && (
                  <Button size="sm" variant="outline" onClick={() => updateStatus.mutate({ id: rec.id, status: 'in_progress' })}>
                    Start
                  </Button>
                )}
                {(rec.status === 'pending' || rec.status === 'in_progress') && (
                  <Button size="sm" onClick={() => onCreateQuotation(rec)}>
                    <FileText className="w-4 h-4 mr-1" /> Create Quotation
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
