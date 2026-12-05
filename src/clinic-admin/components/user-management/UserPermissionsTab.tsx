import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { toast } from 'sonner';
import { KeyRound, Globe, Smartphone, Loader2, Copy, Mail, Info, Users } from 'lucide-react';
import type { UnifiedUser } from './UserListPanel';

const PERMISSION_CATEGORIES = [
  'Appointments', 'Patients', 'Billing', 'Inventory',
  'Documents', 'Reports', 'Staff', 'Settings',
];

const CATEGORY_HINTS: Record<string, string> = {
  Appointments: 'Calendar, bookings, check-in, rescheduling and no-show flows.',
  Patients: 'Patient profiles, registration, clinical history and journey.',
  Billing: 'Invoices, payments, refunds, packages and wallet operations.',
  Inventory: 'Stock, batches, GRN/PO, consumption and adjustments.',
  Documents: 'Prescriptions, consent forms, lab results and uploaded files.',
  Reports: 'Sales, operational, clinical and MIS analytics dashboards.',
  Staff: 'HR, payroll, attendance, leave, roster and transfers.',
  Settings: 'Clinic, branch, masters, templates and configuration.',
};

const ROLE_DEFAULTS: Record<string, string[]> = {
  doctor: ['Appointments', 'Patients', 'Documents', 'Reports'],
  front_desk: ['Appointments', 'Patients', 'Documents'],
  nurse: ['Appointments', 'Patients', 'Documents'],
  branch_admin: PERMISSION_CATEGORIES,
  billing_staff: ['Billing', 'Patients'],
  pharmacist: ['Inventory', 'Patients'],
  lab_technician: ['Patients', 'Documents'],
  technician: ['Appointments', 'Documents'],
  marketing: ['Reports', 'Patients'],
  customer_support: ['Appointments', 'Patients'],
  counsellor: ['Appointments', 'Patients', 'Documents'],
  paramedic: ['Patients', 'Documents'],
};

interface Override {
  id: string;
  category: string;
  branch_id: string | null;
  web_enabled: boolean;
  app_enabled: boolean;
}

interface UserPermissionsTabProps {
  user: UnifiedUser;
  clinicId: string | null;
}

