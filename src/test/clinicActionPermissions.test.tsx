import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'staff' } }) }));
import { useClinicActionPermissions } from '@/hooks/useClinicActionPermissions';
import { CANONICAL_ROLE_DEFAULTS } from '@/hooks/useRolePermissions';
it('Doctor billing defaults allow viewing and creating without editing or deleting', () => {
  expect(CANONICAL_ROLE_DEFAULTS.doctor.billing).toEqual({ can_view: true, can_create: true, can_edit: false, can_delete: false });
});
async function permissions(data: Record<string, boolean>) {
  rpc.mockResolvedValue({ data, error: null });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const hook = renderHook(() => useClinicActionPermissions('clinic-A'), { wrapper });
  await waitFor(() => expect(hook.result.current.loading).toBe(false));
  const value = hook.result.current;
  hook.unmount(); client.clear(); return value;
}
it('View-only cannot create, edit, or delete invoices', async () => {
  expect(await permissions({ billing_view: true })).toMatchObject({ canViewBilling: true, canCreateInvoice: false, canEditInvoice: false, canDeleteInvoice: false });
});
it('Create-only does not enable editing or deletion', async () => {
  expect(await permissions({ billing_create: true })).toMatchObject({ canCreateInvoice: true, canEditInvoice: false, canDeleteInvoice: false });
});
it('Edit allows creation when granted by the server, without deletion', async () => {
  expect(await permissions({ billing_create: true, billing_edit: true })).toMatchObject({ canCreateInvoice: true, canEditInvoice: true, canDeleteInvoice: false });
});
it('Delete is independent from create and edit', async () => {
  expect(await permissions({ billing_delete: true })).toMatchObject({ canCreateInvoice: false, canEditInvoice: false, canDeleteInvoice: true });
});
it('Doctors and therapists cannot record expenses without an authoritative grant', async () => {
  expect((await permissions({ expense_create: false })).canRecordExpense).toBe(false);
});