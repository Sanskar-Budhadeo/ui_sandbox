import { invokeWhatsApp } from '@/lib/invokeWhatsApp';
import { useAuth } from '@/contexts/AuthContext';
import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MessageSquare, Phone, RefreshCw, Loader2, CheckCircle, Trash2, AlertTriangle, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { whatsappPhone } from '@/lib/whatsappPhone';
import { WhatsAppPartnerConfigCard } from './WhatsAppPartnerConfigCard';

interface PartnerRequest {
  id: string;
  clinic_id: string;
  plan_type: string;
  voice_calls_requested: boolean;
  status: string;
  created_at: string;
  clinics?: {
    clinic_name: string;
    clinic_code: string | null;
  };
}

interface ActiveInstance {
  id: string;
  clinic_id: string;
  instance_id: string;
  api_url: string | null;
  connected_phone: string | null;
  connection_status: string;
  partner_instance_state: string;
  calls_enabled: boolean;
  partner_tariff: string;
  auto_provisioned_at: string | null;
  clinics?: {
    clinic_name: string;
  };
}

interface ClinicOption {
  id: string;
  clinic_name: string;
}

export const WhatsAppPartnerHub: React.FC = () => {
  const { session, loading: authLoading } = useAuth();
  const [requests, setRequests] = useState<PartnerRequest[]>([]);
  const [instances, setInstances] = useState<ActiveInstance[]>([]);
  const [clinics, setClinics] = useState<ClinicOption[]>([]);
  const [selectedClinicToProvision, setSelectedClinicToProvision] = useState('');
  const [selectedTariff, setSelectedTariff] = useState<'calls' | 'standard'>('calls');
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [unassigned, setUnassigned] = useState<{instance_id:string;name:string|null;expired:boolean}[]>([]);
  const [linkClinics, setLinkClinics] = useState<Record<string,string>>({});
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      // 1. Fetch pending integration requests
      const { data: reqData, error: reqErr } = await supabase
        .from('clinic_whatsapp_requests')
        .select('*, clinics(clinic_name, clinic_code)')
        .order('created_at', { ascending: false });

      if (reqErr) throw reqErr;
      setRequests((reqData as any) || []);

      // 2. Fetch active partner instances
      const { data: fleet, error: instErr } = await invokeWhatsApp('green-api-partner-manager', { body: { action: 'fleet' } });

      if (instErr) throw instErr;
      if (fleet?.error) throw new Error(fleet.error);
      setInstances((fleet?.instances ?? []).map((i: ActiveInstance & {clinic_name:string}) => ({ ...i, clinics: { clinic_name: i.clinic_name } })));

      // 3. Fetch clinics for manual provision selector
      const { data: clinicData } = await supabase
        .from('clinics')
        .select('id, clinic_name')
        .order('clinic_name');

      setClinics(clinicData || []);
      const { data: partner, error: partnerError } = await invokeWhatsApp('green-api-partner-manager', { body: { action: 'list_instances' } });
      if (partnerError || partner?.error) {
        setUnassigned([]);
        toast.error('Could not load unassigned partner instances');
      } else setUnassigned(partner?.instances ?? []);
    } catch (err: any) {
      console.error('Error loading partner data:', err);
      setLoadError('Could not load clinic WhatsApp instances. Retry loading.');
      toast.error('Failed to load partner instances: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLink = async (instanceId: string, force = false) => {
    const clinicId = linkClinics[instanceId];
    if (!clinicId || (!force && !confirm(`Link instance ${instanceId} to this clinic and configure its WhatsApp callbacks?`))) return;
    setProcessingId(instanceId);
    try {
      const { data, error } = await invokeWhatsApp('green-api-partner-manager', {
        body: { action: 'link_instance', clinic_id: clinicId, instance_id: instanceId, force }
      });
      if (error) {
        let msg = error.message;
        try {
          const bodyJson = JSON.parse(await (error as any).context.text());
          if (bodyJson?.can_force) {
            if (confirm(`${bodyJson.error}. Force re-assign this instance to the clinic?`)) {
              return handleLink(instanceId, true);
            }
          }
          if (bodyJson?.error) msg = bodyJson.error;
        } catch { /* keep */ }
        throw new Error(msg);
      }
      if (data?.error) {
        if (data?.can_force) {
          if (confirm(`${data.error}. Force re-assign this instance to the clinic?`)) {
            return handleLink(instanceId, true);
          }
        }
        throw new Error(data.error);
      }
      if (data?.warning) toast.warning(data.warning);
      else toast.success('Instance linked to clinic');
      await loadData();
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not link instance'); }
    finally { setProcessingId(null); }
  };

  useEffect(() => {
    if (!authLoading && session?.access_token) loadData();
    else { setRequests([]); setInstances([]); setUnassigned([]); setClinics([]); }
  }, [authLoading, session?.access_token]);

  const handleProvision = async (clinicId: string, tariff = 'calls', requestId?: string, force = false) => {
    setProcessingId(requestId || clinicId);
    try {
      const cleanRequestId = requestId && String(requestId).trim().length > 0 ? String(requestId).trim() : undefined;
      const cleanTariff = String(tariff || 'calls').toLowerCase().replace(/[\s-]+/g, '_');
      const safeTariff = ['calls', 'standard', 'calls_ultra'].includes(cleanTariff) ? cleanTariff : 'calls';

      const { data, error } = await invokeWhatsApp('green-api-partner-manager', {
        body: {
          action: 'provision_instance',
          clinic_id: clinicId,
          tariff: safeTariff,
          ...(cleanRequestId ? { request_id: cleanRequestId } : {}),
          force,
        },
      });

      if (error) {
        let msg = error.message;
        try {
          const bodyJson = JSON.parse(await (error as any).context.text());
          if (bodyJson?.can_force) {
            if (confirm(`${bodyJson.error}. Would you like to force clean the old instance and provision a fresh one?`)) {
              return handleProvision(clinicId, tariff, requestId, true);
            }
          }
          if (bodyJson?.error) msg = bodyJson.error;
        } catch { /* keep */ }
        throw new Error(msg);
      }
      if (data?.error) {
        if (data?.can_force) {
          if (confirm(`${data.error}. Would you like to force clean the old instance and provision a fresh one?`)) {
            return handleProvision(clinicId, tariff, requestId, true);
          }
        }
        throw new Error(data.error);
      }

      if (data.warning) toast.warning(data.warning);
      else toast.success(`Instance ${data.instance_id} provisioned with webhooks auto-configured!`);
      await loadData();
    } catch (err: any) {
      toast.error('Provisioning failed: ' + err.message);
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeleteUnassigned = async (instanceId: string, name: string | null) => {
    if (!confirm(`Delete instance ${instanceId}${name ? ` (${name})` : ''} from the Green API partner account? This cannot be undone.`)) return;
    setProcessingId(instanceId);
    try {
      const { data, error } = await invokeWhatsApp('green-api-partner-manager', { body: { action: 'delete_unassigned_instance', instance_id: instanceId } });
      if (error) {
        let m = error.message;
        try { m = JSON.parse(await (error as any).context.text()).error || m; } catch { /* keep */ }
        throw new Error(m);
      }
      if (data?.error) throw new Error(data.error);
      toast.success(`Instance ${instanceId} deleted.`);
      await loadData();
    } catch (err: any) {
      toast.error('Delete failed: ' + err.message);
    } finally {
      setProcessingId(null);
    }
  };

  const handleDelete = async (clinicId: string, instanceId: string) => {
    if (!confirm(`Are you sure you want to de-provision instance ${instanceId}? This will stop daily partner billing and disconnect WhatsApp for this clinic.`)) {
      return;
    }

    setProcessingId(instanceId);
    try {
      const { data, error } = await invokeWhatsApp('green-api-partner-manager', {
        body: {
          action: 'delete_instance',
          clinic_id: clinicId,
          instance_id: instanceId,
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast.success(data?.unlinked_only ? `Instance ${instanceId} unlinked from the clinic. It was added manually, so delete it in the Green API console if no longer needed.` : `Instance ${instanceId} terminated from partner console.`);
      await loadData();
    } catch (err: any) {
      toast.error('De-provisioning failed: ' + err.message);
    } finally {
      setProcessingId(null);
    }
  };

  const webhookUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/whatsapp-bot-webhook`;
  const handleSetWebhook = async (clinicId: string, instanceId: string) => {
    setProcessingId(`wh-${instanceId}`);
    try {
      const { data, error } = await invokeWhatsApp('green-api-partner-manager', { body: { action: 'repair_webhook', clinic_id: clinicId, instance_id: instanceId } });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast.success(`Webhook URL and token saved on instance ${instanceId}.`);
    } catch (err: any) { 
      toast.error(err?.message || 'Could not set webhook'); 
    }
    finally { setProcessingId(null); }
  };

  const handleToggleCalls = async (clinicId: string, currentEnabled: boolean) => {
    const nextState = !currentEnabled;
    setProcessingId(`calls-${clinicId}`);
    try {
      const { data, error } = await invokeWhatsApp('green-api-partner-manager', {
        body: { action: 'toggle_calls', clinic_id: clinicId, calls_enabled: nextState },
      });
      if (error) {
        let m = error.message;
        try { m = JSON.parse(await (error as any).context.text()).error || m; } catch { /* keep */ }
        throw new Error(m);
      }
      if (data?.error) throw new Error(data.error);
      toast.success(nextState ? 'Voice Softphone (Calls) enabled for this instance.' : 'Voice Softphone disabled for this instance.');
      await loadData();
    } catch (err: any) {
      toast.error('Could not update calls: ' + err.message);
    } finally {
      setProcessingId(null);
    }
  };

  const handleSyncFleet = async () => {
    setLoading(true);
    try {
      const { data, error } = await invokeWhatsApp('green-api-partner-manager', {
        body: { action: 'sync_instances' },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast.success(`Synced ${data.synced || 0} instances from Green API.`);
      await loadData();
    } catch (err: any) {
      toast.error('Fleet sync failed: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {loadError && <div role="alert" className="flex flex-wrap items-center gap-3 text-destructive"><span>{loadError}</span><Button variant="outline" onClick={loadData} disabled={loading}>Retry</Button></div>}
      {/* Overview & Fleet sync */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-lg font-bold flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            Green API WhatsApp Partner Fleet
          </h3>
          <p className="text-sm text-muted-foreground">
            Manage auto-provisioned WhatsApp numbers, in-app pairing, and WebRTC voice calling instances across clinics.
          </p>
        </div>
        <Button variant="outline" size="sm" className="shrink-0 self-start" onClick={handleSyncFleet} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <RefreshCw className="h-4 w-4 mr-1.5" />}
          Sync Partner Fleet
        </Button>
      </div>

      {/* 0. Master Partner API Credentials */}
      <WhatsAppPartnerConfigCard onSaved={loadData} />

      {/* 1. Pending Requests Queue */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-emerald-600" />
                Clinic Integration Requests
              </CardTitle>
              <CardDescription>
                Clinics that submitted a WhatsApp setup request from their settings tab.
              </CardDescription>
            </div>
            <Badge variant="outline">
              {requests.filter((r) => r.status === 'pending').length} Pending
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {requests.filter((r) => r.status === 'pending').length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              No pending clinic integration requests.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Clinic</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Voice Calls</TableHead>
                  <TableHead>Requested</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests
                  .filter((r) => r.status === 'pending')
                  .map((req) => (
                    <TableRow key={req.id}>
                      <TableCell className="font-medium">
                        {req.clinics?.clinic_name || req.clinic_id}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="capitalize">
                          {req.plan_type.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {req.voice_calls_requested ? (
                          <Badge className="bg-emerald-600 text-white flex items-center w-fit gap-1 text-xs">
                            <Phone className="h-3 w-3" /> Enabled
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">Disabled</span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(req.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          onClick={() => handleProvision(req.clinic_id, req.plan_type, req.id)}
                          disabled={processingId === req.id}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          {processingId === req.id ? (
                            <Loader2 className="h-3 w-3 animate-spin mr-1" />
                          ) : (
                            <CheckCircle className="h-3 w-3 mr-1" />
                          )}
                          Approve & Provision
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* 2. Manual Provision Card */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Manual One-Click Provisioning</CardTitle>
          <CardDescription>
            Instantly create a new WhatsApp Partner instance and auto-wire all webhooks for any clinic.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[240px]">
              <Select value={selectedClinicToProvision} onValueChange={setSelectedClinicToProvision}>
                <SelectTrigger>
                  <SelectValue placeholder="Select clinic to provision..." />
                </SelectTrigger>
                <SelectContent>
                  {clinics.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.clinic_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="w-[180px]">
              <Select value={selectedTariff} onValueChange={(v: any) => setSelectedTariff(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="calls">Ultra (Voice + Calls)</SelectItem>
                  <SelectItem value="standard">Standard Messaging</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button
              onClick={() => handleProvision(selectedClinicToProvision, selectedTariff)}
              disabled={!selectedClinicToProvision || processingId === selectedClinicToProvision}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {processingId === selectedClinicToProvision ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
              ) : (
                <ShieldCheck className="h-4 w-4 mr-1.5" />
              )}
              Provision Instance
            </Button>
          </div>
        </CardContent>
      </Card>

      <section className="space-y-3 border-y border-border py-5">
        <h3 className="text-base font-semibold">Unassigned Partner Instances</h3>
        {unassigned.length === 0 ? <p className="text-sm text-muted-foreground">No unassigned instances.</p> : unassigned.map(instance => <div key={instance.instance_id} className="flex flex-wrap items-center gap-3">
          <span className="min-w-0 break-all font-mono text-sm">{instance.instance_id}{instance.name ? ` · ${instance.name}` : ''}</span>
          <Select value={linkClinics[instance.instance_id] || ''} onValueChange={value=>setLinkClinics(previous=>({...previous,[instance.instance_id]:value}))}><SelectTrigger className="w-full sm:w-64"><SelectValue placeholder="Select clinic"/></SelectTrigger><SelectContent>{clinics.filter(c=>!instances.some(i=>i.clinic_id===c.id)).map(c=><SelectItem key={c.id} value={c.id}>{c.clinic_name}</SelectItem>)}</SelectContent></Select>
          <Button onClick={()=>handleLink(instance.instance_id)} disabled={instance.expired || !linkClinics[instance.instance_id] || processingId!==null}>{processingId===instance.instance_id && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}Link to Clinic</Button>
          <Button variant="destructive" size="icon" aria-label={`Delete instance ${instance.instance_id}`} onClick={()=>handleDeleteUnassigned(instance.instance_id, instance.name)} disabled={processingId!==null}><Trash2 className="h-4 w-4"/></Button>
        </div>)}
      </section>
      <Card className="card-minimal">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Instance webhook URL</CardTitle>
          <CardDescription>Same URL for every clinic on this environment. Press "Set webhook" on an instance to save this URL and the security token in Green API automatically.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          <code className="flex-1 min-w-0 break-all rounded-md bg-muted px-3 py-2 text-xs">{webhookUrl}</code>
          <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(webhookUrl); toast.success('Webhook URL copied'); }}>Copy</Button>
        </CardContent>
      </Card>

      {/* 3. Active Fleet Table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Active Fleet & Instances</CardTitle>
              <CardDescription>
                Live partner instances tied to clinics with automatic webhook delivery and call handling.
              </CardDescription>
            </div>
            <Badge variant="outline">{instances.length} Instances</Badge>
          </div>
        </CardHeader>
        <CardContent>
          {loadError ? <p className="text-sm text-destructive">Instance list unavailable.</p> : loading ? <p className="text-sm text-muted-foreground">Loading instances…</p> : instances.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              No active partner instances provisioned yet.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Clinic</TableHead>
                  <TableHead>Instance ID</TableHead>
                  <TableHead>Connected Phone</TableHead>
                  <TableHead>Calls Status</TableHead>
                  <TableHead>State</TableHead>
                  <TableHead className="text-right">Terminate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {instances.map((inst) => (
                  <TableRow key={inst.id}>
                    <TableCell className="font-medium">
                      {inst.clinics?.clinic_name || inst.clinic_id}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {inst.instance_id}
                    </TableCell>
                    <TableCell>
                      {inst.connected_phone ? (
                        <span className="text-xs font-mono">{whatsappPhone(inst.connected_phone)}</span>
                      ) : (
                        <span className="text-xs text-muted-foreground italic">Pending pairing</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => handleToggleCalls(inst.clinic_id, inst.calls_enabled)}
                        disabled={processingId !== null}
                        title="Click to toggle Voice Softphone (Calls) on this instance"
                        className="cursor-pointer transition-opacity hover:opacity-80 disabled:cursor-not-allowed text-left"
                      >
                        {inst.calls_enabled ? (
                          <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-0 flex items-center w-fit gap-1 text-xs">
                            <Phone className="h-3 w-3" /> Voice Softphone Active
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-xs text-muted-foreground hover:bg-muted">Messaging Only (Click to Enable)</Badge>
                        )}
                      </button>
                    </TableCell>
                    <TableCell>
                      {inst.connection_status === 'connected' ? (
                        <Badge className="bg-emerald-600 text-white text-xs">Authorized</Badge>
                      ) : (
                        <Badge variant="outline" className="text-amber-600 border-amber-300 text-xs">
                          {inst.partner_instance_state || 'Not Authorized'}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button size="sm" variant="outline" className="h-8" onClick={() => handleSetWebhook(inst.clinic_id, inst.instance_id)} disabled={processingId !== null}>
                        {processingId === `wh-${inst.instance_id}` ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Set webhook'}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleDelete(inst.clinic_id, inst.instance_id)}
                        disabled={processingId === inst.instance_id}
                        className="h-8 px-2"
                      >
                        {processingId === inst.instance_id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

