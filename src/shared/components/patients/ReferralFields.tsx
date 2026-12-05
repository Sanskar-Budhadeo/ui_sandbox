import { loadClinicDoctors } from '@/lib/clinicDoctors';
import { useEffect, useState } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { ChevronsUpDown, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { searchClinicPatients, type ClinicSearchPatient } from '@/lib/patients/searchClinicPatients';
import type { ReferralValue } from '@/lib/patients/patientReferral';

interface Props {
  clinicId?: string;
  /** Omit to load this clinic's verified doctors automatically. */
  doctors?: { user_id: string; full_name: string }[];
  value: ReferralValue;
  onChange: (v: ReferralValue) => void;
  excludePatientId?: string;
}

const OUTSIDE = '__outside__';

/** Optional "Referred by patient" + "Referred by doctor" pickers, scoped to one clinic. */
export function ReferralFields({ clinicId, doctors: doctorsProp, value, onChange, excludePatientId }: Props) {
  const [loadedDoctors, setLoadedDoctors] = useState<{ user_id: string; full_name: string }[]>([]);
  useEffect(() => {
    if (doctorsProp || !clinicId) return;
    let stale = false;
    setLoadedDoctors([]);
    loadClinicDoctors(clinicId, true)
      .then(data => { if (!stale) setLoadedDoctors(data); })
      .catch(error => console.error('Could not load clinic doctors', error));
    return () => { stale = true; };
  }, [clinicId, doctorsProp]);
  const doctors = doctorsProp ?? loadedDoctors;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ClinicSearchPatient[]>([]);
  const [outside, setOutside] = useState(!!value.externalDoctorName && !value.referredByDoctorId);

  useEffect(() => {
    if (!clinicId || query.trim().length < 2) { setResults([]); return; }
    let stale = false;
    const t = setTimeout(async () => {
      try {
        const r = await searchClinicPatients(clinicId, query);
        if (!stale) setResults(r.filter(p => p.id !== excludePatientId).slice(0, 30));
      } catch { if (!stale) setResults([]); }
    }, 250);
    return () => { stale = true; clearTimeout(t); };
  }, [clinicId, query, excludePatientId]);

  return (
    <div className="grid grid-cols-2 gap-2">
      <div className="space-y-1">
        <Label className="text-xs font-medium">Referred by patient</Label>
        <div className="flex gap-1">
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" className="h-8 w-full justify-between text-xs font-normal" disabled={!clinicId}>
                <span className="truncate">{value.referredByPatientName || 'Optional — search patient'}</span>
                <ChevronsUpDown className="h-3 w-3 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="p-0 w-72" align="start">
              <Command shouldFilter={false}>
                <CommandInput placeholder="Name, patient ID or phone" value={query} onValueChange={setQuery} />
                <CommandList>
                  <CommandEmpty>{query.trim().length < 2 ? 'Type 2+ letters' : 'No patient found'}</CommandEmpty>
                  <CommandGroup>
                    {results.map(p => (
                      <CommandItem key={p.id} value={p.id} onSelect={() => {
                        onChange({ ...value, referredByPatientId: p.id, referredByPatientName: p.full_name });
                        setOpen(false);
                      }}>
                        <div className="flex flex-col">
                          <span className="text-xs">{p.full_name}</span>
                          <span className="text-[10px] text-muted-foreground">{p.clinic_patient_id} {p.phone || ''}</span>
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          {value.referredByPatientId && (
            <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Clear referring patient"
              onClick={() => onChange({ ...value, referredByPatientId: null, referredByPatientName: null })}>
              <X className="h-3 w-3" />
            </Button>
          )}
        </div>
      </div>
      <div className="space-y-1">
        <Label className="text-xs font-medium">Referred by doctor</Label>
        <select
          value={outside ? OUTSIDE : value.referredByDoctorId || ''}
          onChange={(e) => {
            const v = e.target.value;
            if (v === OUTSIDE) { setOutside(true); onChange({ ...value, referredByDoctorId: null }); }
            else { setOutside(false); onChange({ ...value, referredByDoctorId: v || null, externalDoctorName: null }); }
          }}
          className="w-full h-8 px-2 rounded-md border border-input bg-background text-foreground text-xs"
        >
          <option value="">Optional</option>
          {doctors.map(d => <option key={d.user_id} value={d.user_id}>{d.full_name}</option>)}
          <option value={OUTSIDE}>Outside doctor…</option>
        </select>
        {outside && (
          <Input className="h-8 text-xs" placeholder="Outside doctor name"
            value={value.externalDoctorName || ''}
            onChange={(e) => onChange({ ...value, externalDoctorName: e.target.value })} />
        )}
      </div>
    </div>
  );
}

export function ReferralDisplay({ info }: { info: { patientName: string | null; patientCode: string | null; doctorName: string | null; rawName?: string | null; matchStatus?: string | null } | null }) {
  if (!info) return null;
  const parts: string[] = [];
  if (info.patientName) parts.push(`${info.patientName}${info.patientCode ? ` (${info.patientCode})` : ''}`);
  else if (info.rawName) parts.push(`${info.rawName}${info.matchStatus === 'needs_review' ? ' — needs review' : ''}`);
  if (info.doctorName) parts.push(/^dr\.?\s/i.test(info.doctorName) ? info.doctorName : `Dr. ${info.doctorName}`);
  if (!parts.length) return null;
  return <span className="text-xs text-muted-foreground">Referred by: <span className="text-foreground">{parts.join(' · ')}</span></span>;
}
