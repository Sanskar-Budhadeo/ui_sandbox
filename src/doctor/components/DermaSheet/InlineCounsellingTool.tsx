import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Send, Loader2, CheckCircle } from 'lucide-react';

interface InlineCounsellingToolProps {
  patientId: string;
  doctorId: string;
  clinicId?: string;
  caseSheetId?: string;
  diagnosis?: string;
  proceduresPlanned?: string;
  procedureId?: string;
  procedureName?: string;
}

interface ClinicProcedure {
  id: string;
  procedure_name: string;
  category: string;
}

export function buildRecommendationPayload(params: {
  doctorId: string;
  patientId: string;
  clinicId: string;
  priority: string;
  notes?: string;
  diagnosis?: string;
  proceduresPlanned?: string;
  procedureName?: string;
}) {
  const notes =
    params.notes?.trim() ||
    `Counselling for: ${params.diagnosis || params.proceduresPlanned || params.procedureName || 'General consultation'}`;
  return {
    doctor_id: params.doctorId,
    patient_id: params.patientId,
    clinic_id: params.clinicId,
    priority: params.priority,
    status: 'pending' as const,
    notes,
  };
}

export function buildRecommendationProcedurePayload(params: {
  recommendationId: string;
  selectedProcedureId?: string | null;
  procedureId?: string | null;
  procedureName?: string | null;
  matchedProcedureName?: string | null;
  proceduresPlanned?: string | null;
  clinicalNotes?: string | null;
}) {
  const targetProcId = params.selectedProcedureId || params.procedureId || null;
  const targetProcName =
    params.matchedProcedureName ||
    params.procedureName ||
    (params.proceduresPlanned ? params.proceduresPlanned.split(',')[0].trim() : null);

  if (!targetProcName) return null;

  return {
    recommendation_id: params.recommendationId,
    procedure_id: targetProcId,
    procedure_name: targetProcName,
    suggested_sessions: 1,
    clinical_notes: params.clinicalNotes?.trim() || null,
    sort_order: 0,
  };
}

