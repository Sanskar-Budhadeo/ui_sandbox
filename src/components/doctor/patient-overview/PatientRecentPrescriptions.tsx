import { useClinic } from '@/hooks/useClinic';
import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { FileText, Calendar } from 'lucide-react';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface PatientRecentPrescriptionsProps {
  patientId: string;
  doctorId?: string;
}

export const PatientRecentPrescriptions: React.FC<PatientRecentPrescriptionsProps> = ({ patientId, doctorId }) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const { data: prescriptions = [] } = useQuery({
    queryKey: ['patient-recent-prescriptions', patientId, doctorId, clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      let query = supabase
        .from('prescriptions')
        .select('id, prescription_number, is_active, validity_date, created_at')
        .eq('patient_id', patientId).eq('clinic_id', clinicId)
        .order('created_at', { ascending: false })
        .limit(5);
      
      if (doctorId) {
        query = query.eq('doctor_id', doctorId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as Array<{
        id: string;
        prescription_number: string;
        is_active: boolean;
        validity_date: string;
        created_at: string;
      }>;
    },
    enabled: !!patientId && !!clinicId,
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 }}
    >
      <Card className="border-border rounded-xl overflow-hidden">
        <div className="h-1 bg-gradient-to-r from-category-medicine via-primary to-category-cosmetic" />
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-category-medicine/10 flex items-center justify-center">
              <FileText className="w-4 h-4 text-category-medicine" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">Recent Prescriptions</h3>
            {prescriptions.length > 0 && (
              <Badge variant="outline" className="ml-auto text-[10px]">{prescriptions.length}</Badge>
            )}
          </div>

          {prescriptions.length > 0 ? (
            <div className="space-y-2">
              {prescriptions.map((rx) => {
                const isExpired = rx.validity_date && new Date(rx.validity_date) < new Date();
                return (
                  <div key={rx.id} className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground truncate">
                        {rx.prescription_number || 'Rx'}
                      </p>
                      <p className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                        <Calendar className="w-3 h-3" />
                        {format(new Date(rx.created_at), 'dd MMM yyyy')}
                      </p>
                    </div>
                    <Badge variant="outline" className={`text-[10px] ${
                      !rx.is_active ? 'bg-muted/30 text-muted-foreground' :
                      isExpired ? 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/20' :
                      'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/20'
                    }`}>
                      {!rx.is_active ? 'Inactive' : isExpired ? 'Expired' : 'Active'}
                    </Badge>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-3">
              <FileText className="w-5 h-5 text-muted-foreground/30 mx-auto mb-1" />
              <p className="text-xs text-muted-foreground">No prescriptions yet</p>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};
