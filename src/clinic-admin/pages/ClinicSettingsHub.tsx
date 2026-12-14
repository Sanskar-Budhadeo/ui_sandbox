import { lazy, Suspense, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useClinic } from '@/hooks/useClinic';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { GROUP_HELP, SECTION_HELP } from '../lib/settingsHelp';
import { Building2, Clock, CreditCard, MessageSquare, FileText, Shield, Settings, Search, Info, Sparkles } from 'lucide-react';
import { SETTINGS_GROUPS, resolveSettingsLocation } from '../lib/settingsNavigation';
import { useClinicSettingsViewMode } from '../hooks/useClinicSettingsViewMode';
import { ModernClinicSettingsView } from '../components/settings/ModernClinicSettingsView';
import { SMSConfiguration, WhatsAppSettingsCard } from '@/shared/components/communications';
import { ClinicBranchesTab, ClinicKiosksTab } from '@/shared/components/clinic';
import { BranchModeCard } from '@/components/clinic/BranchModeCard';
import { TaxModeCard } from '@/components/clinic/TaxModeCard';
import { ClinicDoctorsTab } from '../components/ClinicDoctorsTab';
import { ClinicStaffTab } from '../components/ClinicStaffTab';
import { ClinicConfigTab } from '../components/ClinicConfigTab';
import { DefaultsTaxTab } from '../components/DefaultsTaxTab';
import { ClinicLetterheadPreviewPanel } from '../components/onboarding/ClinicLetterheadPreviewPanel';
import { CalendarStatusSettingsCard } from '../components/settings/CalendarStatusSettingsCard';
import { AppointmentTypesSettings } from '../components/settings/AppointmentTypesSettings';
import { VoiceSettingsCardShared } from '@/components/voice/VoiceSettingsCardShared';
import { WhatsAppTemplatesEditor } from '@/components/whatsapp/WhatsAppTemplatesEditor';
import { ClinicWhatsAppChats } from '@/components/whatsapp/ClinicWhatsAppChats';
import { CommunicationAuditTable } from '../components/CommunicationAuditTable';
import { DataStorageOverview } from '../components/settings/DataStorageOverview';
import { ScanAppointmentBackfillCard } from '@/shared/components/clinic/ScanAppointmentBackfillCard';
import { LatchedScanAlertsCard } from '@/shared/components/clinic/LatchedScanAlertsCard';
import { ChangePasswordCard } from '../components/other-settings/ChangePasswordCard';
import { LoginHistoryCard } from '../components/other-settings/LoginHistoryCard';
import { ResetOpeningCashCard } from '../components/other-settings/ResetOpeningCashCard';
import { AccountsManager } from '../components/other-settings/AccountsManager';
import { OnlineBookingAndLimitsCard } from '../components/other-settings/AllowOnlineBookingCard';
import { LanguageSettingsCard } from '@/shared/components/settings/LanguageSettingsCard';
import { MasterBulkImportButton } from '@/components/bulk-upload';
import { ClinicCareSettings } from '../components/settings/ClinicCareSettings';
import { DocumentWatermarkSettingsCard } from '../components/settings/DocumentWatermarkSettingsCard';
import { PharmacyBillingConfigCard } from '../components/settings/PharmacyBillingConfigCard';
import { AnythingLLMDocuments } from '@/components/clinic/AnythingLLMDocuments';
import { TrainingWorkflowSettingsCard } from '../components/settings/TrainingWorkflowSettingsCard';
import { DoctorUnavailabilityCard } from '../components/settings/DoctorUnavailabilityCard';

