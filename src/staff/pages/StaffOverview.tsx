import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  Activity,
  ArrowRight,
  BellRing,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardSignature,
  Clock,
  Eye,
  FlaskConical,
  LayoutDashboard,
  Loader2,
  MapPin,
  Printer,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useOptionalBranchContext } from '@/contexts/BranchContext';
import { useRouteAccess } from '@/hooks/useRouteAccess';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { useStaffHeaderActions } from '../components/StaffLayout';
import { useStaffPendingTasks } from '../hooks/useStaffPendingTasks';
import { staffStationRoute } from '../lib/staffLanding';
import { getVisibleStaffNavigation, StaffNavItem } from '../lib/staffNavigation';
import { getRoleLabel } from '../utils/permissions';

interface TodayScheduleRow {
  id: string;
  patient_id: string;
  appointment_date: string;
  status: string;
  appointment_type: string | null;
  checked_in_at: string | null;
  patient?: { id: string; full_name: string | null; phone: string | null } | null;
}

interface ReminderRow {
  id: string;
  title: string;
  notes: string | null;
  remind_at: string;
  patient_id: string | null;
}

interface StaffTaskRow {
  id: string;
  title: string;
  priority: string;
  status: string;
  due_date: string | null;
}

const STATION_LABELS: Record<string, string> = {
  '/staff/front-desk': 'Front Desk',
  '/staff/counsellor': 'Counsellor Station',
  '/staff/support': 'Support Desk',
  '/staff/marketing': 'Marketing Hub',
  '/staff/nurse': 'Vitals Station',
  '/staff/paramedic': 'Paramedic Station',
  '/staff/lab': 'Lab Portal',
  '/staff/pharmacy': 'Pharmacy',
  '/staff/billing': 'Billing Station',
  '/staff/branch-admin': 'Branch Admin',
  '/staff/calendar': 'Clinic Calendar',
};

/**
 * Staff Portal Overview (`STF-002` — `/staff/overview`).
 * Emerald Noir operational command dashboard with >=48px touch targets across Desktop, Tablet, and Mobile.
 */
