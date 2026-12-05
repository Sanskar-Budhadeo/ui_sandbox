import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { activeProtocolSteps, protocolReady, type ProtocolStep } from '@/lib/procedureProtocol';

export function ClinicProtocolChecklist({ steps, onComplete }: { steps: ProtocolStep[]; onComplete: (checked: Record<string, boolean>, notes: Record<string, string>) => void }) {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const items = activeProtocolSteps(steps);
  return <div className="space-y-4">
    <h3 className="font-semibold">Clinical protocol checklist</h3>
    {items.map(item => <div key={item.id} className="border-b border-border pb-3 space-y-2">
      <label className="flex items-start gap-3"><Checkbox checked={!!checked[item.id]} onCheckedChange={value => setChecked(c => ({ ...c, [item.id]: value === true }))} /><span className="text-sm font-medium">{item.label}{item.required && <span className="text-destructive"> *</span>}</span></label>
      {item.description && <p className="text-sm text-muted-foreground whitespace-pre-wrap">{item.description}</p>}
      {!item.required && !checked[item.id] && <Textarea aria-label={`Skip note: ${item.label}`} placeholder="Optional skip note" value={notes[item.id] ?? ''} onChange={e => setNotes(n => ({ ...n, [item.id]: e.target.value }))} />}
    </div>)}
    <Button type="button" disabled={!protocolReady(steps, checked)} onClick={() => onComplete(checked, notes)}>Continue</Button>
  </div>;
}