import { lazy, Suspense, useState } from 'react';
import { TabsContent } from '@/components/ui/tabs';
import { StickyHubTabs, HubTab } from '@/clinic-admin/components/StickyHubTabs';
import {
  Calendar, Ticket, ClipboardList, CalendarDays,
  Pill, ShoppingCart, FlaskConical, Wrench, Heart,
} from 'lucide-react';

const PostCareHub = lazy(() => import('./PostCareHub'));
const ClinicAppointments = lazy(() => import('./ClinicAppointments'));
const QueueManagement = lazy(() => import('./QueueManagement'));
const WalkInEnquiryManagement = lazy(() => import('./WalkInEnquiryManagement'));
const ResourceCalendar = lazy(() => import('./ResourceCalendar').then(m => ({ default: m.ResourceCalendar })));
const DispensingPage = lazy(() => import('./DispensingPage'));
const RetailPOS = lazy(() => import('./RetailPOS'));
const LabOrdersOverview = lazy(() => import('./LabOrdersOverview'));
const EquipmentManagement = lazy(() => import('./EquipmentManagement'));

const tabs: HubTab[] = [
  { value: 'appointments', label: 'Appointments', icon: Calendar },
  { value: 'queue', label: 'Queue', icon: Ticket },
  { value: 'walkins', label: 'Walk-Ins', icon: ClipboardList },
  { value: 'resources', label: 'Resources', icon: CalendarDays },
  { value: 'dispensing', label: 'Dispensing', icon: Pill },
  { value: 'pos', label: 'Retail POS', icon: ShoppingCart },
  { value: 'lab', label: 'Lab Orders', icon: FlaskConical },
  { value: 'equipment', label: 'Equipment', icon: Wrench },
  { value: 'postcare', label: 'Post-Care', icon: Heart },
];

const TabFallback = () => (
  <div className="flex items-center justify-center py-12">
    <div className="animate-pulse text-muted-foreground text-sm">Loading…</div>
  </div>
);

export default function UnifiedOperationsHub() {
  const [activeTab, setActiveTab] = useState('appointments');

  return (
    <StickyHubTabs
      title="Operations Hub"
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      <Suspense fallback={<TabFallback />}>
        <TabsContent value="appointments" className="mt-0"><ClinicAppointments /></TabsContent>
        <TabsContent value="queue" className="mt-0"><QueueManagement /></TabsContent>
        <TabsContent value="walkins" className="mt-0"><WalkInEnquiryManagement /></TabsContent>
        <TabsContent value="resources" className="mt-0"><ResourceCalendar /></TabsContent>
        <TabsContent value="dispensing" className="mt-0"><DispensingPage /></TabsContent>
        <TabsContent value="pos" className="mt-0"><RetailPOS /></TabsContent>
        <TabsContent value="lab" className="mt-0"><LabOrdersOverview /></TabsContent>
        <TabsContent value="equipment" className="mt-0"><EquipmentManagement /></TabsContent>
        <TabsContent value="postcare" className="mt-0"><PostCareHub /></TabsContent>
      </Suspense>
    </StickyHubTabs>
  );
}
