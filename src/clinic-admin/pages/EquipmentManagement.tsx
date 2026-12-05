import React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { MaintenanceScheduler } from '@/components/equipment/MaintenanceScheduler';
import { CalibrationLog } from '@/components/equipment/CalibrationLog';
import { Wrench, Gauge, Thermometer, TrendingUp, Zap } from 'lucide-react';
import ColdChainMonitor from './ColdChainMonitor';
import EquipmentROIDashboard from './EquipmentROIDashboard';
import ShotsTrackingTab from '@/components/equipment/ShotsTrackingTab';

export default function EquipmentManagement() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();

  if (!clinicId) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        Loading clinic information...
      </div>
    );
  }

  return (
    <div className="space-y-6">

      <Tabs defaultValue="maintenance" className="w-full">
        <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 max-w-3xl">
          <TabsTrigger value="maintenance" className="flex items-center gap-2">
            <Wrench className="h-4 w-4" />
            Maintenance
          </TabsTrigger>
          <TabsTrigger value="calibration" className="flex items-center gap-2">
            <Gauge className="h-4 w-4" />
            Calibration
          </TabsTrigger>
          <TabsTrigger value="cold-chain" className="flex items-center gap-2">
            <Thermometer className="h-4 w-4" />
            Cold Chain
          </TabsTrigger>
          <TabsTrigger value="shots" className="flex items-center gap-2">
            <Zap className="h-4 w-4" />
            Shots
          </TabsTrigger>
          <TabsTrigger value="roi" className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            ROI
          </TabsTrigger>
        </TabsList>

        <TabsContent value="maintenance" className="mt-6">
          <MaintenanceScheduler 
            clinicId={clinicId} 
            branchId={selectedBranchId || undefined} 
          />
        </TabsContent>

        <TabsContent value="calibration" className="mt-6">
          <CalibrationLog 
            clinicId={clinicId} 
            branchId={selectedBranchId || undefined} 
          />
        </TabsContent>

        <TabsContent value="cold-chain" className="mt-6">
          <ColdChainMonitor />
        </TabsContent>

        <TabsContent value="shots" className="mt-6">
          <ShotsTrackingTab />
        </TabsContent>

        <TabsContent value="roi" className="mt-6">
          <EquipmentROIDashboard />
        </TabsContent>
      </Tabs>
    </div>
  );
}
