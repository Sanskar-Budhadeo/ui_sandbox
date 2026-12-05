import { useCallback, useEffect, useState } from 'react';
import { FileCheck, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';

interface ErasureRequest {
  id: string;
  clinic_id: string | null;
  patient_id: string | null;
  request_type: string;
  status: string;
  reason: string | null;
  created_at: string;
  reviewed_at: string | null;
}

interface RetentionPolicy {
  id: string;
  data_class: string;
  label: string;
  retention_days: number;
  is_active: boolean;
  notes: string | null;
}

interface ConsentRow {
  id: string;
  clinic_id: string;
  document_type: string;
  document_version: string;
  accepted_by_name: string | null;
  accepted_at: string;
}

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : '—');

export default function AdminCompliance() {
  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState<ErasureRequest[]>([]);
  const [policies, setPolicies] = useState<RetentionPolicy[]>([]);
  const [consents, setConsents] = useState<ConsentRow[]>([]);
  const [clinicNames, setClinicNames] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    const [reqRes, polRes, conRes, clinicRes] = await Promise.all([
      supabase
        .from('data_erasure_requests' as any)
        .select('id, clinic_id, patient_id, request_type, status, reason, created_at, reviewed_at')
        .order('created_at', { ascending: false })
        .limit(100),
      supabase.from('data_retention_policies' as any).select('*').order('label'),
      supabase
        .from('platform_consents' as any)
        .select('id, clinic_id, document_type, document_version, accepted_by_name, accepted_at')
        .order('accepted_at', { ascending: false })
        .limit(100),
      supabase.from('clinics').select('id, clinic_name'),
    ]);
    setRequests(((reqRes.data as any[]) || []) as ErasureRequest[]);
    setPolicies(((polRes.data as any[]) || []) as RetentionPolicy[]);
    setConsents(((conRes.data as any[]) || []) as ConsentRow[]);
    const names: Record<string, string> = {};
    ((clinicRes.data as any[]) || []).forEach((c) => (names[c.id] = c.clinic_name));
    setClinicNames(names);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (id: string, status: 'approved' | 'rejected' | 'completed') => {
    const { data: userData } = await supabase.auth.getUser();
    const patch: Record<string, unknown> = {
      status,
      reviewed_by: userData?.user?.id ?? null,
      reviewed_at: new Date().toISOString(),
    };
    if (status === 'completed') patch.completed_at = new Date().toISOString();
    const { error } = await supabase.from('data_erasure_requests' as any).update(patch as any).eq('id', id);
    if (error) toast.error(`Update failed: ${error.message}`);
    else {
      toast.success(`Request marked ${status}`);
      await load();
    }
  };

  const patchPolicy = async (id: string, patch: Partial<RetentionPolicy>) => {
    setPolicies((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    const { error } = await supabase.from('data_retention_policies' as any).update(patch as any).eq('id', id);
    if (error) toast.error('Could not save retention policy');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body-sm text-muted-foreground">DPDP requests, retention policy and platform consent records.</p>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          <span className="ml-2">Refresh</span>
        </Button>
      </div>

      <Tabs defaultValue="requests">
        <TabsList>
          <TabsTrigger value="requests">Data subject requests</TabsTrigger>
          <TabsTrigger value="retention">Retention policy</TabsTrigger>
          <TabsTrigger value="consents">Consent register</TabsTrigger>
        </TabsList>

        <TabsContent value="requests" className="mt-4">
          <Card className="card-minimal">
            <CardHeader>
              <CardTitle className="text-heading-sm flex items-center gap-2">
                <ShieldCheck className="h-4 w-4" /> Erasure &amp; export queue
              </CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Clinic</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Raised</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground">
                        No data subject requests pending.
                      </TableCell>
                    </TableRow>
                  )}
                  {requests.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>{r.clinic_id ? clinicNames[r.clinic_id] || '—' : '—'}</TableCell>
                      <TableCell className="capitalize">{r.request_type}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            r.status === 'rejected' ? 'destructive' : r.status === 'completed' ? 'secondary' : 'outline'
                          }
                        >
                          {r.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-[280px] truncate text-body-xs text-muted-foreground">{r.reason || '—'}</TableCell>
                      <TableCell className="text-body-xs">{fmt(r.created_at)}</TableCell>
                      <TableCell className="text-right">
                        {r.status === 'pending' ? (
                          <div className="flex justify-end gap-2">
                            <Button size="sm" variant="outline" onClick={() => void decide(r.id, 'rejected')}>
                              Reject
                            </Button>
                            <Button size="sm" onClick={() => void decide(r.id, 'approved')}>
                              Approve
                            </Button>
                          </div>
                        ) : r.status === 'approved' ? (
                          <Button size="sm" variant="outline" onClick={() => void decide(r.id, 'completed')}>
                            Mark completed
                          </Button>
                        ) : (
                          <span className="text-body-xs text-muted-foreground">{fmt(r.reviewed_at)}</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="retention" className="mt-4">
          <Card className="card-minimal">
            <CardHeader>
              <CardTitle className="text-heading-sm">Retention by data class</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {policies.map((p) => (
                <div key={p.id} className="flex flex-col gap-3 rounded-xl border border-border p-3 md:flex-row md:items-center">
                  <div className="flex-1">
                    <p className="font-medium">{p.label}</p>
                    <p className="font-mono text-body-xs text-muted-foreground">{p.data_class}</p>
                    {p.notes && <p className="text-body-xs text-muted-foreground">{p.notes}</p>}
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        className="h-10 w-28"
                        value={p.retention_days}
                        onChange={(e) => patchPolicy(p.id, { retention_days: Number(e.target.value) })}
                      />
                      <span className="text-body-xs text-muted-foreground">days</span>
                    </div>
                    <Switch checked={p.is_active} onCheckedChange={(v) => patchPolicy(p.id, { is_active: v })} />
                  </div>
                </div>
              ))}
              {policies.length === 0 && <p className="text-body-sm text-muted-foreground">No retention policies configured.</p>}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="consents" className="mt-4">
          <Card className="card-minimal">
            <CardHeader>
              <CardTitle className="text-heading-sm flex items-center gap-2">
                <FileCheck className="h-4 w-4" /> Terms &amp; DPA acceptance
              </CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Clinic</TableHead>
                    <TableHead>Document</TableHead>
                    <TableHead>Version</TableHead>
                    <TableHead>Accepted by</TableHead>
                    <TableHead>When</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {consents.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground">
                        No consent records yet.
                      </TableCell>
                    </TableRow>
                  )}
                  {consents.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>{clinicNames[c.clinic_id] || '—'}</TableCell>
                      <TableCell className="capitalize">{c.document_type.replace(/_/g, ' ')}</TableCell>
                      <TableCell className="font-mono text-body-xs">{c.document_version}</TableCell>
                      <TableCell>{c.accepted_by_name || '—'}</TableCell>
                      <TableCell className="text-body-xs">{fmt(c.accepted_at)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
