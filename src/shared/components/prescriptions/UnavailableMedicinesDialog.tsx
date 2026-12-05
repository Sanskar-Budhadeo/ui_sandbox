import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, Check } from 'lucide-react';
import { AddMedicineToMasterDialog } from './AddMedicineToMasterDialog';

export interface UnavailableMedicine { name: string; generic_name?: string; dosage_form?: string; strength?: string; clinical_reason?: string }
export function UnavailableMedicinesDialog({ medicines, clinicId, doctorId, onClose, onContinue }: {
  medicines: UnavailableMedicine[]; clinicId?: string; doctorId?: string; onClose: () => void; onContinue?: () => void;
}) {
  const [adding, setAdding] = useState<UnavailableMedicine | null>(null);
  const [added, setAdded] = useState<string[]>([]);
  return <>
    <Dialog open={medicines.length > 0} onOpenChange={value => { if (!value) onClose(); }}>
      <DialogContent className="max-w-xl max-h-[85dvh] overflow-y-auto z-[190]" overlayClassName="z-[190]">
        <DialogHeader><DialogTitle>Not available in clinic list</DialogTitle></DialogHeader>
        <div className="divide-y divide-border">
          {medicines.map(m => <div key={m.name} className="py-3 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><p className="font-medium break-words">{m.name}</p><p className="text-sm text-muted-foreground break-words">{[m.generic_name, m.strength, m.dosage_form].filter(Boolean).join(' · ')}</p></div>
              {added.includes(m.name) ? <Badge variant="secondary"><Check className="h-3 w-3 mr-1" />Pending review</Badge> : <Button size="sm" variant="outline" disabled={!clinicId} onClick={() => setAdding(m)}><Plus className="h-4 w-4 mr-1" />Add to masters</Button>}
            </div>
            <p className="text-sm text-muted-foreground">{m.clinical_reason}</p>
          </div>)}
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Close</Button><Button onClick={() => { onClose(); onContinue?.(); }}>Continue with available medicines</Button></DialogFooter>
      </DialogContent>
    </Dialog>
    <AddMedicineToMasterDialog open={!!adding} onOpenChange={value => { if (!value) setAdding(null); }}
      initialName={adding?.name || ''} initialValues={adding ?? undefined} clinicId={clinicId} doctorId={doctorId}
      onAdded={() => { if (adding) setAdded(previous => [...previous, adding.name]); setAdding(null); }} />
  </>;
}