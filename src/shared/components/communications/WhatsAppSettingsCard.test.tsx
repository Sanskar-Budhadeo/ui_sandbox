import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WhatsAppSettingsCard } from './WhatsAppSettingsCard';

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
};

const { mockToast, mockClinic, mockInvokeWhatsApp, mockSupabase, mockUpdate } = vi.hoisted(() => {
  const toast = vi.fn();
  const clinic = { id: '68cfaff6-54d4-476f-9bba-de38df31e54f', clinic_name: 'Express Clinic' };
  const invoke = vi.fn();
  const updateFn = vi.fn(() => ({
    eq: vi.fn().mockResolvedValue({ error: null })
  }));
  const sb = {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn().mockResolvedValue({
            data: {
              id: 'wa-1',
              clinic_id: '68cfaff6-54d4-476f-9bba-de38df31e54f',
              instance_id: '710722804377',
              api_token: 'tok-1',
              connection_status: 'disconnected',
              is_active: true,
              partner_managed: true,
            },
            error: null
          })
        }))
      })),
      update: updateFn,
      delete: vi.fn(() => ({
        eq: vi.fn().mockResolvedValue({ error: null })
      }))
    }))
  };
  return { mockToast: toast, mockClinic: clinic, mockInvokeWhatsApp: invoke, mockSupabase: sb, mockUpdate: updateFn };
});

vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({ toast: mockToast })
}));

vi.mock('@/hooks/useClinic', () => ({
  useClinic: () => ({
    clinic: mockClinic,
    isClinicOwner: true,
    isClinicAdmin: true,
    loading: false,
  })
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user-1' },
    session: { access_token: 'fake-token' },
    loading: false,
  })
}));

vi.mock('@/lib/invokeWhatsApp', () => ({
  invokeWhatsApp: (...args: any[]) => mockInvokeWhatsApp(...args)
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: mockSupabase
}));

describe('WhatsAppSettingsCard 3-button actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockInvokeWhatsApp.mockResolvedValue({ data: {}, error: null });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  it('renders all 3 instance management buttons when instance is present', async () => {
    render(<WhatsAppSettingsCard />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getByText('Change Phone / Re-scan QR')).toBeInTheDocument();
      expect(screen.getByText('Unlink')).toBeInTheDocument();
      expect(screen.getByText('De-provision')).toBeInTheDocument();
    });
  });

  it('calls logout_instance when Change Phone button is clicked', async () => {
    mockInvokeWhatsApp.mockResolvedValueOnce({ data: { success: true }, error: null });

    render(<WhatsAppSettingsCard />, { wrapper: createWrapper() });
    await waitFor(() => screen.getByText('Change Phone / Re-scan QR'));

    fireEvent.click(screen.getByText('Change Phone / Re-scan QR'));

    expect(mockInvokeWhatsApp).toHaveBeenCalledWith('green-api-partner-manager', {
      body: { action: 'logout_instance', clinic_id: mockClinic.id }
    });
    await waitFor(() => {
      expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({
        title: 'WhatsApp Logged Out'
      }));
    });
  });

  it('calls unlink_instance when Unlink button is clicked', async () => {
    mockInvokeWhatsApp.mockResolvedValueOnce({ data: { success: true }, error: null });

    render(<WhatsAppSettingsCard />, { wrapper: createWrapper() });
    await waitFor(() => screen.getByText('Unlink'));

    fireEvent.click(screen.getByText('Unlink'));

    expect(mockInvokeWhatsApp).toHaveBeenCalledWith('green-api-partner-manager', {
      body: { action: 'unlink_instance', clinic_id: mockClinic.id }
    });
    await waitFor(() => {
      expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({
        title: 'Unlinked'
      }));
    });
  });

  it('calls delete_instance when De-provision button is clicked', async () => {
    mockInvokeWhatsApp.mockResolvedValueOnce({ data: { success: true }, error: null });

    render(<WhatsAppSettingsCard />, { wrapper: createWrapper() });
    await waitFor(() => screen.getByText('De-provision'));

    fireEvent.click(screen.getByText('De-provision'));

    expect(mockInvokeWhatsApp).toHaveBeenCalledWith('green-api-partner-manager', {
      body: { action: 'delete_instance', clinic_id: mockClinic.id, instance_id: '710722804377' }
    });
    await waitFor(() => {
      expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({
        title: 'Disconnected'
      }));
    });
  });

  it('saves manual configuration with resolved cluster host and triggers repair_webhook', async () => {
    mockInvokeWhatsApp.mockResolvedValueOnce({ data: { success: true }, error: null });

    render(<WhatsAppSettingsCard />, { wrapper: createWrapper() });
    await waitFor(() => screen.getByText('Edit credentials'));

    fireEvent.click(screen.getByText('Edit credentials'));

    const instanceInput = screen.getByLabelText('Instance ID');
    const tokenInput = screen.getByLabelText('API Token');

    fireEvent.change(instanceInput, { target: { value: '7107999888' } });
    fireEvent.change(tokenInput, { target: { value: 'test-token-123' } });

    fireEvent.click(screen.getByText('Save WhatsApp settings'));

    await waitFor(() => {
      expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({
        instance_id: '7107999888',
        api_token: 'test-token-123',
        api_url: 'https://7107.api.greenapi.com',
      }));
    });

    await waitFor(() => {
      expect(mockInvokeWhatsApp).toHaveBeenCalledWith('green-api-partner-manager', {
        body: {
          action: 'repair_webhook',
          clinic_id: mockClinic.id,
          instance_id: '7107999888'
        }
      });
    });
  });

  it('displays parsed error message when repair_webhook fails', async () => {
    mockInvokeWhatsApp.mockImplementation(async (_fnName: string, options: any) => {
      if (options?.body?.action === 'repair_webhook') {
        const error: any = new Error('Edge Function returned a non-2xx status code');
        error.name = 'FunctionsHttpError';
        error.context = {
          clone: () => ({
            json: async () => ({ error: 'Invalid API Token for instance 710722804377' })
          })
        };
        throw error;
      }
      return { data: { success: true }, error: null };
    });

    render(<WhatsAppSettingsCard />, { wrapper: createWrapper() });
    await waitFor(() => screen.getByText('Edit credentials'));

    fireEvent.click(screen.getByText('Edit credentials'));
    fireEvent.click(screen.getByText('Save WhatsApp settings'));

    await waitFor(() => {
      expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({
        title: 'Webhook Sync Notice',
        description: 'Invalid API Token for instance 710722804377',
        variant: 'destructive'
      }));
    });
  });
});
