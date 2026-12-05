import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Rocket,
  Building2,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Stethoscope,
  Search,
  ArrowRight,
  IndianRupee,
  Download,
  Plus,
  Sparkles,
  KeyRound,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { SUPPORTED_LANGUAGES } from '@/contexts/TranslationContext';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { ClinicCreationWizard } from '@/admin/components/ClinicCreationWizard';
import { useQuickStartProgress } from '../hooks/useQuickStartProgress';
import type { QuickStartProgress } from '@/shared/lib/onboarding/quickStartProgress';
import { ClinicResetPanel } from '@/admin/components/ClinicResetPanel';
import { ClinicMemberPasswordChangeDialog } from '@/admin/components/ClinicMemberPasswordChangeDialog';
import { useDeploymentKpis, ClinicDeploymentRow, SLA_DAYS } from '../hooks/useDeploymentKpis';

const checklistLink = (clinicId: string) =>
  `/admin/clinic-onboarding-checklist?clinic=${clinicId}&view=checklist`;

const wizardLink = (clinicId: string) =>
  `/admin/clinic-onboarding-checklist?clinic=${clinicId}&view=wizard`;

const exportClinicsCsv = (rows: ClinicDeploymentRow[]) => {
  const headers = [
    'Clinic',
    'Stage',
    'Readiness %',
    'Branches',
    'Doctors',
    'Staff',
    'Services',
    'Missing price',
    'Missing HSN',
    'Appointments 30d',
    'Invoices 30d',
    'Age (days)',
  ];
  const lines = rows.map((c) =>
    [
      c.clinic_name ?? '',
      c.stage,
      c.stagePercent,
      c.branches,
      c.doctors,
      c.staff,
      c.procedures,
      c.proceduresMissingPrice,
      c.proceduresMissingHsn,
      c.appointments30d,
      c.invoices30d,
      c.daysSinceCreated,
    ]
      .map((v) => {
        const str = String(v ?? '');
        return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
      })
      .join(',')
  );
  const blob = new Blob([[headers.join(','), ...lines].join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `clinic-deployment-status-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
};

const KpiCard = ({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'default',
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: any;
  tone?: 'default' | 'success' | 'warning' | 'danger';
}) => {
  const toneClass =
    tone === 'success'
      ? 'text-scoring-excellent'
      : tone === 'warning'
      ? 'text-scoring-average'
      : tone === 'danger'
      ? 'text-destructive'
      : 'text-primary';

  return (
    <Card className="card-minimal">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-body-xs text-muted-foreground uppercase tracking-wide">{label}</p>
            <p className={`text-2xl font-semibold mt-1 ${toneClass}`}>{value}</p>
            {hint && <p className="text-body-xs text-muted-foreground mt-1">{hint}</p>}
          </div>
          <div className={`p-2 rounded-lg bg-muted ${toneClass}`}>
            <Icon className="h-4 w-4" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

const ClinicLanguageSelect = ({ clinicId }: { clinicId: string }) => {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: lang } = useQuery({
    queryKey: ['clinic-default-language', clinicId],
    queryFn: async () => {
      const { data } = await (supabase.from('clinics') as any)
        .select('default_language')
        .eq('id', clinicId)
        .maybeSingle();
      return (data?.default_language as string) || 'en';
    },
  });
  const save = async (code: string) => {
    const { error } = await (supabase.from('clinics') as any)
      .update({ default_language: code })
      .eq('id', clinicId);
    if (error) {
      toast({ title: 'Could not save language', description: error.message, variant: 'destructive' });
      return;
    }
    qc.setQueryData(['clinic-default-language', clinicId], code);
    toast({ title: 'Clinic language updated' });
  };
  return (
    <Select value={lang ?? 'en'} onValueChange={save}>
      <SelectTrigger className="h-8 w-[140px] text-xs">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {SUPPORTED_LANGUAGES.map((l) => (
          <SelectItem key={l.code} value={l.code}>
            {l.nativeName} · {l.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

const ClinicTable = ({
  rows,
  quickStart,
}: {
  rows: ClinicDeploymentRow[];
  quickStart?: Record<string, QuickStartProgress>;
}) => (
  <div className="overflow-x-auto">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Clinic</TableHead>
          <TableHead>Stage</TableHead>
          <TableHead className="w-[160px]">Readiness</TableHead>
          <TableHead className="w-[200px]">Quick Start</TableHead>
          <TableHead className="text-right">Branches</TableHead>
          <TableHead className="text-right">Doctors</TableHead>
          <TableHead className="text-right">Staff</TableHead>
          <TableHead className="text-right">Services</TableHead>
          <TableHead className="text-right">Config alerts</TableHead>
          <TableHead className="text-right">Appts 30d</TableHead>
          <TableHead className="text-right">Age</TableHead>
          <TableHead>Portal language</TableHead>
          <TableHead />
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.length === 0 && (
          <TableRow>
            <TableCell colSpan={13} className="text-center text-muted-foreground py-8">
              No clinics in this view
            </TableCell>
          </TableRow>
        )}
        {rows.map((c) => {
          const alerts = c.proceduresMissingPrice + c.proceduresMissingHsn;
          const qs = quickStart?.[c.id];
          return (
            <TableRow key={c.id}>
              <TableCell className="font-medium">
                <Link to={wizardLink(c.id)} className="hover:underline font-semibold text-primary">
                  {c.clinic_name}
                </Link>
              </TableCell>
              <TableCell>
                <Badge variant={c.stage === 'Live' ? 'default' : 'secondary'}>{c.stage}</Badge>
              </TableCell>
              <TableCell>
                <Link to={wizardLink(c.id)} className="group block" title="Open Setup Wizard">
                  <div className="flex items-center gap-2">
                    <Progress value={c.stagePercent} className="h-2" />
                    <span className="text-body-xs text-muted-foreground w-9 text-right group-hover:text-foreground">
                      {c.stagePercent}%
                    </span>
                  </div>
                </Link>
              </TableCell>
              <TableCell>
                {qs ? (
                  <Link to={wizardLink(c.id)} className="block space-y-1 hover:opacity-80" title="Open Setup Wizard">
                    <div className="flex items-center gap-2">
                      <Progress value={qs.percent} className="h-1.5" />
                      <span className="text-body-xs text-muted-foreground w-10 text-right">
                        {qs.done}/{qs.total}
                      </span>
                    </div>
                    <p className="text-body-xs text-muted-foreground truncate">
                      {qs.ready ? 'Ready to go live' : `Blocked on: ${qs.blockedOn}`}
                    </p>
                  </Link>
                ) : (
                  <span className="text-body-xs text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell className="text-right">{c.branches}</TableCell>
              <TableCell className="text-right">{c.doctors}</TableCell>
              <TableCell className="text-right">{c.staff}</TableCell>
              <TableCell className="text-right">{c.procedures}</TableCell>
              <TableCell className="text-right">
                {alerts > 0 ? (
                  <Badge variant="destructive">{alerts}</Badge>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell className="text-right">{c.appointments30d}</TableCell>
              <TableCell className="text-right">{c.daysSinceCreated}d</TableCell>
              <TableCell>
                <ClinicLanguageSelect clinicId={c.id} />
              </TableCell>
              <TableCell>
                <div className="flex items-center justify-end gap-1.5">
                  <Button asChild variant="default" size="sm" className="h-8 gap-1 shadow-xs">
                    <Link to={wizardLink(c.id)}>
                      <Sparkles className="h-3.5 w-3.5" />
                      Setup Wizard
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                    <Link to={checklistLink(c.id)}>
                      Checklist
                    </Link>
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  </div>
);


const AdminDeploymentDashboard = () => {
  const { data, isLoading } = useDeploymentKpis();
  const { user } = useAdminAuth();
  const [search, setSearch] = useState('');
  const [mineOnly, setMineOnly] = useState(false);
  const [isCreateClinicOpen, setIsCreateClinicOpen] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);

  const assignedToMeCount = useMemo(
    () => (data?.clinics || []).filter((c) => c.assigned_officer_id === user?.id).length,
    [data, user?.id]
  );

  const filtered = useMemo(() => {
    let rows = data?.clinics || [];
    if (mineOnly && user?.id) rows = rows.filter((c) => c.assigned_officer_id === user.id);
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((c) => c.clinic_name?.toLowerCase().includes(q));
  }, [data, search, mineOnly, user?.id]);

  // Quick Start progress is only useful for clinics still being set up.
  const quickStartIds = useMemo(
    () =>
      filtered
        .filter((c) => c.stagePercent < 100)
        .slice(0, 40)
        .map((c) => c.id),
    [filtered]
  );
  const { data: quickStart } = useQuickStartProgress(quickStartIds);

  const totals = data?.totals;
  const slaClinics = data?.slaClinics ?? [];
  const slaGps = data?.slaGps ?? [];


  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="sr-only">Deployment Dashboard</h1>
          <p className="text-body-sm text-muted-foreground">
            Clinic go-live progress, configuration integrity and pending approvals.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" className="h-10" onClick={() => setIsCreateClinicOpen(true)}>
            <Plus className="h-4 w-4 mr-1.5" />
            New clinic
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-10 border-primary/40 text-primary hover:bg-primary/5 font-medium"
            onClick={() => setChangePasswordOpen(true)}
          >
            <KeyRound className="h-4 w-4 mr-1.5" />
            Change Member Password
          </Button>
          <div className="flex items-center gap-2 rounded-md border border-border px-3 h-10">
            <Switch id="mine-only" checked={mineOnly} onCheckedChange={setMineOnly} />
            <Label htmlFor="mine-only" className="text-body-sm whitespace-nowrap">
              Assigned to me ({assignedToMeCount})
            </Label>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="h-10"
            onClick={() => exportClinicsCsv(filtered)}
            disabled={filtered.length === 0}
          >
            <Download className="h-4 w-4 mr-1.5" />
            Export CSV
          </Button>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9 h-10"
              placeholder="Search clinic..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard label="Total clinics" value={totals?.clinics ?? 0} icon={Building2} />
          <KpiCard
            label="Live clinics"
            value={totals?.live ?? 0}
            hint="Transacted in last 30 days"
            icon={CheckCircle2}
            tone="success"
          />
          <KpiCard
            label="In onboarding"
            value={totals?.onboarding ?? 0}
            hint="Setup incomplete"
            icon={Clock}
            tone="warning"
          />
          <KpiCard
            label="Avg readiness"
            value={`${totals?.avgReadiness ?? 0}%`}
            icon={Rocket}
            tone="default"
          />
          <KpiCard
            label="Blocked > 7 days"
            value={totals?.blocked ?? 0}
            hint="Below 70% readiness"
            icon={AlertTriangle}
            tone="danger"
          />
          <KpiCard
            label="Configured, not transacting"
            value={totals?.notTransacting ?? 0}
            hint="No appointments in 30 days"
            icon={IndianRupee}
            tone="warning"
          />
          <KpiCard
            label="Pending GP approvals"
            value={totals?.pendingGPs ?? 0}
            icon={Stethoscope}
            tone="warning"
          />
          <KpiCard
            label="Doctors awaiting verification"
            value={totals?.pendingDoctorVerifications ?? 0}
            icon={Stethoscope}
            tone="warning"
          />
          <KpiCard
            label={`SLA breaches > ${SLA_DAYS}d`}
            value={totals?.slaBreaches ?? 0}
            hint="Clinics + GP applications"
            icon={AlertTriangle}
            tone="danger"
          />
        </div>
      )}


      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <Link to="/admin/gp-management">Review GP applications</Link>
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link to="/admin/clinic-onboarding-checklist">Onboarding checklists</Link>
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link to="/admin/doctors">Verify doctors</Link>
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link to="/admin/clinics">Clinic management</Link>
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="border-primary/40 text-primary hover:bg-primary/5"
          onClick={() => setChangePasswordOpen(true)}
        >
          <KeyRound className="h-3.5 w-3.5 mr-1.5" />
          Emergency Password Reset
        </Button>
      </div>

      {/* SLA reminder alerts */}
      {(slaClinics.length > 0 || slaGps.length > 0) && (
        <Card className="card-minimal border-scoring-average/40">
          <CardHeader className="pb-2">
            <CardTitle className="text-heading-sm flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-scoring-average" />
              SLA reminders — stuck more than {SLA_DAYS} days
              <Badge variant="destructive">{slaClinics.length + slaGps.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {slaClinics.length > 0 && (
              <div className="space-y-2">
                <p className="text-body-xs uppercase tracking-wide text-muted-foreground">
                  Clinics stalled in onboarding ({slaClinics.length})
                </p>
                <div className="space-y-1">
                  {slaClinics.slice(0, 8).map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border p-2"
                    >
                      <div className="min-w-0">
                        <p className="text-body-sm font-medium truncate">{c.clinic_name}</p>
                        <p className="text-body-xs text-muted-foreground">
                          {c.stage} · {c.stagePercent}% ready
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant="destructive">{c.daysSinceCreated}d</Badge>
                        <Button asChild variant="ghost" size="sm">
                          <Link to={checklistLink(c.id)}>Resolve</Link>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {slaGps.length > 0 && (
              <div className="space-y-2">
                <p className="text-body-xs uppercase tracking-wide text-muted-foreground">
                  GP applications awaiting review ({slaGps.length})
                </p>
                <div className="space-y-1">
                  {slaGps.slice(0, 8).map((g) => (
                    <div
                      key={g.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border p-2"
                    >
                      <div className="min-w-0">
                        <p className="text-body-sm font-medium truncate">{g.full_name || g.email}</p>
                        <p className="text-body-xs text-muted-foreground truncate">
                          {g.specialization || 'General Physician'} · {g.email}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant="destructive">{g.daysPending}d</Badge>
                        <Button asChild variant="ghost" size="sm">
                          <Link to="/admin/gp-management">Review</Link>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}


      <Card className="card-minimal">
        <CardHeader className="pb-2">
          <CardTitle className="text-heading-sm">Clinic pipeline</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="all">
            <TabsList className="mb-4 flex-wrap h-auto">
              <TabsTrigger value="all">All ({filtered.length})</TabsTrigger>
              <TabsTrigger value="onboarding">
                Onboarding ({filtered.filter((c) => c.stagePercent < 100).length})
              </TabsTrigger>
              <TabsTrigger value="blocked">
                Blocked ({filtered.filter((c) => c.daysSinceCreated > 7 && c.stagePercent < 70).length})
              </TabsTrigger>
              <TabsTrigger value="alerts">
                Config alerts (
                {
                  filtered.filter(
                    (c) => c.proceduresMissingPrice + c.proceduresMissingHsn > 0
                  ).length
                }
                )
              </TabsTrigger>
              <TabsTrigger value="live">
                Live ({filtered.filter((c) => c.stagePercent === 100).length})
              </TabsTrigger>
            </TabsList>
            <TabsContent value="all">
              <ClinicTable rows={filtered} quickStart={quickStart} />
            </TabsContent>
            <TabsContent value="onboarding">
              <ClinicTable
                rows={filtered.filter((c) => c.stagePercent < 100)}
                quickStart={quickStart}
              />
            </TabsContent>
            <TabsContent value="blocked">
              <ClinicTable
                rows={filtered.filter((c) => c.daysSinceCreated > 7 && c.stagePercent < 70)}
                quickStart={quickStart}
              />
            </TabsContent>
            <TabsContent value="alerts">
              <ClinicTable
                rows={filtered.filter(
                  (c) => c.proceduresMissingPrice + c.proceduresMissingHsn > 0
                )}
                quickStart={quickStart}
              />
            </TabsContent>
            <TabsContent value="live">
              <ClinicTable
                rows={filtered.filter((c) => c.stagePercent === 100)}
                quickStart={quickStart}
              />
            </TabsContent>

          </Tabs>
        </CardContent>
      </Card>

      <ClinicResetPanel />

      <ClinicCreationWizard open={isCreateClinicOpen} onOpenChange={setIsCreateClinicOpen} />
      <ClinicMemberPasswordChangeDialog open={changePasswordOpen} onOpenChange={setChangePasswordOpen} />
    </div>
  );
};

export default AdminDeploymentDashboard;