export const StaffOverview: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, staffProfile } = useStaffAuth();
  const { setTitle } = useStaffHeaderActions();
  const branchCtx = useOptionalBranchContext();

  React.useEffect(() => {
    setTitle('Overview');
  }, [setTitle]);
  const { isRouteEnabled } = useRouteAccess(staffProfile?.staff_role);
  const { tasks: pendingAlerts, loading: loadingAlerts, refresh: refreshAlerts } = useStaffPendingTasks();

  const clinicId = staffProfile?.clinic_id ?? null;
  const ctxBranch = branchCtx?.selectedBranchId;
  const activeBranchId = ctxBranch && ctxBranch !== 'all' ? ctxBranch : staffProfile?.branch_id ?? null;
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const [searchQuery, setSearchQuery] = useState('');
  const [navGroup, setNavGroup] = useState<'all' | 'quick' | 'stations' | 'utilities'>('all');
  const [shiftType, setShiftType] = useState('morning');
  const [shiftNote, setShiftNote] = useState('');

  const stationHref = staffStationRoute(staffProfile?.staff_role);
  const stationLabel = STATION_LABELS[stationHref] || 'My Station';

  // Fetch active branch metadata
  const { data: branchInfo } = useQuery({
    queryKey: ['staff-overview-branch', activeBranchId],
    enabled: !!activeBranchId,
    queryFn: async () => {
      const { data } = await supabase
        .from('clinic_branches')
        .select('id, branch_name, city')
        .eq('id', activeBranchId!)
        .maybeSingle();
      return data as { id: string; branch_name: string; city?: string | null } | null;
    },
  });

  // Fetch live branch operational KPIs & today's appointments
  const {
    data: overviewData,
    isLoading: loadingOverview,
    isFetching: refreshingOverview,
    refetch: refetchOverview,
  } = useQuery({
    queryKey: ['staff-overview-metrics', clinicId, activeBranchId, todayStr],
    enabled: !!clinicId,
    staleTime: 30_000,
    queryFn: async () => {
      let apptsQ = supabase
        .from('appointments')
        .select(
          'id, patient_id, appointment_date, status, appointment_type, checked_in_at, patient:profiles!appointments_patient_id_fkey(id, full_name, phone)',
        )
        .eq('clinic_id', clinicId!)
        .is('deleted_at', null)
        .gte('appointment_date', `${todayStr}T00:00:00`)
        .lte('appointment_date', `${todayStr}T23:59:59`)
        .order('appointment_date', { ascending: true })
        .limit(50);

      if (activeBranchId) {
        apptsQ = apptsQ.or(`branch_id.eq.${activeBranchId},branch_id.is.null`);
      }

      const { data: apptsData } = await apptsQ;
      const appts = (apptsData || []) as unknown as TodayScheduleRow[];

      let labQ = supabase
        .from('lab_test_orders')
        .select('id', { count: 'exact', head: true })
        .eq('clinic_id', clinicId!)
        .in('status', ['pending', 'collected', 'in_progress']);
      if (activeBranchId) {
        labQ = labQ.or(`branch_id.eq.${activeBranchId},branch_id.is.null`);
      }
      const { count: labCount } = await labQ;

      const { data: openTasks } = await supabase
        .from('staff_tasks')
        .select('id, title, priority, status, due_date')
        .eq('clinic_id', clinicId!)
        .in('status', ['pending', 'in_progress'])
        .order('created_at', { ascending: false })
        .limit(8);

      return {
        appointments: appts,
        todayTotal: appts.length,
        checkedIn: appts.filter((a) => !!a.checked_in_at || a.status === 'checked_in').length,
        waiting: appts.filter((a) => ['scheduled', 'confirmed'].includes(a.status)).length,
        completed: appts.filter((a) => ['completed', 'pay_pending'].includes(a.status)).length,
        pendingLabs: labCount ?? 0,
        teamTasks: (openTasks || []) as StaffTaskRow[],
      };
    },
  });

  // Fetch user's pending reminders
  const { data: reminders = [], refetch: refetchReminders } = useQuery({
    queryKey: ['staff-overview-reminders', user?.id],
    enabled: !!user?.id,
    queryFn: async (): Promise<ReminderRow[]> => {
      const { data } = await (supabase as any)
        .from('staff_reminders')
        .select('id, title, notes, remind_at, patient_id')
        .eq('assigned_to', user!.id)
        .eq('status', 'pending')
        .order('remind_at')
        .limit(6);
      return (data || []) as ReminderRow[];
    },
  });

  // Update task status mutation
  const updateTaskStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase
        .from('staff_tasks')
        .update({
          status,
          completed_at: status === 'completed' ? new Date().toISOString() : null,
        })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Task updated');
      void refetchOverview();
      void queryClient.invalidateQueries({ queryKey: ['staff-taskboard'] });
    },
    onError: (err: any) => toast.error(err?.message || 'Could not update task'),
  });

  // Update reminder status mutation
  const updateReminder = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Record<string, unknown> }) => {
      const { error } = await (supabase as any)
        .from('staff_reminders')
        .update(patch)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Reminder updated');
      void refetchReminders();
    },
    onError: (err: any) => toast.error(err?.message || 'Could not update reminder'),
  });

  // Quick shift handover note submission
  const submitShiftNote = useMutation({
    mutationFn: async () => {
      if (!clinicId || !user?.id) throw new Error('Staff clinic profile not linked yet.');
      const trimmed = shiftNote.trim();
      if (!trimmed) throw new Error('Enter a shift update before submitting.');
      const { error } = await supabase.from('shift_handovers').insert({
        clinic_id: clinicId,
        branch_id: activeBranchId,
        shift_date: todayStr,
        shift: shiftType,
        from_user_id: user.id,
        from_name: staffProfile?.full_name ?? null,
        from_role: staffProfile?.staff_role ?? null,
        notes: trimmed,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Shift update submitted to handover log');
      setShiftNote('');
      void queryClient.invalidateQueries({ queryKey: ['staff-shift-handovers'] });
    },
    onError: (err: any) => toast.error(err?.message || 'Failed to submit shift note'),
  });

  // Role-filtered interactive directory items
  const allModules = useMemo(() => {
    const visible = getVisibleStaffNavigation(staffProfile?.staff_role, isRouteEnabled);
    const items = [...visible.stations, ...visible.quick, ...visible.utilities].filter(
      (item) => item.path !== '/staff/overview',
    );
    const deduped = new Map<string, StaffNavItem>();
    items.forEach((item) => {
      if (!deduped.has(item.path)) deduped.set(item.path, item);
    });
    return Array.from(deduped.values());
  }, [staffProfile?.staff_role, isRouteEnabled]);

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allModules.filter((item) => {
      if (navGroup !== 'all' && item.group !== navGroup) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.path.toLowerCase().includes(q)
      );
    });
  }, [allModules, navGroup, searchQuery]);

  const handleRefreshAll = () => {
    void refetchOverview();
    void refetchReminders();
    void refreshAlerts();
    toast.success('Overview metrics refreshed');
  };

  const kpiCards = [
    {
      label: "Today's Visits",
      value: overviewData?.todayTotal ?? 0,
      icon: Calendar,
      accent: 'text-emerald-400',
      onClick: () => navigate('/staff/calendar'),
    },
    {
      label: 'Checked In',
      value: overviewData?.checkedIn ?? 0,
      icon: Users,
      accent: 'text-emerald-500',
      onClick: () => navigate(stationHref),
    },
    {
      label: 'Waiting Queue',
      value: overviewData?.waiting ?? 0,
      icon: Clock,
      accent: 'text-amber-500',
      onClick: () => navigate('/staff/front-desk'),
    },
    {
      label: 'Pending Tasks',
      value: (overviewData?.teamTasks?.length ?? 0) + pendingAlerts.length,
      icon: Activity,
      accent: 'text-cyan-500',
      onClick: () => navigate('/staff/task-board'),
    },
    {
      label: 'Pending Labs',
      value: overviewData?.pendingLabs ?? 0,
      icon: FlaskConical,
      accent: 'text-emerald-500',
      onClick: () => navigate('/staff/lab'),
    },
  ];

  const scheduleRows = (overviewData?.appointments ?? []).slice(0, 5);
  const teamTasks = overviewData?.teamTasks ?? [];

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <h1 className="sr-only">Staff Operations Overview</h1>

      {/* 1. Emerald Noir Command Hero */}
      <section className="relative overflow-hidden rounded-2xl bg-[#0a0a0a] border border-emerald-500/25 p-5 sm:p-6 shadow-xl">
        <div className="pointer-events-none absolute -top-14 -right-14 h-56 w-56 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/4 h-40 w-40 rounded-full bg-emerald-500/10 blur-2xl" />

        <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-300">
                <Sparkles className="h-3 w-3 text-emerald-400" />
                Staff Operations · Overview
              </span>
              {staffProfile?.staff_role && (
                <Badge variant="outline" className="border-white/15 bg-white/5 text-white/85 text-xs">
                  {getRoleLabel(staffProfile.staff_role as any)}
                </Badge>
              )}
              {branchInfo?.branch_name && (
                <span className="inline-flex items-center gap-1 text-xs text-white/65">
                  <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                  {branchInfo.branch_name}
                </span>
              )}
            </div>

            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
              <LayoutDashboard className="h-6 w-6 text-emerald-400 shrink-0" />
              <span>
                {staffProfile?.full_name ? `Welcome, ${staffProfile.full_name}` : 'Staff Command Overview'}
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-white/65 max-w-2xl">
              {format(new Date(), 'EEEE, dd MMM yyyy')} — monitor branch arrivals, clear pending tasks, launch role workflows, and submit shift updates.
            </p>
          </div>

          {/* Primary Actions (>=48px touch targets) */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              type="button"
              onClick={() => navigate(stationHref)}
              className="min-h-[48px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold shadow-lg shadow-emerald-950/40"
            >
              Open {stationLabel}
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleRefreshAll}
              disabled={refreshingOverview}
              className="min-h-[48px] px-4 rounded-xl border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 hover:text-emerald-200 text-xs sm:text-sm font-medium"
            >
              <RefreshCw className={cn('h-4 w-4 mr-2', refreshingOverview && 'animate-spin')} />
              Update
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => window.print()}
              className="min-h-[48px] px-4 rounded-xl border-white/15 bg-white/5 text-white/90 hover:bg-white/10 hover:text-white text-xs sm:text-sm font-medium"
            >
              <Printer className="h-4 w-4 mr-2 text-emerald-400" />
              Print
            </Button>
          </div>
        </div>

        {/* Interactive KPI Strip */}
        <div className="relative z-10 mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {kpiCards.map((kpi) => (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.onClick}
              className="min-h-[68px] flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-left transition-all hover:border-emerald-500/45 hover:bg-emerald-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-white/60 truncate">{kpi.label}</p>
                <p className="text-xl font-bold text-white tabular-nums mt-0.5">{kpi.value}</p>
              </div>
              <div className="h-9 w-9 rounded-lg border border-emerald-500/25 bg-emerald-500/10 flex items-center justify-center shrink-0">
                <kpi.icon className={cn('h-4 w-4', kpi.accent)} />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 2. Search & Quick Workspace Launcher */}
      <Card className="rounded-2xl border-border/80 bg-card shadow-xs">
        <CardHeader className="pb-3 border-b border-border/60">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Search className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Workstation Search &amp; Quick Actions
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                Filter and open any workflow enabled for your staff role.
              </CardDescription>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center">
              <Tabs value={navGroup} onValueChange={(v) => setNavGroup(v as typeof navGroup)}>
                <TabsList className="grid grid-cols-4 w-full sm:w-auto min-h-[48px] p-1 bg-muted/70 rounded-xl">
                  <TabsTrigger value="all" className="min-h-[40px] px-3 text-xs rounded-lg">All</TabsTrigger>
                  <TabsTrigger value="quick" className="min-h-[40px] px-3 text-xs rounded-lg">Quick</TabsTrigger>
                  <TabsTrigger value="stations" className="min-h-[40px] px-3 text-xs rounded-lg">Stations</TabsTrigger>
                  <TabsTrigger value="utilities" className="min-h-[40px] px-3 text-xs rounded-lg">Cash</TabsTrigger>
                </TabsList>
              </Tabs>

              <div className="relative sm:w-72">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search workflows, stations..."
                  aria-label="Search workflows"
                  className="min-h-[48px] h-12 pl-10 pr-11 rounded-xl text-sm bg-background border-border/80 focus-visible:border-emerald-500 focus-visible:ring-emerald-500/25"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear workflow search"
                    className="absolute right-0 top-1/2 -translate-y-1/2 flex min-h-[48px] min-w-[48px] items-center justify-center text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-4">
          {filteredModules.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground border border-dashed rounded-2xl">
              No matching workflows found for &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredModules.slice(0, 9).map((item) => (
                <div
                  key={item.path}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-border/80 bg-background p-4 hover:border-emerald-500/45 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0a0a0a] border border-emerald-500/30 text-emerald-400">
                      <item.icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-foreground truncate">{item.label}</p>
                        <Badge
                          variant="outline"
                          className="text-[10px] capitalize border-emerald-500/25 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300 shrink-0"
                        >
                          {item.group}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{item.description}</p>
                    </div>
                  </div>

                  <Button
                    type="button"
                    onClick={() => navigate(item.path)}
                    className="min-h-[48px] w-full rounded-xl bg-[#0a0a0a] hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    Open
                    <ArrowRight className="h-4 w-4 ml-1.5 text-emerald-400" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 3. Interactive Task Controls + Live Schedule & Shift Submit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 7 cols: Pending Priorities, Team Tasks & Reminders */}
        <div className="lg:col-span-7 space-y-5">
          <Card className="rounded-2xl border-border/80 bg-card shadow-xs">
            <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2 border-b border-border/60">
              <div>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Activity className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  Task Controls &amp; Action Queue
                </CardTitle>
                <CardDescription className="text-xs mt-0.5">
                  Role-scoped work items and team assignments requiring attention.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate('/staff/task-board')}
                className="min-h-[48px] px-4 rounded-xl text-xs font-medium shrink-0"
              >
                View Board
              </Button>
            </CardHeader>
            <CardContent className="pt-4 space-y-3">
              {loadingAlerts || loadingOverview ? (
                <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin mr-2 text-emerald-600" />
                  Loading operational tasks...
                </div>
              ) : pendingAlerts.length === 0 && teamTasks.length === 0 ? (
                <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-foreground">All clear on your desk</p>
                    <p className="text-xs text-muted-foreground">
                      No urgent check-ins, pending bills, or open team tasks right now.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {pendingAlerts.map((alert) => (
                    <div
                      key={alert.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-3.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">{alert.title}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{alert.hint}</p>
                      </div>
                      <Button
                        type="button"
                        onClick={() => navigate(alert.to)}
                        className="min-h-[48px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0"
                      >
                        {alert.actionLabel}
                        <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                      </Button>
                    </div>
                  ))}

                  {teamTasks.slice(0, 4).map((task) => (
                    <div
                      key={task.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-border/80 bg-background p-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-medium text-foreground">{task.title}</p>
                          <Badge variant="outline" className="text-[10px] capitalize">
                            {task.priority}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Status: {task.status.replace(/_/g, ' ')}
                          {task.due_date ? ` · Due ${task.due_date}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {task.status !== 'in_progress' && (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => updateTaskStatus.mutate({ id: task.id, status: 'in_progress' })}
                            className="min-h-[48px] px-3.5 rounded-xl text-xs"
                          >
                            Start
                          </Button>
                        )}
                        <Button
                          type="button"
                          onClick={() => updateTaskStatus.mutate({ id: task.id, status: 'completed' })}
                          className="min-h-[48px] px-4 rounded-xl bg-[#0a0a0a] hover:bg-emerald-700 text-white text-xs font-semibold"
                        >
                          <Check className="h-3.5 w-3.5 mr-1.5 text-emerald-400" />
                          Update Done
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* My Reminders Card */}
          <Card className="rounded-2xl border-border/80 bg-card shadow-xs">
            <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2 border-b border-border/60">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <BellRing className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                My Active Reminders
                {reminders.length > 0 && (
                  <Badge className="bg-emerald-600 text-white text-[11px]">{reminders.length}</Badge>
                )}
              </CardTitle>
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate('/staff/team-chat')}
                className="min-h-[48px] px-4 rounded-xl text-xs font-medium"
              >
                View All
              </Button>
            </CardHeader>
            <CardContent className="pt-4">
              {reminders.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center border border-dashed rounded-xl">
                  No pending personal reminders.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {reminders.map((rem) => (
                    <div
                      key={rem.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-border/80 bg-background p-3.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground">{rem.title}</p>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {format(new Date(rem.remind_at), 'dd MMM, h:mm a')}
                          {rem.notes ? ` · ${rem.notes}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            updateReminder.mutate({
                              id: rem.id,
                              patch: { remind_at: new Date(Date.now() + 15 * 60_000).toISOString() },
                            })
                          }
                          className="min-h-[48px] px-3.5 rounded-xl text-xs"
                        >
                          +15m
                        </Button>
                        <Button
                          type="button"
                          onClick={() =>
                            updateReminder.mutate({
                              id: rem.id,
                              patch: { status: 'done', completed_at: new Date().toISOString() },
                            })
                          }
                          className="min-h-[48px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                        >
                          Done
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right 5 cols: Today's Visits & Quick Shift Submit */}
        <div className="lg:col-span-5 space-y-5">
          <Card className="rounded-2xl border-border/80 bg-card shadow-xs">
            <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2 border-b border-border/60">
              <div>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  Today&apos;s Schedule
                </CardTitle>
                <CardDescription className="text-xs mt-0.5">
                  Next branch visits for quick check-in or chart lookup.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate('/staff/calendar')}
                className="min-h-[48px] px-4 rounded-xl text-xs font-medium shrink-0"
              >
                Open
              </Button>
            </CardHeader>
            <CardContent className="pt-4">
              {scheduleRows.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground border border-dashed rounded-xl">
                  No appointments scheduled for today yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {scheduleRows.map((apt) => (
                    <div
                      key={apt.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-border/80 bg-background p-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">
                          {apt.patient?.full_name || 'Walk-in Patient'}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5 tabular-nums">
                          <span>{format(new Date(apt.appointment_date), 'h:mm a')}</span>
                          <span>·</span>
                          <span className="capitalize">{apt.status.replace(/_/g, ' ')}</span>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => navigate(`/staff/patient-profile/${apt.patient_id}`)}
                        className="min-h-[48px] px-3.5 rounded-xl text-xs font-medium shrink-0"
                      >
                        <Eye className="h-3.5 w-3.5 mr-1.5 text-emerald-600" />
                        View
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Shift Handover Quick Submit */}
          <Card className="rounded-2xl border-emerald-500/25 bg-card shadow-xs">
            <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2 border-b border-border/60">
              <div>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <ClipboardSignature className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  Quick Shift Update
                </CardTitle>
                <CardDescription className="text-xs mt-0.5">
                  Log a handover note for the incoming desk or nursing team.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate('/staff/handover')}
                className="min-h-[48px] px-3.5 rounded-xl text-xs font-medium shrink-0"
              >
                View All
              </Button>
            </CardHeader>
            <CardContent className="pt-4 space-y-3">
              <Select value={shiftType} onValueChange={setShiftType}>
                <SelectTrigger className="min-h-[48px] h-12 rounded-xl text-sm">
                  <SelectValue placeholder="Select shift" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="morning">Morning Shift</SelectItem>
                  <SelectItem value="evening">Evening Shift</SelectItem>
                  <SelectItem value="night">Night Shift</SelectItem>
                </SelectContent>
              </Select>

              <Textarea
                rows={3}
                value={shiftNote}
                onChange={(e) => setShiftNote(e.target.value)}
                placeholder="Write a brief shift update, pending follow-up, or room note..."
                className="rounded-xl text-sm resize-none"
              />

              <Button
                type="button"
                disabled={submitShiftNote.isPending || !shiftNote.trim()}
                onClick={() => submitShiftNote.mutate()}
                className="min-h-[48px] w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold"
              >
                {submitShiftNote.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Send className="h-4 w-4 mr-2" />
                )}
                Submit Shift Note
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default StaffOverview;
