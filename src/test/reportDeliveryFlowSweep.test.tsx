import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const state = vi.hoisted(() => ({
  send: vi.fn(), info: vi.fn(), success: vi.fn(), error: vi.fn(), shareProps: {} as any,
  logs: [] as any[],
}));
vi.mock('@/hooks/useClinic', () => ({ useClinic: () => ({ clinic: { id: 'clinic', clinic_name: 'Clinic' } }) }));
vi.mock('@/utils/buildPrintElement', () => ({ buildPrintElement: () => null }));
vi.mock('@/lib/reports/generateScanReportPdf', () => ({ generateDoctorReportPdf: vi.fn(), generatePatientReportPdf: vi.fn() }));
vi.mock('@/components/reports/SendReportWhatsApp', () => ({ SendReportWhatsApp: (props: any) => { state.shareProps = props; return null; } }));
vi.mock('@/clinic-admin/components/settings/AutoSendReportsCard', () => ({ AutoSendReportsCard: () => null }));
vi.mock('sonner', () => ({ toast: { info: state.info, success: state.success, error: state.error } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  functions: { invoke: state.send },
  from: () => { const q: any = { select: () => q, eq: () => q, order: () => q,
    limit: async () => ({ data: state.logs, error: null }) }; return q; },
} }));

import { ReportDeliveryLog } from '@/clinic-admin/components/ClinicConfigTab';
import { ScanReportActions } from '@/components/reports/ScanReportActions';

afterEach(() => { cleanup(); vi.clearAllMocks(); state.logs = []; state.shareProps = {}; });

describe('related report delivery contracts', () => {
  it('passes current clinic and legacy patient identifier from scan actions', () => {
    render(<ScanReportActions analysisData={{ id: 'report', user_id: 'patient' }} reportType="hair"
      patientName="Patient" doctorContainerRef={React.createRef<HTMLDivElement>()} />);
    expect(state.shareProps).toMatchObject({ analysisId: 'report', patientId: 'patient', clinicId: 'clinic' });
  });

  async function openLog(emailStatus = 'skipped') {
    state.logs = [{ id: 'log', analysis_id: 'report', analysis_type: 'hair', clinic_id: 'clinic',
      branch_id: 'branch', patient_id: 'patient', whatsapp_status: 'failed', email_status: emailStatus,
      error_details: { error: 'Missing details' }, created_at: '2026-11-24T08:00:00Z' }];
    render(<ReportDeliveryLog clinicId="clinic" />);
    fireEvent.click(screen.getByRole('button', { name: 'Show Delivery Log' }));
    await screen.findByText('Missing details');
  }
  it('retries failed reports with their saved clinic/branch and reports suppression honestly', async () => {
    state.send.mockResolvedValue({ data: { success: true, skipped: true, reason: 'Auto-send disabled' }, error: null });
    await openLog();
    fireEvent.click(screen.getByRole('button', { name: 'Retry report delivery' }));
    await waitFor(() => expect(state.send).toHaveBeenCalledWith('auto-send-report', { body: {
      analysisId: 'report', analysisType: 'hair', patientId: 'patient', clinicId: 'clinic', branchId: 'branch',
    } }));
    expect(state.info).toHaveBeenCalledWith('Auto-send disabled');
    expect(state.success).not.toHaveBeenCalled();
  });
  it('does not offer a resend when the same report was already sent by email', async () => {
    await openLog('sent');
    expect(screen.queryByRole('button', { name: 'Retry report delivery' })).toBeNull();
    expect(state.send).not.toHaveBeenCalled();
  });
});