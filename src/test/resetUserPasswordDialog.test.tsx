import React from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: { invoke },
  },
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

import { ResetUserPasswordDialog } from '@/admin/components/ResetUserPasswordDialog';
import { toast } from 'sonner';

describe('ResetUserPasswordDialog', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
  });

  afterEach(() => {
    cleanup();
  });

  const targetDoctor = {
    user_id: 'doc-user-123',
    full_name: 'Clark Kent',
    email: 'kent@gmail.com',
  };

  it('renders target account details and password options', () => {
    render(
      <QueryClientProvider client={queryClient}>
        <ResetUserPasswordDialog
          open={true}
          onOpenChange={vi.fn()}
          user={targetDoctor}
          userType="Doctor"
        />
      </QueryClientProvider>
    );

    expect(screen.getByText('Change Doctor Password')).toBeInTheDocument();
    expect(screen.getAllByText('Clark Kent').length).toBeGreaterThan(0);
    expect(screen.getByText('kent@gmail.com')).toBeInTheDocument();
    expect(screen.getByText('Auto-generate (Temporary)')).toBeInTheDocument();
    expect(screen.getByText('Set Custom Password')).toBeInTheDocument();
  });

  it('successfully generates temporary password in auto mode and shows result', async () => {
    invoke.mockResolvedValueOnce({
      data: {
        success: true,
        temporary_password: 'tempPassword123!',
        message: 'Temporary password generated successfully for Clark Kent.',
      },
      error: null,
    });

    render(
      <QueryClientProvider client={queryClient}>
        <ResetUserPasswordDialog
          open={true}
          onOpenChange={vi.fn()}
          user={targetDoctor}
          userType="Doctor"
        />
      </QueryClientProvider>
    );

    const generateBtn = screen.getByRole('button', { name: 'Generate & Reset' });
    fireEvent.click(generateBtn);

    await waitFor(() => {
      expect(invoke).toHaveBeenCalledWith('reset-user-password', {
        body: {
          user_id: 'doc-user-123',
        },
      });
      expect(toast.success).toHaveBeenCalledWith('Temporary password generated successfully for Clark Kent.');
      expect(screen.getByText('Password Successfully Updated')).toBeInTheDocument();
      expect(screen.getByText('tempPassword123!')).toBeInTheDocument();
    });
  });

  it('extracts user-friendly edge function error message when response fails', async () => {
    const mockError = {
      message: 'Edge Function returned a non-2xx status code',
      context: {
        json: async () => ({ error: 'Deployment officers can only reset passwords for verified clinic members' }),
      },
    };

    invoke.mockResolvedValueOnce({
      data: null,
      error: mockError,
    });

    render(
      <QueryClientProvider client={queryClient}>
        <ResetUserPasswordDialog
          open={true}
          onOpenChange={vi.fn()}
          user={targetDoctor}
          userType="Doctor"
        />
      </QueryClientProvider>
    );

    const generateBtn = screen.getByRole('button', { name: 'Generate & Reset' });
    fireEvent.click(generateBtn);

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Deployment officers can only reset passwords for verified clinic members');
    });
  });
});
