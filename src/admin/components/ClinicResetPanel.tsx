import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, DatabaseBackup, Loader2, RotateCcw, ShieldAlert } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

type Mode = 'masters' | 'patients' | null;

const summarize = (data: any) => {
  const rows: any[] = data?.result ?? [];
  const deleted = rows.reduce((s, r) => s + (r.deleted ?? 0), 0);
  const deactivated = rows.reduce((s, r) => s + (r.deactivated ?? 0), 0);
  const errors = rows.filter((r) => r.error).length;
  return { deleted, deactivated, errors };
};

export const ClinicResetPanel = ({ fixedClinicId, dialogOnly, initialMode = null, onDone }: {
  fixedClinicId?: string; dialogOnly?: boolean; initialMode?: Mode; onDone?: () => void;
} = {}) => {
  const { toast } = useToast();
  const [clinicId, setClinicId] = useState(fixedClinicId ?? '');
  const [mode, setMode] = useState<Mode>(initialMode);
  const [confirmName, setConfirmName] = useState('');
  const [pin, setPin] = useState('');
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);

  const { data: clinics = [] } = useQuery({
    queryKey: ['reset-panel-clinics'],
    queryFn: async () => {
      const { data } = await supabase.from('clinics').select('id, clinic_name').order('clinic_name');
      return (data ?? []) as { id: string; clinic_name: string }[];
    },
  });
  const clinic = clinics.find((c) => c.id === clinicId);

  const close = () => { setMode(null); setConfirmName(''); setPin(''); setAck(false); onDone?.(); };

  const nameOk = clinic && confirmName.trim().toLowerCase() === clinic.clinic_name.trim().toLowerCase();
  const canRun = mode === 'masters' ? nameOk && ack : nameOk && ack && pin.length >= 4;

  const run = async () => {
    if (!clinic || !mode) return;
    setBusy(true);
    const { data, error } = mode === 'masters'
      ? await (supabase.rpc as any)('admin_reset_clinic_masters', { _clinic_id: clinic.id })
      : await (supabase.rpc as any)('admin_reset_clinic_patients', {
          _clinic_id: clinic.id, _pin: pin, _confirm_name: confirmName,
        });
    setBusy(false);
    if (error) {
      toast({ title: 'Reset failed', description: error.message, variant: 'destructive' });
      return;
    }
    const s = summarize(data);
    toast({
      title: mode === 'masters' ? 'Masters reset' : 'Patients reset',
      description: `${s.deleted} removed${s.deactivated ? `, ${s.deactivated} in use switched off` : ''}${s.errors ? `, ${s.errors} lists skipped` : ''}. Backup saved.`,
    });
    close();
  };

  return (
    <Card className={dialogOnly ? 'hidden' : 'card-minimal border-destructive/30'}>
      <CardHeader className="pb-2">
        <CardTitle className="text-heading-sm flex items-center gap-2">
          <RotateCcw className="h-4 w-4 text-destructive" /> Clinic data reset
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {!fixedClinicId && (
        <div className="max-w-sm space-y-1">
          <Label className="text-body-sm">Clinic</Label>
          <Select value={clinicId} onValueChange={setClinicId}>
            <SelectTrigger className="h-10"><SelectValue placeholder="Choose a clinic" /></SelectTrigger>
            <SelectContent>
              {clinics.map((c) => <SelectItem key={c.id} value={c.id}>{c.clinic_name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        )}
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-2xl border border-border p-4 space-y-2">
            <p className="font-medium flex items-center gap-2"><DatabaseBackup className="h-4 w-4" /> Reset masters</p>
            <p className="text-body-xs text-muted-foreground">
              Removes this clinic's own procedures, packages, categories, templates, tax rates and inventory lists.
              Doctors, staff, branches and patients stay. Items already used in bills are switched off.
            </p>
            <Button variant="outline" disabled={!clinic} onClick={() => setMode('masters')}>Reset masters</Button>
          </div>
          <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 space-y-2">
            <p className="font-medium flex items-center gap-2 text-destructive"><ShieldAlert className="h-4 w-4" /> Reset patients</p>
            <p className="text-body-xs text-muted-foreground">
              Backs up, then removes all patients, appointments, notes, prescriptions, bills and packages of this clinic.
              Requires the reset PIN.
            </p>
            <Button variant="destructive" disabled={!clinic} onClick={() => setMode('patients')}>Reset patients</Button>
          </div>
        </div>
      </CardContent>

      <Dialog open={!!mode} onOpenChange={(o) => !o && close()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              {mode === 'masters' ? 'Reset masters' : 'Reset all patients'} — {clinic?.clinic_name}
            </DialogTitle>
            <DialogDescription>
              {mode === 'patients'
                ? 'This permanently removes every patient record of this clinic. A backup is saved first, but the clinic will immediately see an empty patient list.'
                : 'This removes the clinic’s own master lists. Doctors and staff are kept. A backup is saved first.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-body-sm">Type the clinic name to confirm</Label>
              <Input className="h-10" value={confirmName} onChange={(e) => setConfirmName(e.target.value)} placeholder={clinic?.clinic_name} />
            </div>
            {mode === 'patients' && (
              <div className="space-y-1">
                <Label className="text-body-sm">Reset PIN</Label>
                <Input className="h-10" type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} />
              </div>
            )}
            <label className="flex items-start gap-2 text-body-sm">
              <Checkbox checked={ack} onCheckedChange={(v) => setAck(!!v)} />
              I understand this cannot be undone from the app.
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={close}>Cancel</Button>
            <Button variant="destructive" disabled={!canRun || busy} onClick={run}>
              {busy && <Loader2 className="h-4 w-4 animate-spin mr-2" />} Back up & reset
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
};
