import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Stethoscope, FileText, Download, Calendar, Building2, Clock, ChevronRight, Eye, Printer, Share2, Syringe, FlaskConical } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { MobileCard, MobileEmptyState } from "@/components/ui/mobile-card";
import { MobilePageTemplate } from "@/components/mobile/MobilePageTemplate";

import { AnimatedListItem } from "@/components/mobile/AnimatedListItem";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { ConsumerSheet } from "@/consumer/components/ConsumerSheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { AppointmentStatusTracker } from "@/consumer/components/AppointmentStatusTracker";
import { VisitStatusSheet } from "@/consumer/components/VisitStatusSheet";
import { useFamily } from "@/consumer/context/FamilyContext";

// Sanitize prescription/report HTML to work inside dialog containers
const sanitizeHtmlContent = (html: string | null | undefined): string => {
  if (!html) return '';
  
  // Remove markdown code fences
  let cleaned = html.replace(/^```html\n?/, '').replace(/\n?```$/, '');
  
  // Override body styles to work inside container - make responsive
  cleaned = cleaned.replace(
    /body\s*\{([^}]+)\}/g, 
    '.html-content-inner { $1 max-width: 100% !important; padding: 16px !important; margin: 0 !important; box-sizing: border-box !important; }'
  );
  
  // Wrap body content in a div with the class if body tags exist
  if (cleaned.includes('<body>')) {
    cleaned = cleaned.replace('<body>', '<div class="html-content-inner">').replace('</body>', '</div>');
  }
  
  return cleaned;
};

