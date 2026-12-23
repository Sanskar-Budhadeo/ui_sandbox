import { lazy, Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { StickyHubTabs, HubTab, HubTabGroup } from '@/clinic-admin/components/StickyHubTabs';
import { ModernInventoryHubView } from '@/clinic-admin/components/inventory/ModernInventoryHubView';
import { useClinicInventoryViewMode } from '@/clinic-admin/hooks/useClinicInventoryViewMode';
import {
  BarChart3, Package, ShoppingCart, ClipboardCheck,
  ArrowLeftRight, Building2, AlertTriangle, Search,
  FileText, ShieldAlert, Link2, Route, ShieldCheck, ClipboardEdit, Zap, Sparkles,
} from 'lucide-react';
import { IntegrityAlertsTab } from '@/clinic-admin/components/inventory';

const InventoryDashboard = lazy(() => import('./InventoryDashboard'));
const InventoryManagement = lazy(() => import('./InventoryManagement'));
const PurchaseOrders = lazy(() => import('./PurchaseOrders'));
const GoodsReceivedNotes = lazy(() => import('./GoodsReceivedNotes'));
const InventoryTransfers = lazy(() => import('./InventoryTransfers'));
const VendorManagement = lazy(() => import('./VendorManagement'));
const StockoutAlerts = lazy(() => import('./StockoutAlerts'));
const StockAudits = lazy(() => import('./StockAudits'));
const StockLedger = lazy(() => import('./StockLedger'));
const RecallLookup = lazy(() => import('./RecallLookup'));
const VendorProductMapping = lazy(() => import('./VendorProductMapping'));
const ProductLifecycleJourney = lazy(() => import('./ProductLifecycleJourney'));
const StockAdjustment = lazy(() => import('./StockAdjustment'));
const AutoConsumptionTab = lazy(() => import('./AutoConsumptionTab'));

const tabGroups: HubTabGroup[] = [
  {
    group: 'Stock & Operations',
    tabs: [
      { value: 'dashboard', label: 'Dashboard', icon: BarChart3 },
      { value: 'stock', label: 'Stock', icon: Package },
      { value: 'adjustment', label: 'Stock Adjustment', icon: ClipboardEdit },
      { value: 'auto-consume', label: 'Auto Consumption', icon: Zap },
    ],
  },
  {
    group: 'Procurement',
    tabs: [
      { value: 'pos', label: 'POs', icon: ShoppingCart },
      { value: 'grn', label: 'GRN', icon: ClipboardCheck },
      { value: 'transfers', label: 'Transfers', icon: ArrowLeftRight },
      { value: 'vendors', label: 'Suppliers', icon: Building2 },
      { value: 'vendormap', label: 'Vendor Products', icon: Link2 },
    ],
  },
  {
    group: 'Control & Audits',
    tabs: [
      { value: 'alerts', label: 'Alerts', icon: AlertTriangle },
      { value: 'audits', label: 'Audits', icon: Search },
      { value: 'ledger', label: 'Ledger', icon: FileText },
      { value: 'integrity', label: 'Integrity', icon: ShieldCheck },
    ],
  },
  {
    group: 'Traceability',
    tabs: [
      { value: 'recall', label: 'Recall', icon: ShieldAlert },
      { value: 'lifecycle', label: 'Product Journey', icon: Route },
    ],
  },
];

const flatTabs: HubTab[] = tabGroups.flatMap((g) => g.tabs);

const TabFallback = () => (
  <div className="flex items-center justify-center py-12">
    <div className="animate-pulse text-muted-foreground text-sm">Loading…</div>
  </div>
);

export default function UnifiedInventoryHub() {
  const { isModern, setViewMode } = useClinicInventoryViewMode();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(tabParam || 'dashboard');

  useEffect(() => {
    if (tabParam && tabParam !== activeTab) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const handleTabChange = (val: string) => {
    setActiveTab(val);
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      next.set('tab', val);
      return next;
    }, { replace: true });
  };

  const inventoryTabsContent = (
    <Suspense fallback={<TabFallback />}>
      <TabsContent value="dashboard" className="mt-0"><InventoryDashboard /></TabsContent>
      <TabsContent value="stock" className="mt-0"><InventoryManagement /></TabsContent>
      <TabsContent value="adjustment" className="mt-0"><StockAdjustment /></TabsContent>
      <TabsContent value="auto-consume" className="mt-0"><AutoConsumptionTab /></TabsContent>
      <TabsContent value="pos" className="mt-0"><PurchaseOrders /></TabsContent>
      <TabsContent value="grn" className="mt-0"><GoodsReceivedNotes /></TabsContent>
      <TabsContent value="transfers" className="mt-0"><InventoryTransfers /></TabsContent>
      <TabsContent value="vendors" className="mt-0"><VendorManagement /></TabsContent>
      <TabsContent value="vendormap" className="mt-0"><VendorProductMapping /></TabsContent>
      <TabsContent value="alerts" className="mt-0"><StockoutAlerts /></TabsContent>
      <TabsContent value="audits" className="mt-0"><StockAudits /></TabsContent>
      <TabsContent value="ledger" className="mt-0"><StockLedger /></TabsContent>
      <TabsContent value="recall" className="mt-0"><RecallLookup /></TabsContent>
      <TabsContent value="lifecycle" className="mt-0"><ProductLifecycleJourney /></TabsContent>
      <TabsContent value="integrity" className="mt-0"><IntegrityAlertsTab /></TabsContent>
    </Suspense>
  );

  if (isModern) {
    return (
      <ModernInventoryHubView
        tabGroups={tabGroups}
        activeTab={activeTab}
        onSelectTab={handleTabChange}
        onSwitchToClassic={() => setViewMode('classic')}
      >
        {inventoryTabsContent}
      </ModernInventoryHubView>
    );
  }

  return (
    <StickyHubTabs
      title="Inventory Hub"
      tabs={flatTabs}
      activeTab={activeTab}
      onTabChange={handleTabChange}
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
      {inventoryTabsContent}
    </StickyHubTabs>
  );
}
