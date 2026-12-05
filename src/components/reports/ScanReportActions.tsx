import { supabase } from '@/integrations/supabase/client';
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ChevronDown, Download, Loader2, Printer, User, Stethoscope, Send, Mail } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import {
  generateDoctorReportPdf,
  generatePatientReportPdf,
  ScanReportType,
} from '@/lib/reports/generateScanReportPdf';
import { SendReportWhatsApp } from '@/components/reports/SendReportWhatsApp';
import { buildPrintElement } from '@/utils/buildPrintElement';
import { useClinic } from '@/hooks/useClinic';

interface Props {
  /** Analysis row for the currently active modality, used by the patient report. */
  analysisData: any;
  reportType: ScanReportType;
  patientName: string;
  /** Live doctor-view DOM node, used to snapshot the clinical view. */
  doctorContainerRef: React.RefObject<HTMLDivElement>;
  disabled?: boolean;
}

export const ScanReportActions: React.FC<Props> = ({
  analysisData,
  reportType,
  patientName,
  doctorContainerRef,
  disabled,
}) => {
  const [busy, setBusy] = useState<null | 'print' | 'download'>(null);
  const { clinic } = useClinic();
  const [whatsAppOpen, setWhatsAppOpen] = useState(false);

  const scopedAnalysisData = React.useMemo(
    () =>
      analysisData
        ? { ...analysisData, clinic_id: analysisData?.clinic_id || clinic?.id }
        : analysisData,
    [analysisData, clinic?.id],
  );

  const run = async (
    audience: 'patient' | 'doctor',
    action: 'print' | 'download'
  ) => {
    setBusy(action);
    try {
      if (audience === 'patient') {
        await generatePatientReportPdf({
          analysisData: scopedAnalysisData,
          reportType,
          patientName,
          action,
        });
      } else {
        await generateDoctorReportPdf({
          containerEl: doctorContainerRef.current,
          patientName,
          reportType,
          action,
          analysisData: scopedAnalysisData,
        });
      }

    } finally {
      setBusy(null);
    }
  };

  const isDisabled = disabled || !!busy;

  // Map ScanReportType ('facial' | 'hair' | 'targeted') to the analysis type
  // expected by the share components.
  const shareAnalysisType: 'facial' | 'hair' | 'skin' =
    reportType === 'facial' ? 'facial' : reportType === 'hair' ? 'hair' : 'skin';

  // Rich, on-screen-matching report used as the WhatsApp attachment. Without
  // this the share step silently falls back to the plain server-generated PDF.
  const printElement = React.useMemo(
    () =>
      buildPrintElement({
        category: shareAnalysisType,
        analysisData,
        patientName,
        clinicName: clinic?.clinic_name,
        clinicLogoUrl: clinic?.clinic_logo_url,
        clinicId: clinic?.id,
      }) ?? undefined,
    [shareAnalysisType, analysisData, patientName, clinic?.clinic_name, clinic?.clinic_logo_url, clinic?.id],
  );

  // KAN-110: email sharing — save the patient PDF first so it is ready to
  // attach, then open the mail app addressed to the patient.
  const handleEmail = async () => {
    let to = '';
    try {
      const uid = analysisData?.user_id || analysisData?.patient_id;
      if (uid) {
        const { data } = await supabase.from('profiles').select('email').eq('id', uid).maybeSingle();
        to = (data as any)?.email || '';
      }
    } catch { /* ignore */ }
    try {
      setBusy('download');
      await generatePatientReportPdf({ analysisData, reportType, patientName, action: 'download' });
    } catch { /* still open mail */ } finally { setBusy(null); }
    const subject = encodeURIComponent(`Scan Report — ${patientName || 'Patient'}${clinic?.clinic_name ? ` | ${clinic.clinic_name}` : ''}`);
    const body = encodeURIComponent(
      `Hello ${patientName || ''},\n\nPlease find your scan report attached (the PDF has just been saved to this device's Downloads).\n\nRegards,\n${clinic?.clinic_name || ''}`
    );
    window.location.href = `mailto:${encodeURIComponent(to)}?subject=${subject}&body=${body}`;
  };

  return (
    <div className="flex items-center gap-1">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" disabled={isDisabled} title="Print options">
            {busy === 'print' ? (
              <Loader2 className="h-4 w-4 mr-1 animate-spin" />
            ) : (
              <Printer className="h-4 w-4 mr-1" />
            )}
            Print
            <ChevronDown className="h-3 w-3 ml-1 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>Print as</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => run('patient', 'print')} disabled={!analysisData}>
            <User className="h-4 w-4 mr-2" />
            <div className="flex flex-col">
              <span>Patient Report</span>
              <span className="text-[10px] text-muted-foreground">
                Clinical notes excluded
              </span>
            </div>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => run('doctor', 'print')}>
            <Stethoscope className="h-4 w-4 mr-2" />
            <div className="flex flex-col">
              <span>Doctor's View</span>
              <span className="text-[10px] text-muted-foreground">
                Full report as displayed
              </span>
            </div>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" disabled={isDisabled} title="Download options">
            {busy === 'download' ? (
              <Loader2 className="h-4 w-4 mr-1 animate-spin" />
            ) : (
              <Download className="h-4 w-4 mr-1" />
            )}
            Download
            <ChevronDown className="h-3 w-3 ml-1 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>Download PDF</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => run('patient', 'download')} disabled={!analysisData}>
            <User className="h-4 w-4 mr-2" />
            <div className="flex flex-col">
              <span>Patient Report</span>
              <span className="text-[10px] text-muted-foreground">
                Clinical notes excluded
              </span>
            </div>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => run('doctor', 'download')}>
            <Stethoscope className="h-4 w-4 mr-2" />
            <div className="flex flex-col">
              <span>Doctor's View</span>
              <span className="text-[10px] text-muted-foreground">
                Full report as displayed
              </span>
            </div>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" disabled={isDisabled || !analysisData} title="Send report">
            <Send className="h-4 w-4 mr-1" />
            Send
            <ChevronDown className="h-3 w-3 ml-1 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>Share with patient</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setWhatsAppOpen(true)} disabled={!analysisData}>
            <FaWhatsapp className="h-4 w-4 mr-2 text-green-600" />
            <div className="flex flex-col">
              <span>WhatsApp</span>
              <span className="text-[10px] text-muted-foreground">
                Send PDF via WhatsApp
              </span>
            </div>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleEmail} disabled={!analysisData}>
            <Mail className="h-4 w-4 mr-2" />
            <div className="flex flex-col">
              <span>Email</span>
              <span className="text-[10px] text-muted-foreground">
                Open mail composer
              </span>
            </div>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Headless WhatsApp share dialog — opened programmatically from the menu */}
      {analysisData?.id && (
        <SendReportWhatsApp
          analysisId={analysisData.id}
          analysisType={shareAnalysisType}
          patientName={patientName}
          patientId={analysisData.patient_id || analysisData.user_id}
          clinicId={clinic?.id}
          printElement={printElement}
          hideTrigger
          open={whatsAppOpen}
          onOpenChange={setWhatsAppOpen}
        />
      )}
    </div>
  );
};

export default ScanReportActions;
