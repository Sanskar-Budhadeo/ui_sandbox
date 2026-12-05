import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ saved: null as any }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => {
  const query: any = {};
  query.select = query.eq = () => query;
  query.update = (payload: any) => { state.saved = payload; return query; };
  query.single = async () => ({ data: { id: 'procedure', checkin_steps_override: null, protocol_steps: null }, error: null });
  return query;
} } }));
vi.mock('@/lib/procedureCheckInConfig', async importOriginal => {
  const actual = await importOriginal<any>();
  return { ...actual, loadCheckInConfig: async () => actual.DEFAULT_CHECKIN_CONFIG };
});
import { ProcedureWorkflowEditor } from '@/clinic-admin/components/procedure-form/ProcedureWorkflowEditor';
afterEach(cleanup);
it('saves clinic-scoped procedure overrides and editable protocol choices together', async () => {
  render(<QueryClientProvider client={new QueryClient()}><ProcedureWorkflowEditor clinicId="clinic" procedureId="procedure" /></QueryClientProvider>);
  await screen.findByRole('switch', { name: 'Use clinic check-in defaults' });
  fireEvent.click(screen.getByRole('switch', { name: 'Use clinic check-in defaults' }));
  fireEvent.click(screen.getByRole('switch', { name: 'OTP verification' }));
  fireEvent.click(screen.getByRole('switch', { name: 'Use existing doctor checklist' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add step' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Step 1 title' }), { target: { value: 'Prepare treatment area' } });
  fireEvent.click(screen.getByRole('switch', { name: 'Required' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save workflow & protocol' }));
  await waitFor(() => expect(state.saved.checkin_steps_override.steps.otp).toBe(false));
  expect(state.saved.protocol_steps[0]).toMatchObject({ label: 'Prepare treatment area', required: false, is_active: true, order: 0 });
});