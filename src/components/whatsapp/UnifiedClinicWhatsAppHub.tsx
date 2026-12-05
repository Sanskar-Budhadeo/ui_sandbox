import { useState } from 'react';
import { PatientBotPreferences } from '@/components/marketing/PatientBotPreferences';
import { Link } from 'react-router-dom';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { ClinicConnectionPanel } from './ClinicConnectionPanel';
import { ClinicWhatsAppBotPanel } from '@/components/marketing/ClinicWhatsAppBotPanel';
import { ReceptionistSettingsPanel } from '@/clinic-admin/components/receptionist/ReceptionistSettingsPanel';
import { BotPersonaPanel } from '@/components/marketing/bot-persona/BotPersonaPanel';
import { ClinicBotInbox } from '@/components/marketing/ClinicBotInbox';
import { AnythingLLMDocuments } from '@/components/clinic/AnythingLLMDocuments';
import { WhatsAppTemplatesEditor } from './WhatsAppTemplatesEditor';
import AnythingLLMHub from '@/admin/pages/AnythingLLMHub';

export function UnifiedClinicWhatsAppHub({ clinicId, admin = false }: { clinicId: string; admin?: boolean }) {
  const [tab, setTab] = useState('connection');
  return <Tabs value={tab} onValueChange={setTab} className="min-w-0">
    <div className="overflow-x-auto border-b border-border pb-2">
      <TabsList className="h-auto w-max justify-start bg-muted">
        <TabsTrigger value="connection">Connection & QR</TabsTrigger>
        <TabsTrigger value="settings">Settings & credits</TabsTrigger>
        <TabsTrigger value="rules">Receptionist rules</TabsTrigger>
        <TabsTrigger value="persona">Persona</TabsTrigger>
        <TabsTrigger value="knowledge">Knowledge</TabsTrigger>
        <TabsTrigger value="inbox">Inbox & co-pilot</TabsTrigger>
        <TabsTrigger value="patients">Patient bot preferences</TabsTrigger>
        <TabsTrigger value="templates">Templates</TabsTrigger>
      </TabsList>
    </div>
    <TabsContent value="connection"><ClinicConnectionPanel clinicId={clinicId} admin={admin}/></TabsContent>
    <TabsContent value="settings"><ClinicWhatsAppBotPanel clinicId={clinicId} clinicMode={!admin}/></TabsContent>
    <TabsContent value="rules"><ReceptionistSettingsPanel clinicId={clinicId}/></TabsContent>
    <TabsContent value="persona"><BotPersonaPanel clinicId={clinicId}/></TabsContent>
    <TabsContent value="knowledge">{admin ? <AnythingLLMHub clinicId={clinicId}/> : <AnythingLLMDocuments clinicId={clinicId}/>}</TabsContent>
    <TabsContent value="inbox"><ClinicBotInbox clinicId={clinicId}/></TabsContent>
    <TabsContent value="patients"><PatientBotPreferences clinicId={clinicId}/></TabsContent>
    <TabsContent value="templates"><WhatsAppTemplatesEditor clinicId={clinicId}/></TabsContent>
    {!admin && <div className="flex flex-wrap gap-2 border-t border-border pt-4 mt-4">
      <Button asChild variant="outline" size="sm"><Link to="/clinic-admin/whatsapp-ai-chatbot">Questionnaires & follow-ups</Link></Button>
      <Button asChild variant="outline" size="sm"><Link to="/clinic-admin/settings?tab=comms&sub=whatsapp">Advanced WhatsApp setup</Link></Button>
      <Button asChild variant="outline" size="sm"><Link to="/clinic-admin/settings?tab=scheduling&sub=hours">Business hours</Link></Button>
    </div>}
  </Tabs>;
}