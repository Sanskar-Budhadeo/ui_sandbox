import React, { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useClinic } from '@/hooks/useClinic';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { useStaffAuth } from '@/staff/hooks/useStaffAuth';
import { doctorClinicId } from '@/lib/doctorClinic';
import { supabase } from '@/integrations/supabase/client';
import { ClinicBotInbox } from '@/components/marketing/ClinicBotInbox';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, MessageCircle, Phone, ArrowLeft, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { LiveWhatsAppInquiries } from '@/components/whatsapp/LiveWhatsAppInquiries';
import TeamChatPage from '@/components/team/TeamChatPage';
import { useWhatsAppVoip } from '@/contexts/WhatsAppVoipContext';
import { isDevEnvironment } from '@/lib/env/supabaseEnvironment';

export default function WhatsAppCommunicationHubPage() {
  const { session, user, loading: authLoading } = useAuth();
  const { clinic: bootstrapClinic, loading: clinicLoading } = useClinic();
  const { clinicId: adminClinicId } = useClinicAdminAuth();
  const { staffProfile, loading: staffLoading } = useStaffAuth();
  const { callsEnabled } = useWhatsAppVoip();

  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState<'whatsapp' | 'inquiries' | 'team'>('whatsapp');
  const [clinicId, setClinicId] = useState<string | null>(null);
  const [clinicName, setClinicName] = useState<string>('');
  const [resolving, setResolving] = useState(true);

  useEffect(() => {
    async function resolveClinic() {
      if (authLoading || clinicLoading || staffLoading) return;

      // 1. Direct bootstrap / clinic hook
      if (bootstrapClinic?.id) {
        setClinicId(bootstrapClinic.id);
        setClinicName(bootstrapClinic.clinic_name || 'Clinic');
        setResolving(false);
        return;
      }

      // 2. Clinic Admin Auth hook
      if (adminClinicId) {
        setClinicId(adminClinicId);
        setResolving(false);
        return;
      }

      // 3. Staff Profile
      if (staffProfile?.clinic_id) {
        setClinicId(staffProfile.clinic_id);
        setResolving(false);
        return;
      }

      // 4. Doctor Profile
      if (user?.id) {
        const docClinic = await doctorClinicId(user.id);
        if (docClinic && docClinic !== '00000000-0000-0000-0000-000000000000') {
          setClinicId(docClinic);
          setResolving(false);
          return;
        }

        // 5. Fallback lookup: clinic_admins, branch_staff
        const { data: ca } = await supabase
          .from('clinic_admins')
          .select('clinic_id, clinics(name:clinic_name)')
          .eq('user_id', user.id)
          .maybeSingle();

        if (ca?.clinic_id) {
          setClinicId(ca.clinic_id);
          setClinicName((ca as any).clinics?.name || 'Clinic');
          setResolving(false);
          return;
        }

        const { data: bs } = await supabase
          .from('branch_staff')
          .select('clinic_id, clinics(name:clinic_name)')
          .eq('user_id', user.id)
          .eq('is_active', true)
          .maybeSingle();

        if (bs?.clinic_id) {
          setClinicId(bs.clinic_id);
          setClinicName((bs as any).clinics?.name || 'Clinic');
          setResolving(false);
          return;
        }
      }

      setResolving(false);
    }

    resolveClinic();
  }, [authLoading, clinicLoading, staffLoading, bootstrapClinic, adminClinicId, staffProfile, user?.id]);

  // Fetch clinic name if not set
  useEffect(() => {
    if (clinicId && !clinicName) {
      supabase.from('clinics').select('name:clinic_name').eq('id', clinicId).maybeSingle().then(({ data }) => {
        if (data?.name) setClinicName(data.name);
      });
    }
  }, [clinicId, clinicName]);

  if (authLoading || resolving) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600 mb-2" />
        <p className="text-sm text-muted-foreground">Connecting to WhatsApp Communication Hub...</p>
      </div>
    );
  }

  if (!user || !session) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 p-6 text-center">
        <MessageCircle className="h-12 w-12 text-emerald-600 mb-3" />
        <h2 className="text-lg font-bold">Sign-in Required</h2>
        <p className="text-sm text-muted-foreground max-w-sm mt-1 mb-4">
          Please log into your clinic account to access WhatsApp Live Chats.
        </p>
        <Button onClick={() => window.location.href = '/portal-login'}>
          Go to Login
        </Button>
      </div>
    );
  }

  if (!clinicId) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 p-6 text-center">
        <MessageCircle className="h-12 w-12 text-muted-foreground mb-3" />
        <h2 className="text-lg font-bold">No Clinic Context Found</h2>
        <p className="text-sm text-muted-foreground max-w-sm mt-1 mb-4">
          Your user account is not currently linked to an active clinic.
        </p>
        <Button variant="outline" onClick={() => window.close()}>
          Close Tab
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 dark:bg-slate-950 text-foreground">
      {/* Top Navigation Bar */}
      <header className="h-14 bg-white dark:bg-[#111b21] border-b border-slate-200 dark:border-slate-800 px-4 flex items-center justify-between shadow-sm z-20 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-[#00a884] text-white flex items-center justify-center shadow-sm">
            <MessageCircle className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold tracking-tight">WhatsApp Live Communication Hub</h1>
              <Badge variant="outline" className="text-xs bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
                Live
              </Badge>
              {isDevEnvironment && callsEnabled ? (
                <Badge variant="outline" className="text-xs bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border-teal-500/30">
                  <Phone className="h-3 w-3 mr-1 inline" /> VoIP Calls Ready
                </Badge>
              ) : (
                <Badge variant="outline" className="text-xs bg-slate-100 dark:bg-slate-800 text-muted-foreground border-slate-300 dark:border-slate-700">
                  <Phone className="h-3 w-3 mr-1 inline" /> Calling Soon
                </Badge>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {clinicName || 'Clinic'} · Real-time Green-API Live Messaging
            </p>
          </div>
        </div>

        {/* One-Click Section Switcher */}
        <div className="hidden md:flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
          <Button
            size="sm"
            variant={activeSection === 'whatsapp' ? 'default' : 'ghost'}
            className={`h-7 px-3 text-xs rounded-md ${activeSection === 'whatsapp' ? 'bg-emerald-600 text-white hover:bg-emerald-700' : ''}`}
            onClick={() => setActiveSection('whatsapp')}
          >
            <MessageCircle className="h-3.5 w-3.5 mr-1.5" />
            WhatsApp Chat
          </Button>
          <Button
            size="sm"
            variant={activeSection === 'inquiries' ? 'default' : 'ghost'}
            className={`h-7 px-3 text-xs rounded-md ${activeSection === 'inquiries' ? 'bg-emerald-600 text-white hover:bg-emerald-700' : ''}`}
            onClick={() => setActiveSection('inquiries')}
          >
            WhatsApp Inquiries
          </Button>
          <Button
            size="sm"
            variant={activeSection === 'team' ? 'default' : 'ghost'}
            className={`h-7 px-3 text-xs rounded-md ${activeSection === 'team' ? 'bg-emerald-600 text-white hover:bg-emerald-700' : ''}`}
            onClick={() => setActiveSection('team')}
          >
            <Users className="h-3.5 w-3.5 mr-1.5" />
            Team Chat
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="h-8 text-xs gap-1.5"
            onClick={() => navigate('/doctor')}
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Calendar
          </Button>
        </div>
      </header>

      {/* Mobile Section Switcher */}
      <div className="md:hidden flex items-center gap-1 bg-white border-b border-slate-200 px-3 py-2 overflow-x-auto">
        <Button
          size="sm"
          variant={activeSection === 'whatsapp' ? 'default' : 'outline'}
          className={`h-7 px-2.5 text-xs shrink-0 ${activeSection === 'whatsapp' ? 'bg-emerald-600 text-white' : ''}`}
          onClick={() => setActiveSection('whatsapp')}
        >
          WhatsApp Chat
        </Button>
        <Button
          size="sm"
          variant={activeSection === 'inquiries' ? 'default' : 'outline'}
          className={`h-7 px-2.5 text-xs shrink-0 ${activeSection === 'inquiries' ? 'bg-emerald-600 text-white' : ''}`}
          onClick={() => setActiveSection('inquiries')}
        >
          WhatsApp Inquiries
        </Button>
        <Button
          size="sm"
          variant={activeSection === 'team' ? 'default' : 'outline'}
          className={`h-7 px-2.5 text-xs shrink-0 ${activeSection === 'team' ? 'bg-emerald-600 text-white' : ''}`}
          onClick={() => setActiveSection('team')}
        >
          Team Chat
        </Button>
      </div>

      {/* Main Container */}
      <main className="flex-1 p-3 md:p-5 flex flex-col min-h-0">
        <div className="flex-1 w-full max-w-7xl mx-auto flex flex-col">
          {activeSection === 'whatsapp' && <ClinicBotInbox clinicId={clinicId} />}
          {activeSection === 'inquiries' && (
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <LiveWhatsAppInquiries clinicId={clinicId} />
            </div>
          )}
          {activeSection === 'team' && <TeamChatPage clinicId={clinicId} />}
        </div>
      </main>
    </div>
  );
}

