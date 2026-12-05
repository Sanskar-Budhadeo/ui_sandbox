import React, { Suspense, lazy } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2 } from 'lucide-react';

const ScansTab = lazy(() => import('./ScansTab'));
const GalleryTab = lazy(() => import('./GalleryTab'));

interface Props {
  patientId: string;
  appointmentId?: string | null;
}

const Loader = () => (
  <div className="flex items-center justify-center h-48">
    <Loader2 className="h-6 w-6 animate-spin text-primary" />
  </div>
);

const ImagingTab: React.FC<Props> = ({ patientId, appointmentId }) => {
  return (
    <Tabs defaultValue="scans" className="w-full">
      <TabsList>
        <TabsTrigger value="scans">AI Scans</TabsTrigger>
        <TabsTrigger value="gallery">Gallery</TabsTrigger>
      </TabsList>
      <TabsContent value="scans" className="mt-4">
        <Suspense fallback={<Loader />}>
          <ScansTab patientId={patientId} appointmentId={appointmentId} />
        </Suspense>
      </TabsContent>
      <TabsContent value="gallery" className="mt-4">
        <Suspense fallback={<Loader />}>
          <GalleryTab patientId={patientId} appointmentId={appointmentId} />
        </Suspense>
      </TabsContent>
    </Tabs>
  );
};

export default ImagingTab;
