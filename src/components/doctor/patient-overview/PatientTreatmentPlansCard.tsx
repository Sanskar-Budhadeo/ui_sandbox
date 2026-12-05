import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Heart, Calendar } from 'lucide-react';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface PatientTreatmentPlansCardProps {
  patientId: string;
}

export const PatientTreatmentPlansCard: React.FC<PatientTreatmentPlansCardProps> = ({ patientId }) => {
  const { data: plans = [] } = useQuery({
    queryKey: ['patient-treatment-plans-card', patientId],
    queryFn: async () => {
      const { data, error } = await (supabase
        .from('medical_treatment_plans' as any)
        .select('id, plan_name, plan_status, created_at')
        .eq('patient_id', patientId)
        .in('plan_status', ['active', 'pending', 'in_progress'])
        .order('created_at', { ascending: false })
        .limit(5) as any);
      if (error) throw error;
      return (data || []) as Array<{ id: string; plan_name: string; plan_status: string; created_at: string }>;
    },
    enabled: !!patientId,
  });

  const statusColors: Record<string, string> = {
    active: 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/20',
    pending: 'bg-scoring-average/10 text-scoring-average border-scoring-average/20',
    in_progress: 'bg-category-cosmetic/10 text-category-cosmetic border-category-cosmetic/20',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
    >
      <Card className="border-border rounded-xl overflow-hidden">
        <div className="h-1 bg-gradient-to-r from-scoring-average via-category-hair to-scoring-excellent" />
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-scoring-average/10 flex items-center justify-center">
              <Heart className="w-4 h-4 text-scoring-average" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">Active Treatment Plans</h3>
            {plans.length > 0 && (
              <Badge variant="outline" className="ml-auto text-[10px]">{plans.length}</Badge>
            )}
          </div>

          {plans.length > 0 ? (
            <div className="space-y-2">
              {plans.map((plan) => (
                <div key={plan.id} className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground truncate">{plan.plan_name || 'Untitled Plan'}</p>
                    <p className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                      <Calendar className="w-3 h-3" />
                      {format(new Date(plan.created_at), 'dd MMM yyyy')}
                    </p>
                  </div>
                  <Badge variant="outline" className={`text-[10px] capitalize ${statusColors[plan.plan_status] || ''}`}>
                    {plan.plan_status?.replace(/_/g, ' ')}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-3">
              <Heart className="w-5 h-5 text-muted-foreground/30 mx-auto mb-1" />
              <p className="text-xs text-muted-foreground">No active treatment plans</p>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};
