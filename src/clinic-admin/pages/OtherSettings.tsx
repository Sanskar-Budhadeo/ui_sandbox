import { Link } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Settings as SettingsIcon, Briefcase, ReceiptText, ArrowRight, ListChecks } from 'lucide-react';
import { ResetOpeningCashCard } from '../components/other-settings/ResetOpeningCashCard';
import { ChangePasswordCard } from '../components/other-settings/ChangePasswordCard';
import { LoginHistoryCard } from '../components/other-settings/LoginHistoryCard';
import { OnlineBookingAndLimitsCard } from '../components/other-settings/AllowOnlineBookingCard';
import { AccountsManager } from '../components/other-settings/AccountsManager';
import { MasterBulkImportButton } from '@/components/bulk-upload';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';

export default function OtherSettings() {
  const { clinicId } = useClinicAdminAuth();

  return (
    <div className="space-y-6 w-full">
      <div className="flex items-center gap-3">
        <SettingsIcon className="h-7 w-7 text-primary" />
        <div>
          <h1 className="sr-only">Other Settings</h1>
          <p className="text-sm text-muted-foreground">
            Cash, password, online booking, queue/booking limits, services and accounts.
          </p>
        </div>
      </div>

      <ResetOpeningCashCard />
      <ChangePasswordCard />
      <LoginHistoryCard />
      <OnlineBookingAndLimitsCard />

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-primary" />
            <CardTitle>Business Setup</CardTitle>
          </div>
          <CardDescription>Manage services offered by the clinic (categories, pricing, duration).</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <Link to="/clinic-admin/master/services">Manage Services <ArrowRight className="h-4 w-4 ml-1" /></Link>
          </Button>
        </CardContent>
      </Card>

      <AccountsManager />

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ListChecks className="h-5 w-5 text-primary" />
            <CardTitle>Dropdown Lists</CardTitle>
          </div>
          <CardDescription>
            Bulk load configurable option lists (referral sources, cancellation reasons, sample types
            and other lookup values) during clinic onboarding.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <MasterBulkImportButton
            entity="lookup_value"
            clinicId={clinicId}
            onComplete={() => {}}
            label="Import Lookup Values"
            size="default"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ReceiptText className="h-5 w-5 text-primary" />
            <CardTitle>Expenses</CardTitle>
          </div>
          <CardDescription>Track recurring and one-off expenses by category.</CardDescription>
        </CardHeader>
        <CardContent className="flex gap-2 flex-wrap">
          <Button asChild variant="outline">
            <Link to="/clinic-admin/expenses">Manage Expenses <ArrowRight className="h-4 w-4 ml-1" /></Link>
          </Button>
          <Button asChild variant="ghost">
            <Link to="/clinic-admin/expense-categories">Expense Categories</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
