import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockNavigate, mockInsert, mockUpdate } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockInsert: vi.fn().mockResolvedValue({ error: null }),
  mockUpdate: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('@/staff/hooks/useStaffAuth', () => ({
  useStaffAuth: () => ({
    user: { id: 'staff-user-1' },
    staffProfile: {
      id: 'staff-1',
      user_id: 'staff-user-1',
      doctor_id: '',
      branch_id: 'branch-1',
      clinic_id: 'clinic-1',
      email: 'desk@clinic.com',
      full_name: 'Samir Rao',
      staff_role: 'front_desk',
      phone: '+91 90000 00003',
      is_active: true,
    },
    loading: false,
    logout: vi.fn(),
  }),
}));

vi.mock('@/contexts/BranchContext', () => ({
  useOptionalBranchContext: () => ({ selectedBranchId: 'branch-1' }),
}));

vi.mock('@/hooks/useRouteAccess', () => ({
  useRouteAccess: () => ({ isRouteEnabled: () => true, loading: false }),
}));

vi.mock('@/staff/hooks/useStaffPendingTasks', () => ({
  useStaffPendingTasks: () => ({
    role: 'front_desk',
    loading: false,
    refresh: vi.fn(),
    tasks: [
      {
        id: 'check-in',
        title: '2 patients are waiting to be checked in',
        hint: 'Mark them as arrived so the doctor sees them in the queue.',
        count: 2,
        actionLabel: 'Open today’s queue',
        to: '/staff/front-desk',
        tone: 'urgent',
      },
    ],
  }),
}));

vi.mock('@/integrations/supabase/client', () => {
  const makeChain = (tableName: string) => {
    const res =
      tableName === 'clinic_branches'
        ? { data: { id: 'branch-1', branch_name: 'Main Flagship Branch', city: 'Mumbai' }, error: null }
        : { data: [], count: 0, error: null };

    const p: any = new Proxy(Promise.resolve(res), {
      get(target, prop) {
        if (prop === 'then' || prop === 'catch' || prop === 'finally') {
          return target[prop].bind(target);
        }
        if (prop === 'insert') {
          return (payload: unknown) => {
            mockInsert(tableName, payload);
            return Promise.resolve({ error: null });
          };
        }
        if (prop === 'update') {
          return (payload: unknown) => {
            mockUpdate(tableName, payload);
            return p;
          };
        }
        return () => p;
      },
    });
    return p;
  };
  return {
    supabase: {
      from: (table: string) => makeChain(table),
      rpc: vi.fn().mockResolvedValue({ data: [], error: null }),
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'staff-user-1' } } }),
        signOut: vi.fn().mockResolvedValue({ error: null }),
      },
      channel: () => ({ on: () => ({ subscribe: () => ({}) }) }),
      removeChannel: vi.fn(),
    },
  };
});

import StaffOverview from '@/staff/pages/StaffOverview';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const renderOverview = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <StaffOverview />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe('StaffOverview Emerald Noir Redesign (STF-002)', () => {
  it('renders Emerald Noir command header, KPI strip, and >=48px touch controls', () => {
    renderOverview();

    expect(screen.getByText(/Welcome, Samir Rao/i)).toBeInTheDocument();

    const openStationBtn = screen.getByRole('button', { name: /Open Front Desk/i });
    const updateBtn = screen.getByRole('button', { name: /^Update$/i });
    const printBtn = screen.getByRole('button', { name: /^Print$/i });
    const searchInput = screen.getByLabelText(/Search workflows/i);

    expect(openStationBtn.className).toContain('min-h-[48px]');
    expect(updateBtn.className).toContain('min-h-[48px]');
    expect(printBtn.className).toContain('min-h-[48px]');
    expect(searchInput.className).toContain('min-h-[48px]');

    fireEvent.click(openStationBtn);
    expect(mockNavigate).toHaveBeenCalledWith('/staff/front-desk');
  });

  it('filters workflows via search and opens selected destination', () => {
    renderOverview();

    const searchInput = screen.getByLabelText(/Search workflows/i);
    fireEvent.change(searchInput, { target: { value: 'Quick Register' } });

    expect(screen.getByText('Quick Register')).toBeInTheDocument();
    const openBtns = screen.getAllByRole('button', { name: /^Open$/i });
    fireEvent.click(openBtns[0]);
    expect(mockNavigate).toHaveBeenCalledWith('/staff/quick-register');
  });

  it('submits a quick shift handover note into shift_handovers', async () => {
    renderOverview();

    const noteInput = screen.getByPlaceholderText(/Write a brief shift update/i);
    fireEvent.change(noteInput, { target: { value: 'Laser room B restocked before afternoon shift.' } });

    const submitBtn = screen.getByRole('button', { name: /Submit Shift Note/i });
    expect(submitBtn.className).toContain('min-h-[48px]');
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockInsert).toHaveBeenCalledWith(
        'shift_handovers',
        expect.objectContaining({
          clinic_id: 'clinic-1',
          branch_id: 'branch-1',
          notes: 'Laser room B restocked before afternoon shift.',
        }),
      );
    });
  });
});
