import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RxTemplatesTab } from './treatment-tabs/RxTemplatesTab';
import { ConsentFormsTab } from './treatment-tabs/ConsentFormsTab';
import { PreVisitFormsTab } from './treatment-tabs/PreVisitFormsTab';
import { Pill, FileCheck, ClipboardList } from 'lucide-react';

interface ProcedureConfigDialogProps {
  procedure: { id: string; procedure_name: string; procedure_category: string; doctor_id: string } | null;
  clinicId: string;
  onClose: () => void;
}

export function ProcedureConfigDialog({ procedure, clinicId, onClose }: ProcedureConfigDialogProps) {
  if (!procedure) return null;

  return (
    <Sheet open={!!procedure} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="text-base">{procedure.procedure_name} — Configuration</SheetTitle>
        </SheetHeader>

        <Tabs defaultValue="rx" className="mt-4">
          <TabsList className="w-full grid h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-3">
            <TabsTrigger value="rx" className="text-xs gap-1">
              <Pill className="h-3 w-3" /> Rx Templates
            </TabsTrigger>
            <TabsTrigger value="consent" className="text-xs gap-1">
              <FileCheck className="h-3 w-3" /> Consent
            </TabsTrigger>
            <TabsTrigger value="previsit" className="text-xs gap-1">
              <ClipboardList className="h-3 w-3" /> Pre-Visit
            </TabsTrigger>
          </TabsList>

          <TabsContent value="rx">
            <RxTemplatesTab procedure={procedure} clinicId={clinicId} />
          </TabsContent>
          <TabsContent value="consent">
            <ConsentFormsTab procedure={procedure} clinicId={clinicId} />
          </TabsContent>
          <TabsContent value="previsit">
            <PreVisitFormsTab procedure={procedure} clinicId={clinicId} />
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
