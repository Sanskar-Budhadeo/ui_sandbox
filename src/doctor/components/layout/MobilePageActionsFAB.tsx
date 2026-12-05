import React, { useState } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Sparkles } from 'lucide-react';

interface MobilePageActionsFABProps {
  actions?: React.ReactNode;
}

export const MobilePageActionsFAB: React.FC<MobilePageActionsFABProps> = ({ actions }) => {
  const [open, setOpen] = useState(false);
  if (!actions) return null;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          size="icon"
          aria-label="Page actions"
          className="md:hidden fixed bottom-20 right-4 z-50 h-14 w-14 rounded-full bg-primary text-primary-foreground shadow-lg hover:bg-primary/90 active:scale-95 transition-transform"
        >
          <Sparkles className="h-6 w-6" />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="bottom"
        className="rounded-t-2xl p-0 h-[85vh] max-h-[85vh] w-full flex flex-col overflow-x-hidden"
      >
        <SheetHeader className="px-4 py-3 border-b border-border/40 shrink-0">
          <SheetTitle className="text-base text-left">Page actions</SheetTitle>
        </SheetHeader>
        <div
          className="fab-actions flex-1 overflow-y-auto overflow-x-hidden px-4 py-4 pb-[calc(env(safe-area-inset-bottom)+24px)]"
        >
          {actions}
        </div>
      </SheetContent>
    </Sheet>
  );
};
