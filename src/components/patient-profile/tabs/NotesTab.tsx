import React, { useState } from 'react';
import { useTabListControls, TabFilterBar, TabPager, countBy } from '../components/TabListControls';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { formatClinicalSoap } from '@/lib/clinicalSoapSummary';
import { Badge } from '@/components/ui/badge';
import { Archive, Stethoscope, UserRound } from 'lucide-react';
import { format } from 'date-fns';
import EntityDetailSheet from '../EntityDetailSheet';
import { ClientNotesSection } from './ClientNotesSection';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';

interface Props { patientId: string; appointmentId?: string | null; }

type Kind = 'doctor' | 'staff' | 'historical';
const isHistorical = (n: any) => n?.source === 'historical_import' || n?.source === 'prescription_scan';

const KIND_META: Record<Kind, { label: string; icon: React.ElementType; dot: string }> = {
  doctor: { label: 'Doctor', icon: Stethoscope, dot: 'bg-primary' },
  staff: { label: 'Staff', icon: UserRound, dot: 'bg-scoring-average' },
  historical: { label: 'Historical', icon: Archive, dot: 'bg-muted-foreground' },
};

const NotesTab: React.FC<Props> = ({ patientId }) => {
  const { clinicId } = useClinicAdminAuth();
  const [detail, setDetail] = useState<any | null>(null);

  const { data = [], isLoading } = useQuery({
    queryKey: ['patient-notes-timeline', patientId, clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const [{ data: cons, error: consError }, { data: staff, error: staffError }] = await Promise.all([
        supabase.from('consultation_notes')
          .select('id, treatment_plan, examination_findings, created_at, visit_date, source, chief_complaint, diagnosis, appointment_id')
          .eq('patient_id', patientId).eq('clinic_id', clinicId),
        supabase.from('patient_notes').select('id, body, created_at, created_by').eq('patient_id', patientId).eq('clinic_id', clinicId),
      ]);
      if (consError) throw consError;
      if (staffError) throw staffError;
      const authorIds = [...new Set((staff || []).map((s: any) => s.created_by).filter(Boolean))];
      const [{ data: people }, { data: docs }] = authorIds.length
        ? await Promise.all([
            supabase.from('profiles').select('id, full_name').in('id', authorIds),
            supabase.from('doctor_profiles').select('user_id').eq('clinic_id', clinicId).in('user_id', authorIds),
          ])
        : [{ data: [] }, { data: [] }] as any;
      const names = new Map((people || []).map((p: any) => [p.id, p.full_name]));
      const doctorSet = new Set((docs || []).map((d: any) => d.user_id));

      const items = [
        ...(cons || []).map((n: any) => ({
          ...n,
          kind: (isHistorical(n) ? 'historical' : 'doctor') as Kind,
          text: formatClinicalSoap(n.treatment_plan) || n.chief_complaint || (Array.isArray(n.diagnosis) ? n.diagnosis.join(', ') : n.diagnosis) || '-',
          when: n.visit_date || n.created_at,
          author: isHistorical(n) ? 'Imported record' : 'Consultation note',
        })),
        ...(staff || []).map((n: any) => ({
          ...n,
          kind: (doctorSet.has(n.created_by) ? 'doctor' : 'staff') as Kind,
          text: n.body,
          when: n.created_at,
          author: names.get(n.created_by) || 'Team member',
        })),
      ];
      const sorted = items.sort((a, b) => new Date(b.when).getTime() - new Date(a.when).getTime());
      // Hide copies saved more than once (autosave + Save, or a double tap).
      const seen = new Set<string>();
      return sorted.filter((n: any) => {
        const key = `${n.kind}|${(n.text || '').trim()}|${n.appointment_id || n.created_by || ''}|${String(n.when || '').slice(0, 10)}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    },
  });

  const c = useTabListControls<any>(data, { getSearchText: (n) => `${n.text} ${n.author}`, getStatus: (n) => n.kind });
  const counts = countBy(data, (n: any) => n.kind);

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading notes...</div>;

  return (
    <div className="space-y-6">
      <ClientNotesSection patientId={patientId} clinicId={clinicId} />
      <div className="border-t pt-4 space-y-3">
        <h3 className="text-base font-semibold text-foreground">Notes timeline ({data.length})</h3>
        <TabFilterBar search={c.search} onSearch={c.setSearch} placeholder="Search notes, diagnosis or author"
          status={c.status} onStatus={c.setStatus} counts={counts}
          statusOptions={[{ value: 'doctor', label: 'Doctor' }, { value: 'staff', label: 'Staff' }, { value: 'historical', label: 'Historical' }]} />
        {c.filtered.length === 0 && <p className="text-muted-foreground text-sm">No notes found</p>}

        <ol className="relative ml-3 border-l border-border space-y-4">
          {c.paginatedData.map((n: any) => {
            const m = KIND_META[n.kind as Kind];
            const Icon = m.icon;
            return (
              <li key={`${n.kind}-${n.id}`} className="ml-5">
                <span className={`absolute -left-[7px] mt-4 h-3.5 w-3.5 rounded-full ring-4 ring-background ${m.dot}`} />
                <button type="button" onClick={() => setDetail(n)}
                  className={`w-full text-left rounded-2xl border p-4 transition-colors hover:bg-muted/40 ${n.kind === 'doctor' ? 'border-primary/30 bg-accent/40' : 'border-border bg-card'}`}>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <Badge variant={n.kind === 'doctor' ? 'default' : 'secondary'} className="gap-1 text-[10px] shrink-0">
                        <Icon className="h-2.5 w-2.5" /> {m.label}
                      </Badge>
                      <span className="text-xs text-muted-foreground truncate">{n.author}</span>
                    </div>
                    <span className="text-xs text-muted-foreground shrink-0">{format(new Date(n.when), 'dd MMM yyyy')}</span>
                  </div>
                  <p className="text-sm text-foreground line-clamp-3 whitespace-pre-line">{n.text}</p>
                </button>
              </li>
            );
          })}
        </ol>

        <TabPager currentPage={c.currentPage} pageSize={c.pageSize} totalItems={c.totalItems} onPageChange={c.setCurrentPage} />
        <EntityDetailSheet
          open={!!detail}
          onOpenChange={(o) => !o && setDetail(null)}
          title={detail?.kind === 'staff' ? 'Staff Note' : 'Consultation Note'}
          subtitle={detail?.when ? format(new Date(detail.when), 'dd MMM yyyy, h:mm a') : ''}
          entity={detail}
          type="note"
        />
      </div>
    </div>
  );
};

export default NotesTab;
