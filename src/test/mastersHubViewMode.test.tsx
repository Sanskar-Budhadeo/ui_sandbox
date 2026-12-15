import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MASTER_GROUPS,
  MASTERS_CATALOG,
  MASTERS_CATALOG_MAP,
} from '@/clinic-admin/lib/mastersCatalogMeta';
import { useMastersViewMode } from '@/clinic-admin/hooks/useMastersViewMode';
import { ModernMastersView } from '@/clinic-admin/components/masters/ModernMastersView';
import {
  ClinicAdminHeaderActionsProvider,
  useClinicAdminHeaderActions,
} from '@/clinic-admin/hooks/useClinicAdminHeaderActions';

const { MOCK_CLINIC, mockProcedures } = vi.hoisted(() => ({
  MOCK_CLINIC: {
    id: 'clinic-1',
    clinic_name: 'Aurora Skin & Wellness Clinic',
    clinic_code: 'AURORA',
    clinic_logo_url: 'https://cdn.example.com/aurora-logo.png',
  },
  mockProcedures: [
    {
      id: 'proc-1',
      procedure_name: 'PRP Hair Restoration',
      category: 'Hair',
      duration_minutes: 60,
      base_price: 6500,
      is_active: true,
      requires_scan: false,
      doctor_id: 'doc-1',
    },
  ],
}));

vi.mock('@/hooks/useClinic', () => ({
  useClinic: () => ({
    clinic: MOCK_CLINIC,
    loading: false,
    refetch: vi.fn(),
  }),
}));

vi.mock('@/clinic-admin/hooks/useClinicAdminAuth', () => ({
  useClinicAdminAuth: () => ({
    clinicId: MOCK_CLINIC.id,
    user: { id: 'admin-1' },
  }),
}));

vi.mock('@/hooks/useLookupValues', () => ({
  useLookupValues: () => ({ data: [], isLoading: false }),
}));

vi.mock('@/clinic-admin/hooks/useEmbeddingStatus', () => ({
  useEmbeddingStatus: () => ({
    nullCount: 0,
    readyCount: 4,
    totalCount: 4,
    allReady: true,
    refetch: vi.fn(),
  }),
}));

vi.mock('@/clinic-admin/hooks/useAiSearch', () => ({
  useAiSearch: () => ({
    search: vi.fn(),
    results: null,
    loading: false,
    error: null,
    clearResults: vi.fn(),
  }),
}));

function makeSupabaseChain(rows: unknown[] = []) {
  const chain: Record<string, any> = {
    select: () => chain,
    eq: () => chain,
    or: () => chain,
    in: () => chain,
    is: () => chain,
    not: () => chain,
    order: () => chain,
    range: () => chain,
    limit: () => chain,
    maybeSingle: async () => ({ data: null, error: null }),
    single: async () => ({ data: null, error: null }),
    then: (resolve: (val: { data: unknown[]; count: number; error: null }) => void) =>
      Promise.resolve({ data: rows, count: rows.length, error: null }).then(resolve),
  };
  return chain;
}

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      if (table === 'doctor_profiles') {
        return makeSupabaseChain([
          { user_id: 'doc-1', specialization: 'Dermatology', profiles: { full_name: 'Dr. Mehta' } },
        ]);
      }
      if (table === 'clinic_procedures') return makeSupabaseChain(mockProcedures);
      if (table === 'clinic_branches') {
        return makeSupabaseChain([{ id: 'branch-1', branch_name: 'Main Branch', is_active: true }]);
      }
      return makeSupabaseChain([]);
    },
    functions: { invoke: vi.fn().mockResolvedValue({ data: null, error: null }) },
    rpc: vi.fn().mockResolvedValue({ data: [], error: null }),
  },
}));

import ClinicAdminProcedures from '@/clinic-admin/pages/ClinicAdminProcedures';
import UnifiedMastersHub from '@/clinic-admin/pages/UnifiedMastersHub';

const ViewModeProbe: React.FC<{ label?: string }> = ({ label = 'probe' }) => {
  const { viewMode, toggleViewMode, isModern } = useMastersViewMode();
  return (
    <button type="button" data-testid={label} onClick={toggleViewMode}>
      {viewMode}:{String(isModern)}
    </button>
  );
};

const HeaderActionsProbe: React.FC = () => {
  const { actions } = useClinicAdminHeaderActions();
  return <div data-testid="top-header-actions">{actions ?? 'NONE'}</div>;
};

