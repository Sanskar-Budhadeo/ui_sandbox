/**
 * BillingReconciliation
 * Shows scans without invoices, scans without appointments, and back-dated invoice creation.
 */
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, FileText, CalendarPlus, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { useClinic } from '@/hooks/useClinic';
import { QuickInvoiceSheet } from '@/components/billing/QuickInvoiceSheet';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';

interface ScanSession {
  id: string;
  session_date: string;
  session_type: string | null;
  patient_id: string;
  doctor_id: string | null;
  branch_id: string | null;
  patient: { full_name: string; phone: string | null } | null;
  doctor: { full_name: string } | null;
}

export default function BillingReconciliation() {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const queryClient = useQueryClient();
  const [subTab, setSubTab] = useState('no-invoice');

  // Invoice sheet state
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [prefillData, setPrefillData] = useState<{
    patientId?: string;
    patientName?: string;
    doctorId?: string;
    date?: Date;
    branchId?: string | null;
    sessionId?: string;
  }>({});

  // Fetch scans without invoices
  const { data: scansNoInvoice = [], isLoading: loadingNoInv } = useQuery({
    queryKey: ['reconciliation-no-invoice', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data: sessions } = await supabase
        .from('patient_scan_sessions')
        .select('id, session_date, session_type, patient_id, doctor_id, branch_id, patient:profiles!patient_scan_sessions_patient_id_fkey(full_name, phone), doctor:profiles!patient_scan_sessions_doctor_id_fkey(full_name)')
        .eq('clinic_id', clinicId)
        .order('session_date', { ascending: false })
        .limit(500);

      if (!sessions?.length) return [];

      const sessionIds = sessions.map(s => s.id);
      const { data: invoices } = await supabase
        .from('invoices')
        .select('session_id')
        .in('session_id', sessionIds).eq('clinic_id', clinicId);
      const invoicedSessionIds = new Set((invoices || []).map(i => i.session_id));

      return (sessions as unknown as ScanSession[]).filter(s => !invoicedSessionIds.has(s.id));
    },
    enabled: !!clinicId,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  // Fetch scans without appointments
  const { data: scansNoAppt = [], isLoading: loadingNoAppt } = useQuery({
    queryKey: ['reconciliation-no-appt', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data: sessions } = await supabase
        .from('patient_scan_sessions')
        .select('id, session_date, session_type, patient_id, doctor_id, branch_id, patient:profiles!patient_scan_sessions_patient_id_fkey(full_name, phone), doctor:profiles!patient_scan_sessions_doctor_id_fkey(full_name)')
        .eq('clinic_id', clinicId)
        .order('session_date', { ascending: false })
        .limit(500);

      if (!sessions?.length) return [];

      const results: ScanSession[] = [];
      for (const s of (sessions as unknown as ScanSession[])) {
        if (!s.doctor_id) { results.push(s); continue; }
        const { data: appts } = await supabase
          .from('appointments')
          .select('id')
          .eq('patient_id', s.patient_id).eq('clinic_id', clinicId)
          .eq('doctor_id', s.doctor_id)
          .eq('appointment_date', s.session_date)
          .limit(1);
        if (!appts?.length) results.push(s);
      }
      return results;
    },
    enabled: !!clinicId,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  const paginationNoInv = useTablePagination(scansNoInvoice);
  const paginationNoAppt = useTablePagination(scansNoAppt);

  const handleCreateInvoice = (scan: ScanSession) => {
    setPrefillData({
      patientId: scan.patient_id,
      patientName: scan.patient?.full_name || '',
      doctorId: scan.doctor_id || undefined,
      date: new Date(scan.session_date),
      branchId: scan.branch_id,
      sessionId: scan.id,
    });
    setInvoiceOpen(true);
  };

  const handleCreateAppointment = async (scan: ScanSession) => {
    if (!scan.doctor_id || !clinicId) {
      toast.error('Doctor information missing');
      return;
    }
    try {
      const { data: ownedScan, error: scanError } = await supabase.from('patient_scan_sessions').select('id').eq('id', scan.id).eq('clinic_id', clinicId).maybeSingle();
      if (scanError || !ownedScan) throw new Error('Scan is not in the current clinic');
      const { error } = await supabase.from('appointments').insert({
        patient_id: scan.patient_id,
        doctor_id: scan.doctor_id,
        branch_id: scan.branch_id,
        clinic_id: clinicId,
        appointment_date: scan.session_date,
        start_time: '10:00',
        end_time: '10:30',
        status: 'completed',
        appointment_type: 'consultation',
        notes: 'Auto-created from reconciliation — scan existed without appointment',
      } as any);
      if (error) throw error;
      toast.success('Appointment created');
      queryClient.invalidateQueries({ queryKey: ['reconciliation-no-appt'] });
    } catch (err: any) {
      toast.error(err.message || 'Failed to create appointment');
    }
  };

  const handleBackdatedInvoice = () => {
    setPrefillData({});
    setInvoiceOpen(true);
  };

  const renderTable = (data: ScanSession[], pagination: ReturnType<typeof useTablePagination<ScanSession>>, loading: boolean, actionLabel: string, onAction: (s: ScanSession) => void) => {
    if (loading) return <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
    if (!data.length) return <p className="text-sm text-muted-foreground text-center py-8">No records found</p>;

    return (
      <>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Patient</TableHead>
              <TableHead>Doctor</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pagination.paginatedData.map((scan) => (
              <TableRow key={scan.id}>
                <TableCell className="text-sm">{format(new Date(scan.session_date), 'dd MMM yyyy')}</TableCell>
                <TableCell>
                  <div>
                    <p className="text-sm font-medium">{scan.patient?.full_name || 'Unknown'}</p>
                    {scan.patient?.phone && <p className="text-xs text-muted-foreground">{scan.patient.phone}</p>}
                  </div>
                </TableCell>
                <TableCell className="text-sm">{scan.doctor?.full_name || '—'}</TableCell>
                <TableCell><Badge variant="outline" className="text-xs">{scan.session_type || 'scan'}</Badge></TableCell>
                <TableCell className="text-right">
                  <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => onAction(scan)}>
                    {actionLabel === 'Create Invoice' ? <FileText className="h-3 w-3" /> : <CalendarPlus className="h-3 w-3" />}
                    {actionLabel}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <DataPagination
          currentPage={pagination.currentPage}
          totalItems={pagination.totalItems}
          onPageChange={pagination.setCurrentPage}
          pageSize={pagination.pageSize}
          onPageSizeChange={pagination.setPageSize}
        />
      </>
    );
  };

  return (
    <div className="space-y-4">
      <Tabs value={subTab} onValueChange={setSubTab}>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <TabsList>
            <TabsTrigger value="no-invoice" className="text-xs">
              Scans Without Invoice
              {scansNoInvoice.length > 0 && <Badge variant="destructive" className="ml-1.5 h-4 px-1 text-[10px]">{scansNoInvoice.length}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="no-appt" className="text-xs">
              Scans Without Appointment
              {scansNoAppt.length > 0 && <Badge variant="destructive" className="ml-1.5 h-4 px-1 text-[10px]">{scansNoAppt.length}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="backdate" className="text-xs">Back-Dated Invoice</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="no-invoice" className="mt-3">
          {renderTable(scansNoInvoice, paginationNoInv, loadingNoInv, 'Create Invoice', handleCreateInvoice)}
        </TabsContent>

        <TabsContent value="no-appt" className="mt-3">
          {renderTable(scansNoAppt, paginationNoAppt, loadingNoAppt, 'Create Appointment', handleCreateAppointment)}
        </TabsContent>

        <TabsContent value="backdate" className="mt-3">
          <div className="border rounded-lg p-6 text-center space-y-3">
            <p className="text-sm text-muted-foreground">Create an invoice for a past date. An appointment will be auto-created if one doesn't exist for that patient/doctor/date.</p>
            <Button onClick={handleBackdatedInvoice} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Create Back-Dated Invoice
            </Button>
          </div>
        </TabsContent>
      </Tabs>

      {clinicId && (
        <QuickInvoiceSheet
          open={invoiceOpen}
          onOpenChange={setInvoiceOpen}
          clinicId={clinicId}
          branchId={prefillData.branchId}
          patientId={prefillData.patientId}
          patientName={prefillData.patientName}
          defaultDoctorId={prefillData.doctorId}
          defaultInvoiceDate={prefillData.date}
          sessionId={prefillData.sessionId}
          showAttribution
          onInvoiceCreated={() => {
            queryClient.invalidateQueries({ queryKey: ['reconciliation-no-invoice'] });
            queryClient.invalidateQueries({ queryKey: ['reconciliation-no-appt'] });
            queryClient.invalidateQueries({ queryKey: ['clinic-billing-invoices'] });
            setInvoiceOpen(false);
            toast.success('Invoice created successfully');
          }}
        />
      )}
    </div>
  );
}
