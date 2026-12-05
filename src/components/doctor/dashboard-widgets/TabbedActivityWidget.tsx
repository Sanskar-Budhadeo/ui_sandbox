import React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FileText, Calendar, Syringe } from 'lucide-react';
import { RecentSessionsWidget } from './RecentSessionsWidget';
import { UpcomingAppointmentsWidget } from './UpcomingAppointmentsWidget';
import { RecentProceduresWidget } from './RecentProceduresWidget';

interface TabbedActivityWidgetProps {
  doctorId: string;
  selectedBranchId?: string;
}

export const TabbedActivityWidget: React.FC<TabbedActivityWidgetProps> = ({ 
  doctorId, 
  selectedBranchId = 'all' 
}) => {
  return (
    <div className="bg-card rounded-lg border border-border">
      <Tabs defaultValue="sessions" className="w-full">
        <div className="px-3 pt-3 pb-2 border-b border-border">
          <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 h-9 bg-muted/50">
            <TabsTrigger value="sessions" className="text-xs flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              Sessions
            </TabsTrigger>
            <TabsTrigger value="appointments" className="text-xs flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              Appointments
            </TabsTrigger>
            <TabsTrigger value="procedures" className="text-xs flex items-center gap-1.5">
              <Syringe className="w-3.5 h-3.5" />
              Procedures
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="sessions" className="m-0 p-3 pt-2">
          <RecentSessionsWidget 
            doctorId={doctorId} 
            selectedBranchId={selectedBranchId}
          />
        </TabsContent>

        <TabsContent value="appointments" className="m-0 p-3 pt-2">
          <UpcomingAppointmentsWidget 
            doctorId={doctorId} 
            selectedBranchId={selectedBranchId}
          />
        </TabsContent>

        <TabsContent value="procedures" className="m-0 p-3 pt-2">
          <RecentProceduresWidget 
            doctorId={doctorId} 
            selectedBranchId={selectedBranchId}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
};