export const MyDoctorVisits = () => {
  const { user } = useAuth();
  const { activePatientId, isViewingDependent, activeMember } = useFamily();
  const activePatientName = activeMember?.fullName;
  const [viewingPrescription, setViewingPrescription] = useState<any | null>(null);
  const [viewingReport, setViewingReport] = useState<any | null>(null);
  const [viewingProcedure, setViewingProcedure] = useState<any | null>(null);
  const [viewingVisit, setViewingVisit] = useState<any | null>(null);

  // Lazy pagination — only render the first PAGE_SIZE rows per tab to keep mobile snappy
  const PAGE_SIZE = 10;
  const PAGE_STEP = 10;
  const [visibleVisits, setVisibleVisits] = useState(PAGE_SIZE);
  const [visibleRx, setVisibleRx] = useState(PAGE_SIZE);
  const [visibleReports, setVisibleReports] = useState(PAGE_SIZE);
  const [visibleLabs, setVisibleLabs] = useState(PAGE_SIZE);
  const [visibleProcs, setVisibleProcs] = useState(PAGE_SIZE);
  const handleTabChange = () => {
    setVisibleVisits(PAGE_SIZE);
    setVisibleRx(PAGE_SIZE);
    setVisibleReports(PAGE_SIZE);
    setVisibleLabs(PAGE_SIZE);
    setVisibleProcs(PAGE_SIZE);
  };

  // Fixed: Query appointments table (not patient_scan_sessions)
  const { data: visits, isLoading: visitsLoading } = useQuery({
    queryKey: ['patient-appointments', activePatientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('appointments')
        .select(`
          *,
          doctor:profiles!appointments_doctor_id_fkey(full_name),
          clinic:clinics(clinic_name, clinic_logo_url)
        `)
        .eq('patient_id', activePatientId)
        .is('deleted_at', null)
        .order('appointment_date', { ascending: false })
        .limit(200);

      if (error) {
        console.error('Error fetching appointments:', error);
        throw error;
      }
      return data;
    },
    enabled: !!activePatientId,
  });

  // Fixed: Remove invalid FK join, use clinic join instead
  const { data: prescriptions, isLoading: prescriptionsLoading } = useQuery({
    queryKey: ['patient-prescriptions', activePatientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('prescriptions')
        .select(`
          *,
          clinic:clinics(clinic_name)
        `)
        .eq('patient_id', activePatientId)
        .order('created_at', { ascending: false })
        .limit(200);

      if (error) {
        console.error('Error fetching prescriptions:', error);
        throw error;
      }
      return data;
    },
    enabled: !!activePatientId,
  });

  // New: Fetch clinical reports (doctor-generated print-ready reports)
  const { data: clinicalReports, isLoading: reportsLoading } = useQuery({
    queryKey: ['patient-clinical-reports', activePatientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinical_reports')
        .select('id, session_id, generated_at, report_html, report_metadata')
        .eq('patient_id', activePatientId)
        .eq('is_active', true)
        .order('generated_at', { ascending: false })
        .limit(200);

      if (error) {
        console.error('Error fetching clinical reports:', error);
        throw error;
      }
      return data;
    },
    enabled: !!activePatientId,
  });

  // New: Fetch procedure bookings with sessions
  const { data: procedureBookings, isLoading: proceduresLoading } = useQuery({
    queryKey: ['patient-procedures', activePatientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('procedure_bookings')
        .select(`
          *,
          clinic_procedures(procedure_name, procedure_description),
          doctor:profiles!procedure_bookings_doctor_id_fkey(full_name),
          procedure_sessions(id, session_number, scheduled_date, status)
        `)
        .eq('patient_id', activePatientId)
        .order('start_date', { ascending: true })
        .limit(200);
      if (error) {
        console.error('Error fetching procedure bookings:', error);
        throw error;
      }
      return data;
    },
    enabled: !!activePatientId,
  });

  // Fetch lab orders and results for patient
  const { data: labOrders, isLoading: labsLoading } = useQuery({
    queryKey: ['patient-lab-orders', activePatientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('lab_test_orders')
        .select('*')
        .eq('patient_id', activePatientId)
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) {
        console.error('Error fetching lab orders:', error);
        throw error;
      }
      return data;
    },
    enabled: !!activePatientId,
  });

  // Get lab results by matching order IDs
  const labOrderIds = (labOrders as any[])?.map((o: any) => o.id) || [];
  const { data: labResults } = useQuery({
    queryKey: ['patient-lab-results', labOrderIds],
    queryFn: async () => {
      if (labOrderIds.length === 0) return [];
      const { data, error } = await supabase
        .from('lab_test_results' as any)
        .select('*')
        .in('lab_order_id', labOrderIds)
        .order('created_at', { ascending: false });
      if (error) {
        console.error('Error fetching lab results:', error);
        throw error;
      }
      return data as any[];
    },
    enabled: labOrderIds.length > 0,
  });

  const downloadPrescription = async (prescriptionHtml: string, prescriptionNumber: string, rxId?: string) => {
    if (rxId) {
      try {
        const { downloadPrescriptionPdf } = await import('@/lib/prescriptions/prescriptionPdf');
        await downloadPrescriptionPdf(rxId, activePatientName);
        toast.success('Prescription downloaded');
        return;
      } catch (err) {
        console.warn('downloadPrescriptionPdf failed, falling back to html:', err);
      }
    }
    let cleanup: (() => void) | null = null;
    try {
      const [{ renderPrintHtml }, { generatePdfFromElement }] = await Promise.all([
        import('@/utils/renderPrintElement'),
        import('@/utils/pdfGenerator'),
      ]);
      const rendered = await renderPrintHtml(prescriptionHtml || '');
      cleanup = rendered.cleanup;

      await generatePdfFromElement(rendered.container, {
        filename: `prescription_${prescriptionNumber}.pdf`,
      });
      toast.success('Prescription downloaded');
    } catch (err) {
      console.error('Download error:', err);
      toast.error(`Failed to download prescription${err instanceof Error ? `: ${err.message}` : ''}`);
    } finally {
      cleanup?.();
    }
  };

  /** Share a rendered HTML document as a real PDF through the OS share sheet. */
  const sharePrintHtmlAsPdf = async (html: string, filename: string, label: string) => {
    let cleanup: (() => void) | null = null;
    try {
      const [{ renderPrintHtml }, { generatePdfBlob }, { sharePdfBlob, describePdfShare }] = await Promise.all([
        import('@/utils/renderPrintElement'),
        import('@/utils/pdfGenerator'),
        import('@/lib/reports/savePdfFile'),
      ]);
      const rendered = await renderPrintHtml(html || '');
      cleanup = rendered.cleanup;
      const blob = await generatePdfBlob(rendered.container, filename);
      if (!blob) throw new Error('Could not generate the PDF');
      const result = await sharePdfBlob(blob, filename, label, `${label} — Medikno`);
      const message = describePdfShare(result, label);
      if (message) {
        if (message.failed) toast.error(message.description || message.title);
        else toast.success(message.title);
      }
    } catch (err) {
      console.error('Share error:', err);
      toast.error(`Failed to share${err instanceof Error ? `: ${err.message}` : ''}`);
    } finally {
      cleanup?.();
    }
  };

  const handlePrintPrescription = (prescription: any) => {
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      const cleanHtml = prescription.prescription_html?.replace(/^```html\n?/, '').replace(/\n?```$/, '') || '';
      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
          <head><title>Prescription - ${prescription.prescription_number}</title></head>
          <body>${cleanHtml}</body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    }
  };

  const handlePrintReport = (report: any) => {
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
          <head><title>Clinical Report</title></head>
          <body>${report.report_html}</body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    }
  };

  const handleDownloadReport = async (report: any) => {
    let cleanup: (() => void) | null = null;
    try {
      const [{ renderPrintHtml }, { generatePdfFromElement }] = await Promise.all([
        import('@/utils/renderPrintElement'),
        import('@/utils/pdfGenerator'),
      ]);
      const rendered = await renderPrintHtml(report?.report_html || '');
      cleanup = rendered.cleanup;

      await generatePdfFromElement(rendered.container, {
        filename: `clinical_report_${format(new Date(report.generated_at), 'yyyy-MM-dd')}.pdf`,
      });
      toast.success('Report downloaded');
    } catch (err) {
      console.error('Download error:', err);
      toast.error(`Failed to download report${err instanceof Error ? `: ${err.message}` : ''}`);
    } finally {
      cleanup?.();
    }
  };

  const isLoading = visitsLoading && prescriptionsLoading;

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/20';
      case 'in_progress':
      case 'checked_in':
        return 'bg-primary/10 text-primary border-primary/20';
      case 'scheduled':
      case 'booked':
        return 'bg-scoring-average/10 text-scoring-average border-scoring-average/20';
      case 'cancelled':
      case 'no_show':
        return 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/20';
      default:
        return 'bg-muted text-muted-foreground border-border';
    }
  };

  return (
    <MobilePageTemplate loading={isLoading}>
      {isViewingDependent && (
        <div className="mb-3 rounded-xl bg-accent px-3 py-2 text-body-xs text-accent-foreground">
          Showing records for {activeMember?.fullName}. Switch profile from the header to see your own.
        </div>
      )}

      <Tabs defaultValue="visits" className="w-full" onValueChange={handleTabChange}>
        <TabsList className="sticky top-0 z-30 grid w-full grid-cols-5 h-12 rounded-xl bg-card/90 backdrop-blur-xl p-1 mb-4 shadow-sm">
          <TabsTrigger value="visits" className="rounded-lg text-xs font-medium data-[state=active]:bg-card data-[state=active]:shadow-sm">
            Visits
          </TabsTrigger>
          <TabsTrigger value="prescriptions" className="rounded-lg text-xs font-medium data-[state=active]:bg-card data-[state=active]:shadow-sm">
            Rx
          </TabsTrigger>
          <TabsTrigger value="reports" className="rounded-lg text-xs font-medium data-[state=active]:bg-card data-[state=active]:shadow-sm">
            Reports
          </TabsTrigger>
          <TabsTrigger value="labs" className="rounded-lg text-xs font-medium data-[state=active]:bg-card data-[state=active]:shadow-sm">
            Labs
          </TabsTrigger>
          <TabsTrigger value="procedures" className="rounded-lg text-xs font-medium data-[state=active]:bg-card data-[state=active]:shadow-sm">
            Procedures
          </TabsTrigger>
        </TabsList>

        <TabsContent value="visits" className="space-y-3 mt-0">
          {visitsLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="bg-card rounded-2xl p-4 animate-pulse border border-border/30">
                  <div className="flex gap-3">
                    <div className="w-11 h-11 bg-muted rounded-xl" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-muted rounded w-3/4" />
                      <div className="h-3 bg-muted rounded w-1/2" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : visits && visits.length > 0 ? (
            <motion.div 
              className="space-y-3 relative"
              initial="hidden"
              animate="visible"
              variants={{
                hidden: { opacity: 0 },
                visible: { opacity: 1, transition: { staggerChildren: 0.05 } }
              }}
            >
              {/* Timeline Line */}
              <div className="absolute left-[26px] top-6 bottom-6 w-0.5 bg-border/50 rounded-full" />
              
              {visits.slice(0, visibleVisits).map((visit: any, index: number) => (
                <AnimatedListItem key={visit.id} index={Math.min(index, PAGE_SIZE - 1)}>
                  <MobileCard
                    variant="interactive"
                    className="relative ml-2"
                    onClick={() => setViewingVisit(visit)}
                  >
                    {/* Timeline Dot */}
                    <div className="absolute -left-[14px] top-5 w-3 h-3 rounded-full bg-primary border-2 border-card z-10" />
                    
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center shrink-0">
                        <Building2 className="h-5 w-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-foreground text-sm line-clamp-1">
                          {visit.clinic?.clinic_name || "Clinic Visit"}
                        </p>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          Dr. {visit.doctor?.full_name || 'Unknown'}
                        </p>
                        <div className="flex items-center gap-2 mt-2 flex-wrap">
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {format(new Date(visit.appointment_date), 'MMM d, yyyy • h:mm a')}
                          </span>
                        </div>
                        <div className="mt-2.5">
                          <AppointmentStatusTracker
                            variant="compact"
                            status={visit.status}
                            checked_in_at={visit.checked_in_at}
                            service_started_at={visit.service_started_at}
                            service_completed_at={visit.service_completed_at}
                            appointment_date={visit.appointment_date}
                            created_at={visit.created_at}
                          />
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                    </div>
                  </MobileCard>
                </AnimatedListItem>
              ))}
              {visits.length > visibleVisits && (
                <Button
                  variant="outline"
                  className="w-full mt-2"
                  onClick={() => setVisibleVisits((v) => v + PAGE_STEP)}
                >
                  Show more ({visits.length - visibleVisits} remaining)
                </Button>
              )}
            </motion.div>
          ) : (
            <MobileEmptyState
              icon={<Stethoscope />}
              title="No doctor visits yet"
              description="Your visit history will appear here after you visit a clinic"
            />
          )}
        </TabsContent>

        <TabsContent value="prescriptions" className="space-y-3 mt-0">
          {prescriptionsLoading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="bg-card rounded-2xl p-4 animate-pulse border border-border/30">
                  <div className="flex gap-3">
                    <div className="w-11 h-11 bg-muted rounded-xl" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-muted rounded w-2/3" />
                      <div className="h-3 bg-muted rounded w-1/2" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : prescriptions && prescriptions.length > 0 ? (
            <motion.div 
              className="space-y-3"
              initial="hidden"
              animate="visible"
              variants={{
                hidden: { opacity: 0 },
                visible: { opacity: 1, transition: { staggerChildren: 0.05 } }
              }}
            >
              {prescriptions.slice(0, visibleRx).map((prescription: any, index: number) => (
                <AnimatedListItem key={prescription.id} index={Math.min(index, PAGE_SIZE - 1)}>
                  <MobileCard variant="interactive">
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-scoring-good/10 to-scoring-good/5 flex items-center justify-center shrink-0">
                        <FileText className="h-5 w-5 text-scoring-good" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-foreground text-sm">
                          {prescription.prescription_number}
                        </p>
                        <p className="text-sm text-muted-foreground mt-0.5">
                          {prescription.clinic?.clinic_name || 'Clinic'}
                        </p>
                        <div className="flex items-center gap-2 mt-2.5 flex-wrap">
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {format(new Date(prescription.created_at), 'MMM d, yyyy')}
                          </span>
                          {prescription.validity_date && (
                            <Badge variant="outline" className="text-xs h-5 border-scoring-average/30 text-scoring-average">
                              Valid: {format(new Date(prescription.validity_date), 'MMM d')}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <motion.div whileTap={{ scale: 0.9 }}>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-9 w-9 shrink-0 rounded-xl hover:bg-primary/10"
                            onClick={() => setViewingPrescription(prescription)}
                          >
                            <Eye className="h-4 w-4 text-primary" />
                          </Button>
                        </motion.div>
                        <motion.div whileTap={{ scale: 0.9 }}>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-9 w-9 shrink-0 rounded-xl hover:bg-scoring-good/10"
                            onClick={() => downloadPrescription(prescription.prescription_html, prescription.prescription_number, prescription.id)}
                          >
                            <Download className="h-4 w-4 text-scoring-good" />
                          </Button>
                        </motion.div>
                        <motion.div whileTap={{ scale: 0.9 }}>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-9 w-9 shrink-0 rounded-xl hover:bg-primary/10"
                            aria-label="Share prescription as PDF"
                            onClick={async () => {
                              if (prescription.id) {
                                try {
                                  const [{ buildPrescriptionPdf }, { sharePdfBlob, describePdfShare }] = await Promise.all([
                                    import('@/lib/prescriptions/prescriptionPdf'),
                                    import('@/lib/reports/savePdfFile'),
                                  ]);
                                  const { blob, filename } = await buildPrescriptionPdf(prescription.id, activePatientName);
                                  const label = `Prescription ${prescription.prescription_number}`;
                                  const result = await sharePdfBlob(blob, filename, label, `${label} — Medikno`);
                                  const message = describePdfShare(result, label);
                                  if (message) {
                                    if (message.failed) toast.error(message.description || message.title);
                                    else toast.success(message.title);
                                  }
                                  return;
                                } catch (err) {
                                  console.warn('buildPrescriptionPdf failed for share, fallback to html:', err);
                                }
                              }
                              sharePrintHtmlAsPdf(
                                prescription.prescription_html,
                                `prescription_${prescription.prescription_number}.pdf`,
                                `Prescription ${prescription.prescription_number}`,
                              );
                            }}
                          >
                            <Share2 className="h-4 w-4 text-primary" />
                          </Button>
                        </motion.div>
                      </div>
                    </div>
                  </MobileCard>
                </AnimatedListItem>
              ))}
              {prescriptions.length > visibleRx && (
                <Button
                  variant="outline"
                  className="w-full mt-2"
                  onClick={() => setVisibleRx((v) => v + PAGE_STEP)}
                >
                  Show more ({prescriptions.length - visibleRx} remaining)
                </Button>
              )}
            </motion.div>
          ) : (
            <MobileEmptyState
              icon={<FileText />}
              title="No prescriptions available"
              description="Your prescriptions will appear here after your doctor visit"
            />
          )}
        </TabsContent>

        <TabsContent value="reports" className="space-y-3 mt-0">
          {reportsLoading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="bg-card rounded-2xl p-4 animate-pulse border border-border/30">
                  <div className="flex gap-3">
                    <div className="w-11 h-11 bg-muted rounded-xl" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-muted rounded w-2/3" />
                      <div className="h-3 bg-muted rounded w-1/2" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : clinicalReports && clinicalReports.length > 0 ? (
            <motion.div 
              className="space-y-3"
              initial="hidden"
              animate="visible"
              variants={{ hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.05 } } }}
            >
              {clinicalReports.slice(0, visibleReports).map((report: any, index: number) => (
                <AnimatedListItem key={report.id} index={Math.min(index, PAGE_SIZE - 1)}>
                  <MobileCard variant="interactive" onClick={() => setViewingReport(report)}>
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center shrink-0">
                        <FileText className="h-5 w-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-foreground text-sm">
                          Clinical Report
                        </p>
                        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {format(new Date(report.generated_at), 'MMM d, yyyy')}
                          </span>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                    </div>
                  </MobileCard>
                </AnimatedListItem>
              ))}
              {clinicalReports.length > visibleReports && (
                <Button
                  variant="outline"
                  className="w-full mt-2"
                  onClick={() => setVisibleReports((v) => v + PAGE_STEP)}
                >
                  Show more ({clinicalReports.length - visibleReports} remaining)
                </Button>
              )}
            </motion.div>
          ) : (
            <MobileEmptyState
              icon={<FileText />}
              title="No clinical reports yet"
              description="Clinical reports will appear here after your doctor generates them"
            />
          )}
        </TabsContent>

        {/* Labs Tab */}
        <TabsContent value="labs" className="space-y-3 mt-0">
          {labsLoading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="bg-card rounded-2xl p-4 animate-pulse border border-border/30">
                  <div className="flex gap-3">
                    <div className="w-11 h-11 bg-muted rounded-xl" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-muted rounded w-2/3" />
                      <div className="h-3 bg-muted rounded w-1/2" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : labOrders && (labOrders as any[]).length > 0 ? (
            <motion.div 
              className="space-y-3"
              initial="hidden"
              animate="visible"
              variants={{ hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.05 } } }}
            >
              {(labOrders as any[]).slice(0, visibleLabs).map((order: any, index: number) => {
                const result = (labResults as any[])?.find((r: any) => r.lab_order_id === order.id);
                return (
                  <AnimatedListItem key={order.id} index={Math.min(index, PAGE_SIZE - 1)}>
                    <MobileCard variant="interactive">
                      <div className="flex items-start gap-3">
                        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-category-medicine/10 to-category-medicine/5 flex items-center justify-center shrink-0">
                          <FlaskConical className="h-5 w-5 text-category-medicine" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-foreground text-sm">{order.test_name}</p>
                          {order.test_category && (
                            <p className="text-xs text-muted-foreground mt-0.5">{order.test_category}</p>
                          )}
                          <div className="flex items-center gap-2 mt-2 flex-wrap">
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {format(new Date(order.created_at), 'MMM d, yyyy')}
                            </span>
                            <Badge 
                              variant="outline"
                              className={cn("text-xs h-5 border", getStatusColor(order.status))}
                            >
                              {order.status === 'completed' ? 'Report Ready' : order.status}
                            </Badge>
                          </div>
                          {result && (
                            <div className="mt-2 p-2 bg-muted/30 rounded-lg">
                              <p className="text-xs font-medium text-foreground">
                                Result: {result.result_value} {result.result_unit || ''}
                                {result.is_abnormal && <Badge variant="destructive" className="ml-1 text-[10px] h-4">Abnormal</Badge>}
                              </p>
                              {result.interpretation && (
                                <p className="text-xs text-muted-foreground mt-1">{result.interpretation}</p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </MobileCard>
                  </AnimatedListItem>
                );
              })}
              {(labOrders as any[]).length > visibleLabs && (
                <Button
                  variant="outline"
                  className="w-full mt-2"
                  onClick={() => setVisibleLabs((v) => v + PAGE_STEP)}
                >
                  Show more ({(labOrders as any[]).length - visibleLabs} remaining)
                </Button>
              )}
            </motion.div>
          ) : (
            <MobileEmptyState
              icon={<FlaskConical />}
              title="No lab orders yet"
              description="Lab test orders and results will appear here"
            />
          )}
        </TabsContent>

        {/* Procedures Tab */}
        <TabsContent value="procedures" className="space-y-3 mt-0">
          {proceduresLoading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="bg-card rounded-2xl p-4 animate-pulse border border-border/30">
                  <div className="flex gap-3">
                    <div className="w-11 h-11 bg-muted rounded-xl" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-muted rounded w-2/3" />
                      <div className="h-3 bg-muted rounded w-1/2" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : procedureBookings && procedureBookings.length > 0 ? (
            <motion.div 
              className="space-y-3"
              initial="hidden"
              animate="visible"
              variants={{ hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.05 } } }}
            >
              {procedureBookings.slice(0, visibleProcs).map((booking: any, index: number) => {
                const nextPendingSession = booking.procedure_sessions?.find((s: any) => s.status === 'pending');
                return (
                  <AnimatedListItem key={booking.id} index={Math.min(index, PAGE_SIZE - 1)}>
                    <MobileCard variant="interactive" onClick={() => setViewingProcedure(booking)}>
                      <div className="flex items-start gap-3">
                        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-category-skin/10 to-category-skin/5 flex items-center justify-center shrink-0">
                          <Syringe className="h-5 w-5 text-category-skin" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-foreground text-sm">
                            {booking.clinic_procedures?.procedure_name || 'Scheduled Procedure'}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Dr. {booking.doctor?.full_name || 'Unknown'}
                          </p>
                          <div className="flex items-center gap-2 mt-2 flex-wrap">
                            <Badge variant="outline" className="text-xs h-5">
                              {booking.completed_sessions || 0}/{booking.total_sessions} sessions
                            </Badge>
                            <Badge 
                              variant="outline"
                              className={cn("text-xs h-5 border", getStatusColor(booking.booking_status))}
                            >
                              {booking.booking_status}
                            </Badge>
                          </div>
                          {nextPendingSession && (
                            <p className="text-xs text-primary mt-2 flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              Next: {format(new Date(nextPendingSession.scheduled_date), 'MMM d, h:mm a')}
                            </p>
                          )}
                        </div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                      </div>
                    </MobileCard>
                  </AnimatedListItem>
                );
              })}
              {procedureBookings.length > visibleProcs && (
                <Button
                  variant="outline"
                  className="w-full mt-2"
                  onClick={() => setVisibleProcs((v) => v + PAGE_STEP)}
                >
                  Show more ({procedureBookings.length - visibleProcs} remaining)
                </Button>
              )}
            </motion.div>
          ) : (
            <MobileEmptyState
              icon={<Syringe />}
              title="No procedures scheduled"
              description="Your scheduled treatment procedures will appear here"
            />
          )}
        </TabsContent>
      </Tabs>

      {/* Prescription View Sheet */}
      <ConsumerSheet
        open={!!viewingPrescription}
        onOpenChange={(o) => !o && setViewingPrescription(null)}
        desktopMaxWidth="sm:max-w-3xl"
        title={viewingPrescription?.prescription_number}
        icon={<FileText className="h-5 w-5 text-scoring-good" />}
        bodyClassName="!p-0"
        footer={
          <>
            <Button variant="outline" onClick={() => setViewingPrescription(null)}>
              Close
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                sharePrintHtmlAsPdf(
                  viewingPrescription?.prescription_html,
                  `prescription_${viewingPrescription?.prescription_number}.pdf`,
                  `Prescription ${viewingPrescription?.prescription_number || ''}`.trim(),
                )
              }
            >
              <Share2 className="h-4 w-4 mr-2" />
              Share
            </Button>
            <Button onClick={() => downloadPrescription(viewingPrescription?.prescription_html, viewingPrescription?.prescription_number, viewingPrescription?.id)}>
              <Download className="h-4 w-4 mr-2" />
              Download
            </Button>
          </>
        }
      >
        <div className="px-4 py-4">
          <div
            className="bg-white rounded-lg border p-4"
            style={{ maxWidth: '100%', margin: 0 }}
            dangerouslySetInnerHTML={{
              __html: sanitizeHtmlContent(viewingPrescription?.prescription_html)
            }}
          />
        </div>
      </ConsumerSheet>

      {/* Report View Sheet */}
      <ConsumerSheet
        open={!!viewingReport}
        onOpenChange={(o) => !o && setViewingReport(null)}
        desktopMaxWidth="sm:max-w-3xl"
        title="Clinical Report"
        icon={<FileText className="h-5 w-5 text-primary" />}
        bodyClassName="!p-0"
        footer={
          <>
            <Button variant="outline" onClick={() => setViewingReport(null)}>
              Close
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                sharePrintHtmlAsPdf(
                  viewingReport?.report_html,
                  `clinical_report_${format(new Date(viewingReport?.generated_at || Date.now()), 'yyyy-MM-dd')}.pdf`,
                  'Clinical report',
                )
              }
            >
              <Share2 className="h-4 w-4 mr-2" />
              Share
            </Button>
            <Button onClick={() => handleDownloadReport(viewingReport)}>
              <Download className="h-4 w-4 mr-2" />
              Download PDF
            </Button>
          </>
        }
      >
        <div className="px-4 py-4">
          <div
            className="bg-white rounded-lg border p-4 prose max-w-none"
            style={{ maxWidth: '100%', margin: 0 }}
            dangerouslySetInnerHTML={{ __html: sanitizeHtmlContent(viewingReport?.report_html) }}
          />
        </div>
      </ConsumerSheet>

      {/* Procedure Details Sheet */}
      <ConsumerSheet
        open={!!viewingProcedure}
        onOpenChange={(o) => !o && setViewingProcedure(null)}
        desktopMaxWidth="sm:max-w-lg"
        title={viewingProcedure?.clinic_procedures?.procedure_name || 'Procedure Details'}
        icon={<Syringe className="h-5 w-5 text-category-skin" />}
        footer={
          <Button variant="outline" onClick={() => setViewingProcedure(null)}>
            Close
          </Button>
        }
      >
        {viewingProcedure && (
          <>
            {viewingProcedure.clinic_procedures?.procedure_description && (
              <p className="text-sm text-muted-foreground">
                {viewingProcedure.clinic_procedures.procedure_description}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Doctor</p>
                <p className="font-medium text-foreground">
                  Dr. {viewingProcedure.doctor?.full_name || 'Unknown'}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Status</p>
                <Badge
                  variant="outline"
                  className={cn("text-xs h-5 border mt-0.5", getStatusColor(viewingProcedure.booking_status))}
                >
                  {viewingProcedure.booking_status}
                </Badge>
              </div>
              <div className="col-span-2">
                <p className="text-xs text-muted-foreground">Progress</p>
                <p className="font-medium text-foreground">
                  {viewingProcedure.completed_sessions || 0} of {viewingProcedure.total_sessions} sessions completed
                </p>
              </div>
            </div>

            <div>
              <p className="text-sm font-semibold text-foreground mb-2">Sessions</p>
              {viewingProcedure.procedure_sessions && viewingProcedure.procedure_sessions.length > 0 ? (
                <div className="space-y-2">
                  {[...viewingProcedure.procedure_sessions]
                    .sort((a: any, b: any) => (a.session_number || 0) - (b.session_number || 0))
                    .map((session: any) => (
                      <div
                        key={session.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-xs font-semibold text-foreground shrink-0">
                            {session.session_number || '–'}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground">
                              Session {session.session_number}
                            </p>
                            <p className="text-xs text-muted-foreground flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {session.scheduled_date
                                ? format(new Date(session.scheduled_date), 'MMM d, yyyy · h:mm a')
                                : 'Not scheduled'}
                            </p>
                          </div>
                        </div>
                        <Badge
                          variant="outline"
                          className={cn("text-xs h-5 border shrink-0", getStatusColor(session.status))}
                        >
                          {session.status}
                        </Badge>
                      </div>
                    ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No sessions scheduled yet.</p>
              )}
            </div>
          </>
        )}
      </ConsumerSheet>

      <VisitStatusSheet
        visit={viewingVisit}
        open={!!viewingVisit}
        onOpenChange={(o) => !o && setViewingVisit(null)}
      />
    </MobilePageTemplate>
  );
};
