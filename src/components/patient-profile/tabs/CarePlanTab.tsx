import React, { Suspense, lazy } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2 } from 'lucide-react';

const TreatmentPlansTab = lazy(() => import('./TreatmentPlansTab'));
const ProceduresTab = lazy(() => import('./ProceduresTab'));

interface Props {
  patientId: string;
  appointmentId?: string | null;
}

const Loader = () => (
  <div className="flex items-center justify-center h-48">
    <Loader2 className="h-6 w-6 animate-spin text-primary" />
  </div>
);

const CarePlanTab: React.FC<Props> = ({ patientId, appointmentId }) => {
  return (
    <Tabs defaultValue="plans" className="w-full">
      <TabsList>
        <TabsTrigger value="plans">Treatment Plans</TabsTrigger>
        <TabsTrigger value="procedures">Procedures</TabsTrigger>
      </TabsList>
      <TabsContent value="plans" className="mt-4">
        <Suspense fallback={<Loader />}>
          <TreatmentPlansTab patientId={patientId} appointmentId={appointmentId} />
        </Suspense>
      </TabsContent>
      <TabsContent value="procedures" className="mt-4">
        <Suspense fallback={<Loader />}>
          <ProceduresTab patientId={patientId} appointmentId={appointmentId} />
        </Suspense>
      </TabsContent>
    </Tabs>
  );
};

export default CarePlanTab;
