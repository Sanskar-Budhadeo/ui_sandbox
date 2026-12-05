import React from "react";
import { Button } from "@/components/ui/button";
import { MessageCircle } from "lucide-react";
import {
  AskMediknoChatPanel,
  type AskMediknoCategory,
} from "@/components/reports/AskMediknoChatPanel";

interface AskMediknoButtonProps {
  productName: string;
  medicineAnalysisId?: string;
  cosmeticAnalysisId?: string;
  skinAnalysisId?: string;
  hairAnalysisId?: string;
  category?: AskMediknoCategory;
  /** Kept for backward compatibility — the streaming panel derives its own context. */
  context?: Record<string, unknown>;
  iconOnly?: boolean;
}

/**
 * Backward-compatible entry point that now renders the streaming
 * AskMediknoChatPanel (report-aware chat with citations).
 */
export const AskMediknoButton: React.FC<AskMediknoButtonProps> = ({
  productName,
  medicineAnalysisId,
  cosmeticAnalysisId,
  skinAnalysisId,
  hairAnalysisId,
  category = "medicine",
  iconOnly = false,
}) => {
  const trigger = (
    <Button
      variant="outline"
      size="sm"
      className={iconOnly ? "px-2.5" : ""}
      title="Ask Medikno"
    >
      <MessageCircle className="h-4 w-4" />
      {!iconOnly && <span className="ml-2">Ask Medikno</span>}
    </Button>
  );

  return (
    <AskMediknoChatPanel
      productName={productName}
      category={category}
      medicineAnalysisId={medicineAnalysisId}
      cosmeticAnalysisId={cosmeticAnalysisId}
      skinAnalysisId={skinAnalysisId}
      hairAnalysisId={hairAnalysisId}
      trigger={trigger}
      iconOnly={iconOnly}
    />
  );
};

// Legacy alias
export const AskAIButton = AskMediknoButton;
