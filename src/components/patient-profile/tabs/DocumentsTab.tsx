import React, { Suspense, lazy } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2 } from 'lucide-react';

const ConsentFormsTab = lazy(() => import('./ConsentFormsTab'));
const FormsTab = lazy(() => import('./FormsTab'));
const NotesTab = lazy(() => import('./NotesTab'));
const UploadedFilesTab = lazy(() => import('./UploadedFilesTab'));
const PrescriptionsTab = lazy(() => import('./PrescriptionsTab'));
const DermaSheetsTab = lazy(() => import('./DermaSheetsTab'));
const LabsTab = lazy(() => import('./LabsTab'));


interface Props {
  patientId: string;
  appointmentId?: string | null;
}

const Loader = () => (
  <div className="flex items-center justify-center h-48">
    <Loader2 className="h-6 w-6 animate-spin text-primary" />
  </div>
);

const DocumentsTab: React.FC<Props> = ({ patientId, appointmentId }) => {
  return (
    <div className="space-y-4">
      <h2 className="text-heading-sm font-semibold">Documents &amp; History</h2>
    <Tabs defaultValue="uploads" className="w-full">
      <TabsList className="h-auto flex flex-wrap justify-start gap-1">
        <TabsTrigger value="uploads">Uploaded records</TabsTrigger>
        <TabsTrigger value="prescriptions">Prescriptions</TabsTrigger>
        <TabsTrigger value="dermasheets">DermaSheets</TabsTrigger>
        <TabsTrigger value="consent">Consents</TabsTrigger>
        <TabsTrigger value="labs">Lab reports</TabsTrigger>
        <TabsTrigger value="forms">Forms</TabsTrigger>
        <TabsTrigger value="notes">Notes</TabsTrigger>
      </TabsList>
      <TabsContent value="prescriptions" className="mt-4">
        <Suspense fallback={<Loader />}><PrescriptionsTab patientId={patientId} appointmentId={appointmentId} /></Suspense>
      </TabsContent>
      <TabsContent value="dermasheets" className="mt-4">
        <Suspense fallback={<Loader />}><DermaSheetsTab patientId={patientId} appointmentId={appointmentId} /></Suspense>
      </TabsContent>
      <TabsContent value="labs" className="mt-4">
        <Suspense fallback={<Loader />}><LabsTab patientId={patientId} appointmentId={appointmentId} /></Suspense>
      </TabsContent>
      <TabsContent value="uploads" className="mt-4">
        <Suspense fallback={<Loader />}>
          <UploadedFilesTab patientId={patientId} />
        </Suspense>
      </TabsContent>
      <TabsContent value="consent" className="mt-4">

        <Suspense fallback={<Loader />}>
          <ConsentFormsTab patientId={patientId} appointmentId={appointmentId} />
        </Suspense>
      </TabsContent>
      <TabsContent value="forms" className="mt-4">
        <Suspense fallback={<Loader />}>
          <FormsTab patientId={patientId} appointmentId={appointmentId} />
        </Suspense>
      </TabsContent>
      <TabsContent value="notes" className="mt-4">
        <Suspense fallback={<Loader />}>
          <NotesTab patientId={patientId} appointmentId={appointmentId} />
        </Suspense>
      </TabsContent>
    </Tabs>
    </div>
  );
};

export default DocumentsTab;
