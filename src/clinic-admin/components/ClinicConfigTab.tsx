import { useState, useEffect } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { useQueryClient } from '@tanstack/react-query';
import { invalidateClinicState } from '@/lib/clinicStateInvalidation';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Loader2, Save, Package, Wallet, Send, Plus, X, RefreshCw, CheckCircle, XCircle, Clock, Building2, UserCog } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { CLINIC_DEFAULTS } from '@/hooks/useClinicSettings';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AutoSendReportsCard } from './settings/AutoSendReportsCard';

interface ClinicSettings {
  default_min_stock_level: number;
  wallet_enabled: boolean;
  wallet_min_balance: number;
  quick_topup_amounts: number[];
  default_branch_id: string | null;
  default_doctor_id: string | null;
}

interface ClinicConfigTabProps {
  clinicId: string;
  section?: 'defaults' | 'inventory' | 'reports' | 'wallet';
}

export function ClinicConfigTab({ clinicId, section }: ClinicConfigTabProps) {
  const queryClient = useQueryClient();
  const { clinic, refetch } = useClinic();
  const [isSaving, setIsSaving] = useState(false);
  const [settings, setSettings] = useState<ClinicSettings>({
    default_min_stock_level: CLINIC_DEFAULTS.default_min_stock_level,
    wallet_enabled: CLINIC_DEFAULTS.wallet_enabled,
    wallet_min_balance: CLINIC_DEFAULTS.wallet_min_balance,
    quick_topup_amounts: CLINIC_DEFAULTS.quick_topup_amounts,
    default_branch_id: null,
    default_doctor_id: null,
  });
  const [branches, setBranches] = useState<{ id: string; branch_name: string }[]>([]);
  const [doctors, setDoctors] = useState<{ user_id: string; full_name: string }[]>([]);
  const [newTopupAmount, setNewTopupAmount] = useState('');

  // Load settings from clinic data
  useEffect(() => {
    if (clinic?.settings) {
      const clinicSettings = clinic.settings as Record<string, any>;
      setSettings({
        default_min_stock_level: clinicSettings.default_min_stock_level ?? CLINIC_DEFAULTS.default_min_stock_level,
        wallet_enabled: clinicSettings.wallet_enabled ?? CLINIC_DEFAULTS.wallet_enabled,
        wallet_min_balance: clinicSettings.wallet_min_balance ?? CLINIC_DEFAULTS.wallet_min_balance,
        quick_topup_amounts: clinicSettings.quick_topup_amounts ?? CLINIC_DEFAULTS.quick_topup_amounts,
        default_branch_id: clinicSettings.default_branch_id ?? null,
        default_doctor_id: clinicSettings.default_doctor_id ?? null,
      });
    }
  }, [clinic]);

  // Fetch branches for default branch selector
  useEffect(() => {
    if (!clinicId) return;
    const fetchBranches = async () => {
      const { data } = await supabase
        .from('clinic_branches')
        .select('id, branch_name')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('branch_name');
      setBranches(data || []);
    };
    fetchBranches();
  }, [clinicId]);

  // Fetch doctors for default doctor selector
  useEffect(() => {
    if (!clinicId) return;
    const fetchDoctors = async () => {
      const { data: dps } = await (supabase as any)
        .from('doctor_profiles')
        .select('user_id')
        .eq('clinic_id', clinicId);
      const userIds = (dps || []).map((d: any) => d.user_id);
      if (userIds.length === 0) {
        setDoctors([]);
        return;
      }
      const { data: profs } = await (supabase as any)
        .from('profiles')
        .select('id, full_name')
        .in('id', userIds);
      const list = (profs || [])
        .map((p: any) => ({ user_id: p.id, full_name: p.full_name || 'Unnamed Doctor' }))
        .sort((a: any, b: any) => a.full_name.localeCompare(b.full_name));
      setDoctors(list);
    };
    fetchDoctors();
  }, [clinicId]);

  const handleSave = async () => {
    if (!clinicId) return;
    
    setIsSaving(true);
    try {
      // Fetch latest settings from DB to prevent stale overwrites of auto_send_reports or watermark
      const { data: currentClinic, error: fetchError } = await supabase
        .from('clinics')
        .select('settings')
        .eq('id', clinicId)
        .single();
      if (fetchError) throw fetchError;

      const existingSettings = (currentClinic?.settings as Record<string, any>) || {};
      const updatedSettings = {
        ...existingSettings,
      };

      // Only merge settings belonging to the active section
      if (!section || section === 'defaults') {
        updatedSettings.default_branch_id = settings.default_branch_id;
        updatedSettings.default_doctor_id = settings.default_doctor_id;
      }
      if (!section || section === 'inventory') {
        updatedSettings.default_min_stock_level = settings.default_min_stock_level;
      }
      if (!section || section === 'wallet') {
        updatedSettings.wallet_enabled = settings.wallet_enabled;
        updatedSettings.wallet_min_balance = settings.wallet_min_balance;
        updatedSettings.quick_topup_amounts = settings.quick_topup_amounts;
      }

      const { error } = await supabase
        .from('clinics')
        .update({
          settings: updatedSettings,
          updated_at: new Date().toISOString(),
        })
        .eq('id', clinicId);

      if (error) throw error;

      toast.success('Clinic configuration saved!');
      await invalidateClinicState(queryClient, clinicId);
      refetch();
    } catch (error: any) {
      console.error('Error saving settings:', error);
      toast.error(error.message || 'Failed to save configuration');
    } finally {
      setIsSaving(false);
    }
  };

  const updateSetting = <K extends keyof ClinicSettings>(key: K, value: ClinicSettings[K]) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  return (
    <div className="space-y-6">
      {(!section || section === 'defaults') && (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Default Branch */}
        <Card className="border-stone-200 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-slate-700" />
              <div>
                <CardTitle>Default Branch</CardTitle>
                <CardDescription>Auto-selected branch for invoices and records when no branch is chosen</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <Label htmlFor="default_branch">Default Branch</Label>
              <Select
                value={settings.default_branch_id || 'none'}
                onValueChange={(v) => updateSetting('default_branch_id', v === 'none' ? null : v)}
              >
                <SelectTrigger id="default_branch" className="h-9">
                  <SelectValue placeholder="Select default branch" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {branches.map(b => (
                    <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Used as fallback when creating invoices without a specific branch selected
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Default Doctor */}
        <Card className="border-stone-200 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <CardHeader>
            <div className="flex items-center gap-2">
              <UserCog className="h-5 w-5 text-slate-700" />
              <div>
                <CardTitle>Default Doctor</CardTitle>
                <CardDescription>Auto-assigned doctor for walk-in scans and visits when no doctor is selected</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <Label htmlFor="default_doctor">Default Doctor</Label>
              <Select
                value={settings.default_doctor_id || 'none'}
                onValueChange={(v) => updateSetting('default_doctor_id', v === 'none' ? null : v)}
              >
                <SelectTrigger id="default_doctor" className="h-9">
                  <SelectValue placeholder="Select default doctor" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {doctors.map(d => (
                    <SelectItem key={d.user_id} value={d.user_id}>{d.full_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Used as fallback for walk-in scans (e.g. dermatoscope, kiosk) when a doctor isn't explicitly chosen
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
      )}

      {(!section || section === 'inventory') && <>
      {/* Inventory Defaults */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Package className="h-5 w-5 text-primary" />
            <div>
              <CardTitle>Inventory Defaults</CardTitle>
              <CardDescription>Default settings for inventory management</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="min_stock">Default Minimum Stock Level</Label>
            <Input
              id="min_stock"
              type="number"
              min={0}
              value={settings.default_min_stock_level}
              onChange={(e) => updateSetting('default_min_stock_level', Number(e.target.value))}
            />
          </div>
        </CardContent>
      </Card>

      </>}

      {(!section || section === 'reports') && (
        <div className="space-y-6">
          <AutoSendReportsCard clinicId={clinicId} />
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Send className="h-5 w-5 text-primary" />
                <div>
                  <CardTitle>Delivery History & Logs</CardTitle>
                  <CardDescription>Recent report dispatches, delivery statuses, and retry controls</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <ReportDeliveryLog clinicId={clinicId} />
            </CardContent>
          </Card>
        </div>
      )}

      {(!section || section === 'wallet') && <>
      {/* Wallet Settings */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-primary" />
            <div>
              <CardTitle>Wallet Settings</CardTitle>
              <CardDescription>Patient wallet configuration</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Enable Patient Wallet</Label>
              <p className="text-sm text-muted-foreground">
                Allow patients to maintain a prepaid wallet balance
              </p>
            </div>
            <Switch
              checked={settings.wallet_enabled}
              onCheckedChange={(checked) => updateSetting('wallet_enabled', checked)}
            />
          </div>
          {settings.wallet_enabled && (
            <>
              <div className="space-y-2">
                <Label htmlFor="wallet_min">Minimum Wallet Balance (₹)</Label>
                <Input
                  id="wallet_min"
                  type="number"
                  min={0}
                  value={settings.wallet_min_balance}
                  onChange={(e) => updateSetting('wallet_min_balance', Number(e.target.value))}
                />
                <p className="text-xs text-muted-foreground">
                  Patients will be alerted when balance falls below this amount
                </p>
              </div>
              <div className="space-y-2">
                <Label>Quick Top-up Amounts (₹)</Label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {settings.quick_topup_amounts.map((amount) => (
                    <Badge key={amount} variant="secondary" className="flex items-center gap-1 text-sm px-3 py-1">
                      ₹{amount.toLocaleString('en-IN')}
                      <button
                        type="button"
                        onClick={() => updateSetting('quick_topup_amounts', settings.quick_topup_amounts.filter(a => a !== amount))}
                        className="ml-1 hover:text-destructive"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    min={1}
                    placeholder="e.g. 5000"
                    value={newTopupAmount}
                    onChange={(e) => setNewTopupAmount(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const val = Number(newTopupAmount);
                        if (val > 0 && !settings.quick_topup_amounts.includes(val)) {
                          updateSetting('quick_topup_amounts', [...settings.quick_topup_amounts, val].sort((a, b) => a - b));
                          setNewTopupAmount('');
                        }
                      }
                    }}
                    className="max-w-[150px]"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const val = Number(newTopupAmount);
                      if (val > 0 && !settings.quick_topup_amounts.includes(val)) {
                        updateSetting('quick_topup_amounts', [...settings.quick_topup_amounts, val].sort((a, b) => a - b));
                        setNewTopupAmount('');
                      }
                    }}
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Add
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Preset amounts shown to patients for quick wallet top-up
                </p>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      </>}

      {/* Save Button (hidden for reports section, which auto-saves via dedicated RPC) */}
      {section !== 'reports' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#FEFEFD] px-5 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <p className="text-xs text-stone-600">Save clinic operational defaults across branches and counters.</p>
          <Button onClick={handleSave} disabled={isSaving} className="bg-slate-900 hover:bg-slate-800 text-white">
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                Save Changes
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}

// ========== Report Delivery Log with Retry ==========
export function ReportDeliveryLog({ clinicId }: { clinicId: string }) {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [retrying, setRetrying] = useState<string | null>(null);
  const [showLogs, setShowLogs] = useState(false);

  const fetchLogs = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('report_delivery_log' as any)
      .select('*')
      .eq('clinic_id', clinicId)
      .order('created_at', { ascending: false })
      .limit(20);
    setLogs((data as any[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    if (showLogs) fetchLogs();
  }, [showLogs, clinicId]);

  const handleRetry = async (log: any) => {
    setRetrying(log.id);
    try {
      const { data, error } = await supabase.functions.invoke('auto-send-report', {
        body: {
          analysisId: log.analysis_id,
          analysisType: log.analysis_type,
          patientId: log.patient_id,
          clinicId: log.clinic_id,
          branchId: log.branch_id || null,
        },
      });
      if (error) throw error;
      if (data?.skipped) toast.info(data.reason || 'Report dispatch was skipped');
      else if (data?.success === false || data?.whatsappStatus === 'failed' || data?.emailStatus === 'failed') {
        throw new Error(data?.error || 'Report delivery failed. Check the delivery log for details.');
      } else toast.success('Report resend processed');
      fetchLogs();
    } catch (err: any) {
      toast.error(err.message || 'Retry failed');
    } finally {
      setRetrying(null);
    }
  };

  const statusIcon = (status: string) => {
    if (status === 'sent' || status === 'delivered') return <CheckCircle className="h-4 w-4 text-scoring-excellent" />;
    if (status === 'failed') return <XCircle className="h-4 w-4 text-destructive" />;
    return <Clock className="h-4 w-4 text-muted-foreground" />;
  };

  return (
    <div className="pt-4 border-t">
      <Button variant="outline" size="sm" onClick={() => setShowLogs(!showLogs)}>
        {showLogs ? 'Hide' : 'Show'} Delivery Log
      </Button>

      {showLogs && (
        <div className="mt-3">
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading...
            </div>
          ) : logs.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">No delivery logs found.</p>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Channel</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Error</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log: any) => {
                    const status = log.whatsapp_status || log.status;
                    const errorMessage = log.error_details?.error || log.error_details?.whatsapp || log.error_details?.reason || log.error_message;
                    return (
                    <TableRow key={log.id}>
                      <TableCell className="text-xs">
                        {new Date(log.created_at).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-xs">{log.analysis_type}</Badge>
                      </TableCell>
                      <TableCell className="text-xs capitalize">{log.whatsapp_status ? 'WhatsApp' : log.channel || '-'}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          {statusIcon(status)}
                          <span className="text-xs capitalize">{status}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-destructive max-w-[200px] truncate" title={errorMessage}>
                        {errorMessage || '-'}
                      </TableCell>
                      <TableCell>
                        {status === 'failed' && !['pending', 'queued', 'sent', 'delivered'].includes(log.email_status) && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => handleRetry(log)}
                            aria-label="Retry report delivery"
                            title="Retry report delivery"
                            disabled={retrying === log.id}
                          >
                            {retrying === log.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <RefreshCw className="h-3 w-3" />
                            )}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ); })}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
