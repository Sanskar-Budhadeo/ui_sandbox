import { lazy, Suspense, useState } from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Loader2, Package, Crown, Sparkles, Ticket, Percent } from 'lucide-react';

const ClinicAdminPackages = lazy(() => import('./ClinicAdminPackages'));
const MembershipPrograms = lazy(() =>
  import('./MembershipPrograms').then((m) => ({ default: m.MembershipPrograms }))
);
const ClinicAdminLoyalty = lazy(() => import('./ClinicAdminLoyalty'));
const ManageVouchers = lazy(() => import('./ManageVouchers'));
const PromoCodesManagement = lazy(() => import('./PromoCodesManagement'));

const Fallback = () => (
  <div className="flex items-center justify-center py-16">
    <Loader2 className="h-6 w-6 animate-spin text-primary" />
  </div>
);

export default function PackagesLoyaltyHub() {
  const [tab, setTab] = useState('packages');

  return (
    <div className="space-y-4">
      <div>
        <h1 className="sr-only">Packages & Loyalty</h1>
        <p className="text-sm text-muted-foreground">
          Manage treatment packages, memberships, loyalty points, vouchers and promo codes from one place.
        </p>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="w-full">
        <TabsList className="flex flex-wrap h-auto gap-1 bg-muted/50 p-1">
          <TabsTrigger value="packages" className="gap-2">
            <Package className="h-4 w-4" /> Packages
          </TabsTrigger>
          <TabsTrigger value="memberships" className="gap-2">
            <Crown className="h-4 w-4" /> Memberships
          </TabsTrigger>
          <TabsTrigger value="loyalty" className="gap-2">
            <Sparkles className="h-4 w-4" /> Loyalty Program
          </TabsTrigger>
          <TabsTrigger value="vouchers" className="gap-2">
            <Ticket className="h-4 w-4" /> Vouchers
          </TabsTrigger>
          <TabsTrigger value="promo" className="gap-2">
            <Percent className="h-4 w-4" /> Promo Codes
          </TabsTrigger>
        </TabsList>

        <TabsContent value="packages" className="mt-4">
          <Suspense fallback={<Fallback />}>
            <ClinicAdminPackages />
          </Suspense>
        </TabsContent>
        <TabsContent value="memberships" className="mt-4">
          <Suspense fallback={<Fallback />}>
            <MembershipPrograms />
          </Suspense>
        </TabsContent>
        <TabsContent value="loyalty" className="mt-4">
          <Suspense fallback={<Fallback />}>
            <ClinicAdminLoyalty />
          </Suspense>
        </TabsContent>
        <TabsContent value="vouchers" className="mt-4">
          <Suspense fallback={<Fallback />}>
            <ManageVouchers />
          </Suspense>
        </TabsContent>
        <TabsContent value="promo" className="mt-4">
          <Suspense fallback={<Fallback />}>
            <PromoCodesManagement />
          </Suspense>
        </TabsContent>
      </Tabs>
    </div>
  );
}
