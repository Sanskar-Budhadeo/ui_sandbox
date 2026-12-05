import { useRef, useState } from 'react';
import { Download, Printer, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { generatePdfFromElement } from '@/utils/pdfGenerator';
import { safePrint } from '@/lib/print-utils';
import { toast } from '@/hooks/use-toast';

import { CTDCoverPage } from '@/admin/components/clinical-docs/CTDCoverPage';
import { TSUDDocument } from '@/admin/components/clinical-docs/TSUDDocument';
import { ClinicalTrialProtocol } from '@/admin/components/clinical-docs/ClinicalTrialProtocol';
import { InformedConsentTemplate } from '@/admin/components/clinical-docs/InformedConsentTemplate';
import { CaseReportForm } from '@/admin/components/clinical-docs/CaseReportForm';
import { RiskManagementSummary } from '@/admin/components/clinical-docs/RiskManagementSummary';
import { SoftwareLifecycle } from '@/admin/components/clinical-docs/SoftwareLifecycle';
import { InvestigatorBrochure } from '@/admin/components/clinical-docs/InvestigatorBrochure';
import { PhotographyProtocolSOP } from '@/admin/components/clinical-docs/PhotographyProtocolSOP';
import { EthicsIRBApplication } from '@/admin/components/clinical-docs/EthicsIRBApplication';

const tabs = [
  { value: 'cover', label: 'Cover & Summary', Component: CTDCoverPage },
  { value: 'tsud', label: 'TSUD', Component: TSUDDocument },
  { value: 'ctp', label: 'Clinical Trial Protocol', Component: ClinicalTrialProtocol },
  { value: 'icf', label: 'Informed Consent', Component: InformedConsentTemplate },
  { value: 'crf', label: 'Case Report Form', Component: CaseReportForm },
  { value: 'risk', label: 'Risk Management', Component: RiskManagementSummary },
  { value: 'slc', label: 'Software Lifecycle', Component: SoftwareLifecycle },
  { value: 'ib', label: "Investigator's Brochure", Component: InvestigatorBrochure },
  { value: 'sop', label: 'Photography SOP', Component: PhotographyProtocolSOP },
  { value: 'ethics', label: 'Ethics / IRB', Component: EthicsIRBApplication },
] as const;

const ClinicalTrialsDocs = () => {
  const contentRef = useRef<HTMLDivElement>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('cover');

  const activeLabel = tabs.find(t => t.value === activeTab)?.label ?? 'Document';

  const handleDownloadPdf = async () => {
    if (!contentRef.current) return;
    setIsGeneratingPdf(true);
    try {
      const filename = `Medikno_CTD_${activeLabel.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`;
      await generatePdfFromElement(contentRef.current, { filename });
      toast({ title: 'PDF Downloaded', description: `${filename} has been downloaded.` });
    } catch {
      toast({ title: 'Download Failed', description: 'Error generating PDF.', variant: 'destructive' });
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handlePrint = async () => {
    await safePrint({
      documentTitle: `Medikno_CTD_${activeLabel.replace(/\s+/g, '_')}`,
      onError: () => toast({ title: 'Print Failed', description: 'Could not open print dialog.', variant: 'destructive' }),
    });
  };

  return (
    <div>
      {/* Action Bar */}
      <div className="flex items-center justify-between mb-6 no-print">
        <div>
          <h1 className="sr-only">Clinical Trials Documentation</h1>
          <p className="text-sm text-muted-foreground mt-1">
            CTD package for CTU review — Medikno Dermatoscope CDSS (SaMD)
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={handlePrint}>
            <Printer className="h-4 w-4 mr-2" />
            Print
          </Button>
          <Button onClick={handleDownloadPdf} disabled={isGeneratingPdf}>
            {isGeneratingPdf ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
            {isGeneratingPdf ? 'Generating...' : 'Download PDF'}
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="no-print">
        <TabsList className="flex flex-wrap h-auto gap-1 bg-muted/50 p-1">
          {tabs.map(t => (
            <TabsTrigger key={t.value} value={t.value} className="text-xs">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {/* Content */}
      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden mt-4">
        {tabs.map(t => (
          <div key={t.value} className={activeTab === t.value ? '' : 'hidden'}>
            <t.Component ref={activeTab === t.value ? contentRef : undefined} />
          </div>
        ))}
      </div>
    </div>
  );
};

export default ClinicalTrialsDocs;
