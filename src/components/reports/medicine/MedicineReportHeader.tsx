
import React from "react";
import { StandardReportHeader } from "../StandardReportHeader";

interface MedicineReportHeaderProps {
  productName: string;
  imageUrl: string | null;
  overallRating?: number;
  analysisDate?: string;
  reportId?: string;
}

export const MedicineReportHeader: React.FC<MedicineReportHeaderProps> = ({
  productName,
  imageUrl,
  overallRating = 4.2,
  analysisDate,
  reportId
}) => {
  return (
    <StandardReportHeader
      title={productName}
      category="medicine"
      analysisDate={analysisDate}
      reportId={reportId}
      imageUrl={imageUrl}
    />
  );
};
