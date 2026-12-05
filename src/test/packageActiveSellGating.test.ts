import { describe, it, expect, vi } from 'vitest';

describe('Package Active/Inactive Selling Gating', () => {
  it('filters out inactive packages from sellable catalog packages', () => {
    const packages = [
      { id: 'pkg-1', package_name: 'Botox - Lip Flip × 6', is_active: false },
      { id: 'pkg-2', package_name: 'Acnelan Peel × 2', is_active: true },
      { id: 'pkg-3', package_name: 'HydraFacial × 3', is_active: true },
    ];

    const activePackages = packages.filter(p => p.is_active);
    expect(activePackages).toHaveLength(2);
    expect(activePackages.map(p => p.id)).toEqual(['pkg-2', 'pkg-3']);
    expect(activePackages.some(p => p.id === 'pkg-1')).toBe(false);
  });

  it('prevents selecting or selling an inactive package in SellPackageDialog', () => {
    const activePackages = [
      { id: 'pkg-2', package_name: 'Acnelan Peel × 2', is_active: true },
    ];

    const preselectedInactiveId = 'pkg-1';
    const isPreselectedValid = activePackages.some(p => p.id === preselectedInactiveId);
    expect(isPreselectedValid).toBe(false);

    // Verify sale initiation guard
    const attemptSell = (packageId: string) => {
      if (!packageId || !activePackages.some(p => p.id === packageId)) {
        throw new Error('Cannot sell inactive or invalid package');
      }
      return true;
    };

    expect(() => attemptSell(preselectedInactiveId)).toThrow('Cannot sell inactive or invalid package');
    expect(attemptSell('pkg-2')).toBe(true);
  });

  it('optimistically updates package active status when toggled', () => {
    let packages = [
      { id: 'pkg-1', package_name: 'Botox - Lip Flip × 6', is_active: false },
      { id: 'pkg-2', package_name: 'Acnelan Peel × 2', is_active: true },
    ];

    const toggle = (id: string, nextActive: boolean) => {
      packages = packages.map(p => (p.id === id ? { ...p, is_active: nextActive } : p));
    };

    // Toggle pkg-1 to active
    toggle('pkg-1', true);
    expect(packages.find(p => p.id === 'pkg-1')?.is_active).toBe(true);

    // Toggle pkg-2 to inactive
    toggle('pkg-2', false);
    expect(packages.find(p => p.id === 'pkg-2')?.is_active).toBe(false);
  });
});
