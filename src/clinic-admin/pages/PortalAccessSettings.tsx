import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowUpRight, Loader2, RotateCcw, Save, ShieldCheck } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import {
  doctorPortalRoutes,
  adminRoutesForDoctor,
  groupLabels,
  isDoctorRouteEnabled,
  isAdminRouteEnabled,
  PortalAccessConfig,
  PortalRouteDef,
} from '@/config/doctorPortalRouteCatalog';
import { usePortalAccess, useSavePortalAccess } from '@/shared/hooks/usePortalAccess';

const groupBy = (items: PortalRouteDef[]) => {
  const out = new Map<string, PortalRouteDef[]>();
  items.forEach((r) => {
    const arr = out.get(r.group) ?? [];
    arr.push(r);
    out.set(r.group, arr);
  });
  return Array.from(out.entries());
};

export const PortalAccessSettings = () => {
  const navigate = useNavigate();
  const { config, loading } = usePortalAccess();
  const save = useSavePortalAccess();

  const [doctorMap, setDoctorMap] = useState<Record<string, boolean>>({});
  const [adminMap, setAdminMap] = useState<Record<string, boolean>>({});
  const [clinicAdminLink, setClinicAdminLink] = useState<boolean>(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDoctorMap({ ...config.doctorRoutes });
    setAdminMap({ ...config.adminRoutesOnDoctor });
    setClinicAdminLink(config.clinicAdminPortalLink !== false);
  }, [config]);

  const draft: PortalAccessConfig = useMemo(
    () => ({
      doctorRoutes: doctorMap,
      adminRoutesOnDoctor: adminMap,
      clinicAdminPortalLink: clinicAdminLink,
    }),
    [doctorMap, adminMap, clinicAdminLink]
  );

  const dirty =
    JSON.stringify(draft.doctorRoutes) !== JSON.stringify(config.doctorRoutes) ||
    JSON.stringify(draft.adminRoutesOnDoctor) !==
      JSON.stringify(config.adminRoutesOnDoctor) ||
    draft.clinicAdminPortalLink !== (config.clinicAdminPortalLink !== false);


  const toggleDoctor = (key: string, on: boolean) =>
    setDoctorMap((m) => ({ ...m, [key]: on }));

  const toggleAdmin = (key: string, on: boolean) =>
    setAdminMap((m) => ({ ...m, [key]: on }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await save(draft);
      toast.success('Portal access updated');
    } catch (e: any) {
      toast.error(e?.message ?? 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setDoctorMap({});
    setAdminMap({});
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              Doctor Portal Routes
            </CardTitle>
            <CardDescription>
              Untick any section you want hidden from your doctors' sidebar.
              Direct URL access will also be blocked.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {groupBy(doctorPortalRoutes).map(([group, items]) => (
            <div key={group}>
              <div className="flex items-center gap-2 mb-3">
                <h3 className="text-sm font-semibold text-foreground">
                  {groupLabels[group as keyof typeof groupLabels]}
                </h3>
                <Badge variant="secondary" className="text-[10px]">
                  {items.length}
                </Badge>
              </div>
              <div className="grid gap-2 md:grid-cols-2">
                {items.map((r) => {
                  const enabled = isDoctorRouteEnabled(draft, r.key);
                  return (
                    <div
                      key={r.key}
                      className="flex items-center justify-between rounded-md border border-stone-200 bg-[#FCFCFB] px-3 py-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <r.icon className="h-4 w-4 text-muted-foreground shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">
                            {r.title}
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate">
                            {r.href}
                          </div>
                        </div>
                      </div>
                      {r.required ? (
                        <Badge variant="outline" className="text-[10px]">
                          Required
                        </Badge>
                      ) : (
                        <Switch
                          checked={enabled}
                          onCheckedChange={(v) => toggleDoctor(r.key, v)}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
              <Separator className="mt-4" />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Clinic Admin Portal Shortcut</CardTitle>
          <CardDescription>
            Controls whether doctors who are also clinic admins/owners see the
            direct "Clinic Admin Portal" link in their sidebar. When off, the
            shortcut is hidden but the portal remains reachable by URL.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between rounded-md border border-stone-200 bg-[#FCFCFB] px-3 py-2">
            <div className="min-w-0">
              <div className="text-sm font-medium">
                Show "Clinic Admin Portal" in Doctor sidebar
              </div>
              <div className="text-[11px] text-muted-foreground">
                Default: On
              </div>
            </div>
            <Switch
              checked={clinicAdminLink}
              onCheckedChange={(v) => setClinicAdminLink(v)}
            />
          </div>
        </CardContent>
      </Card>



      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle>Clinic Admin Sections in Doctor Portal</CardTitle>
            <CardDescription>
              Quick toggles for the most-used admin hubs. For granular
              per-role/per-route control over every clinic-admin page, use the
              full Access Management matrix.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/clinic-admin/access-management')}
          >
            Open full route matrix
            <ArrowUpRight className="h-4 w-4 ml-2" />
          </Button>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 md:grid-cols-2">
            {adminRoutesForDoctor.map((r) => {
              const enabled = isAdminRouteEnabled(draft, r.key);
              return (
                <div
                  key={r.key}
                  className="flex items-center justify-between rounded-md border border-stone-200 bg-[#FCFCFB] px-3 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <r.icon className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{r.title}</div>
                      <div className="text-[11px] text-muted-foreground truncate">
                        {r.href}
                      </div>
                    </div>
                  </div>
                  <Switch
                    checked={enabled}
                    onCheckedChange={(v) => toggleAdmin(r.key, v)}
                  />
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-muted-foreground mt-3">
            Tip: anything you turn on here also requires the doctor role to
            have access in Access Management.
          </p>
        </CardContent>

      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#FEFEFD] px-5 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        <p className="text-xs text-stone-600">
          {dirty ? 'You have unsaved portal visibility changes.' : 'All doctor portal visibility rules are up to date.'}
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleReset} disabled={saving} className="border-stone-200 bg-white">
            <RotateCcw className="h-4 w-4 mr-2" />
            Reset
          </Button>
          <Button size="sm" onClick={handleSave} disabled={!dirty || saving} className="bg-slate-900 hover:bg-slate-800 text-white">
            {saving ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Save changes
          </Button>
        </div>
      </div>
    </div>
  );
};

export default PortalAccessSettings;
