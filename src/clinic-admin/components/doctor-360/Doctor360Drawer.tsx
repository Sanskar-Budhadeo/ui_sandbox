import React from 'react';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Doctor360View } from './Doctor360View';

interface Props {
  doctorId: string | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  clinicId?: string | null;
}

export const Doctor360Drawer: React.FC<Props> = ({ doctorId, open, onOpenChange, clinicId }) => (
  <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetContent side="right" className="w-full sm:max-w-[min(1100px,95vw)] p-0 overflow-y-auto flex flex-col min-h-0">
      {doctorId && <Doctor360View doctorId={doctorId} clinicId={clinicId} />}
    </SheetContent>
  </Sheet>
);
