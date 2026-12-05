import { lazy, Suspense, useState } from 'react';
import { TabsContent } from '@/components/ui/tabs';
import { StickyHubTabs, HubTab } from '@/clinic-admin/components/StickyHubTabs';
import {
  CreditCard, FileText, Undo2, DollarSign, Calculator,
  Shield, Building2, Percent, Coins, Wallet, Gift, Crown, Tag, AlertTriangle,
  Package, ShoppingCart, Settings, ScrollText, PencilLine,
} from 'lucide-react';

const BillingPage = lazy(() => import('./BillingPage'));
const AdminBillingDashboard = lazy(() => import('./AdminBillingDashboard'));
const RefundManagement = lazy(() => import('./RefundManagement'));
const ExpenseManagement = lazy(() => import('./ExpenseManagement'));
const CashReconciliation = lazy(() => import('./CashReconciliation'));
const ClinicAdminInsuranceClaims = lazy(() => import('./ClinicAdminInsuranceClaims'));
const InsuranceProviders = lazy(() => import('./InsuranceProviders'));
const CommissionRules = lazy(() => import('./CommissionRules'));
const CommissionPayouts = lazy(() => import('./CommissionPayouts'));
const WalletManagement = lazy(() => import('./WalletManagement'));
const ClinicAdminLoyalty = lazy(() => import('./ClinicAdminLoyalty'));
const MembershipPrograms = lazy(() => import('./MembershipPrograms').then(m => ({ default: m.MembershipPrograms })));
const DiscountApprovalWorkflow = lazy(() => import('./DiscountApprovalWorkflow'));
const BillingReconciliation = lazy(() => import('./BillingReconciliation'));
const ClinicAdminPackages = lazy(() => import('./ClinicAdminPackages'));
const PackageSalesReport = lazy(() => import('./PackageSalesReport'));
const PackageInstallmentPlans = lazy(() => import('./PackageInstallmentPlans'));
const InvoiceSettingsPage = lazy(() => import('./InvoiceSettingsPage'));
const BillingMastersPage = lazy(() => import('./BillingMastersPage'));
const SettlementAuditLogs = lazy(() => import('./SettlementAuditLogs'));
const PriceEditsReport = lazy(() => import('./PriceEditsReport'));

const tabs: HubTab[] = [
  { value: 'create', label: 'New Invoice', icon: CreditCard },
  { value: 'dashboard', label: 'Dashboard', icon: FileText },
  { value: 'refunds', label: 'Refunds', icon: Undo2 },
  { value: 'packages', label: 'Packages', icon: Package },
  { value: 'package-sales', label: 'Package Sales', icon: ShoppingCart },
  { value: 'installments', label: 'Installment Plans', icon: Calculator },
  { value: 'wallet', label: 'Wallet', icon: Wallet },
  { value: 'loyalty', label: 'Loyalty', icon: Gift },
  { value: 'memberships', label: 'Memberships', icon: Crown },
  { value: 'discounts', label: 'Discounts', icon: Tag },
  { value: 'expenses', label: 'Expenses', icon: DollarSign },
  { value: 'cash', label: 'Cash Recon', icon: Calculator },
  { value: 'claims', label: 'Insurance Claims', icon: Shield },
  { value: 'providers', label: 'Insurance Providers', icon: Building2 },
  { value: 'commissions', label: 'Commissions', icon: Percent },
  { value: 'payouts', label: 'Payouts', icon: Coins },
  { value: 'reconciliation', label: 'Reconciliation', icon: AlertTriangle },
  { value: 'settlement-audit', label: 'Settlement Audit', icon: ScrollText },
  { value: 'price-edits', label: 'Price Edits', icon: PencilLine },
  { value: 'invoice-settings', label: 'Invoice Settings', icon: Settings },
  { value: 'series-coupons', label: 'Series & Coupons', icon: Tag },
];

const TabFallback = () => (
  <div className="flex items-center justify-center py-12">
    <div className="animate-pulse text-muted-foreground text-sm">Loading…</div>
  </div>
);

export default function UnifiedBillingHub() {
  const [activeTab, setActiveTab] = useState('create');

  return (
    <StickyHubTabs
      title="Billing & Finance Hub"
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      <Suspense fallback={<TabFallback />}>
        <TabsContent value="create" className="mt-0"><BillingPage /></TabsContent>
        <TabsContent value="dashboard" className="mt-0"><AdminBillingDashboard /></TabsContent>
        <TabsContent value="refunds" className="mt-0"><RefundManagement /></TabsContent>
        <TabsContent value="packages" className="mt-0"><ClinicAdminPackages /></TabsContent>
        <TabsContent value="package-sales" className="mt-0"><PackageSalesReport /></TabsContent>
        <TabsContent value="installments" className="mt-0"><PackageInstallmentPlans /></TabsContent>
        <TabsContent value="wallet" className="mt-0"><WalletManagement /></TabsContent>
        <TabsContent value="loyalty" className="mt-0"><ClinicAdminLoyalty /></TabsContent>
        <TabsContent value="memberships" className="mt-0"><MembershipPrograms /></TabsContent>
        <TabsContent value="discounts" className="mt-0"><DiscountApprovalWorkflow /></TabsContent>
        <TabsContent value="expenses" className="mt-0"><ExpenseManagement /></TabsContent>
        <TabsContent value="cash" className="mt-0"><CashReconciliation /></TabsContent>
        <TabsContent value="claims" className="mt-0"><ClinicAdminInsuranceClaims /></TabsContent>
        <TabsContent value="providers" className="mt-0"><InsuranceProviders /></TabsContent>
        <TabsContent value="commissions" className="mt-0"><CommissionRules /></TabsContent>
        <TabsContent value="payouts" className="mt-0"><CommissionPayouts /></TabsContent>
        <TabsContent value="reconciliation" className="mt-0"><BillingReconciliation /></TabsContent>
        <TabsContent value="settlement-audit" className="mt-0"><SettlementAuditLogs /></TabsContent>
        <TabsContent value="price-edits" className="mt-0"><PriceEditsReport /></TabsContent>
        <TabsContent value="invoice-settings" className="mt-0"><InvoiceSettingsPage /></TabsContent>
        <TabsContent value="series-coupons" className="mt-0"><BillingMastersPage /></TabsContent>
      </Suspense>
    </StickyHubTabs>
  );
}
