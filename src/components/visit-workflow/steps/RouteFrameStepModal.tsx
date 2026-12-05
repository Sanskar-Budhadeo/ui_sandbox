import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ExternalLink } from 'lucide-react';
import type { StepModalProps } from '@/lib/visitWorkflowStepRegistry';
import { targetRoute, type WorkflowTarget } from '@/lib/visitWorkflow';

interface Props extends StepModalProps {
  target: WorkflowTarget;
  label: string;
  /** Extra query string (without leading ? or &) appended to the route. */
  extraQuery?: string;
}

const RouteFrameStepModal: React.FC<Props> = ({
  open, onClose, patientId, appointmentId, onCompleted, target, label, extraQuery,
}) => {
  let url = targetRoute(target, { patientId, appointmentId });
  if (extraQuery) {
    url += (url.includes('?') ? '&' : '?') + extraQuery;
  }
  const embedUrl = url + (url.includes('?') ? '&' : '?') + 'embed=1';

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      onCompleted();
      onClose();
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-6xl w-[95vw] h-[88vh] p-0 flex flex-col gap-0 z-popup" overlayClassName="z-popup">
        <DialogHeader className="px-4 py-3 border-b flex flex-row items-center justify-between space-y-0">
          <DialogTitle className="text-base">{label}</DialogTitle>
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 mr-8"
            onClick={() => window.open(url, '_blank', 'noopener')}
          >
            <ExternalLink className="h-3.5 w-3.5" /> Open in new tab
          </Button>
        </DialogHeader>
        <iframe
          src={embedUrl}
          title={label}
          className="flex-1 w-full border-0 bg-background"
        />
      </DialogContent>
    </Dialog>
  );
};

export default RouteFrameStepModal;
