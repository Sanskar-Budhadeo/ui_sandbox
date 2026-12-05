import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Shield, Search, RotateCcw, Building2 } from 'lucide-react';
import { toast } from 'sonner';
import { ROLES, routesByPortal, type PortalKey, type PortalRouteDef } from '@/config/portalRouteCatalog';
import AdminRoleAccessGuide from './RoleAccessGuide';

const PORTALS: { key: PortalKey; label: string }[] = [
  { key: 'doctor', label: 'Doctor Portal' },
  { key: 'staff', label: 'Staff Portal' },
  { key: 'admin', label: 'Clinic Admin Portal' },
];

interface DefaultRow {
  id: string;
  role_key: string;
  resource_key: string;
  enabled: boolean;
}

export default function PlatformRoleAccess() {
  const qc = useQueryClient();
  const [portal, setPortal] = useState<PortalKey>('staff');
  const [roleKey, setRoleKey] = useState<string>('front_desk');
  const [search, setSearch] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [targetClinicId, setTargetClinicId] = useState<string>('');
  const [applying, setApplying] = useState(false);

  const rolesForPortal = useMemo(() => ROLES.filter(r => r.portal === portal), [portal]);
  const routes = useMemo(() => routesByPortal(portal), [portal]);

  const visibleRoutes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return routes;
    return routes.filter(r => r.label.toLowerCase().includes(q) || r.group.toLowerCase().includes(q));
  }, [routes, search]);

  const { data: defaults = [], isLoading } = useQuery({
    queryKey: ['platform-role-defaults', roleKey],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('platform_role_access_defaults')
        .select('id, role_key, resource_key, enabled')
        .eq('role_key', roleKey);
      if (error) throw error;
      return (data || []) as DefaultRow[];
    },
  });

  const { data: clinics = [] } = useQuery({
    queryKey: ['platform-role-defaults-clinics'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinics')
        .select('id, clinic_name')
        .order('clinic_name')
        .limit(500);
      if (error) throw error;
      return data || [];
    },
  });

  const enabledMap = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const row of defaults) map.set(row.resource_key, row.enabled);
    return map;
  }, [defaults]);

  const isEnabled = (route: PortalRouteDef) =>
    route.required ? true : (enabledMap.get(route.key) ?? true);

  const toggleRoute = async (route: PortalRouteDef, next: boolean) => {
    if (route.required) return;
    setBusyKey(route.key);
    try {
      const { error } = await supabase
        .from('platform_role_access_defaults')
        .upsert(
          { role_key: roleKey, resource_key: route.key, scope: 'route', enabled: next },
          { onConflict: 'role_key,resource_key,scope' },
        );
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ['platform-role-defaults', roleKey] });
    } catch (e: any) {
      toast.error(e.message || 'Could not update default');
    } finally {
      setBusyKey(null);
    }
  };

  const resetRole = async () => {
    setApplying(true);
    try {
      const { error } = await supabase
        .from('platform_role_access_defaults')
        .delete()
        .eq('role_key', roleKey)
        .eq('scope', 'route');
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ['platform-role-defaults', roleKey] });
      toast.success('Platform defaults reset for this role');
    } catch (e: any) {
      toast.error(e.message || 'Reset failed');
    } finally {
      setApplying(false);
    }
  };

  const applyToClinic = async () => {
    if (!targetClinicId) return;
    setApplying(true);
    try {
      const rows = routes.map(r => ({
        clinic_id: targetClinicId,
        role_key: roleKey,
        route_key: r.key,
        enabled: isEnabled(r),
      }));
      const { error } = await supabase
        .from('clinic_role_access')
        .upsert(rows, { onConflict: 'clinic_id,role_key,route_key' });
      if (error) throw error;
      toast.success('Defaults applied to the selected clinic');
    } catch (e: any) {
      toast.error(e.message || 'Could not apply to clinic');
    } finally {
      setApplying(false);
    }
  };

  const groups = useMemo(() => {
    const map = new Map<string, PortalRouteDef[]>();
    for (const r of visibleRoutes) {
      const arr = map.get(r.group) || [];
      arr.push(r);
      map.set(r.group, arr);
    }
    return Array.from(map.entries());
  }, [visibleRoutes]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Shield className="h-6 w-6 text-primary" />
        <div>
          <h1 className="sr-only">Roles &amp; Access</h1>
          <p className="text-sm text-muted-foreground">
            Set platform-wide default access per role, and push those defaults into any clinic.
          </p>
        </div>
      </div>

      <Tabs defaultValue="defaults">
        <TabsList>
          <TabsTrigger value="defaults">Platform Defaults</TabsTrigger>
          <TabsTrigger value="guide">Reference Matrix</TabsTrigger>
        </TabsList>

        <TabsContent value="defaults" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Select role</CardTitle>
              <CardDescription>Defaults apply to newly created clinics and can be pushed to existing ones.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-4">
              <Select
                value={portal}
                onValueChange={(v) => {
                  const p = v as PortalKey;
                  setPortal(p);
                  const first = ROLES.find(r => r.portal === p);
                  if (first) setRoleKey(first.key);
                }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PORTALS.map(p => <SelectItem key={p.key} value={p.key}>{p.label}</SelectItem>)}
                </SelectContent>
              </Select>

              <Select value={roleKey} onValueChange={setRoleKey}>
                <SelectTrigger><SelectValue placeholder="Select role" /></SelectTrigger>
                <SelectContent>
                  {rolesForPortal.map(r => <SelectItem key={r.key} value={r.key}>{r.label}</SelectItem>)}
                </SelectContent>
              </Select>

              <div className="relative md:col-span-2">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  placeholder="Search pages or groups…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">Page access</CardTitle>
                <CardDescription>{visibleRoutes.length} pages in this portal</CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select value={targetClinicId} onValueChange={setTargetClinicId}>
                  <SelectTrigger className="w-[220px]">
                    <SelectValue placeholder="Apply to clinic…" />
                  </SelectTrigger>
                  <SelectContent>
                    {clinics.map((c: any) => (
                      <SelectItem key={c.id} value={c.id}>{c.clinic_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button size="sm" onClick={applyToClinic} disabled={!targetClinicId || applying}>
                  <Building2 className="mr-1.5 h-4 w-4" /> Apply
                </Button>
                <Button size="sm" variant="outline" onClick={resetRole} disabled={applying}>
                  <RotateCcw className="mr-1.5 h-4 w-4" /> Reset role
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {isLoading ? (
                <div className="space-y-2">
                  {[0, 1, 2, 3, 4].map(i => <Skeleton key={i} className="h-10 w-full" />)}
                </div>
              ) : (
                groups.map(([group, items]) => (
                  <div key={group} className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group}</p>
                    <div className="divide-y rounded-lg border">
                      {items.map(route => (
                        <div key={route.key} className="flex items-center justify-between gap-3 px-3 py-2.5">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{route.label}</p>
                            <p className="truncate text-xs text-muted-foreground">{route.href}</p>
                          </div>
                          {route.required ? (
                            <Badge variant="secondary">Always on</Badge>
                          ) : (
                            <Switch
                              checked={isEnabled(route)}
                              disabled={busyKey === route.key}
                              onCheckedChange={(v) => toggleRoute(route, v)}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
              {!isLoading && groups.length === 0 && (
                <p className="text-sm text-muted-foreground">No pages match your search.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="guide" className="mt-4">
          <AdminRoleAccessGuide />
        </TabsContent>
      </Tabs>
    </div>
  );
}