export const InlineCounsellingTool: React.FC<InlineCounsellingToolProps> = ({
  patientId,
  doctorId,
  clinicId,
  caseSheetId,
  diagnosis,
  proceduresPlanned,
  procedureId,
  procedureName,
}) => {
  const [procedures, setProcedures] = useState<ClinicProcedure[]>([]);
  const [selectedProcedure, setSelectedProcedure] = useState(procedureId || '');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState<string>('normal');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (procedures.length > 0) {
      if (procedureId && procedures.some((p) => p.id === procedureId)) {
        setSelectedProcedure(procedureId);
      } else if (procedureName) {
        const found = procedures.find((p) => p.procedure_name.toLowerCase() === procedureName.toLowerCase());
        if (found) {
          setSelectedProcedure(found.id);
        }
      }
    } else if (procedureId && !selectedProcedure) {
      setSelectedProcedure(procedureId);
    }
  }, [procedures, procedureId, procedureName]);

  useEffect(() => {
    const fetchProcedures = async () => {
      let activeClinicId = clinicId;
      if (!activeClinicId && caseSheetId) {
        const { data: cs } = await (supabase as any)
          .from('case_sheets')
          .select('clinic_id')
          .eq('id', caseSheetId)
          .maybeSingle();
        activeClinicId = cs?.clinic_id;
      }
      if (!activeClinicId) return;

      const { data } = await (supabase
        .from('clinic_procedures' as any)
        .select('id, procedure_name, procedure_category')
        .eq('clinic_id', activeClinicId)
        .eq('is_active', true)
        .order('procedure_name') as any);
      if (data) {
        setProcedures((data as any[]).map((p: any) => ({
          id: p.id,
          procedure_name: p.procedure_name,
          category: p.procedure_category || '',
        })));
      }
    };
    fetchProcedures();
  }, [clinicId, caseSheetId]);

  const handleSend = async () => {
    setSending(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const effectiveDoctorId = doctorId || user?.id;
      if (!effectiveDoctorId) {
        throw new Error('Doctor ID is required');
      }

      let resolvedClinicId = clinicId;
      if (!resolvedClinicId && caseSheetId) {
        const { data: cs } = await (supabase as any)
          .from('case_sheets')
          .select('clinic_id')
          .eq('id', caseSheetId)
          .maybeSingle();
        resolvedClinicId = cs?.clinic_id;
      }
      if (!resolvedClinicId && effectiveDoctorId) {
        const { data: dp } = await (supabase as any)
          .from('doctor_profiles')
          .select('clinic_id')
          .eq('user_id', effectiveDoctorId)
          .maybeSingle();
        resolvedClinicId = dp?.clinic_id;
      }

      if (!resolvedClinicId) {
        throw new Error('Clinic ID is required');
      }

      const recPayload = buildRecommendationPayload({
        doctorId: effectiveDoctorId,
        patientId,
        clinicId: resolvedClinicId,
        priority,
        notes,
        diagnosis,
        proceduresPlanned,
        procedureName,
      });

      const { data: rec, error } = await (supabase as any)
        .from('doctor_recommendations')
        .insert(recPayload)
        .select('id')
        .single();

      if (error) throw error;

      // Link recommended procedure if selected or passed from current session
      const matchedProcedure = procedures.find((p) => p.id === selectedProcedure);
      const procPayload = buildRecommendationProcedurePayload({
        recommendationId: rec.id,
        selectedProcedureId: selectedProcedure,
        procedureId,
        procedureName,
        matchedProcedureName: matchedProcedure?.procedure_name,
        proceduresPlanned,
        clinicalNotes: notes,
      });

      if (procPayload) {
        const { error: procError } = await (supabase as any)
          .from('recommendation_procedures')
          .insert(procPayload);
        if (procError) {
          console.warn('Could not save recommendation procedure:', procError);
        }
      }
      toast.success('Sent to counselling team');
      setSent(true);
      setNotes('');
    } catch (err: any) {
      toast.error(err.message || 'Failed to send');
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <div className="text-center py-4">
        <CheckCircle className="h-8 w-8 text-scoring-excellent mx-auto mb-2" />
        <p className="text-sm font-medium text-scoring-excellent">Sent to counselling</p>
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => setSent(false)}>
          Send another
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Procedure Selection */}
      {procedures.length > 0 && (
        <div>
          <Label className="text-xs">Recommended Procedure</Label>
          <Select value={selectedProcedure} onValueChange={setSelectedProcedure}>
            <SelectTrigger className="mt-1">
              <SelectValue placeholder="Select procedure..." />
            </SelectTrigger>
            <SelectContent>
              {procedures.map(proc => (
                <SelectItem key={proc.id} value={proc.id}>
                  <span className="flex items-center gap-2">
                    {proc.procedure_name}
                    <Badge variant="outline" className="text-[10px]">{proc.category}</Badge>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Notes */}
      <div>
        <Label className="text-xs">Counselling Notes</Label>
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={`Counselling notes for: ${diagnosis || proceduresPlanned || 'General'}...`}
          className="mt-1 min-h-[80px]"
        />
      </div>

      {/* Priority */}
      <div className="flex items-center gap-3">
        <Label className="text-xs">Priority</Label>
        <div className="flex gap-1">
          {['normal', 'high', 'urgent'].map(p => (
            <Badge
              key={p}
              variant={priority === p ? 'default' : 'outline'}
              className={`cursor-pointer text-xs capitalize ${
                priority === p && p === 'urgent' ? 'bg-scoring-poor text-white' : 
                priority === p && p === 'high' ? 'bg-scoring-average text-white' : ''
              }`}
              onClick={() => setPriority(p)}
            >
              {p}
            </Badge>
          ))}
        </div>
      </div>

      {/* Send */}
      <Button onClick={handleSend} disabled={sending} size="sm" className="w-full">
        {sending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
        Send to Counselling
      </Button>
    </div>
  );
};
