import { useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, Eye, Loader2, RefreshCw, StopCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { clearImpersonation, getImpersonation, setImpersonation } from '../lib/impersonation';

interface ClinicRow {
  id: string;
  clinic_name: string;
  clinic_code: string | null;
  is_active: boolean;
  is_sandbox: boolean | null;
  branch_mode: string | null;
  created_at: string;
}

interface ImpersonationRow {
  id: string;
  admin_email: string | null;
  clinic_id: string;
  reason: string;
  started_at: string;
  expires_at: string;
  ended_at: string | null;
}

interface Scorecard {
  clinic_id: string;
  branches: number;
  doctors: number;
  services: number;
  appointments30: number;
  invoices30: number;
}

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : '—');

export default function AdminTenantOps() {
  const [loading, setLoading] = useState(true);
  const [clinics, setClinics] = useState<ClinicRow[]>([]);
  const [sessions, setSessions] = useState<ImpersonationRow[]>([]);
  const [scores, setScores] = useState<Record<string, Scorecard>>({});
  const [target, setTarget] = useState<ClinicRow | null>(null);
  const [reason, setReason] = useState('');
  const [starting, setStarting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const [clinicRes, sessRes, branchRes, docRes, svcRes, apptRes, invRes] = await Promise.all([
      supabase
        .from('clinics')
        .select('id, clinic_name, clinic_code, is_active, is_sandbox, branch_mode, created_at')
        .order('clinic_name'),
      supabase
        .from('impersonation_sessions' as any)
        .select('id, admin_email, clinic_id, reason, started_at, expires_at, ended_at')
        .order('started_at', { ascending: false })
        .limit(50),
      supabase.from('clinic_branches').select('id, clinic_id'),
      supabase.from('doctor_profiles').select('id, clinic_id'),
      supabase.from('clinic_procedures').select('id, clinic_id'),
      supabase.from('appointments').select('id, clinic_id').gte('created_at', since),
      supabase.from('invoices').select('id, clinic_id').gte('created_at', since),
    ]);

    const list = ((clinicRes.data as any[]) || []) as ClinicRow[];
    setClinics(list);
    setSessions(((sessRes.data as any[]) || []) as ImpersonationRow[]);

    const count = (rows: any[] | null, key: string) => {
      const map = new Map<string, number>();
      (rows || []).forEach((r) => {
        if (!r[key]) return;
        map.set(r[key], (map.get(r[key]) || 0) + 1);
      });
      return map;
    };
    const branches = count(branchRes.data as any[], 'clinic_id');
    const doctors = count(docRes.data as any[], 'clinic_id');
    const services = count(svcRes.data as any[], 'clinic_id');
    const appts = count(apptRes.data as any[], 'clinic_id');
    const invs = count(invRes.data as any[], 'clinic_id');

    const next: Record<string, Scorecard> = {};
    list.forEach((c) => {
      next[c.id] = {
        clinic_id: c.id,
        branches: branches.get(c.id) || 0,
        doctors: doctors.get(c.id) || 0,
        services: services.get(c.id) || 0,
        appointments30: appts.get(c.id) || 0,
        invoices30: invs.get(c.id) || 0,
      };
    });
    setScores(next);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const health = (s: Scorecard | undefined) => {
    if (!s) return { label: 'unknown', tone: 'outline' as const };
    let score = 0;
    if (s.branches > 0) score += 1;
    if (s.doctors > 0) score += 1;
    if (s.services > 0) score += 1;
    if (s.appointments30 > 0) score += 1;
    if (s.invoices30 > 0) score += 1;
    if (score >= 4) return { label: 'healthy', tone: 'secondary' as const };
    if (score >= 2) return { label: 'ramping', tone: 'outline' as const };
    return { label: 'at risk', tone: 'destructive' as const };
  };

  const cohorts = useMemo(() => {
    const map = new Map<
      string,
      { month: string; clinics: number; configured: number; billing: number; active: number }
    >();
    clinics.forEach((c) => {
      const month = (c.created_at || '').slice(0, 7) || 'unknown';
      const row =
        map.get(month) || { month, clinics: 0, configured: 0, billing: 0, active: 0 };
      const s = scores[c.id];
      row.clinics += 1;
      if ((s?.branches ?? 0) > 0 && (s?.doctors ?? 0) > 0 && (s?.services ?? 0) > 0)
        row.configured += 1;
      if ((s?.invoices30 ?? 0) > 0) row.billing += 1;
      if ((s?.appointments30 ?? 0) > 0) row.active += 1;
      map.set(month, row);
    });
    return Array.from(map.values()).sort((a, b) => b.month.localeCompare(a.month));
  }, [clinics, scores]);

  const activeSessions = useMemo(
    () => sessions.filter((s) => !s.ended_at && new Date(s.expires_at) > new Date()),
    [sessions],
  );

  const startImpersonation = async () => {
    if (!target) return;
    if (reason.trim().length < 10) {
      toast.error('Give a reason of at least 10 characters — it is audited.');
      return;
    }
    setStarting(true);
    const { data: userData } = await supabase.auth.getUser();
    const { data: inserted, error } = await supabase
      .from('impersonation_sessions' as any)
      .insert({
        admin_user_id: userData?.user?.id,
        admin_email: userData?.user?.email,
        clinic_id: target.id,
        reason: reason.trim(),
      } as any)
      .select('id, expires_at')
      .single();
    setStarting(false);
    if (error || !inserted) {
      toast.error(`Could not start session: ${error?.message ?? 'unknown error'}`);
      return;
    }
    setImpersonation({
      sessionId: (inserted as any).id,
      clinicId: target.id,
      clinicName: target.clinic_name,
      reason: reason.trim(),
      expiresAt: (inserted as any).expires_at,
    });
    toast.success(`View-as session opened for ${target.clinic_name}`);
    setTarget(null);
    setReason('');
    window.location.href = '/clinic-admin';
  };

  const endSession = async (id: string) => {
    if (getImpersonation()?.sessionId === id) clearImpersonation();
    const { error } = await supabase
      .from('impersonation_sessions' as any)
      .update({ ended_at: new Date().toISOString() } as any)
      .eq('id', id);
    if (error) toast.error('Could not end session');
    else {
      toast.success('Session ended');
      await load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body-sm text-muted-foreground">Clinic health scorecards and audited view-as sessions.</p>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          <span className="ml-2">Refresh</span>
        </Button>
      </div>

      <Tabs defaultValue="scorecards">
        <TabsList>
          <TabsTrigger value="scorecards">Clinic scorecards</TabsTrigger>
          <TabsTrigger value="cohorts">Onboarding cohorts</TabsTrigger>
          <TabsTrigger value="impersonation">View-as audit ({activeSessions.length} active)</TabsTrigger>
        </TabsList>

        <TabsContent value="scorecards" className="mt-4">
          <Card className="card-minimal">
            <CardHeader>
              <CardTitle className="text-heading-sm flex items-center gap-2">
                <Building2 className="h-4 w-4" /> Configuration &amp; activity (last 30 days)
              </CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Clinic</TableHead>
                    <TableHead>Health</TableHead>
                    <TableHead className="text-right">Branches</TableHead>
                    <TableHead className="text-right">Doctors</TableHead>
                    <TableHead className="text-right">Services</TableHead>
                    <TableHead className="text-right">Appointments</TableHead>
                    <TableHead className="text-right">Invoices</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {clinics.map((c) => {
                    const s = scores[c.id];
                    const h = health(s);
                    return (
                      <TableRow key={c.id}>
                        <TableCell>
                          <p className="font-medium">{c.clinic_name}</p>
                          <p className="text-body-xs text-muted-foreground">
                            {c.clinic_code || 'no code'} · {c.branch_mode || 'auto'}
                            {c.is_sandbox ? ' · sandbox' : ''}
                            {!c.is_active ? ' · inactive' : ''}
                          </p>
                        </TableCell>
                        <TableCell>
                          <Badge variant={h.tone}>{h.label}</Badge>
                        </TableCell>
                        <TableCell className="text-right">{s?.branches ?? 0}</TableCell>
                        <TableCell className="text-right">{s?.doctors ?? 0}</TableCell>
                        <TableCell className="text-right">{s?.services ?? 0}</TableCell>
                        <TableCell className="text-right">{s?.appointments30 ?? 0}</TableCell>
                        <TableCell className="text-right">{s?.invoices30 ?? 0}</TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" variant="outline" onClick={() => setTarget(c)}>
                            <Eye className="h-4 w-4" />
                            <span className="ml-2">View as</span>
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {clinics.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center text-muted-foreground">
                        No clinics yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="cohorts" className="mt-4">
          <Card className="card-minimal">
            <CardHeader>
              <CardTitle className="text-heading-sm">Signup cohorts — configuration &amp; activation</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Signup month</TableHead>
                    <TableHead className="text-right">Clinics</TableHead>
                    <TableHead className="text-right">Fully configured</TableHead>
                    <TableHead className="text-right">Booking (30d)</TableHead>
                    <TableHead className="text-right">Billing (30d)</TableHead>
                    <TableHead className="text-right">Activation rate</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cohorts.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground">
                        No cohorts yet.
                      </TableCell>
                    </TableRow>
                  )}
                  {cohorts.map((c) => {
                    const rate = c.clinics ? Math.round((c.active / c.clinics) * 100) : 0;
                    return (
                      <TableRow key={c.month}>
                        <TableCell className="font-medium">{c.month}</TableCell>
                        <TableCell className="text-right">{c.clinics}</TableCell>
                        <TableCell className="text-right">{c.configured}</TableCell>
                        <TableCell className="text-right">{c.active}</TableCell>
                        <TableCell className="text-right">{c.billing}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant={rate >= 60 ? 'secondary' : rate >= 30 ? 'outline' : 'destructive'}>
                            {rate}%
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="impersonation" className="mt-4">
          <Card className="card-minimal">
            <CardHeader>
              <CardTitle className="text-heading-sm">View-as session log</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Admin</TableHead>
                    <TableHead>Clinic</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Started</TableHead>
                    <TableHead>Expires</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sessions.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground">
                        No view-as sessions recorded.
                      </TableCell>
                    </TableRow>
                  )}
                  {sessions.map((s) => {
                    const clinic = clinics.find((c) => c.id === s.clinic_id);
                    const active = !s.ended_at && new Date(s.expires_at) > new Date();
                    return (
                      <TableRow key={s.id}>
                        <TableCell className="text-body-xs">{s.admin_email || '—'}</TableCell>
                        <TableCell>{clinic?.clinic_name || s.clinic_id}</TableCell>
                        <TableCell className="max-w-[280px] truncate text-body-xs text-muted-foreground">{s.reason}</TableCell>
                        <TableCell className="text-body-xs">{fmt(s.started_at)}</TableCell>
                        <TableCell className="text-body-xs">{fmt(s.expires_at)}</TableCell>
                        <TableCell className="text-right">
                          {active ? (
                            <Button size="sm" variant="outline" onClick={() => void endSession(s.id)}>
                              <StopCircle className="h-4 w-4" />
                              <span className="ml-2">End</span>
                            </Button>
                          ) : (
                            <Badge variant="outline">closed</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={!!target} onOpenChange={(o) => !o && setTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>View as {target?.clinic_name}</DialogTitle>
            <DialogDescription>
              This opens a time-boxed, fully audited session (60 minutes). A reason is mandatory and stored against your admin
              account.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label>Reason</Label>
            <Input
              className="h-10"
              placeholder="e.g. Investigating invoice mismatch reported in ticket #1042"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(null)}>
              Cancel
            </Button>
            <Button onClick={() => void startImpersonation()} disabled={starting}>
              {starting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Start session
            </Button>
          </DialogFooter>
        </DialogContent>

      </Dialog>
    </div>
  );
}
