import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Plus, X, Send } from 'lucide-react';
import { DialogSearchInput } from '@/shared/components/DialogSearchInput';

interface DoctorRecommendationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  patientName: string;
  clinicId: string;
  doctorId: string;
}

interface RecProcedure {
  procedure_id?: string;
  procedure_name: string;
  suggested_sessions: number;
  clinical_notes: string;
}

export function DoctorRecommendationDialog({
  open, onOpenChange, patientId, patientName, clinicId, doctorId
}: DoctorRecommendationDialogProps) {
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState('normal');
  const [procedures, setProcedures] = useState<RecProcedure[]>([]);
  const [procSearch, setProcSearch] = useState('');
  const [saving, setSaving] = useState(false);

  const { data: clinicProcedures = [], isFetching: loadingProcedures, isError: procedureError } = useQuery({
    queryKey: ['clinic-procs-rec', clinicId],
    enabled: !!clinicId && open,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('clinic_procedures')
        .select('id, procedure_name, procedure_category')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('procedure_name');
      if (error) throw error;
      return data || [];
    },
  });

  const filteredProcs = procSearch.length >= 2
    ? clinicProcedures.filter((p: any) => p.procedure_name.toLowerCase().includes(procSearch.toLowerCase()))
    : [];

  const addProcedure = (proc: any) => {
    if (procedures.some(p => p.procedure_id === proc.id)) return;
    setProcedures(prev => [...prev, {
      procedure_id: proc.id,
      procedure_name: proc.procedure_name,
      suggested_sessions: 1,
      clinical_notes: '',
    }]);
    setProcSearch('');
  };

  const removeProcedure = (index: number) => {
    setProcedures(prev => prev.filter((_, i) => i !== index));
  };

  const updateProcedure = (index: number, field: keyof RecProcedure, value: any) => {
    setProcedures(prev => {
      const updated = [...prev];
      (updated[index] as any)[field] = value;
      return updated;
    });
  };

  const handleSubmit = async () => {
    if (procedures.length === 0) {
      toast.error('Add at least one procedure');
      return;
    }
    setSaving(true);
    try {
      // Create recommendation
      const { data: rec, error } = await (supabase as any).from('doctor_recommendations').insert({
        clinic_id: clinicId,
        patient_id: patientId,
        doctor_id: doctorId,
        priority,
        notes,
        status: 'pending',
      }).select('id').single();
      if (error) throw error;

      // Insert procedures
      const { error: procError } = await (supabase as any).from('recommendation_procedures').insert(
        procedures.map((p, i) => ({
          recommendation_id: rec.id,
          procedure_id: p.procedure_id || null,
          procedure_name: p.procedure_name,
          suggested_sessions: p.suggested_sessions,
          clinical_notes: p.clinical_notes || null,
          sort_order: i,
        }))
      );
      if (procError) throw procError;

      toast.success('Recommendation sent to counselling team');
      onOpenChange(false);
      setProcedures([]);
      setNotes('');
      setPriority('normal');
    } catch (err: any) {
      toast.error(err.message || 'Failed to create');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Recommend Procedures for {patientName}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label>Priority</Label>
            <Select value={priority} onValueChange={setPriority}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="normal">Normal</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="urgent">Urgent</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Add Procedures</Label>
            <div className="mt-1">
              <DialogSearchInput placeholder="Search procedures..." value={procSearch} onChange={setProcSearch}
                loading={loadingProcedures} error={procedureError}
                items={filteredProcs.map((p: any) => ({ id: p.id, name: p.procedure_name, detail: p.procedure_category }))}
                onPick={item => { const proc = clinicProcedures.find((p: any) => p.id === item.id); if (proc) addProcedure(proc); }} />
            </div>
          </div>

          {procedures.length > 0 && (
            <div className="space-y-2">
              {procedures.map((proc, idx) => (
                <div key={idx} className="border rounded-md p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-sm">{proc.procedure_name}</span>
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeProcedure(idx)}>
                      <X className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <Label className="text-xs">Sessions</Label>
                      <Input type="number" min={1} value={proc.suggested_sessions} onChange={e => updateProcedure(idx, 'suggested_sessions', parseInt(e.target.value) || 1)} className="h-8 mt-0.5" />
                    </div>
                    <div className="flex-[2]">
                      <Label className="text-xs">Clinical Notes</Label>
                      <Input value={proc.clinical_notes} onChange={e => updateProcedure(idx, 'clinical_notes', e.target.value)} className="h-8 mt-0.5" placeholder="Area, dosage..." />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div>
            <Label>Additional Notes for Counsellor</Label>
            <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="mt-1" placeholder="Patient preferences, budget considerations..." />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving || procedures.length === 0}>
            <Send className="w-4 h-4 mr-1" /> {saving ? 'Sending...' : 'Send to Counsellor'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