const ClinicSettings = lazy(() => import('./ClinicSettings'));
const ConsentTemplateLibrary = lazy(() => import('./ConsentTemplateLibrary'));
const BusinessHoursSettings = lazy(() => import('./BusinessHoursSettings'));
const OnlineBookingSettings = lazy(() => import('./OnlineBookingSettings'));
const InvoiceSettingsPage = lazy(() => import('./InvoiceSettingsPage'));
const BillingMastersPage = lazy(() => import('./BillingMastersPage'));
const SmsSettings = lazy(() => import('./SmsSettings'));
const AutomatedReminderSettings = lazy(() => import('./AutomatedReminderSettings'));
const AlertSettings = lazy(() => import('./AlertSettings'));
const ClinicIntegrations = lazy(() => import('./ClinicIntegrations'));
const PortalAccessSettings = lazy(() => import('./PortalAccessSettings'));
const AccessManagement = lazy(() => import('./AccessManagement'));
const AuditLogs = lazy(() => import('./AuditLogs'));
const ClinicAdminDocuments = lazy(() => import('./ClinicAdminDocuments'));
const PrescriptionTemplateSettings = lazy(() => import('./PrescriptionTemplateSettings'));
const ClinicDocumentTemplates = lazy(() => import('./ClinicDocumentTemplates'));
const PatientIdFormatSettings = lazy(() => import('./PatientIdFormatSettings'));
const ResourceSetup = lazy(() => import('./ResourceSetup').then(m => ({ default: m.ResourceSetup })));
const MasterRxTemplates = lazy(() => import('./MasterRxTemplates'));
const WorkflowDefaults = lazy(() => import('./WorkflowDefaults'));
const icons = [Building2, Clock, CreditCard, MessageSquare, FileText, Shield, Settings];

