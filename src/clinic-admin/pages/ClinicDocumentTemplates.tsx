/**
 * Clinic Settings → Document Templates.
 * Upload the clinic's own consent forms, prescription formats and patient
 * questionnaires as PDF/Word files, optionally linked to a procedure.
 */
import { FileSignature, ClipboardList, Link2, LayoutList, Stamp, UploadCloud } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DocumentTemplateUploader } from '@/components/templates/DocumentTemplateUploader';
import { BulkDocumentTemplateImport } from '@/components/templates/BulkDocumentTemplateImport';
import { ProcedureTemplateMapping } from '@/clinic-admin/components/ProcedureTemplateMapping';
import { QuestionnaireSectionBuilder } from '@/clinic-admin/components/QuestionnaireSectionBuilder';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { IntakeAutomationSettings } from '@/clinic-admin/components/IntakeAutomationSettings';
import { DocumentWatermarkSettingsCard } from '@/clinic-admin/components/settings/DocumentWatermarkSettingsCard';
import IntakeFormTemplates from '@/clinic-admin/pages/IntakeFormTemplates';
import PackageConsentTemplates from '@/clinic-admin/pages/PackageConsentTemplates';
import CompleteProfile from '@/pages/CompleteProfile';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useState } from 'react';

export default function ClinicDocumentTemplates({ section }: { section?: string }) {
  const { clinicId } = useClinicAdminAuth();
  const [profilePreview, setProfilePreview] = useState(false);

  return (
    <div className="space-y-4">
      <Tabs value={section} defaultValue="intake">
        {!section && <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
          <TabsTrigger value="intake">Intake forms</TabsTrigger>
          <TabsTrigger value="patient-details">Complete patient details</TabsTrigger>
          <TabsTrigger value="consent" className="gap-1.5">
            <FileSignature className="h-4 w-4" /> Consent forms
          </TabsTrigger>
          <TabsTrigger value="package-consent" className="gap-1.5">
            <FileSignature className="h-4 w-4" /> Package consents
          </TabsTrigger>
          <TabsTrigger value="questionnaire" className="gap-1.5">
            <ClipboardList className="h-4 w-4" /> Uploaded questionnaires
          </TabsTrigger>
          <TabsTrigger value="watermark" className="gap-1.5">
            <Stamp className="h-4 w-4" /> Watermark
          </TabsTrigger>
          <TabsTrigger value="bulk" className="gap-1.5">
            <UploadCloud className="h-4 w-4" /> Bulk import
          </TabsTrigger>
          <TabsTrigger value="mapping" className="gap-1.5">
            <Link2 className="h-4 w-4" /> Procedure mapping
          </TabsTrigger>
          <TabsTrigger value="sections" className="gap-1.5">
            <LayoutList className="h-4 w-4" /> DermaSheet sections
          </TabsTrigger>
        </TabsList>}

        <TabsContent value="intake" className={section ? 'mt-0 space-y-4' : 'pt-4 space-y-4'}>
          <IntakeAutomationSettings clinicId={clinicId} group="intake" />
          <IntakeFormTemplates />
        </TabsContent>
        <TabsContent value="patient-details" className={section ? 'mt-0 space-y-4' : 'pt-4 space-y-4'}>
          <IntakeAutomationSettings clinicId={clinicId} group="profile" />
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#FEFEFD] px-5 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
            <p className="text-xs text-stone-600">Preview the patient profile form exactly as patients see it on WhatsApp.</p>
            <Button variant="outline" className="border-stone-200 bg-white" onClick={() => setProfilePreview(true)}>Preview patient details form</Button>
          </div>
          <Dialog open={profilePreview} onOpenChange={setProfilePreview}><DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>Complete patient details</DialogTitle></DialogHeader><CompleteProfile previewClinicId={clinicId ?? undefined} /></DialogContent></Dialog>
        </TabsContent>

        <TabsContent value="consent" className={section ? 'mt-0' : 'pt-4'}>
          <DocumentTemplateUploader clinicId={clinicId} category="consent" allowProcedureLink />
        </TabsContent>
        <TabsContent value="package-consent" className={section ? 'mt-0' : 'pt-4'}>
          <PackageConsentTemplates clinicId={clinicId} />
        </TabsContent>
        <TabsContent value="questionnaire" className={section ? 'mt-0' : 'pt-4'}>
          <DocumentTemplateUploader
            clinicId={clinicId}
            category="questionnaire"
            allowProcedureLink
          />
        </TabsContent>
        <TabsContent value="watermark" className={section ? 'mt-0' : 'pt-4'}>
          <DocumentWatermarkSettingsCard clinicId={clinicId} />
        </TabsContent>
        <TabsContent value="bulk" className={section ? 'mt-0' : 'pt-4'}>
          <BulkDocumentTemplateImport clinicId={clinicId} />
        </TabsContent>
        <TabsContent value="mapping" className={section ? 'mt-0' : 'pt-4'}>
          <ProcedureTemplateMapping clinicId={clinicId} />
        </TabsContent>
        <TabsContent value="sections" className={section ? 'mt-0' : 'pt-4'}>
          <QuestionnaireSectionBuilder clinicId={clinicId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
