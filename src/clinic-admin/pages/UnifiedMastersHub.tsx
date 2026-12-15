import { lazy, Suspense, useState } from 'react';
import { TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { StickyHubTabs, HubTabGroup } from '@/clinic-admin/components/StickyHubTabs';
import { MastersOverviewCard } from '@/clinic-admin/components/masters/MastersOverviewCard';
import { AiEmbeddingToolbar } from '@/clinic-admin/components/masters/AiEmbeddingToolbar';
import { MastersQuickSetupWizard } from '@/clinic-admin/components/masters/MastersQuickSetupWizard';
import { ModernMastersView } from '@/clinic-admin/components/masters/ModernMastersView';
import { MASTER_GROUPS } from '@/clinic-admin/lib/mastersCatalogMeta';
import { useMastersViewMode } from '@/clinic-admin/hooks/useMastersViewMode';
import { useClinic } from '@/hooks/useClinic';
import { Sparkles } from 'lucide-react';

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

const tabGroups: HubTabGroup[] = MASTER_GROUPS;

const ALL_TAB_VALUES = tabGroups.flatMap(g => g.tabs.map(t => t.value));

const TabFallback = () => (
  <div className="flex items-center justify-center py-12">
    <div className="animate-pulse text-muted-foreground text-sm">Loading…</div>
  </div>
);

// Map group name to its first tab value
const firstTabOfGroup = (group: string) =>
  tabGroups.find(g => g.group === group)?.tabs[0]?.value ?? 'procedures';

function renderMasterTabContent(tab: string, embedded: boolean) {
  switch (tab) {
    case 'procedures':
      return <ClinicAdminProcedures embedded={embedded} />;
    case 'packages':
      return <TreatmentPackages embedded={embedded} />;
    case 'package-consent':
      return <PackageConsentTemplates />;
    case 'installments':
      return <PackageInstallmentPlans />;
    case 'treatcats':
      return <MasterTreatmentCategories />;
    case 'role-mapping':
      return <ProcedureRoleMapping />;
    case 'areas':
      return <MasterServiceAreas />;
    case 'lab':
      return <MasterLabTests />;
    case 'lab-categories':
      return <MasterLabCategories />;
    case 'sample-types':
      return <MasterSampleTypes />;
    case 'assessments':
      return <MasterAssessmentTypes />;
    case 'postcare':
      return <PostCareHub />;
    case 'medicines':
      return <MasterMedicines />;
    case 'rx-dropdowns':
      return <MasterRxOptions />;
    case 'rx':
      return <MasterRxTemplates />;
    case 'brands':
      return <MasterBrands />;
    case 'booking':
      return <AppointmentTemplatesManager />;
    case 'resources':
      return <ResourceSetup embedded={embedded} />;
    case 'devices':
      return <MasterDevices />;
    case 'consumables':
      return <ProcedureConsumablesMapping />;
    case 'intake':
      return <IntakeFormTemplates />;
    case 'products':
      return <MasterProducts />;
    case 'categories':
      return <MasterProductCategories />;
    case 'storage':
      return <MasterStorageLocations />;
    case 'pricing':
      return <MasterPricingTiers />;
    default:
      return null;
  }
}

export default function UnifiedMastersHub() {
  const { clinic } = useClinic();
  const { isModern, setViewMode } = useMastersViewMode();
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

  return (
    <>
      {isModern ? (
        <ModernMastersView
          activeGroup={activeGroup}
          activeTab={activeTab}
          clinicName={clinic?.clinic_name}
          clinicLogoUrl={clinic?.clinic_logo_url}
          onSelectTab={handleNavigateToTab}
          onSwitchToClassic={() => setViewMode('classic')}
          topSlot={
            <div className="space-y-2.5">
              <MastersOverviewCard
                compact
                onOpenWizard={() => setWizardOpen(true)}
                onNavigateToTab={handleNavigateToTab}
              />
              <AiEmbeddingToolbar activeTab={activeTab} />
            </div>
          }
          renderContent={() => (
            <Suspense fallback={<TabFallback />}>
              {renderMasterTabContent(activeTab, true)}
            </Suspense>
          )}
        />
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

          <Suspense fallback={<TabFallback />}>
            {ALL_TAB_VALUES.map(value => (
              <TabsContent key={value} value={value} className="mt-0">
                {renderMasterTabContent(value, false)}
              </TabsContent>
            ))}
          </Suspense>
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
