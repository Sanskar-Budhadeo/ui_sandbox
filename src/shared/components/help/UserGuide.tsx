import { useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Download, Printer, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { UserGuideContent, type PortalRole } from './UserGuideContent';
import { generatePdfFromElement } from '@/utils/pdfGenerator';
import { safePrint } from '@/lib/print-utils';
import { toast } from '@/hooks/use-toast';
import { InteractiveGuide } from './walkthroughs/InteractiveGuide';

function detectPortalRole(pathname: string): PortalRole {
  if (pathname.startsWith('/doctor')) return 'doctor';
  if (pathname.startsWith('/staff')) return 'staff';
  if (pathname.startsWith('/clinic-admin')) return 'clinic_admin';
  return 'admin';
}

const ROLE_TITLES: Record<PortalRole, { title: string; desc: string }> = {
  doctor: { title: 'Doctor Portal Guide', desc: 'Consultations, AI analysis, prescriptions, and patient management' },
  staff: { title: 'Staff Portal Guide', desc: 'Your role-specific workstation tools and workflows' },
  clinic_admin: { title: 'Clinic Admin Guide', desc: 'Billing, inventory, HR, marketing, and clinic operations' },
  admin: { title: 'Platform User Guide', desc: 'Comprehensive documentation for all Medikno portals and roles' },
};

export const UserGuide = () => {
  const contentRef = useRef<HTMLDivElement>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const portalRole = detectPortalRole(pathname);
  const initialChapter = searchParams.get('chapter');
  const initialSectionSlug = searchParams.get('section');
  const { title, desc } = ROLE_TITLES[portalRole];

  const handleDownloadPdf = async () => {
    if (!contentRef.current) return;
    setIsGeneratingPdf(true);
    try {
      const filename = `Medikno_User_Guide_${new Date().toISOString().split('T')[0]}.pdf`;
      await generatePdfFromElement(contentRef.current, { filename });
      toast({ title: 'PDF Downloaded', description: `${filename} has been downloaded successfully.` });
    } catch (error) {
      console.error('PDF generation error:', error);
      toast({ title: 'Download Failed', description: 'Error generating PDF. Please try again.', variant: 'destructive' });
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handlePrint = async () => {
    await safePrint({
      documentTitle: 'Medikno_User_Guide',
      onError: () => toast({ title: 'Print Failed', description: 'Could not open print dialog.', variant: 'destructive' }),
    });
  };

  return (
    <div className="min-h-full bg-white space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-950">{title}</h1>
          <p className="text-sm text-neutral-500 mt-0.5">{desc}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            size="sm"
            variant="outline"
            onClick={handlePrint}
            className="h-9 px-3.5 rounded-lg border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-100 transition-all duration-150 text-xs sm:text-sm font-medium"
          >
            <Printer className="h-4 w-4 mr-1.5" />
            Print
          </Button>
          <Button
            size="sm"
            onClick={handleDownloadPdf}
            disabled={isGeneratingPdf}
            className="h-9 px-4 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 hover:shadow-sm transition-all duration-150 text-xs sm:text-sm font-medium"
          >
            {isGeneratingPdf ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Download className="h-4 w-4 mr-1.5" />}
            {isGeneratingPdf ? 'Generating...' : 'Download PDF'}
          </Button>
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <InteractiveGuide role={portalRole} reference={
          <UserGuideContent
            ref={contentRef}
            portalRole={portalRole}
            initialChapter={initialChapter}
            initialSectionSlug={initialSectionSlug}
          />
        } />
      </div>
    </div>
  );
};

export default UserGuide;
