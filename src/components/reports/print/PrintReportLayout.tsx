import React from 'react';
import { PrintLetterhead } from './PrintLetterhead';
import { PrintFooter } from './PrintFooter';

interface PrintReportLayoutProps {
  children: React.ReactNode;
  clinicName?: string;
  clinicLogoUrl?: string | null;
  patientName?: string;
  patientId?: string | null;
  patientDisplayId?: string | null;
  clinicId?: string | null;
  reportId?: string | null;
  reportDate: string;
  reportType: string;
}

export const PrintReportLayout: React.FC<PrintReportLayoutProps> = ({
  children,
  clinicName,
  clinicLogoUrl,
  patientName,
  patientId,
  patientDisplayId,
  clinicId,
  reportId,
  reportDate,
  reportType
}) => {
  return (
    <div className="print-compact bg-white text-black p-4 max-w-full mx-auto">
      {/* Header that repeats on every page */}
      <div className="print-page-header">
        <PrintLetterhead
          clinicName={clinicName}
          clinicLogoUrl={clinicLogoUrl}
          patientName={patientName}
          patientId={patientId}
          patientDisplayId={patientDisplayId}
          clinicId={clinicId}
          reportId={reportId}
          reportDate={reportDate}
          reportType={reportType}
        />
      </div>

      <div className="print-content space-y-3">
        {children}
      </div>

      <PrintFooter clinicName={clinicName} />
    </div>
  );
};
