import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { invoice, collect, sell } = vi.hoisted(() => ({ invoice: vi.fn(), collect: vi.fn(), sell: vi.fn() }));
// Test action wiring independently of Radix's pointer/focus implementation in jsdom.
vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  DropdownMenuTrigger: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  DropdownMenuContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  DropdownMenuLabel: () => null,
  DropdownMenuSeparator: () => null,
  DropdownMenuItem: ({ children, onClick, disabled }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean }) =>
    <button role="menuitem" disabled={disabled} onClick={onClick}>{children}</button>,
}));
vi.mock('@/hooks/useClinic', () => ({ useClinic: () => ({ clinic: { id: 'clinic-A' } }) }));
vi.mock('@/hooks/useClinicActionPermissions', () => ({ useClinicActionPermissions: () => ({ canCreateInvoice: true, canRecordExpense: true }) }));
vi.mock('@/doctor/hooks/useDoctorAuth', () => ({ useDoctorAuth: () => ({ user: { id: 'reception-user' } }) }));
vi.mock('@/components/expenses/AddExpenseDialog', () => ({ AddExpenseDialog: () => null }));
vi.mock('@/components/doctor/AddPatientDialog', () => ({ AddPatientDialog: () => null }));
vi.mock('@/staff/components/WalkInEnquiryDialog', () => ({ WalkInEnquiryDialog: () => null }));
vi.mock('@/components/calendar/BookingSheet', () => ({ BookingSheet: () => null }));
vi.mock('@/components/billing/QuickInvoiceSheet', () => ({ QuickInvoiceSheet: (props: unknown) => { invoice(props); return null; } }));
vi.mock('@/components/billing/QuickCollectSheet', () => ({ QuickCollectSheet: (props: unknown) => { collect(props); return null; } }));
vi.mock('@/shared/components/packages/SellPackageDialog', () => ({ SellPackageDialog: (props: unknown) => { sell(props); return null; } }));
import { QuickAddMenu } from '@/components/layout/QuickAddMenu';
import { StaffCreateInvoiceDialog } from '@/staff/components/billing/StaffCreateInvoiceDialog';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('reception actions', () => {
  for (const [label, target] of [['Create Invoice', invoice], ['Collect Payment', collect], ['Sell Package', sell]] as const) {
    it(`opens the selected ${label} workflow in the reception clinic`, async () => {
      render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/staff/calendar']}>
        <QuickAddMenu clinicId="clinic-A" branchId="branch-A" />
      </MemoryRouter></QueryClientProvider>);
      fireEvent.click(screen.getByRole('menuitem', { name: label }));
      await waitFor(() => expect(target).toHaveBeenLastCalledWith(expect.objectContaining({ open: true, clinicId: 'clinic-A' })));
      if (target === sell) expect(target).toHaveBeenLastCalledWith(expect.objectContaining({ doctorId: '' }));
    });
  }

  it('passes the selected patient and finished visit to invoice prefill', () => {
    render(<StaffCreateInvoiceDialog open onOpenChange={vi.fn()} clinicId="clinic-A" branchId="branch-A"
      patientId="patient-A" patientName="Selected patient" appointmentId="visit-A" onInvoiceCreated={vi.fn()} />);
    expect(invoice).toHaveBeenLastCalledWith(expect.objectContaining({
      open: true, clinicId: 'clinic-A', branchId: 'branch-A', patientId: 'patient-A', appointmentId: 'visit-A',
    }));
  });
});