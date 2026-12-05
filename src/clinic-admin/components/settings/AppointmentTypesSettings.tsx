import { useQueryClient } from '@tanstack/react-query';
import { SimpleMasterInlineEditor, SimpleMasterSpec } from '../onboarding/SimpleMasterInlineEditor';
import { useAppointmentTypes } from '@/hooks/useAppointmentTypes';

const spec: SimpleMasterSpec = {
  table: 'appointment_types', labelColumn: 'type_name', fields: [
    { column: 'type_code', label: 'Code', required: true },
    { column: 'type_name', label: 'Name', required: true },
    { column: 'default_duration_minutes', label: 'Duration (minutes)', kind: 'number', defaultValue: 30 },
    { column: 'is_active', label: 'Active', kind: 'boolean', defaultValue: true },
  ],
};

export function AppointmentTypesSettings({ clinicId }: { clinicId: string }) {
  const qc = useQueryClient();
  const { types } = useAppointmentTypes(clinicId);
  return <section className="space-y-4">
    <h2 className="text-lg font-semibold">Appointment types & durations</h2>
    <div className="flex flex-wrap gap-3">{types.filter(t => !t.clinic_id).map(t => <div key={t.id} className="border-l-2 border-border pl-3 text-sm"><div className="font-medium">{t.type_name}</div><div className="text-muted-foreground">{t.default_duration_minutes} min · Platform default</div></div>)}</div>
    <SimpleMasterInlineEditor clinicId={clinicId} itemId="appointment_types" spec={spec} onChanged={() => { void qc.invalidateQueries({ queryKey: ['appointment-types', clinicId] }); }} />
  </section>;
}