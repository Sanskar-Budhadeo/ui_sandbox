import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { type StandardMaster, type MasterContent, type Section } from './model';
export function StandardMasterEditor({ row, onChange, procedures }: { row: StandardMaster; onChange: (row: StandardMaster) => void; procedures: StandardMaster[] }) {
  const content = (patch: Partial<MasterContent>) => onChange({ ...row, content: { ...row.content, ...patch } });
  const sections = row.content.sections ?? [];
  const updateSection = (i: number, patch: Partial<Section>) => content({ sections: sections.map((s, j) => j === i ? { ...s, ...patch } : s) });
  return <div className="space-y-4">
    <div className="grid gap-4 sm:grid-cols-2"><div><Label htmlFor="master-name">Name</Label><Input id="master-name" maxLength={200} value={row.name} onChange={e => onChange({ ...row, name: e.target.value })} /></div><div><Label htmlFor="master-category">Category</Label><Input id="master-category" value={row.category} onChange={e => onChange({ ...row, category: e.target.value })} /></div></div>
    {['pre', 'post', 'consent', 'intake'].includes(row.kind) && <div><Label>Procedure</Label><Select value={row.procedure_id ?? ''} onValueChange={v => onChange({ ...row, procedure_id: v })}><SelectTrigger aria-label="Procedure"><SelectValue placeholder="Select procedure" /></SelectTrigger><SelectContent>{procedures.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select></div>}
    {row.kind === 'procedure' && <>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="master-duration">Duration (minutes)</Label>
          <Input id="master-duration" type="number" min={5} max={480} value={row.content.duration_minutes ?? 30} onChange={e => content({ duration_minutes: Number(e.target.value) })} />
        </div>
        <div>
          <Label htmlFor="master-price">Standard Base Price (₹)</Label>
          <Input id="master-price" type="number" min={0} value={row.content.base_price ?? 0} onChange={e => content({ base_price: Number(e.target.value) })} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="master-sac">SAC / HSN Code</Label>
          <Input id="master-sac" placeholder="e.g. 999312 or 999722" value={row.content.hsn_sac_code ?? ''} onChange={e => content({ hsn_sac_code: e.target.value })} />
        </div>
        <div>
          <Label htmlFor="master-gst">GST Rate (%)</Label>
          <Select value={String(row.content.gst_percent ?? (row.category === 'Consultation' ? 0 : 18))} onValueChange={v => content({ gst_percent: Number(v) })}>
            <SelectTrigger id="master-gst"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="0">0% (Medical / Healthcare)</SelectItem>
              <SelectItem value="5">5%</SelectItem>
              <SelectItem value="12">12%</SelectItem>
              <SelectItem value="18">18% (Aesthetic / Cosmetic)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div>
        <Label htmlFor="master-room">Default Room Resource</Label>
        <Select value={row.content.standard_room ?? (row.category === 'Consultation' ? 'Consultation Room 1 (OPD)' : 'Procedure Room 1 (Treatment)')} onValueChange={v => content({ standard_room: v })}>
          <SelectTrigger id="master-room"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="Consultation Room 1 (OPD)">Consultation Room 1 (OPD)</SelectItem>
            <SelectItem value="Procedure Room 1 (Treatment)">Procedure Room 1 (Treatment)</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label htmlFor="master-description">Description</Label>
        <Textarea id="master-description" value={row.content.description ?? ''} onChange={e => content({ description: e.target.value })} />
      </div>
    </>}
    {['pre', 'post'].includes(row.kind) && <><div><Label htmlFor="master-day">Days {row.kind === 'pre' ? 'before' : 'after'} visit (0 = same day)</Label><Input id="master-day" type="number" min={0} max={365} value={row.content.offset_days ?? 0} onChange={e => content({ offset_days: Number(e.target.value) })} /></div><div><Label htmlFor="master-message">WhatsApp message</Label><Textarea id="master-message" rows={7} maxLength={2000} value={row.content.message ?? ''} onChange={e => content({ message: e.target.value })} /></div></>}
    {['product', 'lab'].includes(row.kind) && <><div><Label htmlFor="master-detail">{row.kind === 'product' ? 'Generic / product name' : 'Sample type'}</Label><Input id="master-detail" value={(row.kind === 'product' ? row.content.generic_name : row.content.sample_type) ?? ''} onChange={e => content(row.kind === 'product' ? { generic_name: e.target.value } : { sample_type: e.target.value })} /></div><div><Label htmlFor="master-instructions">Instructions</Label><Textarea id="master-instructions" rows={4} value={row.content.instructions ?? ''} onChange={e => content({ instructions: e.target.value })} /></div></>}
    {['consent', 'intake'].includes(row.kind) && <div className="space-y-5">{sections.map((s, i) => <section key={s.id} className="space-y-3 border-b pb-4"><div className="flex gap-2"><Input aria-label={`Section ${i + 1} title`} value={s.title} onChange={e => updateSection(i, { title: e.target.value })} /><Button variant="ghost" size="icon" aria-label="Remove section" onClick={() => content({ sections: sections.filter((_, j) => i !== j) })}><Trash2 className="h-4 w-4" /></Button></div>
      {row.kind === 'consent' ? <><Textarea aria-label={`Section ${i + 1} content`} rows={4} value={s.content ?? ''} onChange={e => updateSection(i, { content: e.target.value })} /><div className="flex items-center gap-2"><Switch aria-label="Acknowledgment required" checked={s.requiresAcknowledgment ?? false} onCheckedChange={v => updateSection(i, { requiresAcknowledgment: v })} /><span className="text-sm">Acknowledgment required</span></div></> : <>{(s.fields ?? []).map((f, j) => <div key={f.id} className="space-y-2 border-l-2 pl-3"><Input aria-label={`Question ${j + 1}`} value={f.label} onChange={e => updateSection(i, { fields: s.fields?.map((x, k) => k === j ? { ...x, label: e.target.value } : x) })} /><div className="flex flex-wrap items-center gap-2"><Select value={f.type} onValueChange={v => updateSection(i, { fields: s.fields?.map((x, k) => k === j ? { ...x, type: v } : x) })}><SelectTrigger className="w-36" aria-label="Question type"><SelectValue /></SelectTrigger><SelectContent>{['text', 'textarea', 'radio', 'checkbox', 'number', 'select'].map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent></Select><Switch aria-label="Required question" checked={f.required} onCheckedChange={v => updateSection(i, { fields: s.fields?.map((x, k) => k === j ? { ...x, required: v } : x) })} /><span className="text-sm">Required</span><Button variant="ghost" size="icon" aria-label="Remove question" onClick={() => updateSection(i, { fields: s.fields?.filter((_, k) => k !== j) })}><Trash2 className="h-4 w-4" /></Button></div>{['radio', 'checkbox', 'select'].includes(f.type) && <Input aria-label="Answer choices" placeholder="Choices separated by commas" value={f.options?.join(', ') ?? ''} onChange={e => updateSection(i, { fields: s.fields?.map((x, k) => k === j ? { ...x, options: e.target.value.split(',').map(v => v.trim()) } : x) })} />}</div>)}<Button variant="outline" size="sm" onClick={() => updateSection(i, { fields: [...(s.fields ?? []), { id: crypto.randomUUID(), label: '', type: 'textarea', required: false }] })}><Plus className="h-4 w-4 mr-1" />Add question</Button></>}
    </section>)}<Button variant="outline" onClick={() => content({ sections: [...sections, { id: crypto.randomUUID(), title: '', ...(row.kind === 'consent' ? { content: '', requiresAcknowledgment: true } : { fields: [] }) }] })}><Plus className="h-4 w-4 mr-1" />Add section</Button></div>}
  </div>;
}
