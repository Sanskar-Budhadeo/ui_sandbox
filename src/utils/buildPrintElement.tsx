import React from 'react';
import { FacialReportPrint } from '@/components/reports/facial/FacialReportPrint';
import { HairReportPrint } from '@/components/reports/hair/HairReportPrint';
import { TargetedSkinReportPrint } from '@/components/reports/skin/TargetedSkinReportPrint';
import { ProductReportPrint } from '@/components/reports/product/ProductReportPrint';

/**
 * Build a print-ready React element for PDF generation given analysis data.
 * Returns null if the category is not supported for client-side PDF.
 */
export function buildPrintElement(opts: {
  category: 'facial' | 'hair' | 'skin' | 'medicine' | 'cosmetic';
  analysisData: any;
  patientName: string;
  clinicName?: string;
  clinicLogoUrl?: string | null;
  clinicId?: string | null;
  productName?: string;
}): React.ReactElement | null {
  const { category, analysisData, patientName, clinicName, clinicLogoUrl, clinicId, productName } = opts;

  if (!analysisData) return null;

  // Prepare data for print (mirrors ReportHeader logic)
  let dataForPrint = analysisData;


  if (category === 'facial') {
    const unified = analysisData?.unified_analysis_data;
    const hasUnified = unified && typeof unified === 'object' && Object.keys(unified).length > 0;
    if (hasUnified) {
      dataForPrint = {
        ...analysisData,
        ...unified,
        unified_analysis_data: unified,
        created_at: analysisData?.created_at,
        patient_id: analysisData?.patient_id,
        id: analysisData?.id,
      };
    } else if (analysisData?.clinical_report) {
      dataForPrint = {
        ...analysisData,
        ...analysisData.clinical_report,
        created_at: analysisData?.created_at,
        patient_id: analysisData?.patient_id,
        id: analysisData?.id,
      };
    }

    return (
      <FacialReportPrint
        data={dataForPrint}
        patientName={patientName}
        clinicName={clinicName}
        clinicLogoUrl={clinicLogoUrl}
        clinicId={clinicId}
      />
    );
  }

  if (category === 'hair') {
    if (analysisData?.unified_analysis_data) {
      dataForPrint = {
        ...analysisData.unified_analysis_data,
        created_at: analysisData.created_at,
        patient_id: analysisData.patient_id,
        id: analysisData.id,
      };
    }

    return (
      <HairReportPrint
        analysis={dataForPrint}
        patientName={patientName}
        clinicName={clinicName}
        clinicLogoUrl={clinicLogoUrl}
        clinicId={clinicId}
      />
    );
  }

  if (category === 'skin') {
    return (
      <TargetedSkinReportPrint
        analysisData={dataForPrint}
        patientName={patientName}
        clinicName={clinicName}
        clinicLogoUrl={clinicLogoUrl}
        clinicId={clinicId}
      />
    );
  }

  if (category === 'medicine' || category === 'cosmetic') {
    return (
      <ProductReportPrint
        analysis={dataForPrint}
        kind={category}
        productName={productName}
        patientName={patientName}
        clinicName={clinicName}
        clinicLogoUrl={clinicLogoUrl}
        clinicId={clinicId}
      />
    );
  }

  return null;
}
