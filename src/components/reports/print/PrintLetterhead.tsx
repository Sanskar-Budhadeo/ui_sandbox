import React from 'react';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import { useReportPatient } from '@/hooks/useReportPatient';

interface PrintLetterheadProps {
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

export const PrintLetterhead: React.FC<PrintLetterheadProps> = ({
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
  const patient = useReportPatient({ patient_id: patientId, clinic_id: clinicId });
  const displayId = patientDisplayId || patient.patientId;

  return (
    <div className="print-letterhead border-b border-foreground pb-2 mb-3 page-break-avoid">
      <div className="flex items-center justify-between mb-1" style={{ minHeight: '32px' }}>
      {/* Left: Clinic Logo */}
        <div className="flex items-center" style={{ maxWidth: '40%' }}>
          {clinicLogoUrl && clinicLogoUrl !== 'undefined' && clinicLogoUrl !== 'null' ? (
            <img
              src={clinicLogoUrl}
              alt={`${clinicName || 'Clinic'} Logo`}
              className="print-logo"
              style={{ height: '28px', width: 'auto', maxWidth: '100%', maxHeight: '28px', display: 'block', objectFit: 'contain' }}
              crossOrigin="anonymous"
              onError={(e) => {
                console.error('[PrintLetterhead] Clinic logo failed to load:', clinicLogoUrl);
                const target = e.currentTarget;
                target.style.display = 'none';
                const fallback = document.createElement('div');
                fallback.className = 'h-7 w-7 bg-gray-200 rounded flex items-center justify-center';
                fallback.innerHTML = '<span class="text-[7pt] text-black font-bold">CLINIC</span>';
                target.parentElement?.appendChild(fallback);
              }}
            />
          ) : (
            <div style={{ height: '28px', width: '28px' }} className="bg-gray-200 rounded flex items-center justify-center">
              <span className="text-[7pt] text-black font-bold">CLINIC</span>
            </div>
          )}
        </div>

        {/* Right: Medikno Logo */}
        <div className="flex items-center" style={{ maxWidth: '40%' }}>
          <img
            src={MEDIKNO_LOGO_URL}
            alt="Medikno Logo"
            className="print-logo"
            style={{ height: '28px', width: 'auto', maxWidth: '100%', maxHeight: '28px', display: 'block', objectFit: 'contain' }}
            crossOrigin="anonymous"
          />
        </div>
      </div>


      {/* Clinic Name and Report Info */}
      <div className="text-center mb-1">
        {clinicName && (
          <h2 className="text-sm font-bold text-black mb-0.5">{clinicName}</h2>
        )}
        <h1 className="text-base font-bold text-black uppercase tracking-wide">
          {reportType}
        </h1>
      </div>

      {/* Patient, IDs and Date Info */}
      <div className="flex justify-between items-start gap-2 text-[8pt] text-black pt-1 border-t border-foreground/20">
        <div className="space-y-0.5">
          <div>
            <span className="font-semibold">Patient:</span> {patientName || 'N/A'}
          </div>
          {displayId && (
            <div>
              <span className="font-semibold">Patient ID:</span> {displayId}
            </div>
          )}
        </div>
        <div className="space-y-0.5 text-right">
          <div>
            <span className="font-semibold">Date:</span> {new Date(reportDate).toLocaleDateString()}
          </div>
        </div>
      </div>

    </div>
  );
};
