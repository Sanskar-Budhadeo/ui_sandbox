import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
const { from, collect } = vi.hoisted(() => ({ from: vi.fn(), collect: vi.fn() }));
vi.mock('@/hooks/useClinic', () => ({ useClinic: () => ({ clinic: null }) }));
vi.mock('@/hooks/useClinicActionPermissions', () => ({ useClinicActionPermissions: () => ({ canCreateInvoice: true }) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from,
    rpc: vi.fn(() => Promise.resolve({ data: { is_separate_entity: false }, error: null })),
    functions: { invoke: () => Promise.resolve({}) },
  },
}));
vi.mock('@/components/patient-profile/tabs/PackagesTab', () => ({ RedeemSessionDialog: () => null }));
vi.mock('@/components/billing/EditPaymentDialog', () => ({ EditPaymentDialog: () => null }));
vi.mock('@/staff/components/billing/TextToPayDialog', () => ({ TextToPayDialog: () => null }));
vi.mock('@/lib/billing/collectInvoicePayment', () => ({ collectInvoicePayment: collect }));
vi.mock('@/components/billing/settlementAudit', () => ({ logSettlementAudit: vi.fn() }));
vi.mock('@/components/billing/reconcileInvoice', () => ({ needsReconcile: () => false }));
vi.mock('@/components/billing/PaymentStatusOverlay', () => ({ PaymentStatusOverlay: () => null }));
import { QuickCollectSheet } from '@/components/billing/QuickCollectSheet';

function query(result: any) {
  const q: any = { then: (resolve: any) => Promise.resolve(result).then(resolve) };
  for (const method of ['select', 'eq', 'in', 'order', 'limit', 'or', 'maybeSingle']) q[method] = vi.fn(() => q);
  const empty: any = { then: (resolve: any) => Promise.resolve({ data: [], error: null }).then(resolve) };
  for (const method of ['select', 'eq', 'order', 'maybeSingle']) empty[method] = () => empty;
  from.mockImplementation((table: string) => table === 'invoices' ? q : empty);
  return q;
}
const show = (invoiceId?: string, finalPackageSettlement = false) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><QuickCollectSheet open clinicId="clinic-A" invoiceId={invoiceId} finalPackageSettlement={finalPackageSettlement} onOpenChange={vi.fn()} openBillingHubHref="/staff/billing" /></MemoryRouter></QueryClientProvider>);
afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe('reception collection without doctor clinic', () => {
  it.each(['paid', 'sent', 'refunded', 'closed'])('does not collect an apparent balance on a %s invoice', async (status) => {
    query({ data: [{ id: 'invoice-A', clinic_id: 'clinic-A', patient_id: 'patient-A', invoice_number: 'QA-1', invoice_date: '2026-10-24', total_amount: 100, paid_amount: 40, status }], error: null });
    show('invoice-A');
    const button = await screen.findByRole('button', { name: 'Collect ₹0.00' });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(collect).not.toHaveBeenCalled();
  });
  function packageQuery() {
    query({ data: [{ id: 'invoice-A', clinic_id: 'clinic-A', patient_id: 'patient-A', invoice_number: 'QA-1', invoice_date: '2026-10-24', total_amount: 100, paid_amount: 0, status: 'pending' }], error: null });
    const base = from.getMockImplementation();
    const schedule: any = { then: (resolve: any) => Promise.resolve({ data: [{ amount: 40, paid_amount: 0, due_date: '2020-01-01' }, { amount: 60, paid_amount: 0, due_date: '2099-01-01' }], error: null }).then(resolve) };
    for (const m of ['select', 'eq', 'order']) schedule[m] = () => schedule;
    from.mockImplementation((table: string) => table === 'patient_package_installments' ? schedule : base?.(table));
  }
  it('collects only due installments on an intermediate package visit', async () => {
    packageQuery();
    show('invoice-A');
    const button = await screen.findByRole('button', { name: 'Collect ₹40.00' });
    await waitFor(() => expect(button).not.toBeDisabled());
    fireEvent.click(button);
    await waitFor(() => expect(collect).toHaveBeenCalledWith('invoice-A', [{ method: 'cash', amount: 40 }], expect.any(String), {}));
  });
  it('collects the entire balance at final settlement including future installments', async () => {
    packageQuery();
    show('invoice-A', true);
    const button = await screen.findByRole('button', { name: 'Collect ₹100.00' });
    await waitFor(() => expect(button).not.toBeDisabled());
    fireEvent.click(button);
    await waitFor(() => expect(collect).toHaveBeenCalledWith('invoice-A', [{ method: 'cash', amount: 100 }], expect.any(String), {}));
  });
  it('does not add the future installment when splitting the due payment', async () => {
    packageQuery();
    show('invoice-A');
    await screen.findByRole('button', { name: 'Collect ₹40.00' });
    fireEvent.click(screen.getByRole('button', { name: 'upi' }));
    expect(screen.getByLabelText('upi amount')).toHaveValue(null);
    expect(screen.getByRole('button', { name: 'Collect ₹40.00' })).toBeInTheDocument();
  });
  it('requires an explicit full-balance choice to collect future installments', async () => {
    packageQuery();
    show('invoice-A');
    await screen.findByRole('button', { name: 'Collect ₹40.00' });
    fireEvent.change(screen.getByLabelText('cash amount'), { target: { value: '100' } });
    expect(screen.getByRole('button', { name: 'Collect ₹100.00' })).toBeDisabled();
    fireEvent.click(screen.getByRole('switch', { name: 'Collect full balance' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Collect ₹100.00' })).not.toBeDisabled());
  });
  it('opens only the specified invoice in the supplied clinic', async () => {
    const q = query({ data: [{ id: 'invoice-A', clinic_id: 'clinic-A', patient_id: 'patient-A', invoice_number: 'QA-1', invoice_date: '2026-10-24', total_amount: 100, paid_amount: 40, status: 'partially_paid' }], error: null });
    show('invoice-A');
    await screen.findByRole('button', { name: 'Collect ₹60.00' });
    expect(q.eq).toHaveBeenCalledWith('id', 'invoice-A');
    expect(q.eq).toHaveBeenCalledWith('clinic_id', 'clinic-A');
  });
  it('loads the supplied clinic invoice and submits payment using the atomic collector', async () => {
    const q = query({ data: [{ id: 'invoice-A', clinic_id: 'clinic-A', patient_id: 'patient-A', invoice_number: 'QA-1', invoice_date: '2026-10-24', total_amount: 100, paid_amount: 40, status: 'partially_paid', patient: { full_name: 'QA Patient' } }], error: null });
    collect.mockResolvedValue({ paid_amount: 100, total_amount: 100 });
    show();
    fireEvent.click(await screen.findByRole('button', { name: /QA Patient/ }));
    expect(q.eq).toHaveBeenCalledWith('clinic_id', 'clinic-A');
    fireEvent.click(await screen.findByRole('button', { name: 'Collect ₹60.00' }));
    await waitFor(() => expect(collect).toHaveBeenCalledWith('invoice-A', [{ method: 'cash', amount: 60 }], expect.any(String), {}));
  });
  it('allows retry after a load error instead of claiming no invoices', async () => {
    query({ data: null, error: { message: 'access denied' } });
    show();
    await screen.findByRole('alert');
    expect(screen.queryByText('No unpaid invoices found.')).toBeNull();
    query({ data: [], error: null });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByText('No unpaid invoices found.');
  });
});