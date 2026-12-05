import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ClinicConnectionPanel } from './ClinicConnectionPanel';

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock('@/lib/invokeWhatsApp', () => ({ invokeWhatsApp: invoke }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const clinicA = '68cfaff6-54d4-476f-9bba-de38df31e54f';
const clinicB = 'bf38fa54-bbf6-4cb3-aaf8-c126157d0b20';
function wrapper({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>;
}
beforeEach(() => {
  invoke.mockReset();
  invoke.mockResolvedValue({ data: { state: 'authorized', healthy: true, phone_authorized: true }, error: null });
});

describe('Unified clinic connection actions', () => {
  it('sends diagnosis, QR and repair actions only for the chosen clinic', async () => {
    render(<ClinicConnectionPanel clinicId={clinicA}/>, { wrapper });
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('green-api-partner-manager', { body: { action: 'diagnose_webhook', clinic_id: clinicA } }));
    fireEvent.click(screen.getByRole('button', { name: 'Pair / refresh QR' }));
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('green-api-partner-manager', { body: expect.objectContaining({ action: 'get_qr', clinic_id: clinicA }) }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Repair connection' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Repair connection' }));
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('green-api-partner-manager', { body: expect.objectContaining({ action: 'repair_webhook', clinic_id: clinicA }) }));
    expect(invoke.mock.calls.every(([, options]) => options.body.clinic_id === clinicA)).toBe(true);
  });
  it('does not keep previous clinic data when the selected clinic changes', async () => {
    const view = render(<ClinicConnectionPanel key={clinicA} clinicId={clinicA}/>, { wrapper });
    await waitFor(() => expect(invoke).toHaveBeenCalled());
    view.rerender(<ClinicConnectionPanel key={clinicB} clinicId={clinicB}/>);
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('green-api-partner-manager', { body: { action: 'diagnose_webhook', clinic_id: clinicB } }));
    fireEvent.click(screen.getByRole('button', { name: 'Repair connection' }));
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('green-api-partner-manager', { body: expect.objectContaining({ action: 'repair_webhook', clinic_id: clinicB }) }));
  });
  it('clinic setup requests do not provision paid instances', async () => {
    render(<ClinicConnectionPanel clinicId={clinicA}/>, { wrapper });
    fireEvent.click(screen.getByRole('button', { name: 'Request WhatsApp setup' }));
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('green-api-partner-manager', { body: expect.objectContaining({ action: 'request_instance', clinic_id: clinicA }) }));
    expect(invoke.mock.calls.some(([, options]) => options.body.action === 'provision_instance')).toBe(false);
  });
  it('requires confirmation before an admin creates a paid instance', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<ClinicConnectionPanel clinicId={clinicA} admin/>, { wrapper });
    fireEvent.click(screen.getByRole('button', { name: 'Create instance' }));
    expect(invoke.mock.calls.some(([, options]) => options.body.action === 'provision_instance')).toBe(false);
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: 'Create instance' }));
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('green-api-partner-manager', { body: expect.objectContaining({ action: 'provision_instance', clinic_id: clinicA, tariff: 'standard' }) }));
    confirm.mockRestore();
  });
});