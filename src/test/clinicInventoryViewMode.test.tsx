import React, { useEffect } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BarChart3, Building2, Package, ShoppingCart } from 'lucide-react';
import { useClinicInventoryViewMode } from '@/clinic-admin/hooks/useClinicInventoryViewMode';
import { ModernInventoryHubView } from '@/clinic-admin/components/inventory/ModernInventoryHubView';
import { useClinicAdminHeaderActions } from '@/clinic-admin/hooks/useClinicAdminHeaderActions';
import type { HubTabGroup } from '@/clinic-admin/components/StickyHubTabs';

const TEST_GROUPS: HubTabGroup[] = [
  {
    group: 'Stock & Operations',
    tabs: [
      { value: 'dashboard', label: 'Dashboard', icon: BarChart3 },
      { value: 'stock', label: 'Stock', icon: Package },
    ],
  },
  {
    group: 'Procurement',
    tabs: [
      { value: 'pos', label: 'POs', icon: ShoppingCart },
      { value: 'vendors', label: 'Suppliers', icon: Building2 },
    ],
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
  const { viewMode, toggleViewMode, isModern } = useClinicInventoryViewMode();
  return (
    <button type="button" data-testid={`probe-${label}`} onClick={toggleViewMode}>
      {`${viewMode}:${isModern}`}
    </button>
  );
}

describe('Clinic Inventory Hub UI optimization & view switcher', () => {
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

    expect(localStorage.getItem('medikno.clinicAdmin.inventoryViewMode')).toBe('classic');
    expect(screen.getByTestId('probe-a')).toHaveTextContent('classic:false');
    expect(screen.getByTestId('probe-b')).toHaveTextContent('classic:false');
  });

  it('renders domain pills, single-line sub-navigation, fixed header actions, and Classic View toggle', () => {
    const onSelectTab = vi.fn();
    const onSwitchToClassic = vi.fn();

    render(
      <ModernInventoryHubView
        tabGroups={TEST_GROUPS}
        activeTab="dashboard"
        onSelectTab={onSelectTab}
        onSwitchToClassic={onSwitchToClassic}
      >
        <MockSectionWithActions label="Add Item" />
      </ModernInventoryHubView>,
    );

    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();

    const fixedActions = screen.getByTestId('inventory-fixed-actions');
    expect(within(fixedActions).getByRole('button', { name: 'Add Item' })).toBeInTheDocument();

    const subNav = screen.getByRole('navigation', { name: 'Stock & Operations sections' });
    fireEvent.click(within(subNav).getByRole('button', { name: 'Stock' }));
    expect(onSelectTab).toHaveBeenCalledWith('stock');

    const domains = screen.getByRole('tablist', { name: 'Inventory domains' });
    fireEvent.click(within(domains).getByRole('tab', { name: /Procurement/i }));
    expect(onSelectTab).toHaveBeenCalledWith('pos');

    fireEvent.click(screen.getByRole('button', { name: 'Classic View' }));
    expect(onSwitchToClassic).toHaveBeenCalledTimes(1);
  });
});
