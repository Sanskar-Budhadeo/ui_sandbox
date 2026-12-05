import React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TrendingUp, BarChart3, FileText } from 'lucide-react';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useClinic } from '@/hooks/useClinic';
import { OutcomePatientView } from '@/doctor/components/outcomes/OutcomePatientView';
import { ProtocolEfficacyTable } from '@/doctor/components/outcomes/ProtocolEfficacyTable';
import { PatientProgressReport } from '@/doctor/components/outcomes/PatientProgressReport';
import { motion } from 'framer-motion';

const OutcomeDashboard: React.FC = () => {
  const { doctorProfile } = useDoctorAuth();
  const { clinic } = useClinic();
  const doctorId = doctorProfile?.user_id || '';

  if (!doctorId) {
    return <div className="p-6 text-muted-foreground">Loading...</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div>
        <h1 className="sr-only">Treatment Outcomes</h1>
        <p className="text-body-sm text-muted-foreground mt-1">
          Track patient improvement trends, protocol efficacy, and generate progress reports
        </p>
      </div>

      <Tabs defaultValue="patients" className="w-full">
        <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-3">
          <TabsTrigger value="patients" className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Patient Outcomes
          </TabsTrigger>
          <TabsTrigger value="efficacy" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Protocol Efficacy
          </TabsTrigger>
          <TabsTrigger value="report" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Progress Report
          </TabsTrigger>
        </TabsList>

        <TabsContent value="patients">
          <OutcomePatientView doctorId={doctorId} />
        </TabsContent>

        <TabsContent value="efficacy">
          <ProtocolEfficacyTable doctorId={doctorId} />
        </TabsContent>

        <TabsContent value="report">
          <PatientProgressReport doctorId={doctorId} clinicName={clinic?.clinic_name} />
        </TabsContent>
      </Tabs>
    </motion.div>
  );
};

export default OutcomeDashboard;
