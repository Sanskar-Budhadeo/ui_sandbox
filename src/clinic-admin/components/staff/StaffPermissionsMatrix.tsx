import { Fragment, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, Save, Shield, Info } from 'lucide-react';
import { toast } from 'sonner';
import { ALL_STAFF_ROLES, STAFF_ROLE_LABELS, StaffRole } from '@/config/roleConfig';

type Channel = 'web' | 'app';

const ROLES: StaffRole[] = [...ALL_STAFF_ROLES].sort((a, b) =>
  STAFF_ROLE_LABELS[a].localeCompare(STAFF_ROLE_LABELS[b])
);

const MODULES: { category: string; items: { key: string; name: string }[] }[] = [
  {
    category: 'Appointments',
    items: [
      { key: 'appointments.view', name: 'View appointments' },
      { key: 'appointments.book', name: 'Book appointment' },
      { key: 'appointments.reschedule', name: 'Reschedule / cancel' },
      { key: 'appointments.checkin', name: 'Check-in / no-show' },
    ],
  },
  {
    category: 'Billing',
    items: [
      { key: 'billing.create_invoice', name: 'Create invoice' },
      { key: 'billing.edit_invoice', name: 'Edit invoice' },
      { key: 'billing.back_date_invoice', name: 'Back-dated invoice' },
      { key: 'billing.refund', name: 'Issue refund' },
      { key: 'billing.discount', name: 'Apply discount' },
      { key: 'billing.collect_payment', name: 'Collect payment' },
    ],
  },
  {
    category: 'Patients',
    items: [
      { key: 'patients.view', name: 'View patients' },
      { key: 'patients.add', name: 'Add patient' },
      { key: 'patients.edit', name: 'Edit patient' },
      { key: 'patients.delete', name: 'Delete patient' },
    ],
  },
  {
    category: 'Clinical',
    items: [
      { key: 'clinical.dermasheet', name: 'Open DermaSheet' },
      { key: 'clinical.prescription', name: 'Create prescription' },
      { key: 'clinical.procedures', name: 'Record procedures' },
      { key: 'clinical.consents', name: 'Manage consents' },
    ],
  },
  {
    category: 'Inventory',
    items: [
      { key: 'inventory.view', name: 'View inventory' },
      { key: 'inventory.adjust', name: 'Adjust stock' },
      { key: 'inventory.po', name: 'Create PO / GRN' },
    ],
  },
  {
    category: 'Reports',
    items: [
      { key: 'reports.financial', name: 'Financial reports' },
      { key: 'reports.clinical', name: 'Clinical reports' },
      { key: 'reports.inventory', name: 'Inventory reports' },
    ],
  },
  {
    category: 'Marketing',
    items: [
      { key: 'marketing.campaigns', name: 'Manage campaigns' },
      { key: 'marketing.segments', name: 'Manage segments' },
      { key: 'marketing.templates', name: 'Manage templates' },
    ],
  },
  {
    category: 'Settings',
    items: [
      { key: 'settings.staff', name: 'Manage staff' },
      { key: 'settings.permissions', name: 'Edit permissions' },
      { key: 'settings.branches', name: 'Manage branches' },
      { key: 'settings.masters', name: 'Manage master data' },
    ],
  },
];

type PermRow = { role: string; permission_key: string; is_allowed: boolean };

function suffix(key: string, channel: Channel) {
  return `${key}.${channel}`;
}

