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
      className="min-h-full bg-white space-y-5"
    >
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-neutral-950">Treatment Outcomes</h1>
        <p className="text-sm text-neutral-500 mt-0.5">
          Track patient improvement trends, protocol efficacy, and generate progress reports
        </p>
      </div>

      <Tabs defaultValue="patients" className="w-full space-y-4">
        <TabsList className="h-auto bg-[#FAF8F4] border border-neutral-200 p-1 rounded-xl inline-flex flex-wrap justify-start gap-1">
          <TabsTrigger
            value="patients"
            className="flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium text-neutral-600 data-[state=active]:bg-neutral-950 data-[state=active]:text-white"
          >
            <TrendingUp className="h-4 w-4" />
            Patient Outcomes
          </TabsTrigger>
          <TabsTrigger
            value="efficacy"
            className="flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium text-neutral-600 data-[state=active]:bg-neutral-950 data-[state=active]:text-white"
          >
            <BarChart3 className="h-4 w-4" />
            Protocol Efficacy
          </TabsTrigger>
          <TabsTrigger
            value="report"
            className="flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium text-neutral-600 data-[state=active]:bg-neutral-950 data-[state=active]:text-white"
          >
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
