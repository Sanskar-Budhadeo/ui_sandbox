import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FileText, GitMerge, PieChart, Upload, Users } from 'lucide-react';
import { useClinicPatientsViewMode } from '@/clinic-admin/hooks/useClinicPatientsViewMode';
import { ModernPatientsHubView } from '@/clinic-admin/components/patients/ModernPatientsHubView';
import type { HubTabGroup } from '@/clinic-admin/components/StickyHubTabs';

const TEST_GROUPS: HubTabGroup[] = [
  {
    group: 'Patients & Insights',
    tabs: [
      { value: 'registry', label: 'Patient Registry', icon: Users },
      { value: 'demographics', label: 'Demographics', icon: PieChart },
    ],
  },
  {
    group: 'Import & Cleanup',
    tabs: [
      { value: 'import', label: 'Import Patients', icon: Upload },
      { value: 'merge', label: 'Merge Duplicates', icon: GitMerge },
    ],
  },
  {
    group: 'Historical Docs',
    tabs: [{ value: 'historical-rx', label: 'Historical Prescriptions', icon: FileText }],
  },
];

function ViewModeProbe({ label }: { label: string }) {
  const { viewMode, toggleViewMode, isModern } = useClinicPatientsViewMode();
  return (
    <button type="button" data-testid={`probe-${label}`} onClick={toggleViewMode}>
      {`${viewMode}:${isModern}`}
    </button>
  );
}

describe('Clinic Patients Hub UI optimization & view switcher', () => {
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

    expect(localStorage.getItem('medikno.clinicAdmin.patientsViewMode')).toBe('classic');
    expect(screen.getByTestId('probe-a')).toHaveTextContent('classic:false');
    expect(screen.getByTestId('probe-b')).toHaveTextContent('classic:false');
  });

  it('renders grouped domain tabs, single-line sub-navigation, and Classic View toggle', () => {
    const onSelectTab = vi.fn();
    const onSwitchToClassic = vi.fn();

    render(
      <ModernPatientsHubView
        tabGroups={TEST_GROUPS}
        activeGroup="Patients & Insights"
        activeTab="registry"
        onSelectTab={onSelectTab}
        onSwitchToClassic={onSwitchToClassic}
      >
        <div data-testid="patients-body" />
      </ModernPatientsHubView>,
    );

    expect(screen.getByRole('heading', { name: 'Patient Registry' })).toBeInTheDocument();

    const subNav = screen.getByRole('navigation', { name: 'Patients & Insights sections' });
    expect(within(subNav).getByRole('button', { name: 'Patient Registry' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    fireEvent.click(within(subNav).getByRole('button', { name: 'Demographics' }));
    expect(onSelectTab).toHaveBeenCalledWith('Patients & Insights', 'demographics');

    const domains = screen.getByRole('tablist', { name: 'Patient domains' });
    fireEvent.click(within(domains).getByRole('tab', { name: /Import & Cleanup/i }));
    expect(onSelectTab).toHaveBeenCalledWith('Import & Cleanup', 'import');

    fireEvent.click(screen.getByRole('button', { name: 'Classic View' }));
    expect(onSwitchToClassic).toHaveBeenCalledTimes(1);
  });
});
