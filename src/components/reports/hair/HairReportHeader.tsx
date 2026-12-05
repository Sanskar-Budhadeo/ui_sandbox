
import React from "react";
import { StandardReportHeader } from "../StandardReportHeader";
import { HairAnalysis } from "@/types/hair-analysis";

interface HairReportHeaderProps {
  analysis: HairAnalysis;
  imageUrl?: string | null;
}

export const HairReportHeader = ({ analysis, imageUrl }: HairReportHeaderProps) => {
  return (
    <StandardReportHeader
      title="Hair Health Analysis"
      category="hair"
      analysisDate={analysis.created_at}
      reportId={analysis.id}
      imageUrl={imageUrl}
    />
  );
};
