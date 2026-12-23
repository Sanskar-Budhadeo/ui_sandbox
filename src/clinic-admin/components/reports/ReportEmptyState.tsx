import React from 'react';
import { BarChart3, FlaskConical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  readReportsSamplePreview,
  REPORTS_SAMPLE_PREVIEW_EVENT,
  REPORTS_SAMPLE_PREVIEW_KEY,
} from '@/clinic-admin/components/reports/ModernReportsHubView';

interface ReportEmptyStateProps {
  title?: string;
  description?: string;
  height?: number;
  showSampleCta?: boolean;
}

export const ReportEmptyState: React.FC<ReportEmptyStateProps> = ({
  title = 'No data for this period',
  description = 'Once clinic records are available for this range, charts and breakdowns will appear here.',
  height = 240,
  showSampleCta = true,
}) => {
  const isSample = readReportsSamplePreview();

  const enableSample = () => {
    try {
      localStorage.setItem(REPORTS_SAMPLE_PREVIEW_KEY, 'true');
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(REPORTS_SAMPLE_PREVIEW_EVENT));
  };

  return (
    <div
      style={{ minHeight: height }}
      className="flex flex-col items-center justify-center rounded-xl border border-dashed border-stone-200 bg-[#FCFCFB] px-4 py-6 text-center"
    >
      {/* Subtle ghost bar-chart illustration */}
      <div className="mb-3 flex items-end gap-1.5 h-10" aria-hidden="true">
        <span className="w-2.5 h-4 rounded-t bg-stone-200" />
        <span className="w-2.5 h-7 rounded-t bg-emerald-600/25" />
        <span className="w-2.5 h-5 rounded-t bg-stone-200" />
        <span className="w-2.5 h-9 rounded-t bg-emerald-600/35" />
        <span className="w-2.5 h-6 rounded-t bg-stone-200" />
      </div>

      <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
        <BarChart3 className="h-4 w-4 text-stone-500" />
        <span>{title}</span>
      </div>
      <p className="mt-1 max-w-sm text-xs text-stone-500 leading-relaxed">{description}</p>

      {showSampleCta && !isSample && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={enableSample}
          className="mt-3 h-7 px-2.5 text-xs gap-1.5 border-stone-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-200"
        >
          <FlaskConical className="h-3.5 w-3.5" />
          Preview with Sample Data
        </Button>
      )}
    </div>
  );
};