export function StaffPermissionsMatrix() {
  const qc = useQueryClient();
  const [channel, setChannel] = useState<Channel>('web');
  const [allLocations, setAllLocations] = useState(true);
  const [dirty, setDirty] = useState<Record<string, boolean>>({}); // `${role}:${key}` => isAllowed
  const [saving, setSaving] = useState(false);

  const { data: existing, isLoading } = useQuery({
    queryKey: ['role-permissions', channel],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('role_permissions')
        .select('role, permission_key, is_allowed')
        .like('permission_key', `%.${channel}`);
      if (error) throw error;
      return (data ?? []) as PermRow[];
    },
  });

  // Reset dirty when channel changes
  useEffect(() => {
    setDirty({});
  }, [channel]);

  const lookup = useMemo(() => {
    const m = new Map<string, boolean>();
    (existing ?? []).forEach((r) => m.set(`${r.role}:${r.permission_key}`, r.is_allowed));
    return m;
  }, [existing]);

  const isChecked = (role: string, key: string) => {
    const fullKey = suffix(key, channel);
    const dirtyKey = `${role}:${fullKey}`;
    if (dirtyKey in dirty) return dirty[dirtyKey];
    const stored = lookup.get(`${role}:${fullKey}`);
    if (stored !== undefined) return stored;
    // Sensible defaults: branch_admin gets everything
    return role === 'branch_admin';
  };

  const toggle = (role: string, key: string) => {
    const fullKey = suffix(key, channel);
    const dirtyKey = `${role}:${fullKey}`;
    setDirty((d) => ({ ...d, [dirtyKey]: !isChecked(role, key) }));
  };

  const handleSave = async () => {
    const entries = Object.entries(dirty);
    if (entries.length === 0) {
      toast.info('No changes to save');
      return;
    }
    setSaving(true);
    try {
      const rows = entries.map(([k, v]) => {
        const [role, ...rest] = k.split(':');
        const permission_key = rest.join(':');
        const human = permission_key.replace(/\.(web|app)$/, '').replace(/[._]/g, ' ');
        return {
          role: role as any,
          permission_key,
          permission_name: human,
          is_allowed: v,
        };
      });
      const { error } = await supabase
        .from('role_permissions')
        .upsert(rows, { onConflict: 'role,permission_key' });
      if (error) throw error;
      toast.success(`Saved ${rows.length} permission${rows.length > 1 ? 's' : ''}`);
      setDirty({});
      qc.invalidateQueries({ queryKey: ['role-permissions'] });
    } catch (e: any) {
      toast.error(e.message || 'Failed to save permissions');
    } finally {
      setSaving(false);
    }
  };

  const dirtyCount = Object.keys(dirty).length;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              Permissions
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              Tick / untick modules per role. Configure Web and App access separately.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Tabs value={channel} onValueChange={(v) => setChannel(v as Channel)}>
              <TabsList>
                <TabsTrigger value="web">Web</TabsTrigger>
                <TabsTrigger value="app">App</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="flex items-center gap-2">
              <Switch id="all-locs" checked={allLocations} onCheckedChange={setAllLocations} />
              <Label htmlFor="all-locs" className="text-sm">All locations</Label>
            </div>
            <Button onClick={handleSave} disabled={saving || dirtyCount === 0}>
              {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
              Save{dirtyCount ? ` (${dirtyCount})` : ''}
            </Button>
          </div>
        </div>
        {!allLocations && (
          <div className="flex items-start gap-2 mt-3 rounded-md border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
            <Info className="h-4 w-4 mt-0.5" />
            <span>
              Per-branch overrides aren't enabled in this view. Defaults you set here apply across all
              branches in your clinic.
            </span>
          </div>
        )}
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="sticky left-0 bg-background z-10 min-w-[240px]">
                    Module
                  </TableHead>
                  {ROLES.map((r) => (
                    <TableHead key={r} className="text-center text-xs whitespace-nowrap">
                      {STAFF_ROLE_LABELS[r] || r}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {MODULES.map((group) => (
                  <Fragment key={group.category}>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableCell
                        colSpan={ROLES.length + 1}
                        className="font-semibold text-xs uppercase tracking-wide text-muted-foreground"
                      >
                        {group.category}
                      </TableCell>
                    </TableRow>
                    {group.items.map((item) => (
                      <TableRow key={item.key}>
                        <TableCell className="sticky left-0 bg-background z-10 font-medium text-sm">
                          {item.name}
                        </TableCell>
                        {ROLES.map((r) => (
                          <TableCell key={r} className="text-center">
                            <Checkbox
                              checked={isChecked(r, item.key)}
                              onCheckedChange={() => toggle(r, item.key)}
                            />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </Fragment>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
