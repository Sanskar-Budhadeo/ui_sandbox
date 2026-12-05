import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { normalizeRxLayout, RX_LOCKED_SECTIONS, type RxSection } from '@/lib/prescriptions/rxSectionLayout';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  layout: RxSection[];
  onSave: (next: RxSection[]) => Promise<unknown>;
}

export function RxSectionSettingsDialog({ open, onOpenChange, layout, onSave }: Props) {
  const [draft, setDraft] = useState<RxSection[]>(layout);
  const [title, setTitle] = useState('');
  const [placeholder, setPlaceholder] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) setDraft(layout); }, [open, layout]);

  const move = (i: number, d: number) => setDraft((prev) => {
    const j = i + d;
    if (j < 0 || j >= prev.length) return prev;
    const next = [...prev];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });
  const addCustom = () => {
    const t = title.trim();
    if (!t) return;
    setDraft((prev) => [...prev, { key: `custom:${crypto.randomUUID().slice(0, 8)}`, title: t, enabled: true, custom: true, placeholder: placeholder.trim() || undefined }]);
    setTitle(''); setPlaceholder('');
  };
  const save = async () => {
    setSaving(true);
    const err = await onSave(draft);
    setSaving(false);
    if (err) { toast.error('Could not save prescription sections'); return; }
    toast.success('Prescription sections saved');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[85vh] flex flex-col z-[210] pointer-events-auto" overlayClassName="z-[210]">
        <DialogHeader><DialogTitle>Prescription sections</DialogTitle></DialogHeader>
        <p className="text-xs text-muted-foreground">Turn sections on or off and set their order. Applies to your manual Rx, print/PDF and AI Scribe.</p>
        <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
          {draft.map((s, i) => (
            <div key={s.key} className="flex items-center gap-2 rounded-md border border-border px-2 py-1.5">
              <div className="flex flex-col">
                <Button size="icon" variant="ghost" className="h-5 w-6" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp className="h-3 w-3" /></Button>
                <Button size="icon" variant="ghost" className="h-5 w-6" disabled={i === draft.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown className="h-3 w-3" /></Button>
              </div>
              <span className="text-xs text-muted-foreground w-5">{i + 1}.</span>
              <span className="flex-1 text-sm">{s.title}</span>
              {s.custom && <Badge variant="secondary" className="text-[10px]">Custom</Badge>}
              {RX_LOCKED_SECTIONS.has(s.key) && <Badge variant="outline" className="text-[10px]">Always on</Badge>}
              {s.custom && (
                <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Remove section" onClick={() => setDraft((p) => p.filter((x) => x.key !== s.key))}><Trash2 className="h-3.5 w-3.5" /></Button>
              )}
              <Switch checked={s.enabled} disabled={RX_LOCKED_SECTIONS.has(s.key)} onCheckedChange={(v) => setDraft((p) => p.map((x) => x.key === s.key ? { ...x, enabled: v } : x))} />
            </div>
          ))}
        </div>
        <div className="border-t border-border pt-3 space-y-2">
          <p className="text-xs font-medium">Add custom section</p>
          <div className="flex gap-2">
            <Input className="h-9" placeholder="Title, e.g. Diet & Lifestyle Advice" value={title} onChange={(e) => setTitle(e.target.value)} />
            <Input className="h-9" placeholder="Hint text (optional)" value={placeholder} onChange={(e) => setPlaceholder(e.target.value)} />
            <Button size="sm" variant="outline" onClick={addCustom} disabled={!title.trim()}><Plus className="h-4 w-4 mr-1" />Add</Button>
          </div>
        </div>
        <div className="flex justify-between pt-2">
          <Button variant="ghost" size="sm" onClick={() => setDraft(normalizeRxLayout(null))}>Reset to default</Button>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button size="sm" onClick={save} disabled={saving}>Save</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
