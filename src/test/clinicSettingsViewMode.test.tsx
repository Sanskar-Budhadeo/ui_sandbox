import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SETTINGS_GROUPS } from '@/clinic-admin/lib/settingsNavigation';
import { SETTINGS_CATALOG, SETTINGS_CATALOG_MAP } from '@/clinic-admin/lib/settingsCatalogMeta';
import { useClinicSettingsViewMode } from '@/clinic-admin/hooks/useClinicSettingsViewMode';
import { ModernClinicSettingsView } from '@/clinic-admin/components/settings/ModernClinicSettingsView';
import {
  ClinicAdminHeaderActionsProvider,
  useClinicAdminHeaderActions,
} from '@/clinic-admin/hooks/useClinicAdminHeaderActions';

const {
  MOCK_CLINIC,
  mockRefetch,
  mockUpsertAlert,
  mockAlertRow,
  mockInvoke,
} = vi.hoisted(() => ({
  MOCK_CLINIC: {
    id: 'clinic-1',
    clinic_name: 'Aurora Skin & Wellness Clinic',
    clinic_code: 'AURORA',
    address: '100 Linking Rd, Mumbai',
    phone: '+919876543210',
    email: 'care@aurora.test',
    clinic_logo_url: 'https://cdn.example.com/aurora-logo.png',
    gstin: '27AAAAA0000A1Z5',
    state_code: '27',
    google_maps_url: 'https://maps.google.com/?q=Aurora',
    settings: {
      require_patient_dob: true,
      billing_address: 'Billing Wing, Mumbai',
      google_maps_url: 'https://maps.google.com/?q=Aurora',
    },
  },
  mockRefetch: vi.fn(),
  mockUpsertAlert: vi.fn(),
  mockInvoke: vi.fn(),
  mockAlertRow: {
    id: 'alert-1',
    clinic_id: 'clinic-1',
    low_stock_enabled: true,
    low_stock_threshold_multiplier: 1.5,
    expiry_alert_enabled: true,
    expiry_alert_days: [30, 15, 7],
    notification_channels: ['email', 'whatsapp'],
    recipient_emails: ['ops@aurora.test'],
    recipient_phones: ['+919876543210'],
    daily_digest_enabled: false,
    digest_time: '09:00:00',
  },
}));

vi.mock('@/hooks/useClinic', () => ({
  useClinic: () => ({
    clinic: MOCK_CLINIC,
    licenseTier: { tier_label: 'Pro', max_branches: 5, max_kiosks: 4, description: 'Multi-branch plan' },
    refetch: mockRefetch,
  }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      if (table === 'clinic_alert_settings') {
        return {
          select: () => ({
            eq: () => ({
              single: async () => ({ data: mockAlertRow, error: null }),
            }),
          }),
          upsert: (payload: unknown) => {
            mockUpsertAlert(payload);
            return Promise.resolve({ error: null });
          },
        };
      }
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
        storage: { from: () => ({ remove: async () => ({ error: null }) }) },
      };
    },
    functions: {
      invoke: mockInvoke,
    },
    storage: {
      from: () => ({ remove: async () => ({ error: null }) }),
    },
  },
}));

import ClinicSettings from '@/clinic-admin/pages/ClinicSettings';
import ClinicSettingsHub from '@/clinic-admin/pages/ClinicSettingsHub';
import AlertSettings from '@/clinic-admin/pages/AlertSettings';
import { ChangePasswordCard } from '@/clinic-admin/components/other-settings/ChangePasswordCard';
import { LetterheadPreview } from '@/clinic-admin/components/onboarding/LetterheadPreview';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function ViewModeProbe({ label }: { label: string }) {
  const { viewMode, toggleViewMode, isModern } = useClinicSettingsViewMode();
  return (
    <button type="button" data-testid={`probe-${label}`} onClick={toggleViewMode}>
      {`${viewMode}:${isModern}`}
    </button>
  );
}

function HeaderActionsInspector() {
  const { actions } = useClinicAdminHeaderActions();
  return <div data-testid="header-actions-slot">{actions}</div>;
}

