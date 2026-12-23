import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BarChart3, CalendarDays, DollarSign, Package, Users } from 'lucide-react';
import { useClinicReportsViewMode } from '@/clinic-admin/hooks/useClinicReportsViewMode';
import { ModernReportsHubView } from '@/clinic-admin/components/reports/ModernReportsHubView';
import type { HubTabGroup } from '@/clinic-admin/components/StickyHubTabs';
import type { CatalogueEntry } from '@/clinic-admin/components/reports/ReportCatalogue';

const TEST_GROUPS: HubTabGroup[] = [
  { group: 'Catalogue', tabs: [{ value: 'catalogue', label: 'All reports', icon: BarChart3 }] },
  {
    group: 'Overview',
    tabs: [
      { value: 'ceo', label: 'Business overview', icon: BarChart3 },
      { value: 'cfo', label: 'Finance overview', icon: DollarSign },
    ],
  },
  {
    group: 'Money',
    tabs: [
      { value: 'daily-sales', label: 'Daily sales', icon: CalendarDays },
      { value: 'mis', label: 'MIS', icon: BarChart3 },
    ],
  },
  {
    group: 'Stock',
    tabs: [{ value: 'stock', label: 'Stock on hand', icon: Package }],
  },
  {
    group: 'Team',
    tabs: [{ value: 'staff', label: 'Staff productivity', icon: Users }],
  },
];

const TEST_ENTRIES: CatalogueEntry[] = TEST_GROUPS.filter((g) => g.group !== 'Catalogue').flatMap(
  (g) => g.tabs.map((t) => ({ value: t.value, label: t.label, group: g.group, icon: t.icon })),
);

function ViewModeProbe({ label }: { label: string }) {
  const { viewMode, toggleViewMode, isModern } = useClinicReportsViewMode();
  return (
    <button type="button" data-testid={`probe-${label}`} onClick={toggleViewMode}>
      {`${viewMode}:${isModern}`}
    </button>
  );
}

describe('Clinic Reports Hub UI optimization & view switcher', () => {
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

    expect(localStorage.getItem('medikno.clinicAdmin.reportsViewMode')).toBe('classic');
    expect(screen.getByTestId('probe-a')).toHaveTextContent('classic:false');
    expect(screen.getByTestId('probe-b')).toHaveTextContent('classic:false');
  });

  it('renders full-width domain bar, structured directory, Sample Data toggle, and Classic View', () => {
    const onOpenReport = vi.fn();
    const onSelectCatalogue = vi.fn();
    const onToggleFavourite = vi.fn();
    const onSwitchToClassic = vi.fn();

    render(
      <ModernReportsHubView
        tabGroups={TEST_GROUPS}
        entries={TEST_ENTRIES}
        activeGroup="Catalogue"
        activeTab="catalogue"
        favourites={['daily-sales']}
        recents={['ceo']}
        onOpenReport={onOpenReport}
        onSelectCatalogue={onSelectCatalogue}
        onToggleFavourite={onToggleFavourite}
        onSwitchToClassic={onSwitchToClassic}
      >
        <div data-testid="report-body" />
      </ModernReportsHubView>,
    );

    expect(screen.getByText('Showing 6 reports')).toBeInTheDocument();

    // Clicking Money domain tab opens its first report
    const domainList = screen.getByRole('tablist', { name: 'Report domains' });
    fireEvent.click(within(domainList).getByRole('tab', { name: /Money/i }));
    expect(onOpenReport).toHaveBeenCalledWith('daily-sales');

    // Toggle favourite from directory table
    fireEvent.click(screen.getByRole('button', { name: 'Remove Daily sales from favourites' }));
    expect(onToggleFavourite).toHaveBeenCalledWith('daily-sales');

    // Sample Data toggle defaults to on and toggles off cleanly
    const sampleBtn = screen.getByRole('button', { name: /Sample Data/i });
    expect(sampleBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(sampleBtn);
    expect(sampleBtn).toHaveAttribute('aria-pressed', 'false');
    expect(localStorage.getItem('medikno.clinicAdmin.reportsSamplePreview')).toBe('false');

    // Switch to Classic View
    fireEvent.click(screen.getByRole('button', { name: 'Classic View' }));
    expect(onSwitchToClassic).toHaveBeenCalledTimes(1);
  });
});
