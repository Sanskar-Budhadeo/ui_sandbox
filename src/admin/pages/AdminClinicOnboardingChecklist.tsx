import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ClipboardCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useQuickStartProgress } from '../hooks/useQuickStartProgress';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { MasterOnboardingChecklistView } from '@/shared/components/onboarding-wizard/MasterOnboardingChecklistView';

interface ClinicOption {
  id: string;
  clinic_name: string;
  is_active: boolean | null;
}

/** Remembers the clinic being worked on across visits and page reloads. */
const CLINIC_CONTEXT_KEY = 'medikno.admin.onboarding.clinicId';

export default function AdminClinicOnboardingChecklist() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedClinicId = searchParams.get('clinic');
  const requestedView = searchParams.get('view');
  const [clinics, setClinics] = useState<ClinicOption[]>([]);
  const [clinicId, setClinicId] = useState<string | null>(
    requestedClinicId ?? localStorage.getItem(CLINIC_CONTEXT_KEY)
  );
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from('clinics')
        .select('id, clinic_name, is_active')
        .order('clinic_name');
      if (!error && data) {
        setClinics(data as ClinicOption[]);
        setClinicId(
          (prev) => prev ?? requestedClinicId ?? (data[0] as ClinicOption | undefined)?.id ?? null
        );
      }
      setLoading(false);
    })();
  }, []);

  const handleClinicChange = (value: string) => {
    setClinicId(value);
    localStorage.setItem(CLINIC_CONTEXT_KEY, value);
    const newParams = new URLSearchParams(searchParams);
    newParams.set('clinic', value);
    setSearchParams(newParams, { replace: true });
  };

  const selected = useMemo(() => clinics.find((c) => c.id === clinicId), [clinics, clinicId]);

  const { data: quickStart } = useQuickStartProgress(clinicId ? [clinicId] : []);
  const progress = clinicId ? quickStart?.[clinicId] : undefined;

  /** Work the clinic queue without going back to the list. */
  const currentIndex = useMemo(
    () => clinics.findIndex((c) => c.id === clinicId),
    [clinics, clinicId]
  );
  const goRelative = (delta: number) => {
    const next = clinics[currentIndex + delta];
    if (next) handleClinicChange(next.id);
  };

  const filteredClinics = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clinics;
    return clinics.filter((c) => c.clinic_name?.toLowerCase().includes(q));
  }, [clinics, search]);


  return (
    <div className="space-y-6">
      <div>
        <h1 className="sr-only">Clinic Onboarding Checklist</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Track master-data readiness for any clinic before go-live.
        </p>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-4 p-4">
          <div className="min-w-[260px] flex-1">
            <Label className="text-xs uppercase tracking-wide text-muted-foreground">Clinic</Label>
            <Select value={clinicId ?? undefined} onValueChange={handleClinicChange} disabled={loading}>
              <SelectTrigger className="mt-1.5 h-10 max-w-md">
                <SelectValue placeholder={loading ? 'Loading clinics…' : 'Select a clinic'} />
              </SelectTrigger>
              <SelectContent>
                <div className="p-2">
                  <Input
                    autoFocus
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => e.stopPropagation()}
                    placeholder="Search clinics…"
                    className="h-9"
                  />
                </div>
                {filteredClinics.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.clinic_name}
                    {c.is_active === false ? ' (inactive)' : ''}
                  </SelectItem>
                ))}
                {filteredClinics.length === 0 ? (
                  <p className="px-3 py-2 text-sm text-muted-foreground">No clinics match.</p>
                ) : null}
              </SelectContent>
            </Select>
          </div>

          {selected ? (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="h-7">
                Editing: {selected.clinic_name}
              </Badge>
              {progress ? (
                <>
                  <Badge variant="secondary" className="h-7">
                    Quick Start {progress.done}/{progress.total}
                  </Badge>
                  <Badge
                    variant={progress.ready ? 'default' : 'outline'}
                    className="h-7 max-w-[280px] truncate"
                  >
                    {progress.ready ? 'Ready to go live' : `Blocked on: ${progress.blockedOn}`}
                  </Badge>
                </>
              ) : null}
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8"
                  disabled={currentIndex <= 0}
                  onClick={() => goRelative(-1)}
                >
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8"
                  disabled={currentIndex < 0 || currentIndex >= clinics.length - 1}
                  onClick={() => goRelative(1)}
                >
                  Next
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>


      <MasterOnboardingChecklistView
        clinicId={clinicId}
        clinicName={selected?.clinic_name}
        initialMode={requestedView === 'checklist' ? 'full' : requestedView === 'wizard' ? 'quick' : undefined}
        crossClinic
      />

    </div>
  );
}
