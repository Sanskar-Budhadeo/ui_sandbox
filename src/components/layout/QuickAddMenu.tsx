/**
 * QuickAddMenu — global "+" button in professional headers.
 * All four actions open local dialogs, so the menu works from any route.
 */
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Plus, CalendarPlus, UserPlus, Receipt, ClipboardList, FileText, IndianRupee, Package } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { QuickInvoiceSheet } from '@/components/billing/QuickInvoiceSheet';
import { QuickCollectSheet } from '@/components/billing/QuickCollectSheet';
import { SellPackageDialog } from '@/shared/components/packages/SellPackageDialog';
import { AddExpenseDialog } from '@/components/expenses/AddExpenseDialog';
import { AddPatientDialog } from '@/components/doctor/AddPatientDialog';
import { WalkInEnquiryDialog } from '@/staff/components/WalkInEnquiryDialog';
import { BookingSheet } from '@/components/calendar/BookingSheet';
import { useClinic } from '@/hooks/useClinic';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useClinicActionPermissions } from '@/hooks/useClinicActionPermissions';

interface QuickAddMenuProps {
  branchId?: string | null;
  /** Explicit clinic id — required outside the doctor portal (e.g. reception). */
  clinicId?: string | null;
  /** Doctor the new patient should be linked to; falls back to the signed-in doctor. */
  doctorId?: string | null;
  /** When true, the Add Patient dialog lets the user pick any doctor in the clinic. */
  allowDoctorSelection?: boolean;
  /** Kept for backwards compatibility; no longer used. */
  paths?: {
    addAppointment?: string;
    addPatient?: string;
    addWalkIn?: string;
  };
}

export const QuickAddMenu: React.FC<QuickAddMenuProps> = ({
  branchId,
  clinicId,
  doctorId,
  allowDoctorSelection,
}) => {
  const { clinic } = useClinic();
  const { user } = useDoctorAuth();
  const effectiveClinicId = clinicId ?? clinic?.id;
  const permissions = useClinicActionPermissions(effectiveClinicId);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [patientOpen, setPatientOpen] = useState(false);
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [apptOpen, setApptOpen] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [collectOpen, setCollectOpen] = useState(false);
  const [packageOpen, setPackageOpen] = useState(false);
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const portal = pathname.startsWith('/staff') ? 'staff' : pathname.startsWith('/doctor') ? 'doctor' : 'admin';
  const billingPath = portal === 'staff' ? '/staff/billing' : '/clinic-admin/billing-hub';
  const refreshBilling = () => { queryClient.invalidateQueries(); };


  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-full bg-primary/10 hover:bg-primary/20 text-primary"
            aria-label="Quick add"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56 rounded-xl bg-popover">
          <DropdownMenuLabel>Quick Add</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="rounded-lg cursor-pointer"
            onClick={() => setApptOpen(true)}
          >
            <CalendarPlus className="h-4 w-4 mr-2 text-primary" />
            Add Appointment
          </DropdownMenuItem>
          <DropdownMenuItem
            className="rounded-lg cursor-pointer"
            onClick={() => setPatientOpen(true)}
          >
            <UserPlus className="h-4 w-4 mr-2 text-primary" />
            Add Patient
          </DropdownMenuItem>
          {permissions.canRecordExpense && <DropdownMenuItem
            className="rounded-lg cursor-pointer"
            onClick={() => setExpenseOpen(true)}
          >
            <Receipt className="h-4 w-4 mr-2 text-primary" />
            Add Expense
          </DropdownMenuItem>}
          <DropdownMenuItem
            className="rounded-lg cursor-pointer"
            onClick={() => setWalkInOpen(true)}
          >
            <ClipboardList className="h-4 w-4 mr-2 text-primary" />
            Add Walk-in
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={!effectiveClinicId || !permissions.canCreateInvoice} className="rounded-lg cursor-pointer" onClick={() => setInvoiceOpen(true)}>
            <FileText className="h-4 w-4 mr-2 text-primary" />
            Create Invoice
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!effectiveClinicId || !permissions.canCreateInvoice} className="rounded-lg cursor-pointer" onClick={() => setCollectOpen(true)}>
            <IndianRupee className="h-4 w-4 mr-2 text-primary" />
            Quick Collect (Payment &amp; OTC)
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!effectiveClinicId || !permissions.canCreateInvoice} className="rounded-lg cursor-pointer" onClick={() => setPackageOpen(true)}>
            <Package className="h-4 w-4 mr-2 text-primary" />
            Sell Package
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {effectiveClinicId && (
        <>
          <QuickInvoiceSheet
            open={invoiceOpen}
            onOpenChange={setInvoiceOpen}
            clinicId={effectiveClinicId}
            branchId={branchId}
            onInvoiceCreated={refreshBilling}
          />
          <QuickCollectSheet
            open={collectOpen}
            onOpenChange={setCollectOpen}
            clinicId={effectiveClinicId}
            openBillingHubHref={billingPath}
            onCollected={refreshBilling}
          />
          <SellPackageDialog
            open={packageOpen}
            onOpenChange={setPackageOpen}
            clinicId={effectiveClinicId}
            doctorId={doctorId ?? ''}
            onSuccess={() => { setPackageOpen(false); refreshBilling(); }}
          />
        </>
      )}

      <AddExpenseDialog
        open={expenseOpen}
        onOpenChange={setExpenseOpen}
        branchId={branchId}
      />

      <AddPatientDialog
        open={patientOpen}
        onOpenChange={setPatientOpen}
        doctorId={doctorId ?? user?.id ?? ''}
        clinicId={effectiveClinicId ?? undefined}
        allowDoctorSelection={allowDoctorSelection}
        onPatientAdded={() => setPatientOpen(false)}
      />

      <WalkInEnquiryDialog
        open={walkInOpen}
        onOpenChange={setWalkInOpen}
        branchId={branchId ?? undefined}
        clinicId={effectiveClinicId ?? undefined}
      />

      <BookingSheet
        open={apptOpen}
        onOpenChange={setApptOpen}
        selectedDate={new Date()}
        branchId={branchId ?? undefined}
        clinicId={effectiveClinicId ?? undefined}
        onBookingComplete={() => setApptOpen(false)}
      />

    </>
  );
};
