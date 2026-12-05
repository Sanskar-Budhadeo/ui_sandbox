import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { FAMILY_RELATIONS, FamilyRelation, linkFamilyMember } from '@/lib/patients/linkFamilyMember';

export interface FamilyLinkPatient { id: string; patient_id: string; full_name: string | null; phone: string | null; code: string; }

export function FamilyLinkDialog({ clinicId, patients, open, onOpenChange, onDone }: {
  clinicId: string; patients: FamilyLinkPatient[]; open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void;
}) {
  const [primary, setPrimary] = useState('');
  const [rel, setRel] = useState<Record<string, FamilyRelation | ''>>({});
  const [newId, setNewId] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (open) { setPrimary(''); setRel({}); setNewId({}); } }, [open]);
  const head = patients.find((p) => p.id === primary);
  const members = patients.filter((p) => p.id !== primary);
  const sameIdAsHead = (p: FamilyLinkPatient) => !!head && p.code.trim().toLowerCase() === head.code.trim().toLowerCase();

  const save = async () => {
    if (!head) return;
    const todo = members.filter((m) => rel[m.id]);
    if (!todo.length) { toast.error('Choose a relationship for at least one person'); return; }
    setBusy(true);
    let ok = 0;
    for (const m of todo) {
      try {
        const id = await linkFamilyMember({
          clinicId, primaryPatientId: head.patient_id, memberPatientId: m.patient_id, memberRelationshipId: m.id,
          relation: rel[m.id] as FamilyRelation, assignNewId: newId[m.id] ?? sameIdAsHead(m),
        });
        ok++;
        if (id) toast.success(`${m.full_name}: new patient ID ${id}`);
      } catch (e: any) { toast.error(`${m.full_name}: ${e.message}`); }
    }
    setBusy(false);
    if (ok) { toast.success(`${ok} family member${ok === 1 ? '' : 's'} linked to ${head.full_name}`); onDone(); onOpenChange(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Link as family</DialogTitle>
          <DialogDescription>Pick the main patient, then each person's relationship. Each person keeps their own profile; wallet, packages and memberships are not shared.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <p className="text-sm font-medium">Main patient</p>
          <Select value={primary} onValueChange={setPrimary}>
            <SelectTrigger className="h-10"><SelectValue placeholder="Choose main patient" /></SelectTrigger>
            <SelectContent>{patients.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name || '—'} · {p.code || 'no ID'}</SelectItem>)}</SelectContent>
          </Select>
          {head && members.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center gap-3 rounded-md border border-border p-2 text-sm">
              <span className="font-medium min-w-[140px]">{m.full_name || '—'}</span>
              <span className="font-mono text-muted-foreground">{m.code || 'no ID'}</span>
              <Select value={rel[m.id] || ''} onValueChange={(v) => setRel((s) => ({ ...s, [m.id]: v as FamilyRelation }))}>
                <SelectTrigger className="h-9 w-40"><SelectValue placeholder={`Relation to ${head.full_name?.split(' ')[0] || 'main'}`} /></SelectTrigger>
                <SelectContent>{FAMILY_RELATIONS.map((r) => <SelectItem key={r} value={r} className="capitalize">{r}</SelectItem>)}</SelectContent>
              </Select>
              <label className="flex items-center gap-2 ml-auto">
                <Checkbox checked={newId[m.id] ?? sameIdAsHead(m)} onCheckedChange={(c) => setNewId((s) => ({ ...s, [m.id]: !!c }))} />
                Give new patient ID
              </label>
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!head || busy} onClick={save}>Link family</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
