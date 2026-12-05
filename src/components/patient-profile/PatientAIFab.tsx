import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PatientAISummaryDialog } from './PatientAISummaryDialog';

interface Props {
  patientId: string;
}

export const PatientAIFab: React.FC<Props> = ({ patientId }) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        size="icon"
        className="fixed bottom-20 md:bottom-6 right-6 h-12 w-12 rounded-full shadow-lg z-30 bg-gradient-to-br from-primary to-category-cosmetic hover:opacity-90"
        aria-label="Open AI Copilot"
        title="AI Copilot"
      >
        <Sparkles className="h-5 w-5 text-primary-foreground" />
      </Button>
      <PatientAISummaryDialog open={open} onOpenChange={setOpen} patientId={patientId} />
    </>
  );
};
