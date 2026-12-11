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
    <div className="print-letterhead border-t-4 border-slate-900 border-b border-stone-300 pb-3 mb-3 page-break-avoid bg-[#F8F7F4] px-3 pt-2.5 rounded-t-md">
      <div className="flex items-center justify-between mb-2" style={{ minHeight: '32px' }}>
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
                fallback.className = 'h-7 w-7 bg-stone-200 rounded flex items-center justify-center';
                fallback.innerHTML = '<span class="text-[7pt] text-slate-900 font-bold">CLINIC</span>';
                target.parentElement?.appendChild(fallback);
              }}
            />
          ) : (
            <div style={{ height: '28px', width: '28px' }} className="bg-stone-200 rounded flex items-center justify-center border border-stone-300">
              <span className="text-[7pt] text-slate-900 font-bold">CLINIC</span>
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
      <div className="text-center mb-2">
        {clinicName && (
          <p className="text-[8pt] font-semibold uppercase tracking-widest text-slate-500 mb-0.5">{clinicName}</p>
        )}
        <h1 className="text-base font-bold text-slate-900 uppercase tracking-wide">
          {reportType}
        </h1>
      </div>

      {/* Patient, IDs and Date Info */}
      <div className="flex justify-between items-center gap-2 text-[8pt] text-slate-800 px-2.5 py-1.5 rounded bg-[#F3F2EE] border border-stone-300/80">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5">
          <div>
            <span className="font-semibold text-slate-500 uppercase text-[7pt] mr-1">Patient:</span>
            <span className="font-semibold text-slate-900">{patientName || 'N/A'}</span>
          </div>
          {displayId && (
            <div>
              <span className="font-semibold text-slate-500 uppercase text-[7pt] mr-1">ID:</span>
              <span className="font-semibold text-slate-900">{displayId}</span>
            </div>
          )}
        </div>
        <div className="text-right">
          <span className="font-semibold text-slate-500 uppercase text-[7pt] mr-1">Date:</span>
          <span className="font-semibold text-slate-900">{new Date(reportDate).toLocaleDateString()}</span>
        </div>
      </div>

    </div>
  );
};
