import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Copy, FlaskConical, Loader2, RefreshCw } from 'lucide-react';

interface SandboxClinic {
  id: string;
  clinic_name: string;
  clinic_code: string;
  created_at: string | null;
}

interface SeedResult {
  clinic_id: string;
  clinic_name: string;
  branch_id: string;
  doctor_id: string;
  api_key: string;
  api_key_prefix: string;
  patients: { patient_id: string; name: string; phone: string }[];
}

export default function VoiceSandboxPanel() {
  const [sandboxes, setSandboxes] = useState<SandboxClinic[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [clinicName, setClinicName] = useState('');
  const [patients, setPatients] = useState('3');
  const [result, setResult] = useState<SeedResult | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('clinics')
      .select('id, clinic_name, clinic_code, created_at')
      .eq('is_sandbox', true)
      .order('created_at', { ascending: false });
    setSandboxes((data as SandboxClinic[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const seed = async () => {
    setSeeding(true);
    setResult(null);
    const { data, error } = await supabase.functions.invoke('seed-sandbox-clinic', {
      body: {
        ...(clinicName.trim() ? { clinic_name: clinicName.trim() } : {}),
        patients: Number(patients) || 3,
      },
    });
    setSeeding(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (!(data as any)?.success) {
      toast.error((data as any)?.details || 'Sandbox provisioning failed');
      return;
    }
    setResult(data as SeedResult);
    toast.success('Sandbox clinic provisioned');
    load();
  };

  return (
    <div className="space-y-4 pt-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Provision a certification sandbox</CardTitle>
          <CardDescription>
            Creates an isolated clinic flagged <code>is_sandbox</code> with a branch, business hours, a doctor roster,
            services, synthetic patients, upcoming appointments and a sandbox-scoped API key. Live clinics are untouched.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1 sm:col-span-2">
              <Label>Clinic name (optional)</Label>
              <Input
                className="h-10"
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                placeholder="Acme Voice Vendor Sandbox"
              />
            </div>
            <div className="space-y-1">
              <Label>Synthetic patients</Label>
              <Input
                className="h-10"
                type="number"
                min={1}
                max={5}
                value={patients}
                onChange={(e) => setPatients(e.target.value)}
              />
            </div>
          </div>
          <Button onClick={seed} disabled={seeding}>
            {seeding ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FlaskConical className="mr-2 h-4 w-4" />}
            Provision sandbox
          </Button>

          {result && (
            <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-4 text-sm">
              <div className="font-medium">{result.clinic_name}</div>
              <div className="grid gap-1 font-mono text-xs text-muted-foreground">
                <div>clinic_id: {result.clinic_id}</div>
                <div>branch_id: {result.branch_id}</div>
                <div>doctor_id: {result.doctor_id}</div>
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 truncate rounded bg-background px-2 py-1 font-mono text-xs">{result.api_key}</code>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => { navigator.clipboard.writeText(result.api_key); toast.success('Sandbox key copied'); }}
                >
                  <Copy className="mr-1 h-3 w-3" /> Copy
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                This key is shown only once. Patients: {result.patients.map((p) => `${p.name} (${p.phone})`).join(', ')}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base">Existing sandbox clinics</CardTitle>
            <CardDescription>Flagged clinics excluded from live reporting.</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={load}>
            <RefreshCw className="mr-2 h-4 w-4" /> Refresh
          </Button>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="border-b text-xs uppercase text-muted-foreground">
              <tr>
                <th className="py-2 pr-3">Clinic</th>
                <th className="py-2 pr-3">Code</th>
                <th className="py-2 pr-3">Created</th>
                <th className="py-2 pr-3">Environment</th>
              </tr>
            </thead>
            <tbody>
              {sandboxes.map((c) => (
                <tr key={c.id} className="border-b last:border-0">
                  <td className="py-2 pr-3">{c.clinic_name}</td>
                  <td className="py-2 pr-3 font-mono text-xs">{c.clinic_code}</td>
                  <td className="py-2 pr-3 text-xs text-muted-foreground">
                    {c.created_at ? new Date(c.created_at).toLocaleString() : '—'}
                  </td>
                  <td className="py-2 pr-3"><Badge variant="secondary">sandbox</Badge></td>
                </tr>
              ))}
              {!loading && sandboxes.length === 0 && (
                <tr><td colSpan={4} className="py-8 text-sm text-muted-foreground">No sandbox clinics yet.</td></tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
