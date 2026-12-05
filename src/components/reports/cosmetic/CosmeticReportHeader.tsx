
import React from "react";
import { StandardReportHeader } from "../StandardReportHeader";

interface CosmeticReportHeaderProps {
  productName: string;
  imageUrl: string | null;
  overallRating?: number;
  analysisDate?: string;
  reportId?: string;
}

export const CosmeticReportHeader: React.FC<CosmeticReportHeaderProps> = ({
  productName,
  imageUrl,
  overallRating = 4.2,
  analysisDate,
  reportId
}) => {
  return (
    <StandardReportHeader
      title={productName}
      category="cosmetic"
      analysisDate={analysisDate}
      reportId={reportId}
      imageUrl={imageUrl}
    />
  );
};
