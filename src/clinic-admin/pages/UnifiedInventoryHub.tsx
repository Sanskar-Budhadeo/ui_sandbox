import { lazy, Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { TabsContent } from '@/components/ui/tabs';
import { StickyHubTabs, HubTab } from '@/clinic-admin/components/StickyHubTabs';
import {
  BarChart3, Package, ShoppingCart, ClipboardCheck,
  ArrowLeftRight, Building2, AlertTriangle, Search,
  FileText, ShieldAlert, Link2, Route, ShieldCheck, ClipboardEdit, Zap,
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

const tabs: HubTab[] = [
  { value: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { value: 'stock', label: 'Stock', icon: Package },
  { value: 'adjustment', label: 'Stock Adjustment', icon: ClipboardEdit },
  { value: 'auto-consume', label: 'Auto Consumption', icon: Zap },
  { value: 'pos', label: 'POs', icon: ShoppingCart },
  { value: 'grn', label: 'GRN', icon: ClipboardCheck },
  { value: 'transfers', label: 'Transfers', icon: ArrowLeftRight },
  { value: 'vendors', label: 'Suppliers', icon: Building2 },
  { value: 'vendormap', label: 'Vendor Products', icon: Link2 },
  { value: 'alerts', label: 'Alerts', icon: AlertTriangle },
  { value: 'audits', label: 'Audits', icon: Search },
  { value: 'ledger', label: 'Ledger', icon: FileText },
  { value: 'recall', label: 'Recall', icon: ShieldAlert },
  { value: 'lifecycle', label: 'Product Journey', icon: Route },
  { value: 'integrity', label: 'Integrity', icon: ShieldCheck },
];

const TabFallback = () => (
  <div className="flex items-center justify-center py-12">
    <div className="animate-pulse text-muted-foreground text-sm">Loading…</div>
  </div>
);

export default function UnifiedInventoryHub() {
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

  return (
    <StickyHubTabs
      title="Inventory Hub"
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={handleTabChange}
    >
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
    </StickyHubTabs>
  );
}
