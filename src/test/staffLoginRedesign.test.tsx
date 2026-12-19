import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const { mockNavigate, mockLogin, mockResetPasswordForEmail, mockIsMobile } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockLogin: vi.fn(),
  mockResetPasswordForEmail: vi.fn(),
  mockIsMobile: { value: false },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('@/staff/hooks/useStaffAuth', () => ({
  useStaffAuth: () => ({ login: mockLogin }),
}));

vi.mock('@/contexts/TenantContext', () => ({
  useTenant: () => ({ tenant: null, loading: false }),
}));

vi.mock('@/hooks/useMobileDetection', () => ({
  useMobileDetection: () => ({
    isMobile: mockIsMobile.value,
    isTablet: false,
    isDesktop: !mockIsMobile.value,
  }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      resetPasswordForEmail: mockResetPasswordForEmail,
    },
  },
}));

import { StaffLogin } from '@/staff/pages/StaffLogin';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  mockIsMobile.value = false;
});

describe('StaffLogin Emerald Noir Redesign (STF-001)', () => {
  it('renders desktop/tablet Emerald Noir shell with >=48px touch targets', () => {
    render(
      <MemoryRouter>
        <StaffLogin />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /Front Desk/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Staff Sign In/i })).toBeInTheDocument();

    const emailInput = screen.getByLabelText(/Work Email/i);
    const passwordInput = screen.getByLabelText(/^Password$/i);
    const toggleBtn = screen.getByRole('button', { name: /Show password/i });
    const forgotBtn = screen.getByRole('button', { name: /Forgot password\?/i });
    const submitBtn = screen.getByRole('button', { name: /Sign In to Workstation/i });

    expect(emailInput.className).toContain('min-h-[48px]');
    expect(passwordInput.className).toContain('min-h-[48px]');
    expect(toggleBtn.className).toContain('min-h-[48px]');
    expect(forgotBtn.className).toContain('min-h-[48px]');
    expect(submitBtn.className).toContain('min-h-[48px]');

    fireEvent.click(toggleBtn);
    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: /Hide password/i })).toBeInTheDocument();
  });

  it('logs in branch_staff users and rejects non-staff users', async () => {
    mockLogin.mockResolvedValueOnce({
      user: { id: 'u1', user_metadata: { user_type: 'branch_staff' } },
    });

    render(
      <MemoryRouter>
        <StaffLogin />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Work Email/i), { target: { value: 'desk@clinic.com' } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In to Workstation/i }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith('desk@clinic.com', 'secret123');
      expect(mockNavigate).toHaveBeenCalledWith('/staff/calendar', { replace: true });
    });

    cleanup();
    vi.clearAllMocks();
    mockLogin.mockResolvedValueOnce({
      user: { id: 'u2', user_metadata: { user_type: 'consumer' } },
    });

    render(
      <MemoryRouter>
        <StaffLogin />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Work Email/i), { target: { value: 'patient@clinic.com' } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In to Workstation/i }));

    await waitFor(() => {
      expect(screen.getByText(/This login is for staff members only/i)).toBeInTheDocument();
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('supports password reset and renders responsive mobile sheet layout', async () => {
    mockIsMobile.value = true;
    mockResetPasswordForEmail.mockResolvedValueOnce({ error: null });

    render(
      <MemoryRouter>
        <StaffLogin />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /Staff Login/i })).toBeInTheDocument();
    const submitBtn = screen.getByRole('button', { name: /Sign In to Workstation/i });
    expect(submitBtn.className).toContain('min-h-[48px]');

    fireEvent.change(screen.getByLabelText(/Work Email/i), { target: { value: 'nurse@clinic.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Forgot password\?/i }));

    await waitFor(() => {
      expect(mockResetPasswordForEmail).toHaveBeenCalledWith('nurse@clinic.com', {
        redirectTo: `${window.location.origin}/reset-password`,
      });
    });
  });
});
