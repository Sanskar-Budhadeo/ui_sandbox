import { useAuth } from '@/contexts/AuthContext';
import { invokeWhatsApp } from '@/lib/invokeWhatsApp';
import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useClinic } from "@/hooks/useClinic";
import { useQueryClient } from "@tanstack/react-query";
import { whatsappPhone } from '@/lib/whatsappPhone';
import { invalidateClinicState } from '@/lib/clinicStateInvalidation';
import { 
  MessageCircle, Loader2, CheckCircle, XCircle, AlertCircle, 
  ExternalLink, Eye, EyeOff, QrCode, Phone, ShieldCheck, RefreshCw, KeyRound,
  Users, Stethoscope, UserCheck
} from "lucide-react";

interface WhatsAppConfig {
  id: string;
  clinic_id: string;
  instance_id: string | null;
  api_token: string | null;
  api_url: string | null;
  connected_phone: string | null;
  is_active: boolean;
  connection_status: string;
  last_verified_at: string | null;
  use_platform_default: boolean;
  partner_managed: boolean;
  calls_enabled: boolean;
  partner_tariff: string;
}

interface PendingRequest {
  id: string;
  plan_type: string;
  voice_calls_requested: boolean;
  status: string;
  created_at: string;
}

export const WhatsAppSettingsCard = () => {
  const queryClient = useQueryClient();
  const { clinic, isClinicOwner, isClinicAdmin } = useClinic();
  const { toast } = useToast();
  const { session, loading: authLoading } = useAuth();

  const [config, setConfig] = useState<WhatsAppConfig | null>(null);
  const [pendingRequest, setPendingRequest] = useState<PendingRequest | null>(null);
  const [instanceId, setInstanceId] = useState('');
  const [apiToken, setApiToken] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [usePlatformDefault, setUsePlatformDefault] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);
  const [callsEnabledState, setCallsEnabledState] = useState(true);

  // In-app pairing state
  const [qrBase64, setQrBase64] = useState<string | null>(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [pairingPhone, setPairingPhone] = useState('');
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [pairingLoading, setPairingLoading] = useState(false);
  const qrIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Plan selection for requesting instance
  const [selectedPlan, setSelectedPlan] = useState<'standard' | 'calls_ultra'>('calls_ultra');
  const [requesting, setRequesting] = useState(false);
  const [repairing, setRepairing] = useState(false);

  const canManage = isClinicOwner || isClinicAdmin;

  // Team Role Access configuration for WhatsApp Live Chats
  const [roleAccess, setRoleAccess] = useState<{ doctors: boolean; reception: boolean; staff: boolean }>(() => {
    try {
      if (typeof window !== 'undefined' && clinic?.id) {
        const saved = localStorage.getItem(`medikno_wa_roles_${clinic.id}`);
        if (saved) return JSON.parse(saved);
      }
    } catch {
      /* ignore storage parse failure */
    }
    return { doctors: true, reception: true, staff: true };
  });

  const toggleRoleAccess = (key: 'doctors' | 'reception' | 'staff', val: boolean) => {
    const updated = { ...roleAccess, [key]: val };
    setRoleAccess(updated);
    if (typeof window !== 'undefined' && clinic?.id) {
      localStorage.setItem(`medikno_wa_roles_${clinic.id}`, JSON.stringify(updated));
    }
    toast({
      title: 'WhatsApp Live Chat Permissions Updated',
      description: `${key === 'doctors' ? 'Doctor' : key === 'reception' ? 'Reception & Front Desk' : 'Clinical Staff'} role access ${val ? 'enabled' : 'restricted'}.`
    });
  };

  useEffect(() => {
    if (clinic?.id && !authLoading && session?.access_token) {
      fetchConfig();
      fetchPendingRequest();
    } else {
      setConfig(null);
      setInstanceId('');
      setApiToken('');
      setLoading(false);
    }
  }, [clinic?.id, authLoading, session?.access_token]);

  const fetchPendingRequest = async () => {
    if (!clinic?.id) return;
    try {
      const { data } = await supabase
        .from('clinic_whatsapp_requests')
        .select('*')
        .eq('clinic_id', clinic.id)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      setPendingRequest(data as PendingRequest | null);
    } catch {
      /* ignore pending request query error */
    }
  };

  const fetchConfig = async () => {
    if (!clinic?.id) {
      setConfig(null);
      setInstanceId('');
      setApiToken('');
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('whatsapp_configurations')
        .select('*')
        .eq('clinic_id', clinic.id)
        .maybeSingle();

      if (error) throw error;

      if (data && data.instance_id) {
        setConfig(data as WhatsAppConfig);
        setInstanceId(data.instance_id || '');
        setApiToken(data.api_token || '');
        setIsActive(data.is_active ?? true);
        setUsePlatformDefault((data as any).use_platform_default ?? false);
        setCallsEnabledState(Boolean(data.calls_enabled));

        // If instance exists but not authorized, fetch QR code
        if (data.connection_status !== 'connected') {
          fetchQrCode();
        } else if (data.connection_status === 'connected') {
          // Verify connection in background so stale "connected" state updates if phone was disconnected
          // Verify only on explicit check or pairing; avoid recursive refresh requests.
        }
      } else {
        setConfig(null);
        setInstanceId('');
        setApiToken('');
        setQrBase64(null);
      }
    } catch (err: any) {
      console.error('Error fetching WhatsApp config:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchQrCode = async () => {
    if (!clinic?.id) return;
    setQrLoading(true);
    try {
      const { data, error } = await invokeWhatsApp('green-api-partner-manager', {
        body: { action: 'get_qr', clinic_id: clinic.id }
      });
      if (error) throw error;

      if (data?.type === 'qrCode' && data.message) {
        const b64 = data.message.startsWith('data:') ? data.message : `data:image/png;base64,${data.message}`;
        setQrBase64(b64);
      } else if (data?.type === 'alreadyLogged') {
        setQrBase64(null);
        await handleTestConnection(false);
      }
    } catch (err: any) {
      console.warn('QR fetch notice:', err.message);
    } finally {
      setQrLoading(false);
    }
  };

  // Auto-refresh QR code every 20 seconds while unauthorized
  useEffect(() => {
    if (!authLoading && session?.access_token && config?.instance_id && config.connection_status !== 'connected') {
      qrIntervalRef.current = setInterval(() => {
        fetchQrCode();
      }, 20000);
    }
    return () => {
      if (qrIntervalRef.current) {
        clearInterval(qrIntervalRef.current);
        qrIntervalRef.current = null;
      }
    };
  }, [config?.instance_id, config?.connection_status, authLoading, session?.access_token]);

  const getErrorMessage = async (err: any): Promise<string> => {
    if (!err) return "Unknown error";
    if (err.context) {
      try {
        const cloned = typeof err.context.clone === 'function' ? err.context.clone() : err.context;
        const body = await cloned.json();
        if (body?.error) return body.error;
        if (body?.message) return body.message;
      } catch {
        try {
          const text = await err.context.text();
          if (text) {
            try {
              const j = JSON.parse(text);
              if (j?.error) return j.error;
              if (j?.message) return j.message;
            } catch {
              if (text.length < 200) return text;
            }
          }
        } catch {
          /* ignore response body read failure */
        }
      }
    }
    return err.message || "Please sign in again and retry.";
  };

  const handleRequestInstance = async () => {
    if (!clinic?.id || !canManage) return;
    setRequesting(true);
    try {
      const { data, error } = await invokeWhatsApp('green-api-partner-manager', {
        body: {
          action: 'request_instance',
          clinic_id: clinic.id,
          plan_type: selectedPlan,
          voice_calls_requested: selectedPlan === 'calls_ultra',
        }
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({
        title: "Request submitted!",
        description: "Your WhatsApp partner integration request is pending Super Admin approval.",
      });
      await fetchPendingRequest();
    } catch (err: any) {
      const desc = await getErrorMessage(err);
      toast({ title: "Request failed", description: desc, variant: "destructive" });
    } finally {
      setRequesting(false);
    }
  };

  const handleGetPairingCode = async () => {
    if (!clinic?.id || !pairingPhone.trim()) {
      toast({ title: "Phone number required", description: "Enter your WhatsApp phone number with country code.", variant: "destructive" });
      return;
    }
    setPairingLoading(true);
    setPairingCode(null);
    try {
      const { data, error } = await invokeWhatsApp('green-api-partner-manager', {
        body: {
          action: 'get_pairing_code',
          clinic_id: clinic.id,
          phone_number: pairingPhone.trim(),
        }
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      if (data?.code) {
        setPairingCode(data.code);
        toast({ title: "Pairing code generated", description: `Enter code ${data.code} on WhatsApp.` });
      } else {
        toast({ title: "Code generation pending", description: "Please wait a moment and try again." });
      }
    } catch (err: any) {
      const desc = await getErrorMessage(err);
      toast({ title: "Pairing failed", description: desc, variant: "destructive" });
    } finally {
      setPairingLoading(false);
    }
  };

  const repairWebhook = async (showNotification = false, instanceOverride?: string) => {
    if (!clinic?.id) return;
    const targetInstance = (instanceOverride || instanceId.trim() || config?.instance_id || '').trim();
    if (!targetInstance) {
      if (showNotification) {
        toast({ title: "No Instance", description: "Please configure an Instance ID first.", variant: "destructive" });
      }
      return;
    }

    setRepairing(true);
    try {
      const { error } = await invokeWhatsApp('green-api-partner-manager', {
        body: { action: 'repair_webhook', clinic_id: clinic.id, instance_id: targetInstance }
      });
      if (error) throw error;
      if (showNotification) {
        toast({ 
          title: "Webhook Synced!", 
          description: "Green-API webhook URL, security tokens, and incoming triggers have been set up successfully." 
        });
      }
    } catch (err: any) {
      console.warn("Webhook repair notification:", err);
      if (showNotification) {
        const desc = await getErrorMessage(err);
        toast({ 
          title: "Webhook Sync Notice", 
          description: desc || "Failed to configure webhook automatically. Check Green-API settings.", 
          variant: "destructive" 
        });
      }
    } finally {
      setRepairing(false);
    }
  };

  const handleTestConnection = async (showToast = true) => {
    const id = config?.instance_id || instanceId.trim();
    const token = config?.api_token || apiToken.trim();

    if (!id || !token) {
      if (showToast) toast({ title: "Missing credentials", description: "Enter both Instance ID and API Token first.", variant: "destructive" });
      return;
    }

    setTesting(true);
    try {
      const { data, error } = await invokeWhatsApp('verify-whatsapp-connection', {
        body: { instance_id: id, api_token: token }
      });

      if (error) throw error;

      if (data?.connected) {
        if (showToast) toast({ title: "Connected!", description: `WhatsApp connected: ${data.phone || 'Phone detected'}` });

        // Update database with connected phone and device_linked_at
        if (config?.id) {
          await supabase.from('whatsapp_configurations').update({
            connection_status: 'connected',
            partner_instance_state: 'authorized',
            connected_phone: data.phone || null,
            last_verified_at: new Date().toISOString(),
          }).eq('id', config.id);
        }
        await fetchConfig();
        // Automatically sync webhook and bot credits upon successful verification
        repairWebhook(false);
      } else {
        // WhatsApp is disconnected / notAuthorized: update DB and UI immediately so QR code displays
        if (config?.id) {
          await supabase.from('whatsapp_configurations').update({
            connection_status: 'disconnected',
            partner_instance_state: data?.state || 'notAuthorized',
            connected_phone: null,
            last_verified_at: new Date().toISOString(),
            device_linked_at: null,
          }).eq('id', config.id);
        }
        setQrBase64(null);
        await fetchConfig();
        if (showToast) {
          toast({
            title: "WhatsApp Disconnected",
            description: "Instance is not authorized. The QR code is ready below for scanning.",
            variant: "destructive"
          });
        }
      }
    } catch (err: any) {
      const desc = await getErrorMessage(err);
      if (showToast) toast({ title: "Connection failed", description: desc, variant: "destructive" });
    } finally {
      setTesting(false);
    }
  };

  const handleSaveManual = async () => {
    if (!clinic?.id || !canManage) return;

    if (!usePlatformDefault && (!instanceId.trim() || !apiToken.trim())) {
      toast({ title: "Missing fields", description: "Instance ID and API Token are required.", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const cleanInstanceId = instanceId.trim();
      const clusterHost = cleanInstanceId.length >= 4
        ? `https://${cleanInstanceId.slice(0, 4)}.api.greenapi.com`
        : 'https://api.green-api.com';

      const payload = {
        clinic_id: clinic.id,
        instance_id: usePlatformDefault ? null : cleanInstanceId,
        api_token: usePlatformDefault ? null : apiToken.trim(),
        api_url: usePlatformDefault ? null : clusterHost,
        is_active: isActive,
        use_platform_default: usePlatformDefault,
        calls_enabled: callsEnabledState,
        incoming_call_webhook: true,
      };

      if (config) {
        const { error } = await supabase
          .from('whatsapp_configurations')
          .update(payload)
          .eq('id', config.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('whatsapp_configurations')
          .insert(payload);
        if (error) throw error;
      }

      toast({ title: "Saved", description: "Configuration updated. Synchronizing webhook..." });
      await fetchConfig();
      void invalidateClinicState(queryClient, clinic?.id, { includeWhatsApp: true });
      if (!usePlatformDefault && cleanInstanceId) {
        await repairWebhook(true, cleanInstanceId);
      }
    } catch (err: any) {
      const desc = await getErrorMessage(err);
      toast({ title: "Save failed", description: desc, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    if (!config || !canManage) return;
    if (!confirm("Log out WhatsApp and re-scan a new QR code? The bot will be temporarily unavailable while you pair the new phone.")) return;

    setSaving(true);
    try {
      const { data, error } = await invokeWhatsApp('green-api-partner-manager', {
        body: { action: 'logout_instance', clinic_id: clinic?.id }
      });
      if (error) throw error;
      setQrBase64(null);
      toast({ title: "WhatsApp Logged Out", description: "You can now scan a fresh QR code or pair a new phone number." });
      await fetchConfig();
      void invalidateClinicState(queryClient, clinic?.id, { includeWhatsApp: true });
    } catch (err: any) {
      const desc = await getErrorMessage(err);
      toast({ title: "Logout failed", description: desc, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleUnlink = async () => {
    if (!config || !canManage) return;
    if (!confirm("Unlink this WhatsApp instance from your clinic? This will remove the configuration locally without deleting the partner instance.")) return;

    setSaving(true);
    try {
      const { data, error } = await invokeWhatsApp('green-api-partner-manager', {
        body: { action: 'unlink_instance', clinic_id: clinic?.id }
      });
      if (error) throw error;
      setConfig(null);
      setInstanceId('');
      setApiToken('');
      setQrBase64(null);
      toast({ title: "Unlinked", description: "WhatsApp configuration has been removed from your clinic." });
      await fetchConfig();
      void invalidateClinicState(queryClient, clinic?.id, { includeWhatsApp: true });
    } catch (err: any) {
      const desc = await getErrorMessage(err);
      toast({ title: "Unlink failed", description: desc, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnect = async () => {
    if (!config || !canManage) return;
    if (!confirm("Are you sure you want to disconnect? If this instance is managed by Medikno, daily partner billing will be stopped and WhatsApp will be unlinked.")) return;

    setSaving(true);
    try {
      if (config.instance_id) {
        // Safe partner / manual de-provisioning through partner manager
        const { error } = await invokeWhatsApp('green-api-partner-manager', {
          body: { action: 'delete_instance', clinic_id: clinic?.id, instance_id: config.instance_id }
        });
        if (error) {
          // Fallback: if remote instance was already deleted or out of sync, wipe stale local config
          await invokeWhatsApp('green-api-partner-manager', {
            body: { action: 'clear_stale_instance', clinic_id: clinic?.id, instance_id: config.instance_id }
          });
        }
      } else {
        const { error } = await supabase.from('whatsapp_configurations').delete().eq('id', config.id);
        if (error) throw error;
      }

      setConfig(null);
      setInstanceId('');
      setApiToken('');
      setQrBase64(null);
      toast({ title: "Disconnected", description: "WhatsApp instance has been safely removed." });
      await fetchConfig();
      void invalidateClinicState(queryClient, clinic?.id, { includeWhatsApp: true });
    } catch (err: any) {
      const desc = await getErrorMessage(err);
      toast({ title: "Disconnect failed", description: desc, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const getStatusBadge = () => {
    if (!config || !config.instance_id) {
      if (pendingRequest) {
        return <Badge variant="outline" className="text-amber-600 border-amber-300">Approval Pending</Badge>;
      }
      return <Badge variant="outline" className="text-muted-foreground">Not provisioned</Badge>;
    }

    if (config.connection_status === 'connected') {
      return (
        <Badge className="bg-emerald-600 text-white flex items-center gap-1">
          <CheckCircle className="h-3 w-3" /> Connected
        </Badge>
      );
    }

    return (
      <Badge variant="outline" className="text-amber-600 border-amber-300 flex items-center gap-1">
        <AlertCircle className="h-3 w-3" /> Action Required: Scan QR
      </Badge>
    );
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-emerald-600" />
              <CardTitle>WhatsApp Integration & Voice Softphone</CardTitle>
            </div>
            {getStatusBadge()}
          </div>
          <CardDescription>
            Connect your clinic WhatsApp number to power automated appointment reminders, prescriptions, invoices, AI chatbot triage, and incoming/outgoing browser voice calls.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* STATE 1: Connected Phone Display */}
          {config?.connection_status === 'connected' && (
            <div className="p-4 rounded-xl border bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/40 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-emerald-100 dark:bg-emerald-900/60 flex items-center justify-center text-emerald-600">
                    <CheckCircle className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-foreground">
                      {whatsappPhone(config.connected_phone) || 'Connected WhatsApp Phone'}
                    </p>
                    <p className="text-xs text-muted-foreground font-mono">
                      Instance ID: {config.instance_id}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      if (!config?.id) return;
                      const next = !config.calls_enabled;
                      const { error } = await supabase.from('whatsapp_configurations').update({ calls_enabled: next }).eq('id', config.id);
                      if (!error) {
                        toast({ title: next ? "Calls enabled" : "Calls disabled", description: `Voice calling is now ${next ? "active" : "disabled"}.` });
                        await fetchConfig();
                      }
                    }}
                    title="Click to toggle Voice Softphone"
                    className="cursor-pointer transition-opacity hover:opacity-80"
                  >
                    {config.calls_enabled ? (
                      <Badge className="bg-emerald-600 text-white text-xs flex items-center gap-1" title="Click to disable WhatsApp VoIP calling">
                        <Phone className="h-3 w-3" /> Voice Softphone Active (Beta)
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-xs text-muted-foreground hover:bg-muted" title="Click to enable WhatsApp VoIP calling">
                        Voice Softphone Disabled
                      </Badge>
                    )}
                  </button>
                  <Button variant="outline" size="sm" onClick={() => setShowManualForm(!showManualForm)}>
                    {showManualForm ? 'Close settings' : 'Edit settings'}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => repairWebhook(true)} disabled={repairing}>
                    {repairing ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <ShieldCheck className="h-3 w-3 mr-1 text-emerald-600" />}
                    Sync Webhook
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => handleTestConnection(true)} disabled={testing}>
                    {testing ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <RefreshCw className="h-3 w-3 mr-1" />}
                    Check State
                  </Button>
                </div>
              </div>

              {config.last_verified_at && (
                <p className="text-xs text-muted-foreground">
                  Last verified: {new Date(config.last_verified_at).toLocaleString()}
                </p>
              )}
            </div>
          )}

          {/* STATE 2: Provisioned but Unauthorized (In-App Pairing Modal) */}
          {config?.instance_id && config.connection_status !== 'connected' && (
            <Card className="border-amber-200 bg-amber-50/30 dark:bg-amber-950/20 dark:border-amber-900/40">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2 text-amber-800 dark:text-amber-300">
                  <QrCode className="h-5 w-5 text-amber-600" />
                  Pair Your WhatsApp Business Account
                </CardTitle>
                <CardDescription>
                  Scan the QR code below using WhatsApp on your phone, or enter your number to receive an 8-character pairing code.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 pt-2">
                <Tabs defaultValue="qr">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="qr" className="flex items-center gap-1.5">
                      <QrCode className="h-3.5 w-3.5" />
                      Scan QR Code
                    </TabsTrigger>
                    <TabsTrigger value="otp" className="flex items-center gap-1.5">
                      <KeyRound className="h-3.5 w-3.5" />
                      Link with Phone Number
                    </TabsTrigger>
                  </TabsList>

                  {/* TAB A: Live In-App QR Code */}
                  <TabsContent value="qr" className="pt-4 text-center space-y-3">
                    <div className="inline-block p-3 bg-white rounded-xl shadow-md border mx-auto">
                      {qrLoading && !qrBase64 ? (
                        <div className="h-48 w-48 flex items-center justify-center">
                          <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
                        </div>
                      ) : qrBase64 ? (
                        <img src={qrBase64} alt="WhatsApp QR Code" className="h-48 w-48 object-contain" />
                      ) : (
                        <div className="h-48 w-48 flex flex-col items-center justify-center text-muted-foreground p-2 text-xs">
                          <AlertCircle className="h-6 w-6 text-amber-600 mb-2" />
                          QR code expired or initializing. Click refresh below.
                        </div>
                      )}
                    </div>

                    <div className="text-xs text-muted-foreground space-y-1">
                      <p>Open WhatsApp on phone &rarr; Settings &rarr; Linked Devices &rarr; Link a Device.</p>
                      <p className="italic">Auto-refreshes every 20 seconds.</p>
                    </div>

                    <div className="flex justify-center gap-2 pt-1">
                      <Button size="sm" variant="outline" onClick={fetchQrCode} disabled={qrLoading}>
                        {qrLoading ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <RefreshCw className="h-3 w-3 mr-1" />}
                        Refresh QR
                      </Button>
                      <Button size="sm" onClick={() => handleTestConnection(true)} disabled={testing} className="bg-emerald-600 text-white">
                        {testing ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <CheckCircle className="h-3 w-3 mr-1" />}
                        Verify Link
                      </Button>
                    </div>
                  </TabsContent>

                  {/* TAB B: Phone Number Pairing Code (OTP) */}
                  <TabsContent value="otp" className="pt-4 space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="pairing-phone">Phone Number (with Country Code)</Label>
                      <div className="flex gap-2">
                        <Input
                          id="pairing-phone"
                          value={pairingPhone}
                          onChange={(e) => setPairingPhone(e.target.value)}
                          placeholder="e.g. 919876543210"
                        />
                        <Button onClick={handleGetPairingCode} disabled={pairingLoading} className="bg-emerald-600 text-white whitespace-nowrap">
                          {pairingLoading ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <KeyRound className="h-4 w-4 mr-1" />}
                          Get Pairing Code
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Enter the phone number linked to your WhatsApp Business app.
                      </p>
                    </div>

                    {pairingCode && (
                      <div className="p-4 rounded-xl bg-background border text-center space-y-2">
                        <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Your WhatsApp Pairing Code</p>
                        <p className="text-3xl font-mono font-extrabold tracking-widest text-emerald-600">
                          {pairingCode}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          On your phone, tap <strong>Link with phone number instead</strong> and enter this 8-character code. Valid for ~2.5 minutes.
                        </p>
                        <Button size="sm" variant="outline" onClick={() => handleTestConnection(true)} disabled={testing} className="mt-2">
                          {testing ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <CheckCircle className="h-3 w-3 mr-1" />}
                          Check Authorization
                        </Button>
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          )}

          {/* STATE 3: Not Provisioned (Request Integration) */}
          {(!config || !config.instance_id) && !pendingRequest && (
            <div className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <Card 
                  onClick={() => setSelectedPlan('calls_ultra')}
                  className={`cursor-pointer transition-all border-2 p-4 rounded-xl ${selectedPlan === 'calls_ultra' ? 'border-emerald-600 bg-emerald-50/20 shadow-sm' : 'border-border'}`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <Badge className="bg-emerald-600 text-white flex items-center gap-1 text-xs">
                      <Phone className="h-3 w-3" /> Recommended
                    </Badge>
                    <span className="text-xs font-semibold text-emerald-600">Ultra Tier</span>
                  </div>
                  <h4 className="font-bold text-base">Messaging + WebRTC Voice Calling</h4>
                  <p className="text-xs text-muted-foreground mt-1">
                    Includes WhatsApp AI Chatbot, automated reminders, and allows receptionists to receive/make WhatsApp voice calls directly in the browser.
                  </p>
                </Card>

                <Card 
                  onClick={() => setSelectedPlan('standard')}
                  className={`cursor-pointer transition-all border-2 p-4 rounded-xl ${selectedPlan === 'standard' ? 'border-emerald-600 bg-emerald-50/20 shadow-sm' : 'border-border'}`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <Badge variant="outline" className="text-xs">Standard</Badge>
                    <span className="text-xs font-semibold text-muted-foreground">Messaging</span>
                  </div>
                  <h4 className="font-bold text-base">Text Messaging & Media Only</h4>
                  <p className="text-xs text-muted-foreground mt-1">
                    Send appointment reminders, prescription PDFs, invoices, and receive patient chatbot text inquiries. Voice calling disabled.
                  </p>
                </Card>
              </div>

              {canManage && (
                <div className="flex items-center justify-between pt-2">
                  <Button
                    onClick={handleRequestInstance}
                    disabled={requesting}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-md"
                  >
                    {requesting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <ShieldCheck className="h-4 w-4 mr-2" />}
                    Request WhatsApp Integration
                  </Button>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowManualForm(!showManualForm)}
                    className="text-xs text-muted-foreground"
                  >
                    {showManualForm ? 'Hide manual configuration' : 'Existing standalone Green API account?'}
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* STATE 4: Pending Request Banner */}
          {pendingRequest && (!config || !config.instance_id) && (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 flex items-center gap-3">
              <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                  Integration Request Submitted ({pendingRequest.plan_type.replace('_', ' ')})
                </p>
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  Your request was sent on {new Date(pendingRequest.created_at).toLocaleDateString()}. Super Admin will provision your instance shortly.
                </p>
              </div>
            </div>
          )}

          {/* Manual Credentials Override Form (For Existing Standalone Accounts) */}
          {showManualForm && (
            <div className="space-y-4 pt-4 border-t">
              <div className="space-y-1">
                <h4 className="text-sm font-bold">Manual Green API Credentials</h4>
                <p className="text-xs text-muted-foreground">Override with your own pre-existing instance.</p>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-[#FCFCFB] px-3.5 py-2.5">
                  <Label htmlFor="wa-active" className="cursor-pointer">Enable WhatsApp messaging</Label>
                  <Switch id="wa-active" checked={isActive} onCheckedChange={setIsActive} className="shrink-0" />
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-[#FCFCFB] px-3.5 py-2.5">
                  <Label htmlFor="wa-platform" className="cursor-pointer">Use Medikno platform WhatsApp</Label>
                  <Switch id="wa-platform" checked={usePlatformDefault} onCheckedChange={setUsePlatformDefault} className="shrink-0" />
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-[#FCFCFB] px-3.5 py-2.5">
                  <Label htmlFor="wa-calls" className="cursor-pointer">Enable WhatsApp VoIP calling</Label>
                  <Switch id="wa-calls" checked={callsEnabledState} onCheckedChange={setCallsEnabledState} className="shrink-0" />
                </div>
                {!usePlatformDefault && (<>
                <div className="space-y-1">
                  <Label htmlFor="inst-id">Instance ID</Label>
                  <Input id="inst-id" value={instanceId} onChange={(e) => setInstanceId(e.target.value)} placeholder="e.g. 710712345" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="api-tok">API Token</Label>
                  <div className="relative">
                    <Input
                      id="api-tok"
                      type={showToken ? 'text' : 'password'}
                      value={apiToken}
                      onChange={(e) => setApiToken(e.target.value)}
                      placeholder="Green API instance token"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowToken(!showToken)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    >
                      {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                </>)}
              </div>

              <div className="flex justify-end gap-2 border-t border-stone-200 pt-3">
                <Button size="sm" onClick={handleSaveManual} disabled={saving} className="bg-slate-900 hover:bg-slate-800 text-white">
                  {saving ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}
                  Save WhatsApp settings
                </Button>
              </div>
            </div>
          )}

          {/* Team Role Access Permissions */}
          <div className="space-y-4 pt-4 border-t">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold flex items-center gap-2 text-foreground">
                  <Users className="h-4 w-4 text-[#00a884]" />
                  Team Role Permissions for WhatsApp Live Chats
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Allow specific clinic roles apart from admins to access and reply in WhatsApp Live Chats.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {/* Doctors */}
              <div className="p-3.5 rounded-xl border bg-card/60 dark:bg-[#111b21] flex flex-col justify-between gap-3 shadow-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Stethoscope className="h-4 w-4 text-emerald-600" />
                    <span className="text-xs font-semibold">Doctors</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Direct patient communication, consultation notes & VoIP calling.
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t">
                  <span className="text-[11px] font-medium text-muted-foreground">{roleAccess.doctors ? 'Enabled' : 'Restricted'}</span>
                  <Switch
                    checked={roleAccess.doctors}
                    onCheckedChange={(val) => toggleRoleAccess('doctors', val)}
                    disabled={!canManage}
                  />
                </div>
              </div>

              {/* Receptionists */}
              <div className="p-3.5 rounded-xl border bg-card/60 dark:bg-[#111b21] flex flex-col justify-between gap-3 shadow-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-sky-600" />
                    <span className="text-xs font-semibold">Front Desk & Reception</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Appointment inquiries, slot booking, directions & patient support.
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t">
                  <span className="text-[11px] font-medium text-muted-foreground">{roleAccess.reception ? 'Enabled' : 'Restricted'}</span>
                  <Switch
                    checked={roleAccess.reception}
                    onCheckedChange={(val) => toggleRoleAccess('reception', val)}
                    disabled={!canManage}
                  />
                </div>
              </div>

              {/* General Staff */}
              <div className="p-3.5 rounded-xl border bg-card/60 dark:bg-[#111b21] flex flex-col justify-between gap-3 shadow-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-purple-600" />
                    <span className="text-xs font-semibold">Clinical Staff & Nurses</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Pre/post procedure guidance, medication & lab updates.
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t">
                  <span className="text-[11px] font-medium text-muted-foreground">{roleAccess.staff ? 'Enabled' : 'Restricted'}</span>
                  <Switch
                    checked={roleAccess.staff}
                    onCheckedChange={(val) => toggleRoleAccess('staff', val)}
                    disabled={!canManage}
                  />
                </div>
              </div>
            </div>
          </div>

          <Separator />

          {/* Instance Management Actions */}
          {config?.instance_id && canManage && (
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pt-2">
              <span className="text-xs text-muted-foreground">
                Manage linked phone or instance connection.
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setShowManualForm(!showManualForm)}>
                  {showManualForm ? 'Hide credentials' : 'Edit credentials'}
                </Button>
                <Button variant="outline" size="sm" onClick={handleLogout} disabled={saving}>
                  Change Phone / Re-scan QR
                </Button>
                <Button variant="outline" size="sm" onClick={handleUnlink} disabled={saving}>
                  Unlink
                </Button>
                <Button variant="destructive" size="sm" onClick={handleDisconnect} disabled={saving}>
                  De-provision
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