export function UserPermissionsTab({ user, clinicId }: UserPermissionsTabProps) {
  const qc = useQueryClient();
  const [scope, setScope] = useState<string>('all');
  const [resetMode, setResetMode] = useState<'temporary_password' | 'password_reset_email'>('temporary_password');
  const [tempCred, setTempCred] = useState<{ email: string; password?: string } | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [copySourceUserId, setCopySourceUserId] = useState<string>('');

  const roleKey = user.type === 'doctor' ? 'doctor' : user.role_label;
  const defaults = ROLE_DEFAULTS[roleKey] || [];

  const branchesQuery = useQuery({
    queryKey: ['clinic-branches', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('id, branch_name')
        .eq('clinic_id', clinicId!)
        .eq('is_active', true);
      if (error) throw error;
      return data || [];
    },
  });

  const overridesQuery = useQuery({
    queryKey: ['user-perm-overrides', clinicId, user.user_id],
    enabled: !!clinicId && !!user.user_id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_permission_overrides')
        .select('id, category, branch_id, web_enabled, app_enabled')
        .eq('clinic_id', clinicId!)
        .eq('user_id', user.user_id);
      if (error) throw error;
      return (data || []) as Override[];
    },
  });

  const sourceUsersQuery = useQuery({
    queryKey: ['perm-copy-source-users', clinicId, user.user_id],
    enabled: !!clinicId && copyOpen,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_permission_overrides')
        .select('user_id')
        .eq('clinic_id', clinicId!)
        .neq('user_id', user.user_id);
      if (error) throw error;
      const ids = Array.from(new Set((data || []).map((r: any) => r.user_id)));
      if (ids.length === 0) return [] as { user_id: string; label: string }[];
      const { data: profs } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .in('id', ids);
      return (profs || []).map((p: any) => ({
        user_id: p.id,
        label: `${p.full_name || p.email || 'User'}${p.email ? ` · ${p.email}` : ''}`,
      }));
    },
  });

  const copyMutation = useMutation({
    mutationFn: async () => {
      if (!clinicId || !copySourceUserId) throw new Error('Pick a source user');
      const { data: src, error } = await supabase
        .from('user_permission_overrides')
        .select('category, branch_id, web_enabled, app_enabled')
        .eq('clinic_id', clinicId)
        .eq('user_id', copySourceUserId);
      if (error) throw error;
      const updatedBy = (await supabase.auth.getUser()).data.user?.id;
      for (const row of src || []) {
        const existing = overrides.find(
          (o) => o.category === row.category && (o.branch_id ?? null) === (row.branch_id ?? null)
        );
        if (existing) {
          await supabase.from('user_permission_overrides').update({
            web_enabled: row.web_enabled, app_enabled: row.app_enabled, updated_by: updatedBy,
          }).eq('id', existing.id);
        } else {
          await supabase.from('user_permission_overrides').insert({
            clinic_id: clinicId, user_id: user.user_id, branch_id: row.branch_id,
            category: row.category, web_enabled: row.web_enabled, app_enabled: row.app_enabled,
            updated_by: updatedBy,
          });
        }
      }
      return (src || []).length;
    },
    onSuccess: (n) => {
      toast.success(`Copied ${n} permission rows`);
      setCopyOpen(false);
      setCopySourceUserId('');
      qc.invalidateQueries({ queryKey: ['user-perm-overrides', clinicId, user.user_id] });
    },
    onError: (e: any) => toast.error(e.message || 'Copy failed'),
  });

  const overrides = overridesQuery.data || [];
  const branchId = scope === 'all' ? null : scope;

  const getOverride = (category: string) =>
    overrides.find((o) => o.category === category && (o.branch_id ?? null) === branchId);

  const upsertMutation = useMutation({
    mutationFn: async (payload: { category: string; web_enabled: boolean; app_enabled: boolean; applyAll?: boolean }) => {
      if (!clinicId) throw new Error('No clinic');
      const rows = payload.applyAll
        ? [{ branch_id: null, ...payload }, ...(branchesQuery.data || []).map((b) => ({ branch_id: b.id, ...payload }))]
        : [{ branch_id: branchId, ...payload }];

      for (const r of rows) {
        const existing = overrides.find(
          (o) => o.category === r.category && (o.branch_id ?? null) === (r.branch_id ?? null)
        );
        if (existing) {
          const { error } = await supabase
            .from('user_permission_overrides')
            .update({ web_enabled: r.web_enabled, app_enabled: r.app_enabled, updated_by: (await supabase.auth.getUser()).data.user?.id })
            .eq('id', existing.id);
          if (error) throw error;
        } else {
          const { error } = await supabase
            .from('user_permission_overrides')
            .insert({
              clinic_id: clinicId,
              user_id: user.user_id,
              branch_id: r.branch_id,
              category: r.category,
              web_enabled: r.web_enabled,
              app_enabled: r.app_enabled,
              updated_by: (await supabase.auth.getUser()).data.user?.id,
            });
          if (error) throw error;
        }
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['user-perm-overrides', clinicId, user.user_id] });
    },
    onError: (e: any) => toast.error(e.message || 'Failed to update permission'),
  });

  const resetMutation = useMutation({
    mutationFn: async () => {
      if (!clinicId) throw new Error('No clinic');
      const { data, error } = await supabase.functions.invoke('clinic-admin-reset-credentials', {
        body: { target_user_id: user.user_id, clinic_id: clinicId, mode: resetMode },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      return data as { email: string; temporary_password?: string };
    },
    onSuccess: (d) => {
      if (d.temporary_password) {
        setTempCred({ email: d.email, password: d.temporary_password });
      } else {
        setTempCred({ email: d.email });
        toast.success('Password reset email sent');
      }
    },
    onError: (e: any) => toast.error(e.message || 'Reset failed'),
  });

  const handleToggle = (category: string, field: 'web' | 'app', val: boolean, applyAll = false) => {
    const ov = getOverride(category);
    const fallback = defaults.includes(category);
    const web_enabled = field === 'web' ? val : ov?.web_enabled ?? fallback;
    const app_enabled = field === 'app' ? val : ov?.app_enabled ?? fallback;
    upsertMutation.mutate({ category, web_enabled, app_enabled, applyAll });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Permissions</h3>
          <p className="text-xs text-muted-foreground">
            Role: <span className="capitalize">{user.type === 'doctor' ? 'Doctor' : user.role_label.replace(/_/g, ' ')}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={scope} onValueChange={setScope}>
            <SelectTrigger className="h-8 w-[200px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All locations (default)</SelectItem>
              {(branchesQuery.data || []).map((b) => (
                <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <AlertDialog open={copyOpen} onOpenChange={setCopyOpen}>
            <AlertDialogTrigger asChild>
              <Button size="sm" variant="outline" className="h-8 gap-1 text-xs">
                <Users className="h-3.5 w-3.5" /> Copy from user
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Copy permissions from another user</AlertDialogTitle>
                <AlertDialogDescription>
                  All custom permission overrides from the source user will be copied onto <strong>{user.full_name}</strong>. Existing overrides on the same module + branch will be replaced.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <div className="py-2">
                <Select value={copySourceUserId} onValueChange={setCopySourceUserId}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder={sourceUsersQuery.isLoading ? 'Loading…' : 'Select source user'} />
                  </SelectTrigger>
                  <SelectContent>
                    {(sourceUsersQuery.data || []).map((u) => (
                      <SelectItem key={u.user_id} value={u.user_id}>{u.label}</SelectItem>
                    ))}
                    {(sourceUsersQuery.data || []).length === 0 && !sourceUsersQuery.isLoading && (
                      <div className="px-2 py-1.5 text-xs text-muted-foreground">No users with custom permissions yet.</div>
                    )}
                  </SelectContent>
                </Select>
              </div>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  disabled={!copySourceUserId || copyMutation.isPending}
                  onClick={(e) => { e.preventDefault(); copyMutation.mutate(); }}
                >
                  {copyMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Copy className="h-3.5 w-3.5 mr-1" />}
                  Copy permissions
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="sm" variant="outline" className="h-8 gap-1 text-xs">
                <KeyRound className="h-3.5 w-3.5" /> Reset Login
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Reset login credentials</AlertDialogTitle>
                <AlertDialogDescription>
                  Choose how to reset credentials for <strong>{user.full_name}</strong> ({user.email}).
                </AlertDialogDescription>
              </AlertDialogHeader>
              <div className="space-y-2 py-2">
                <Select value={resetMode} onValueChange={(v) => setResetMode(v as any)}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="temporary_password">Generate temporary password</SelectItem>
                    <SelectItem value="password_reset_email">Send password reset email</SelectItem>
                  </SelectContent>
                </Select>
                {tempCred?.password && (
                  <div className="rounded border bg-muted p-2 text-xs space-y-1">
                    <div><strong>Email:</strong> {tempCred.email}</div>
                    <div className="flex items-center gap-2">
                      <strong>Temp password:</strong>
                      <code className="bg-background px-1 py-0.5 rounded">{tempCred.password}</code>
                      <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => { navigator.clipboard.writeText(tempCred.password!); toast.success('Copied'); }}>
                        <Copy className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
              <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setTempCred(null)}>Close</AlertDialogCancel>
                <AlertDialogAction
                  disabled={resetMutation.isPending}
                  onClick={(e) => { e.preventDefault(); resetMutation.mutate(); }}
                >
                  {resetMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : (resetMode === 'temporary_password' ? <KeyRound className="h-3.5 w-3.5 mr-1" /> : <Mail className="h-3.5 w-3.5 mr-1" />)}
                  Confirm
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      <div className="rounded-lg border overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-muted">
            <tr>
              <th className="text-left p-2 font-medium">Module</th>
              <th className="p-2 font-medium"><Globe className="inline h-3.5 w-3.5 mr-1" />Web</th>
              <th className="p-2 font-medium"><Smartphone className="inline h-3.5 w-3.5 mr-1" />App</th>
              <th className="p-2 font-medium text-right">Status</th>
            </tr>
          </thead>
          <tbody>
            {PERMISSION_CATEGORIES.map((cat) => {
              const ov = getOverride(cat);
              const fallback = defaults.includes(cat);
              const web = ov?.web_enabled ?? fallback;
              const app = ov?.app_enabled ?? fallback;
              const isOverride = !!ov;
              return (
                <tr key={cat} className="border-t">
                  <td className="p-2 font-medium">
                    <TooltipProvider delayDuration={150}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="inline-flex items-center gap-1 cursor-help">
                            {cat}
                            <Info className="h-3 w-3 text-muted-foreground" />
                          </span>
                        </TooltipTrigger>
                        <TooltipContent side="right" className="max-w-[260px] text-xs">
                          {CATEGORY_HINTS[cat] || cat}
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </td>
                  <td className="p-2 text-center">
                    <Switch checked={web} onCheckedChange={(v) => handleToggle(cat, 'web', v)} />
                  </td>
                  <td className="p-2 text-center">
                    <Switch checked={app} onCheckedChange={(v) => handleToggle(cat, 'app', v)} />
                  </td>
                  <td className="p-2 text-right">
                    {isOverride ? (
                      <Badge variant="default" className="text-[10px]">Custom</Badge>
                    ) : (
                      <Badge variant="secondary" className="text-[10px]">Role default</Badge>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between rounded-lg border bg-muted/30 p-3">
        <div className="text-xs">
          <p className="font-medium">Apply current view to all locations</p>
          <p className="text-muted-foreground">Replicates these toggles across every branch in this clinic.</p>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="h-8 text-xs"
          disabled={upsertMutation.isPending}
          onClick={() => {
            PERMISSION_CATEGORIES.forEach((cat) => {
              const ov = getOverride(cat);
              const fallback = defaults.includes(cat);
              upsertMutation.mutate({
                category: cat,
                web_enabled: ov?.web_enabled ?? fallback,
                app_enabled: ov?.app_enabled ?? fallback,
                applyAll: true,
              });
            });
            toast.success('Applying to all locations…');
          }}
        >
          Apply to all locations
        </Button>
      </div>
    </div>
  );
}
