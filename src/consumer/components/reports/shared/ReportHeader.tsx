import React from "react";
import { motion } from "framer-motion";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { format } from "date-fns";
import { AnalyseReportButton } from "./AnalyseButton";
import { useMobileDetection } from "@/hooks/useMobileDetection";

interface StandardReportHeaderProps {
  title: string;
  category: 'medicine' | 'cosmetic' | 'skin' | 'hair' | 'hair_product';
  analysisDate?: string;
  reportId?: string;
  imageUrl?: string | null;
  analysisData?: any;
  patientId?: string;
  /** Optional inline meta facts shown after the date (e.g. "Combination · Skin age 22"). */
  meta?: string;
}

export const StandardReportHeader = ({
  title,
  category,
  analysisDate,
  reportId,
  imageUrl,
  analysisData,
  patientId,
  meta,
}: StandardReportHeaderProps) => {
  const { isMobile } = useMobileDetection();

  const formattedDate = analysisDate
    ? format(new Date(analysisDate), "MMMM d, yyyy")
    : "";


  const categoryToken = category === 'hair_product' ? 'hair' : category;
  const categoryLabel =
    category === 'hair_product'
      ? 'Hair product'
      : category.charAt(0).toUpperCase() + category.slice(1);

  // Static class maps so Tailwind never purges them (no dynamic interpolation).
  const chipClass: Record<string, string> = {
    medicine: 'bg-category-medicine-light text-category-medicine',
    cosmetic: 'bg-category-cosmetic-light text-category-cosmetic',
    skin: 'bg-category-skin-light text-category-skin',
    hair: 'bg-category-hair-light text-category-hair',
  };
  const accentClass: Record<string, string> = {
    medicine: 'bg-category-medicine/40',
    cosmetic: 'bg-category-cosmetic/40',
    skin: 'bg-category-skin/40',
    hair: 'bg-category-hair/40',
  };

  // Mobile keeps the existing floating ReportActionBar — render only the slim title row.
  if (isMobile) {
    return (
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="bg-card/90 backdrop-blur border-b border-border print:border-none print:bg-white"
      >
        <div className="px-4 py-2.5 flex items-center gap-2.5">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={title}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
              className="w-9 h-9 rounded-lg object-cover ring-1 ring-border shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-lg bg-muted ring-1 ring-border shrink-0" aria-hidden />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm font-bold text-foreground truncate">{title}</h1>
              <span
                className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0 ${chipClass[categoryToken]}`}
              >
                {categoryLabel}
              </span>
            </div>
            {(formattedDate || meta) && (
              <p className="text-[10px] text-muted-foreground truncate mt-0.5">
                {[formattedDate, meta].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
        </div>
        <div className={`h-px w-full ${accentClass[categoryToken]}`} />
      </motion.div>
    );
  }

  // Desktop: sticky compact sub-header
  return (
    <div
      className={`sticky top-14 z-30 bg-card/85 backdrop-blur border-b border-border print:static print:border-none print:bg-white`}
    >
      <div className="max-w-6xl mx-auto px-5 py-2.5 flex items-center gap-3">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={title}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
            className="w-9 h-9 rounded-lg object-cover ring-1 ring-border shrink-0"
          />
        ) : (
          <div className="w-9 h-9 rounded-lg bg-muted ring-1 ring-border shrink-0" aria-hidden />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h1 className="text-sm font-bold text-foreground truncate">{title}</h1>
            <span
              className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${chipClass[categoryToken]}`}
            >
              {categoryLabel}
            </span>
            {(formattedDate || meta) && (
              <span className="text-[10px] text-muted-foreground truncate">
                · {[formattedDate, meta].filter(Boolean).join(' · ')}
              </span>
            )}
          </div>
        </div>

        <TooltipProvider delayDuration={150}>
          <div className="flex items-center gap-1 shrink-0">
            {reportId && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span>
                    <AnalyseReportButton
                      reportId={reportId}
                      category={category}
                      reportName={title}
                      analysisData={analysisData}
                      variant="ghost"
                      size="icon"
                      iconOnly
                      className="h-7 w-7 rounded-full hover:bg-muted"
                    />
                  </span>
                </TooltipTrigger>
                <TooltipContent>Analyse with AI</TooltipContent>
              </Tooltip>
            )}

          </div>

        </TooltipProvider>
      </div>
      <div className={`h-px w-full ${accentClass[categoryToken]}`} />
    </div>
  );
};