function renderWithProviders(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <ClinicAdminHeaderActionsProvider>
          <HeaderActionsProbe />
          {ui}
        </ClinicAdminHeaderActionsProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe('Masters Hub Optimization & 3-Dots Navigation', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('indexes every MASTER_GROUPS tab across all 4 groups into MASTERS_CATALOG', () => {
    const totalGroupTabs = MASTER_GROUPS.reduce((sum, g) => sum + g.tabs.length, 0);
    expect(totalGroupTabs).toBe(25);
    expect(MASTERS_CATALOG).toHaveLength(totalGroupTabs);

    for (const g of MASTER_GROUPS) {
      for (const tab of g.tabs) {
        const entry = MASTERS_CATALOG_MAP.get(`${g.group}/${tab.value}`);
        expect(entry, `Missing catalog entry for ${g.group}/${tab.value}`).toBeDefined();
        expect(entry?.label).toBe(tab.label);
        expect(entry?.icon).toBeDefined();
        expect(entry?.summary.length).toBeGreaterThan(10);
      }
    }
  });

  it('persists viewMode toggle and syncs sibling consumers', () => {
    render(
      <>
        <ViewModeProbe label="first" />
        <ViewModeProbe label="second" />
      </>,
    );

    expect(screen.getByTestId('first')).toHaveTextContent('modern:true');
    expect(screen.getByTestId('second')).toHaveTextContent('modern:true');

    fireEvent.click(screen.getByTestId('first'));

    expect(localStorage.getItem('medikno.clinicAdmin.mastersViewMode')).toBe('classic');
    expect(screen.getByTestId('first')).toHaveTextContent('classic:false');
    expect(screen.getByTestId('second')).toHaveTextContent('classic:false');

    fireEvent.click(screen.getByTestId('second'));
    expect(localStorage.getItem('medikno.clinicAdmin.mastersViewMode')).toBe('modern');
  });

  it('renders ModernMastersView with warm off-white canvas, Reports green 3-dots hover menus, and individual icons', async () => {
    const onSelectTab = vi.fn();
    const { container } = render(
      <ModernMastersView
        activeGroup="Clinical"
        activeTab="procedures"
        clinicName={MOCK_CLINIC.clinic_name}
        clinicLogoUrl={MOCK_CLINIC.clinic_logo_url}
        onSelectTab={onSelectTab}
        onSwitchToClassic={vi.fn()}
        renderContent={() => <div>Active Tab Body</div>}
      />,
    );

    const themeRoot = container.querySelector('.clinic-settings-report-theme');
    expect(themeRoot).not.toBeNull();
    expect(themeRoot?.className).toContain('bg-[#FCFCFB]');
    expect(container.querySelector('.masters-compact-tables')).not.toBeNull();

    // Verify full-height left aside and clean borders
    const aside = container.querySelector('aside');
    expect(aside?.className).toContain('border-stone-200');
    expect(aside?.className).toContain('md:w-[292px]');

    // Verify 3-dots trigger uses Reports emerald-600 hover
    const clinicalDots = screen.getByRole('button', { name: 'Clinical options' });
    expect(clinicalDots.className).toContain('hover:bg-emerald-600');

    // Hover over 3-dots to populate all 12 Clinical sub-masters with individual icons
    fireEvent.mouseEnter(clinicalDots);
    const clinicalMenu = await screen.findByRole('menu', { name: 'Clinical menu' });
    expect(clinicalMenu).toBeInTheDocument();

    const menuButtons = clinicalMenu.querySelectorAll('button[role="menuitem"]');
    expect(menuButtons.length).toBe(12);
    menuButtons.forEach((btn) => {
      expect(btn.querySelector('svg')).not.toBeNull();
    });

    const packagesItem = Array.from(menuButtons).find((b) =>
      b.textContent?.includes('Packages'),
    ) as HTMLElement;
    expect(packagesItem).toBeTruthy();
    fireEvent.click(packagesItem);
    expect(onSelectTab).toHaveBeenCalledWith('Clinical', 'packages');

    // Filter masters narrows matching categories cleanly
    fireEvent.change(screen.getByLabelText('Filter masters'), { target: { value: 'rx' } });
    expect(screen.getByRole('button', { name: 'Pharmacy options' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Catalog options' })).not.toBeInTheDocument();
  });

  it('clears top header actions and eliminates duplicate buttons when ClinicAdminProcedures is embedded', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { rerender } = render(
      <MemoryRouter>
        <QueryClientProvider client={qc}>
          <ClinicAdminHeaderActionsProvider>
            <HeaderActionsProbe />
            <ClinicAdminProcedures embedded />
          </ClinicAdminHeaderActionsProvider>
        </QueryClientProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('top-header-actions')).toHaveTextContent('NONE');
    });
    expect(await screen.findByText('PRP Hair Restoration')).toBeInTheDocument();

    // Only ONE Add Procedure, Bulk Upload, Bulk forms & care, and Load standard masters button
    expect(screen.getAllByRole('button', { name: /Add Procedure/i })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /Load standard masters/i })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /Bulk Upload/i })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /Bulk forms & care/i })).toHaveLength(1);

    // Classic mode restores outer header actions cleanly
    rerender(
      <MemoryRouter>
        <QueryClientProvider client={qc}>
          <ClinicAdminHeaderActionsProvider>
            <HeaderActionsProbe />
            <ClinicAdminProcedures embedded={false} />
          </ClinicAdminHeaderActionsProvider>
        </QueryClientProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('top-header-actions')).toHaveTextContent('Load standard masters');
    });
  });

  it('toggles UnifiedMastersHub cleanly between Optimized View and Classic View', async () => {
    await act(async () => {
      renderWithProviders(<UnifiedMastersHub />);
    });

    expect(await screen.findByLabelText('Filter masters')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Classic View/i })).toBeInTheDocument();
    expect(screen.getByTestId('top-header-actions')).toHaveTextContent('NONE');

    fireEvent.click(screen.getByRole('button', { name: /Classic View/i }));

    expect(await screen.findByRole('button', { name: /Switch to Optimized View/i })).toBeInTheDocument();
    expect(localStorage.getItem('medikno.clinicAdmin.mastersViewMode')).toBe('classic');

    fireEvent.click(screen.getByRole('button', { name: /Switch to Optimized View/i }));

    expect(await screen.findByLabelText('Filter masters')).toBeInTheDocument();
    expect(localStorage.getItem('medikno.clinicAdmin.mastersViewMode')).toBe('modern');
  });
});
