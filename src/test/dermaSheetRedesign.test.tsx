import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('@/hooks/useClinic', () => ({
  useClinic: () => ({ clinic: { id: 'clinic-1', clinic_name: 'Medikno Clinic' } }),
}));

vi.mock('@/staff/hooks/useStaffAuth', () => ({
  useStaffAuth: () => ({
    user: { id: 'staff-1' },
    staffProfile: { clinic_id: 'clinic-1', full_name: 'Staff Member', staff_role: 'nurse' },
    loading: false,
  }),
}));

vi.mock('@/shared/hooks/usePatientSearch', () => ({
  searchPatients: vi.fn().mockResolvedValue([
    { id: 'pat-1', full_name: 'Aarav Verma', phone: '9876543210', patient_code: 'PAT-001' },
  ]),
}));

vi.mock('@/integrations/supabase/client', () => {
  const makeChain = () => {
    const res = { data: [], error: null };
    const p: any = new Proxy(Promise.resolve(res), {
      get(target, prop) {
        if (prop === 'then' || prop === 'catch' || prop === 'finally') {
          return target[prop].bind(target);
        }
        return () => p;
      },
    });
    return p;
  };
  return {
    supabase: {
      from: () => makeChain(),
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'doc-1' } } }) },
      rpc: vi.fn().mockResolvedValue({ data: [], error: null }),
    },
  };
});

import { TooltipProvider } from '@/components/ui/tooltip';
import { DermaSheetTopBar } from '@/doctor/components/DermaSheet/DermaSheetTopBar';
import { DermaSheetSidebar } from '@/doctor/components/DermaSheet/DermaSheetSidebar';
import StaffDermaSheetLauncher from '@/staff/pages/StaffDermaSheetLauncher';
import { CaseSheetViewer } from '@/staff/pages/CaseSheetViewer';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const renderWithProviders = (ui: React.ReactElement) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <TooltipProvider>{ui}</TooltipProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe('DermaSheet Emerald Noir Redesign', () => {
  it('renders DermaSheetTopBar primary clinical actions and diagnosis auto-fill indicator', () => {
    const onSave = vi.fn();
    const onSign = vi.fn();
    const onCapturePhoto = vi.fn();
    const onOpenQuickRx = vi.fn();
    const onStartScribe = vi.fn();

    renderWithProviders(
      <DermaSheetTopBar
        patientInfo={{ id: 'pat-1', full_name: 'Riya Sharma', gender: 'Female', allergies: ['Sulfa'] }}
        patientAge={28}
        caseSheetNumber="CS-104"
        status="in_progress"
        isFinalised={false}
        locked={false}
        primaryDiagnosis="Acne Vulgaris"
        saving={false}
        dirty={false}
        autosaveFailed={false}
        lastSavedAt={null}
        isDownloadingPdf={false}
        rightPanelOpen={true}
        onSave={onSave}
        onSign={onSign}
        onPrint={vi.fn()}
        onDownloadPdf={vi.fn()}
        onOpenQuickRx={onOpenQuickRx}
        onOpenLabOrder={vi.fn()}
        onCapturePhoto={onCapturePhoto}
        onStartScribe={onStartScribe}
      />,
    );

    expect(screen.getByText('Riya Sharma')).toBeInTheDocument();
    expect(screen.getByText('CS-104')).toBeInTheDocument();
    expect(screen.getByText('Allergy: Sulfa')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Voice Scribe/i }));
    expect(onStartScribe).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Prescribe Rx/i }));
    expect(onOpenQuickRx).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Save/i }));
    expect(onSave).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Finish Visit/i }));
    expect(onSign).toHaveBeenCalledTimes(1);
  });

  it('renders DermaSheetSidebar live vitals cockpit and allows inline edits', () => {
    const onUpdateVitals = vi.fn();
    const onSelectSection = vi.fn();

    renderWithProviders(
      <DermaSheetSidebar
        activeSection="notes"
        onSelectSection={onSelectSection}
        sectionMeta={{ notes: { hasData: true } }}
        completedCoreCount={2}
        totalCoreCount={4}
        collapsed={false}
        onToggleCollapse={vi.fn()}
        vitalSigns={{ bp: '120/80', pulse: '72' }}
        onUpdateVitals={onUpdateVitals}
      />,
    );

    expect(screen.getByText(/Live Vitals/i)).toBeInTheDocument();
    const bpInput = screen.getByDisplayValue('120/80');
    fireEvent.change(bpInput, { target: { value: '118/76' } });
    expect(onUpdateVitals).toHaveBeenCalledWith({ bp: '118/76' });

    fireEvent.click(screen.getByRole('button', { name: /Assessment/i }));
    expect(onSelectSection).toHaveBeenCalledWith('assessment');
  });

  it('renders StaffDermaSheetLauncher with >=48px touch controls and quick navigation', () => {
    renderWithProviders(<StaffDermaSheetLauncher />);

    expect(
      screen.getByRole('heading', { level: 2, name: /DermaSheet Clinical Launcher/i }),
    ).toBeInTheDocument();
    const searchBtn = screen.getByRole('button', { name: /^Search$/i });
    expect(searchBtn.className).toContain('min-h-[48px]');

    const readOnlyBtn = screen.getByRole('button', { name: /Read-Only Case Sheets/i });
    expect(readOnlyBtn.className).toContain('min-h-[48px]');
    fireEvent.click(readOnlyBtn);
    expect(mockNavigate).toHaveBeenCalledWith('/staff/case-sheets');
  });

  it('renders CaseSheetViewer in read-only Emerald Noir mode with range filters', () => {
    renderWithProviders(<CaseSheetViewer />);

    expect(screen.getByText(/Read-Only Clinical Support View/i)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: /Case Sheets Directory/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Today/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /7 days/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /All/i })).toBeInTheDocument();
  });
});
