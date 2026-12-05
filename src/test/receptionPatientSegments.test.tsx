import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { BranchProvider } from '@/contexts/BranchContext';
const { segments } = vi.hoisted(() => ({ segments: vi.fn(() => ({ data: {}, isLoading: false })) }));
vi.mock('@/hooks/useClinic', () => ({ useClinic: () => ({ clinic: { id: 'clinic-A' } }) }));
vi.mock('@/hooks/useClinicPatientSegments', () => ({ useClinicPatientSegments: segments }));
import { PatientSegmentChips } from '@/clinic-admin/components/PatientSegmentChips';
afterEach(() => { cleanup(); localStorage.clear(); vi.clearAllMocks(); });

it('loads reception patient segments without requiring an admin branch provider', () => {
  localStorage.setItem('selectedBranchId', 'branch-A');
  render(<BranchProvider><PatientSegmentChips active="total" onChange={vi.fn()} /></BranchProvider>);
  expect(segments).toHaveBeenLastCalledWith('clinic-A', 'branch-A');
});

it('keeps all-branches reception scope unfiltered', () => {
  render(<BranchProvider><PatientSegmentChips active="total" onChange={vi.fn()} /></BranchProvider>);
  expect(segments).toHaveBeenLastCalledWith('clinic-A', null);
});