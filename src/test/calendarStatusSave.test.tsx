import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { DEFAULT_CALENDAR_STATUSES } from '@/lib/appointmentStatusSettings';
const { update, stored } = vi.hoisted(() => ({ update: vi.fn(), stored: { settings: { wallet_enabled: true, intake_auto_send_enabled: true } } }));
vi.mock('@/hooks/useAppointmentStatuses', () => ({ useAppointmentStatuses: () => ({ allStatuses: DEFAULT_CALENDAR_STATUSES, isLoading: false, error: null }) }));
vi.mock('@/clinic-admin/hooks/useClinicSettingsPermission', () => ({ useClinicSettingsPermission: () => ({ canEdit: true, loading: false }) }));
vi.mock('@/lib/audit/clinicSettingsAudit', () => ({ logClinicSettingsChange: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({
  select: () => ({ eq: () => ({ single: async () => ({ data: stored, error: null }) }) }),
  update: (payload: unknown) => { update(payload); return { eq: async () => ({ error: null }) }; },
}) } }));
import { CalendarStatusSettingsCard } from '@/clinic-admin/components/settings/CalendarStatusSettingsCard';

it('saving clinic appearance preserves wallet and intake settings and never rewrites global statuses', async () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(<QueryClientProvider client={qc}><CalendarStatusSettingsCard clinicId="clinic-A" /></QueryClientProvider>);
  fireEvent.change(screen.getByLabelText('booked label'), { target: { value: 'Reserved' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save statuses' }));
  await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
  expect(update.mock.calls[0][0]).toMatchObject({ settings: { wallet_enabled: true, intake_auto_send_enabled: true, appointment_status_colors: { booked: { status_name: 'Reserved' } } } });
  expect(update.mock.calls[0][0].settings.appointment_status_colors.completed).not.toHaveProperty('is_terminal');
  view.unmount(); qc.clear();
});