describe('Clinic Settings UI optimization & view switcher', () => {
  beforeEach(() => {
    localStorage.clear();
    mockUpsertAlert.mockClear();
    mockInvoke.mockClear();
  });

  it('indexes every SETTINGS_GROUPS section in SETTINGS_CATALOG with distinct Clinic & Team icons', () => {
    const totalSections = SETTINGS_GROUPS.reduce((sum, g) => sum + g.sections.length, 0);
    expect(SETTINGS_CATALOG).toHaveLength(totalSections);
    for (const group of SETTINGS_GROUPS) {
      for (const [section, label] of group.sections) {
        const entry = SETTINGS_CATALOG_MAP.get(`${group.id}/${section}`);
        expect(entry).toBeDefined();
        expect(entry?.label).toBe(label);
        expect(entry?.icon).toBeTruthy();
      }
    }

    const clinicIcons = new Set(
      SETTINGS_CATALOG.filter((item) => item.groupId === 'clinic').map((item) => item.icon),
    );
    expect(clinicIcons.size).toBe(8);
  });

  it('defaults to modern view, persists classic/modern choice, and syncs across hook instances', () => {
    render(
      <>
        <ViewModeProbe label="a" />
        <ViewModeProbe label="b" />
      </>,
    );

    expect(screen.getByTestId('probe-a')).toHaveTextContent('modern:true');
    expect(screen.getByTestId('probe-b')).toHaveTextContent('modern:true');

    fireEvent.click(screen.getByTestId('probe-a'));

    expect(localStorage.getItem('medikno.clinicAdmin.settingsViewMode')).toBe('classic');
    expect(screen.getByTestId('probe-a')).toHaveTextContent('classic:false');
    expect(screen.getByTestId('probe-b')).toHaveTextContent('classic:false');
  });

  it('shows Clinic Information with logo in header and toggles inline list view when clicking a category', () => {
    const onSelectSection = vi.fn();
    const onSwitchToClassic = vi.fn();

    render(
      <ModernClinicSettingsView
        activeGroup={SETTINGS_GROUPS[0]}
        activeSection="profile"
        clinicName={MOCK_CLINIC.clinic_name}
        clinicLogoUrl={MOCK_CLINIC.clinic_logo_url}
        onSelectSection={onSelectSection}
        onSwitchToClassic={onSwitchToClassic}
        renderContent={() => <div data-testid="panel-body">Settings Body</div>}
      />,
    );

    // Title & logo sit in top panel header
    expect(screen.getByRole('heading', { name: 'Clinic Information' })).toBeInTheDocument();
    expect(screen.getByAltText(MOCK_CLINIC.clinic_name)).toHaveAttribute(
      'src',
      MOCK_CLINIC.clinic_logo_url,
    );

    // 3-dots hover menu is removed
    expect(screen.queryByRole('button', { name: 'Clinic & Team options' })).not.toBeInTheDocument();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    // Left sidebar uses expanded width and calm light stone borders
    const navAside = screen.getByRole('navigation', { name: 'Settings categories' }).closest('aside');
    expect(navAside?.className).toContain('md:w-[292px]');
    expect(navAside?.className).toContain('border-stone-200');
    const clinicNavBtn = screen.getByRole('button', { name: /Clinic & Team/i, current: 'page' });
    expect(clinicNavBtn).toHaveAttribute('aria-expanded', 'true');
    expect(clinicNavBtn.innerHTML).toContain('text-sm');

    // Active group's inline list is visible with all 8 Clinic & Team options and icons
    const clinicList = screen.getByRole('region', { name: 'Clinic & Team options' });
    const clinicLabels = SETTINGS_GROUPS[0].sections.map(([, label]) => label);
    for (const label of clinicLabels) {
      const item = screen.getByRole('button', { name: label });
      expect(clinicList).toContainElement(item);
      expect(item.querySelector('svg')).not.toBeNull();
    }
    expect(screen.getByRole('button', { name: 'Profile & Logo' }).className).toContain('bg-emerald-600');

    // Clicking Clinic & Team collapses its list; clicking again expands it
    fireEvent.click(clinicNavBtn);
    expect(clinicNavBtn).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(clinicNavBtn);
    expect(clinicNavBtn).toHaveAttribute('aria-expanded', 'true');

    // Clicking another group expands its list and collapses Clinic & Team
    const schedulingNavBtn = screen.getByRole('button', { name: /Scheduling/i });
    fireEvent.click(schedulingNavBtn);
    expect(schedulingNavBtn).toHaveAttribute('aria-expanded', 'true');
    expect(clinicNavBtn).toHaveAttribute('aria-expanded', 'false');

    // Clicking Clinic & Team again re-opens it, then clicking Branches selects it
    fireEvent.click(clinicNavBtn);
    fireEvent.click(screen.getByRole('button', { name: 'Branches' }));
    expect(onSelectSection).toHaveBeenCalledWith('clinic', 'branches');

    fireEvent.click(screen.getByRole('button', { name: 'Classic View' }));
    expect(onSwitchToClassic).toHaveBeenCalledTimes(1);
  });

  it('configures Reports emerald green switch/checkbox hovers and gentle balanced borders', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
    expect(css).toContain('--border: 30 6% 86%');
    expect(css).toContain('.clinic-settings-report-theme [role="switch"][data-state="checked"]');
    expect(css).toContain('rgb(5 150 105)');
    expect(css).toContain('.clinic-settings-report-theme [role="switch"]:hover:not(:disabled)');
    expect(css).toContain('.clinic-settings-report-theme [role="checkbox"]:hover:not(:disabled)');

    render(<ChangePasswordCard />);
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeInTheDocument();

    render(<LetterheadPreview compactFrame data={{ clinicName: 'Aurora Clinic' }} />);
    expect(screen.getByText('Aurora Clinic')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Test print/i })).toBeInTheDocument();

    const rxSrc = readFileSync(resolve(process.cwd(), 'src/clinic-admin/pages/PrescriptionTemplateSettings.tsx'), 'utf8');
    expect(rxSrc).toContain('lg:col-span-7');
    expect(rxSrc).toContain('lg:col-span-5 lg:sticky lg:top-3');
    expect(rxSrc).toContain('compactFrame');
  });

  it('places ClinicSettings Save Changes strictly at the bottom in Optimized View while preserving all form inputs', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <ClinicAdminHeaderActionsProvider>
          <HeaderActionsInspector />
          <ClinicSettings embedded />
        </ClinicAdminHeaderActionsProvider>
      </QueryClientProvider>,
    );

    // Top header action slot must NOT receive Save Changes in Optimized View
    await waitFor(() => {
      expect(screen.getByTestId('header-actions-slot')).toBeEmptyDOMElement();
    });

    // Bottom Save Changes button + all form fields remain present and editable
    const saveButtons = screen.getAllByRole('button', { name: 'Save Changes' });
    expect(saveButtons).toHaveLength(1);
    expect(screen.getByLabelText('Clinic Name')).toHaveValue(MOCK_CLINIC.clinic_name);
    expect(screen.getByLabelText('Clinic Code')).toHaveValue(MOCK_CLINIC.clinic_code);
    expect(screen.getByLabelText('GSTIN')).toHaveValue(MOCK_CLINIC.gstin);
    expect(screen.getByLabelText('Require Date of Birth / Age')).toBeChecked();

    qc.clear();
  });

  it('toggles ClinicSettingsHub between Optimized View and Classic View without losing state', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/clinic-admin/settings?tab=clinic&sub=profile']}>
          <ClinicAdminHeaderActionsProvider>
            <HeaderActionsInspector />
            <ClinicSettingsHub />
          </ClinicAdminHeaderActionsProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Classic View' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Classic View' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Switch to Optimized View' })).toBeInTheDocument();
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Switch to Optimized View' }));
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Classic View' })).toBeInTheDocument();
    });

    qc.clear();
  });

  it('renders bottom Test Alerts and Save Changes buttons in AlertSettings and persists changes', async () => {
    render(<AlertSettings />);

    const saveBtn = await screen.findByRole('button', { name: 'Save Changes' });
    const testBtn = screen.getByRole('button', { name: 'Test Alerts' });
    expect(saveBtn).toBeInTheDocument();
    expect(testBtn).toBeInTheDocument();

    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(mockUpsertAlert).toHaveBeenCalledTimes(1);
    });
    expect(mockUpsertAlert.mock.calls[0][0]).toMatchObject({
      clinic_id: 'clinic-1',
      low_stock_enabled: true,
      expiry_alert_enabled: true,
    });
  });
});
