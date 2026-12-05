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
    <div>
      <div className="flex items-center justify-between mb-3 no-print">
        <div>
          <h1 className="sr-only">{title}</h1>
          <p className="text-sm text-muted-foreground">{desc}</p>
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
