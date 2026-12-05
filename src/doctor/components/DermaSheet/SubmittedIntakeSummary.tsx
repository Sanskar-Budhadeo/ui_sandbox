import { useState } from 'react';
import { Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatClinicalSoap } from '@/lib/clinicalSoapSummary';

export function SubmittedIntakeSummary({ intake }: { intake: { ai_summary?: string | null; responses?: unknown; signature_data?: string | null } }) {
  const [open, setOpen] = useState(false);
  const answers = intake.responses && typeof intake.responses === 'object' ? Object.entries(intake.responses) : [];
  return <section className="py-3 border-b border-border">
    <div className="flex items-center justify-between gap-3">
      <h3 className="text-sm font-semibold">Patient intake</h3>
      <Button variant="ghost" size="icon" title="View intake questions and answers" aria-label="View intake questions and answers" onClick={() => setOpen(true)}><Eye className="h-4 w-4" /></Button>
    </div>
    {intake.ai_summary && <p className="text-sm whitespace-pre-wrap text-foreground">{formatClinicalSoap(intake.ai_summary)}</p>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[85dvh] overflow-y-auto"><DialogHeader><DialogTitle>Intake questions and answers</DialogTitle></DialogHeader>
      <dl className="space-y-4">{answers.map(([key, value]) => <div key={key}><dt className="font-medium capitalize text-sm">{key.replace(/_/g, ' ')}</dt><dd className="text-sm text-muted-foreground whitespace-pre-wrap">{Array.isArray(value) ? value.join(', ') : typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value || 'Not answered')}</dd></div>)}</dl>
      {intake.signature_data && <img src={intake.signature_data} alt="Patient intake signature" className="max-h-32 object-contain" />}
    </DialogContent></Dialog>
  </section>;
}