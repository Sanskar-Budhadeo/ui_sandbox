import { lazy, Suspense, useState } from 'react';
import { TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { StickyHubTabs, HubTabGroup } from '@/clinic-admin/components/StickyHubTabs';
import { MastersOverviewCard } from '@/clinic-admin/components/masters/MastersOverviewCard';
import { AiEmbeddingToolbar } from '@/clinic-admin/components/masters/AiEmbeddingToolbar';
import { MastersQuickSetupWizard } from '@/clinic-admin/components/masters/MastersQuickSetupWizard';
import { ModernMastersHubView } from '@/clinic-admin/components/masters/ModernMastersHubView';
import { useClinicMastersViewMode } from '@/clinic-admin/hooks/useClinicMastersViewMode';
import {
  Stethoscope, Pill, FileText, Activity, FileInput,
  Tag, DollarSign, ClipboardList, Boxes, FolderTree,
  Warehouse, Monitor, Link2, MapPin, Layers, ListTree,
  UserCheck, Package, Calculator, FlaskConical, TestTube, Heart, Gift, Shield, FileSignature, Sparkles,
} from 'lucide-react';

const PostCareHub = lazy(() => import('./PostCareHub'));
const ClinicAdminProcedures = lazy(() => import('./ClinicAdminProcedures'));
const MasterMedicines = lazy(() => import('./MasterMedicines'));
const MasterRxTemplates = lazy(() => import('./MasterRxTemplates'));
const MasterLabTests = lazy(() => import('./MasterLabTests'));
const IntakeFormTemplates = lazy(() => import('./IntakeFormTemplates'));
const MasterBrands = lazy(() => import('./MasterBrands'));
const MasterPricingTiers = lazy(() => import('./MasterPricingTiers'));
const AppointmentTemplatesManager = lazy(() => import('./AppointmentTemplatesManager'));
const ResourceSetup = lazy(() => import('./ResourceSetup').then(m => ({ default: m.ResourceSetup })));
const MasterProductCategories = lazy(() => import('./MasterProductCategories'));
const MasterStorageLocations = lazy(() => import('./MasterStorageLocations'));
const MasterDevices = lazy(() => import('./MasterDevices'));
const ProcedureConsumablesMapping = lazy(() => import('./ProcedureConsumablesMapping'));
const MasterServiceAreas = lazy(() => import('./MasterServiceAreas'));
const MasterAssessmentTypes = lazy(() => import('./MasterAssessmentTypes'));
const MasterTreatmentCategories = lazy(() => import('./MasterTreatmentCategories'));
const ProcedureRoleMapping = lazy(() => import('./ProcedureRoleMapping'));
const MasterProducts = lazy(() => import('./MasterProducts'));
const MasterLabCategories = lazy(() => import('./MasterLabCategories'));
const MasterRxOptions = lazy(() => import('@/shared/components/prescriptions/RxOptionsManager'));
const MasterSampleTypes = lazy(() => import('./MasterSampleTypes'));
const PackageInstallmentPlans = lazy(() => import('./PackageInstallmentPlans'));
const TreatmentPackages = lazy(() => import('@/doctor/pages/TreatmentPackages'));
const PackageConsentTemplates = lazy(() => import('./PackageConsentTemplates'));

const tabGroups: HubTabGroup[] = [
  {
    group: 'Clinical',
    tabs: [
      { value: 'procedures', label: 'Procedures', icon: Stethoscope },
      { value: 'packages', label: 'Packages', icon: Gift },
      { value: 'package-consent', label: 'Package Consents', icon: FileSignature },
      { value: 'installments', label: 'Installment Plans', icon: Calculator },
      { value: 'treatcats', label: 'Treatment Categories', icon: ListTree },
      { value: 'role-mapping', label: 'Role Mapping', icon: Shield },
      { value: 'areas', label: 'Service Areas', icon: MapPin },
      { value: 'lab', label: 'Lab Tests', icon: Activity },
      { value: 'lab-categories', label: 'Lab Categories', icon: FlaskConical },
      { value: 'sample-types', label: 'Sample Types', icon: TestTube },
      { value: 'assessments', label: 'Assessments', icon: Layers },
      { value: 'postcare', label: 'Post-Care', icon: Heart },
    ],
  },
  {
    group: 'Pharmacy',
    tabs: [
      { value: 'medicines', label: 'Medicines', icon: Pill },
      { value: 'rx', label: 'Rx Templates', icon: FileText },
      { value: 'rx-dropdowns', label: 'Rx Dropdowns', icon: ListTree },
      { value: 'brands', label: 'Brands', icon: Tag },
    ],
  },
  {
    group: 'Operations',
    tabs: [
      { value: 'booking', label: 'Booking', icon: ClipboardList },
      { value: 'resources', label: 'Resources', icon: Boxes },
      { value: 'devices', label: 'Devices', icon: Monitor },
      { value: 'consumables', label: 'Consumables', icon: Link2 },
      { value: 'intake', label: 'Intake Forms', icon: FileInput },
    ],
  },
  {
    group: 'Catalog',
    tabs: [
      { value: 'products', label: 'Products', icon: Package },
      { value: 'categories', label: 'Product Categories', icon: FolderTree },
      { value: 'storage', label: 'Storage', icon: Warehouse },
      { value: 'pricing', label: 'Pricing Tiers', icon: DollarSign },
    ],
  },
];

const TabFallback = () => (
  <div className="flex items-center justify-center py-12">
    <div className="animate-pulse text-muted-foreground text-sm">Loading…</div>
  </div>
);

// Map group name to its first tab value
const firstTabOfGroup = (group: string) =>
  tabGroups.find(g => g.group === group)?.tabs[0]?.value ?? 'procedures';

export default function UnifiedMastersHub() {
  const { isModern, setViewMode } = useClinicMastersViewMode();
  const [activeGroup, setActiveGroup] = useState('Clinical');
  const [activeTab, setActiveTab] = useState('procedures');
  const [wizardOpen, setWizardOpen] = useState(false);

  const handleGroupChange = (group: string) => {
    setActiveGroup(group);
    setActiveTab(firstTabOfGroup(group));
  };

  const handleNavigateToTab = (group: string, tab: string) => {
    setActiveGroup(group);
    setActiveTab(tab);
  };

  const masterTabsContent = (
    <Suspense fallback={<TabFallback />}>
      <TabsContent value="procedures" className="mt-0"><ClinicAdminProcedures /></TabsContent>
      <TabsContent value="packages" className="mt-0"><TreatmentPackages /></TabsContent>
      <TabsContent value="package-consent" className="mt-0"><PackageConsentTemplates /></TabsContent>
      <TabsContent value="installments" className="mt-0"><PackageInstallmentPlans /></TabsContent>
      <TabsContent value="treatcats" className="mt-0"><MasterTreatmentCategories /></TabsContent>
      <TabsContent value="role-mapping" className="mt-0"><ProcedureRoleMapping /></TabsContent>
      <TabsContent value="areas" className="mt-0"><MasterServiceAreas /></TabsContent>
      <TabsContent value="lab" className="mt-0"><MasterLabTests /></TabsContent>
      <TabsContent value="lab-categories" className="mt-0"><MasterLabCategories /></TabsContent>
      <TabsContent value="sample-types" className="mt-0"><MasterSampleTypes /></TabsContent>
      <TabsContent value="assessments" className="mt-0"><MasterAssessmentTypes /></TabsContent>
      <TabsContent value="postcare" className="mt-0"><PostCareHub /></TabsContent>
      <TabsContent value="medicines" className="mt-0"><MasterMedicines /></TabsContent>
      <TabsContent value="rx-dropdowns" className="mt-0"><MasterRxOptions /></TabsContent>
      <TabsContent value="rx" className="mt-0"><MasterRxTemplates /></TabsContent>
      <TabsContent value="brands" className="mt-0"><MasterBrands /></TabsContent>
      <TabsContent value="booking" className="mt-0"><AppointmentTemplatesManager /></TabsContent>
      <TabsContent value="resources" className="mt-0"><ResourceSetup /></TabsContent>
      <TabsContent value="devices" className="mt-0"><MasterDevices /></TabsContent>
      <TabsContent value="consumables" className="mt-0"><ProcedureConsumablesMapping /></TabsContent>
      <TabsContent value="intake" className="mt-0"><IntakeFormTemplates /></TabsContent>
      <TabsContent value="products" className="mt-0"><MasterProducts /></TabsContent>
      <TabsContent value="categories" className="mt-0"><MasterProductCategories /></TabsContent>
      <TabsContent value="storage" className="mt-0"><MasterStorageLocations /></TabsContent>
      <TabsContent value="pricing" className="mt-0"><MasterPricingTiers /></TabsContent>
    </Suspense>
  );

  return (
    <>
      {isModern ? (
        <ModernMastersHubView
          tabGroups={tabGroups}
          activeGroup={activeGroup}
          activeTab={activeTab}
          onSelectTab={handleNavigateToTab}
          onOpenWizard={() => setWizardOpen(true)}
          onSwitchToClassic={() => setViewMode('classic')}
        >
          {masterTabsContent}
        </ModernMastersHubView>
      ) : (
        <StickyHubTabs
          title="Master Data Hub"
          tabs={tabGroups}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          activeGroup={activeGroup}
          onGroupChange={handleGroupChange}
          headerRight={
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
          }
        >
          {/* Overview card */}
          <MastersOverviewCard
            onOpenWizard={() => setWizardOpen(true)}
            onNavigateToTab={handleNavigateToTab}
          />

          {/* AI Embedding Toolbar — shows for vectorized tabs */}
          <AiEmbeddingToolbar activeTab={activeTab} />

          {masterTabsContent}
        </StickyHubTabs>
      )}

      <MastersQuickSetupWizard
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        onNavigateToTab={handleNavigateToTab}
      />
    </>
  );
}