export default function ClinicSettingsHub() {
  const { clinic } = useClinic();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState('');
  const { isModern, setViewMode } = useClinicSettingsViewMode();
  const { group, section } = resolveSettingsLocation(params);
  const change = (tab: string, sub: string) => {
    const next = new URLSearchParams(params);
    next.set('tab', tab); next.set('sub', sub); next.delete('section');
    setParams(next);
  };
  const content = () => {
    if (!clinic) return <div className="py-8 text-muted-foreground">Loading clinic settings…</div>;
    const id = clinic.id;
    switch (`${group.id}/${section}`) {
      case 'clinic/profile': return <ClinicSettings embedded />;
      case 'clinic/branches': return <><BranchModeCard clinicId={id} /><ClinicBranchesTab clinicId={id} /></>;
      case 'clinic/doctors': return <ClinicDoctorsTab clinicId={id} />;
      case 'clinic/fees': return <DefaultsTaxTab clinicId={id} section="fees" />;
      case 'clinic/staff': return <ClinicStaffTab clinicId={id} />;
      case 'clinic/rooms': return <ResourceSetup embedded />;
      case 'clinic/kiosks': return <ClinicKiosksTab clinicId={id} />;
      case 'clinic/letterhead': return <><ClinicLetterheadPreviewPanel clinicId={id} /><Button asChild variant="outline"><Link to="?tab=templates&sub=prescription">Edit prescription layout</Link></Button></>;
      case 'scheduling/hours': return <BusinessHoursSettings />;
      case 'scheduling/booking': return <OnlineBookingSettings />;
      case 'scheduling/limits': return <OnlineBookingAndLimitsCard />;
      case 'scheduling/types': return <AppointmentTypesSettings clinicId={id} />;
      case 'scheduling/statuses': return <CalendarStatusSettingsCard clinicId={id} />;
      case 'scheduling/workflows': return <WorkflowDefaults embedded />;
      case 'scheduling/payment-timing': return <DefaultsTaxTab clinicId={id} section="payment-timing" />;
      case 'scheduling/defaults': return <><ClinicConfigTab clinicId={id} section="defaults" /><Button asChild variant="outline"><Link to="/clinic-admin/master/booking-templates">Booking templates</Link></Button></>;
      case 'billing/invoice': return <InvoiceSettingsPage />;
      case 'billing/tax': return <><TaxModeCard clinicId={id} /><DefaultsTaxTab clinicId={id} section="tax" /></>;
      case 'billing/pricing': return <DefaultsTaxTab clinicId={id} section="pricing" />;
      case 'billing/pharmacy-billing': return <PharmacyBillingConfigCard clinicId={id} />;
      case 'billing/series': case 'billing/coupons': return <BillingMastersPage section={section} />;
      case 'billing/wallet': return <><ClinicConfigTab clinicId={id} section="wallet" /><Button asChild variant="outline"><Link to="/clinic-admin/loyalty">Loyalty & referral settings</Link></Button></>;
      case 'billing/pos': return <DefaultsTaxTab clinicId={id} section="pos" />;
      case 'billing/cash': return <ResetOpeningCashCard />;
      case 'billing/accounts': return <AccountsManager />;
      case 'billing/expenses': return <div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to="/clinic-admin/expenses">Manage expenses</Link></Button><Button asChild variant="outline"><Link to="/clinic-admin/expense-categories">Expense categories</Link></Button></div>;
      case 'comms/whatsapp': return <><Button asChild variant="outline"><Link to="/clinic-admin/whatsapp-hub">WhatsApp & AI Hub</Link></Button><WhatsAppSettingsCard /></>;
      case 'comms/templates': return <WhatsAppTemplatesEditor clinicId={id} />;
      case 'comms/chats': return <ClinicWhatsAppChats clinicId={id} />;
      case 'comms/sms': return <SMSConfiguration />;
      case 'comms/preferences': return <><TrainingWorkflowSettingsCard clinicId={id} section="notifications" /><DoctorUnavailabilityCard clinicId={id} /><SmsSettings /></>;
      case 'comms/reminders': return <AutomatedReminderSettings />;
      case 'comms/care': return <ClinicCareSettings clinicId={id} />;
      case 'comms/stock-alerts': return <AlertSettings />;
      case 'comms/reports': return <ClinicConfigTab clinicId={id} section="reports" />;
      case 'comms/voice': return <VoiceSettingsCardShared />;
      case 'comms/logs': return <CommunicationAuditTable clinicId={id} />;
      case 'templates/prescription': return <PrescriptionTemplateSettings />;
      case 'templates/diagnosis-rx': return <><TrainingWorkflowSettingsCard clinicId={id} section="prescription" /><MasterRxTemplates /></>;
      case 'templates/consent': return <><ConsentTemplateLibrary /><ClinicDocumentTemplates section={section} /></>;
      case 'templates/patient-id': return <PatientIdFormatSettings />;
      case 'templates/watermark': return <DocumentWatermarkSettingsCard clinicId={id} />;
      case 'templates/compliance': return <ClinicAdminDocuments />;
      case 'access/portals': return <PortalAccessSettings />;
      case 'access/roles': return <AccessManagement />;
      case 'access/password': return <ChangePasswordCard />;
      case 'access/logins': return <LoginHistoryCard />;
      case 'system/integrations': return <ClinicIntegrations />;
      case 'system/llm-documents': return <AnythingLLMDocuments key={id} clinicId={id} />;
      case 'system/storage': return <DataStorageOverview clinicId={id} />;
      case 'system/language': return <LanguageSettingsCard />;
      case 'system/audit': return <AuditLogs />;
      case 'system/inventory': return <ClinicConfigTab clinicId={id} section="inventory" />;
      case 'system/masters': return <div className="flex flex-wrap gap-3"><Button asChild variant="outline"><Link to="/clinic-admin/master/services">Manage services</Link></Button><MasterBulkImportButton entity="lookup_value" clinicId={id} onComplete={() => {}} label="Import lookup values" /><Button asChild variant="outline"><Link to="/clinic-admin/onboarding-checklist">All onboarding masters</Link></Button></div>;
      case 'system/scans': return <><LatchedScanAlertsCard clinicId={id} /><ScanAppointmentBackfillCard clinicId={id} /></>;
      default: return <ClinicDocumentTemplates section={section} />;
    }
  };
  const renderSection = () => (
    <Suspense fallback={<div className="p-8 text-sm text-muted-foreground">Loading…</div>}>{content()}</Suspense>
  );

  if (isModern) {
    return (
      <ModernClinicSettingsView
        activeGroup={group}
        activeSection={section}
        clinicName={clinic?.clinic_name ?? undefined}
        clinicLogoUrl={clinic?.clinic_logo_url ?? null}
        onSelectSection={change}
        onSwitchToClassic={() => setViewMode('classic')}
        renderContent={renderSection}
      />
    );
  }

  const sectionLabel = group.sections.find(s => s[0] === section)?.[1] || '';
  const q = filter.trim().toLowerCase();
  const groups = SETTINGS_GROUPS.filter(g => !q || g.label.toLowerCase().includes(q) || g.sections.some(s => s[1].toLowerCase().includes(q)));
  return <div className="flex min-w-0 flex-col gap-3 md:flex-row md:h-[calc(100vh-7rem)]">
    <aside className="md:w-60 shrink-0 rounded-2xl border border-border bg-card p-2 md:overflow-y-auto">
      <div className="relative mb-2"><Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" /><Input value={filter} onChange={e => setFilter(e.target.value)} placeholder="Filter settings…" className="h-9 pl-8" /></div>
      <nav aria-label="Settings categories" className="flex gap-1 overflow-x-auto md:flex-col">
        {groups.map(g => { const Icon = icons[SETTINGS_GROUPS.indexOf(g)] || Settings; const active = g.id === group.id; const match = q ? g.sections.find(s => s[1].toLowerCase().includes(q)) : undefined;
          return <button key={g.id} onClick={() => change(g.id, (match || g.sections[0])[0])} aria-current={active ? 'page' : undefined}
            className={cn('flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors', active ? 'bg-accent text-accent-foreground font-medium' : 'text-muted-foreground hover:bg-muted')}>
            <Icon className="h-4 w-4" /><span className="flex-1">{g.label}</span><span className="text-xs opacity-60">{g.sections.length}</span></button>; })}
      </nav>
    </aside>
    <div className="flex min-w-0 flex-1 flex-col rounded-2xl border border-border bg-card">
      <header className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2">
        <h1 className="flex-1 truncate text-sm font-semibold">{group.label} <span className="text-muted-foreground">/ {sectionLabel}</span></h1>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setViewMode('modern')}
          className="h-8 px-2.5 text-xs gap-1.5"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Switch to Optimized View
        </Button>
        <Sheet><SheetTrigger asChild><Button size="sm" variant="outline" aria-label="Help"><Info className="h-4 w-4" /> Help</Button></SheetTrigger>
          <SheetContent><SheetHeader><SheetTitle>{sectionLabel}</SheetTitle><SheetDescription>{group.label}</SheetDescription></SheetHeader>
            <div className="mt-4 space-y-4 text-sm">
              {SECTION_HELP[`${group.id}/${section}`] && <p>{SECTION_HELP[`${group.id}/${section}`]}</p>}
              <p className="text-muted-foreground">{GROUP_HELP[group.id]}</p>
              <div><p className="mb-2 font-medium">Related settings</p><div className="flex flex-wrap gap-2">{group.sections.filter(s => s[0] !== section).map(([v, l]) => <Button key={v} size="sm" variant="secondary" onClick={() => change(group.id, v)}>{l}</Button>)}</div></div>
            </div></SheetContent></Sheet>
      </header>
      <div className="flex gap-1 overflow-x-auto border-b border-border px-3 py-2" role="tablist" aria-label={`${group.label} settings`}>
        {group.sections.map(([value, label]) => <button key={value} role="tab" aria-selected={value === section} onClick={() => change(group.id, value)}
          className={cn('shrink-0 rounded-full px-3 py-1 text-xs transition-colors', value === section ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-accent')}>{label}</button>)}
      </div>
      <section key={`${group.id}/${section}`} aria-label={sectionLabel} className="min-w-0 flex-1 space-y-4 overflow-y-auto p-4">
        {renderSection()}
      </section>
    </div>
  </div>;
}
