import React from 'react';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Room360View } from './Room360View';

interface Props {
  roomId: string | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  clinicId?: string | null;
}

export const Room360Drawer: React.FC<Props> = ({ roomId, open, onOpenChange, clinicId }) => (
  <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetContent side="right" className="w-full sm:max-w-[min(1100px,95vw)] p-0 overflow-y-auto flex flex-col min-h-0">
      {roomId && <Room360View roomId={roomId} clinicId={clinicId} />}
    </SheetContent>
  </Sheet>
);
