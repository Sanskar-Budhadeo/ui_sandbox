import React, { useState, useEffect } from 'react';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { Procedure } from './appointmentSchema';

interface ProcedureSelectorProps {
  value: string;
  onChange: (value: string, duration?: number) => void;
  doctorId?: string;
  label?: string;
  error?: string;
}

export const ProcedureSelector: React.FC<ProcedureSelectorProps> = ({
  value,
  onChange,
  doctorId,
  label = 'Procedure',
  error,
}) => {
  const [procedures, setProcedures] = useState<Procedure[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProcedures = async () => {
      setLoading(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        const searchDoctorId = doctorId || user?.id;

        if (!searchDoctorId) return;

        const { data } = await supabase
          .from('clinic_procedures')
          .select('id, procedure_name, procedure_category, duration_minutes')
          .eq('doctor_id', searchDoctorId)
          .eq('is_active', true)
          .order('procedure_name');

        setProcedures(data || []);
      } catch (error) {
        console.error('Error fetching procedures:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchProcedures();
  }, [doctorId]);

  // Don't render if no procedures
  if (!loading && procedures.length === 0) {
    return null;
  }

  const handleChange = (procedureId: string) => {
    const procedure = procedures.find(p => p.id === procedureId);
    onChange(procedureId, procedure?.duration_minutes);
  };

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Select value={value} onValueChange={handleChange} disabled={loading}>
        <SelectTrigger>
          <SelectValue placeholder={loading ? 'Loading...' : 'Select procedure'} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">No specific procedure</SelectItem>
          {procedures.map((proc) => (
            <SelectItem key={proc.id} value={proc.id}>
              {proc.procedure_name} ({proc.duration_minutes} min)
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
};
