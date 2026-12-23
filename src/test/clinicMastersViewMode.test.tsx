import React, { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Boxes, Pill, Stethoscope } from 'lucide-react';
import { useClinicMastersViewMode } from '@/clinic-admin/hooks/useClinicMastersViewMode';
import { ModernMastersHubView } from '@/clinic-admin/components/masters/ModernMastersHubView';
import { useClinicAdminHeaderActions } from '@/clinic-admin/hooks/useClinicAdminHeaderActions';
import type { HubTabGroup } from '@/clinic-admin/components/StickyHubTabs';

vi.mock('@/hooks/useClinic', () => ({
  useClinic: () => ({ clinic: { id: 'clinic-1' } }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => Promise.resolve({ count: 1, error: null }),
        then: (cb: any) => Promise.resolve({ count: 1, error: null }).then(cb),
      }),
    }),
  },
}));

vi.mock('@/clinic-admin/components/masters/AiEmbeddingToolbar', () => ({
  AiEmbeddingToolbar: () => <div data-testid="ai-toolbar">AI Search Toolbar</div>,
}));

const TEST_GROUPS: HubTabGroup[] = [
  {
    group: 'Clinical',
    tabs: [{ value: 'procedures', label: 'Procedures', icon: Stethoscope }],
  },
  {
    group: 'Pharmacy',
    tabs: [{ value: 'medicines', label: 'Medicines', icon: Pill }],
  },
  {
    group: 'Catalog',
    tabs: [{ value: 'products', label: 'Products', icon: Boxes }],
  },
];

function MockSectionWithActions({ label }: { label: string }) {
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  useEffect(() => {
    setActions(<button type="button">{label}</button>);
    return () => clearActions();
  }, [label, setActions, clearActions]);
  return <div>{label} Body</div>;
}

function ViewModeProbe({ label }: { label: string }) {
  const { viewMode, toggleViewMode, isModern } = useClinicMastersViewMode();
  return (
    <button type="button" data-testid={`probe-${label}`} onClick={toggleViewMode}>
      {`${viewMode}:${isModern}`}
    </button>
  );
}

describe('Clinic Masters Hub UI optimization & view switcher', () => {
  beforeEach(() => {
    localStorage.clear();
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

    expect(localStorage.getItem('medikno.clinicAdmin.mastersViewMode')).toBe('classic');
    expect(screen.getByTestId('probe-a')).toHaveTextContent('classic:false');
    expect(screen.getByTestId('probe-b')).toHaveTextContent('classic:false');
  });

  it('renders full-width domain pills, fixed header actions, collapsible AI Search, and Wizard trigger', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const onSelectTab = vi.fn();
    const onOpenWizard = vi.fn();
    const onSwitchToClassic = vi.fn();

    render(
      <QueryClientProvider client={qc}>
        <ModernMastersHubView
          tabGroups={TEST_GROUPS}
          activeGroup="Clinical"
          activeTab="procedures"
          onSelectTab={onSelectTab}
          onOpenWizard={onOpenWizard}
          onSwitchToClassic={onSwitchToClassic}
        >
          <MockSectionWithActions label="Add Procedure" />
        </ModernMastersHubView>
      </QueryClientProvider>,
    );

    expect(screen.getByRole('heading', { name: 'Procedures' })).toBeInTheDocument();

    // Fixed header action bar holds AI Search + active section action
    const fixedActions = screen.getByTestId('masters-fixed-actions');
    expect(within(fixedActions).getByRole('button', { name: 'Add Procedure' })).toBeInTheDocument();

    // AI Search is collapsed by default and toggles open
    expect(screen.queryByTestId('ai-toolbar')).not.toBeInTheDocument();
    fireEvent.click(within(fixedActions).getByRole('button', { name: /AI Search/i }));
    expect(screen.getByTestId('ai-toolbar')).toBeInTheDocument();

    // Setup Wizard button
    fireEvent.click(screen.getByRole('button', { name: /Wizard/i }));
    expect(onOpenWizard).toHaveBeenCalledTimes(1);

    // Switching domain tab selects its first master
    const domainList = screen.getByRole('tablist', { name: 'Master domains' });
    fireEvent.click(within(domainList).getByRole('tab', { name: /Pharmacy/i }));
    expect(onSelectTab).toHaveBeenCalledWith('Pharmacy', 'medicines');

    // Classic View toggle
    fireEvent.click(screen.getByRole('button', { name: 'Classic View' }));
    expect(onSwitchToClassic).toHaveBeenCalledTimes(1);
  });
});
