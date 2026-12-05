import React from 'react';
import { Brain } from 'lucide-react';

interface PrintFooterProps {
  clinicName?: string;
}

export const PrintFooter = React.forwardRef<HTMLDivElement, PrintFooterProps>(({ clinicName }, ref) => {
  return (
    <div ref={ref} className="print-footer mt-4 pt-3 border-t border-foreground/30 space-y-2">
      {/* AI Disclaimer */}
      <div className="bg-gray-100 border border-gray-300 rounded p-2">
        <div className="flex items-start gap-2">
          <Brain className="h-4 w-4 text-black flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-black text-xs mb-1">AI-Generated Report Disclaimer</p>
            <p className="text-black text-[8pt] leading-tight">
              This report has been generated using artificial intelligence technology and is intended for 
              informational and clinical reference purposes only. It does not constitute professional medical 
              advice, diagnosis, or treatment. The AI analysis should be used as a supplementary tool to 
              support clinical decision-making. Always exercise professional medical judgment and consult 
              with qualified healthcare providers for accurate diagnosis and treatment planning.
            </p>
          </div>
        </div>
      </div>

      {/* Medikno Branding */}
      <div className="text-center text-[8pt] text-gray-600">
        <div className="flex items-center justify-center gap-2 mb-1">
          <span className="font-bold text-black">Medikno</span>
          {clinicName && <span className="text-gray-400">•</span>}
          {clinicName && <span className="font-semibold text-black">{clinicName}</span>}
        </div>
        <div className="text-gray-600">
          © {new Date().getFullYear()} Karsun Inno LLP. All rights reserved.
        </div>
      </div>
    </div>
  );
});
PrintFooter.displayName = 'PrintFooter';
