import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
const state = vi.hoisted(() => ({ resolvers: [] as Array<(response: unknown) => void> }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => {
  const pending = new Promise(resolve => state.resolvers.push(resolve));
  const q: any = { select: () => q, eq: () => q, order: () => q, then: pending.then.bind(pending) }; return q;
} } }));
import { RetentionPoliciesDialog } from '@/doctor/components/settings/RetentionPoliciesDialog';
afterEach(() => { cleanup(); state.resolvers = []; });
it('AT-13 opens retention rules and ignores an old request after reopen', async () => {
  render(<RetentionPoliciesDialog />);
  fireEvent.click(screen.getByRole('button', { name: 'Manage Retention' }));
  await waitFor(() => expect(state.resolvers.length).toBe(1));
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  fireEvent.click(screen.getByRole('button', { name: 'Manage Retention' }));
  await waitFor(() => expect(state.resolvers.length).toBe(2));
  state.resolvers[1]({ data: [{ id: 'new', label: 'Clinical records', data_class: 'clinical', retention_days: 365, notes: null }], error: null });
  await screen.findByText('Clinical records');
  state.resolvers[0]({ data: [{ id: 'old', label: 'Old policy', data_class: 'old', retention_days: 30, notes: null }], error: null });
  await new Promise(resolve => setTimeout(resolve, 10));
  expect(screen.queryByText('Old policy')).toBeNull();
  expect(screen.getByText('Clinical records')).toBeTruthy();
});