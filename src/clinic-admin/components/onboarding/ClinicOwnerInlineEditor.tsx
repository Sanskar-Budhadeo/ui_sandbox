/**
 * Inline editor for the "Clinic owner assigned" checklist item.
 * Lists the clinic's admin/owner records and lets a platform or clinic admin
 * assign an existing platform user (looked up by email) as owner/manager,
 * change their role, or remove them — without leaving the checklist.
 */
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Loader2, Plus, Search, ShieldAlert, Trash2 } from 'lucide-react';
import { logClinicSettingsChange } from '@/lib/audit/clinicSettingsAudit';
import { useClinicSettingsPermission } from '../../hooks/useClinicSettingsPermission';

const ROLES = ['owner', 'manager', 'staff_admin', 'finance_admin', 'operations_admin'] as const;

interface Props {
  clinicId: string | null;
  onChanged: () => void;
}

interface AdminRow {
  id: string;
  user_id: string;
  admin_role: string;
  email?: string | null;
  full_name?: string | null;
}

export function ClinicOwnerInlineEditor({ clinicId, onChanged }: Props) {
  const queryClient = useQueryClient();
  const { canEdit, reason } = useClinicSettingsPermission(clinicId);

  const [email, setEmail] = useState('');
  const [role, setRole] = useState<string>('owner');
  const [lookup, setLookup] = useState<{ id: string; email: string | null; full_name: string | null } | null>(null);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data: rows = [], isLoading, refetch } = useQuery({
    queryKey: ['clinicOwnerAdmins', clinicId],
    enabled: !!clinicId,
    queryFn: async (): Promise<AdminRow[]> => {
      const { data, error } = await supabase
        .from('clinic_admins')
        .select('id, user_id, admin_role')
        .eq('clinic_id', clinicId!)
        .order('created_at', { ascending: true });
      if (error) throw error;
      const admins = (data ?? []) as AdminRow[];
      if (!admins.length) return admins;
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, email, full_name')
        .in('id', admins.map((a) => a.user_id));
      const byId = new Map((profiles ?? []).map((p: any) => [p.id, p]));
      return admins.map((a) => ({
        ...a,
        email: byId.get(a.user_id)?.email ?? null,
        full_name: byId.get(a.user_id)?.full_name ?? null,
      }));
    },
  });

  const refresh = () => {
    void refetch();
    queryClient.invalidateQueries({ queryKey: ['clinicSettingsAudit', clinicId] });
    onChanged();
  };

  const findUser = async () => {
    const term = email.trim().toLowerCase();
    if (!term) return;
    setSearching(true);
    setLookup(null);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, full_name')
        .ilike('email', term)
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (!data) {
        toast.error('No platform user with that email — the person must sign up first.');
        return;
      }
      setLookup(data as any);
    } catch (e: any) {
      toast.error(e?.message || 'Could not look up that user.');
    } finally {
      setSearching(false);
    }
  };

  const assign = async () => {
    if (!clinicId || !lookup) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from('clinic_admins')
        .insert({ clinic_id: clinicId, user_id: lookup.id, admin_role: role as any });
      if (error) throw error;
      await logClinicSettingsChange({
        clinicId,
        area: 'clinic_settings',
        itemId: 'clinic_owner',
        action: 'create',
        summary: `Assigned ${lookup.email ?? lookup.id} as ${role}`,
      });
      toast.success(`${lookup.full_name || lookup.email} assigned as ${role}`);
      setEmail('');
      setLookup(null);
      refresh();
    } catch (e: any) {
      toast.error(e?.message || 'Could not assign this user.');
    } finally {
      setSaving(false);
    }
  };

  const changeRole = async (row: AdminRow, next: string) => {
    if (!clinicId) return;
    const { error } = await supabase
      .from('clinic_admins')
      .update({ admin_role: next as any })
      .eq('id', row.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await logClinicSettingsChange({
      clinicId,
      area: 'clinic_settings',
      itemId: 'clinic_owner',
      action: 'update',
      summary: `${row.email ?? row.user_id}: role changed to ${next}`,
    });
    toast.success('Role updated');
    refresh();
  };

  const remove = async (row: AdminRow) => {
    if (!clinicId) return;
    const { error } = await supabase.from('clinic_admins').delete().eq('id', row.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await logClinicSettingsChange({
      clinicId,
      area: 'clinic_settings',
      itemId: 'clinic_owner',
      action: 'delete',
      summary: `Removed ${row.email ?? row.user_id} from clinic admins`,
    });
    toast.success('Removed');
    refresh();
  };

  if (!clinicId) {
    return <p className="text-sm text-muted-foreground">Select a clinic first.</p>;
  }

  return (
    <div className="space-y-4">
      {!canEdit ? (
        <Alert>
          <ShieldAlert className="h-4 w-4" />
          <AlertDescription className="text-xs">{reason || 'You cannot edit this clinic.'}</AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-2">
        <Label className="text-xs uppercase tracking-wide text-muted-foreground">
          Current owners & admins
        </Label>
        {isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading…
          </div>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No owner assigned yet — look up the clinic owner by email below.
          </p>
        ) : (
          <div className="space-y-2">
            {rows.map((row) => (
              <div
                key={row.id}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {row.full_name || row.email || row.user_id}
                  </p>
                  {row.full_name && row.email ? (
                    <p className="truncate text-xs text-muted-foreground">{row.email}</p>
                  ) : null}
                </div>
                {row.admin_role === 'owner' ? (
                  <Badge className="text-[11px]">Owner</Badge>
                ) : null}
                <Select
                  value={row.admin_role}
                  onValueChange={(v) => changeRole(row, v)}
                  disabled={!canEdit}
                >
                  <SelectTrigger className="h-9 w-[170px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLES.map((r) => (
                      <SelectItem key={r} value={r}>
                        {r.replace(/_/g, ' ')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9"
                  disabled={!canEdit}
                  onClick={() => remove(row)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-3">
        <Label className="text-xs uppercase tracking-wide text-muted-foreground">
          Assign a platform user
        </Label>
        <div className="flex flex-wrap gap-2">
          <Input
            className="h-10 min-w-[200px] flex-1"
            type="email"
            placeholder="owner@clinic.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void findUser();
            }}
          />
          <Button variant="outline" onClick={findUser} disabled={searching || !email.trim()}>
            {searching ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Search className="mr-1.5 h-4 w-4" />
            )}
            Find user
          </Button>
        </div>
        {lookup ? (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <p className="mr-auto text-sm">
              {lookup.full_name || lookup.email}
              <span className="text-muted-foreground"> — assign as</span>
            </p>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger className="h-10 w-[170px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r.replace(/_/g, ' ')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={assign} disabled={saving || !canEdit}>
              {saving ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Plus className="mr-1.5 h-4 w-4" />
              )}
              Assign
            </Button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            The person must already have a Medikno login. Search their email, then pick a role.
          </p>
        )}
      </div>
    </div>
  );
}
