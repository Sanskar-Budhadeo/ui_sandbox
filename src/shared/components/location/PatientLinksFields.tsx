import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PATIENT_LINK_FIELDS, type PatientLinks } from '@/lib/supabase-shared/clinic-patient-links';

export function PatientLinksFields({ value, onChange, prefix }: {
  value: PatientLinks; onChange: (links: PatientLinks) => void; prefix: string;
}) {
  return <div className="grid gap-3 sm:grid-cols-2">
    {PATIENT_LINK_FIELDS.filter(([key]) => key !== 'google_map').map(([key, label]) =>
      <div className="space-y-2" key={key}>
        <Label htmlFor={`${prefix}-${key}`}>{label}</Label>
        <Input id={`${prefix}-${key}`} type="url" value={value[key] || ''}
          onChange={e => onChange({ ...value, [key]: e.target.value })} placeholder="https://" />
      </div>)}
  </div>;
}