import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Badge } from '@/components/ui/badge';
import { Plus, Pencil, X, Save } from 'lucide-react';

export type GroupType = 'count' | 'time' | 'money';
export type DiscountType = 'percent' | 'flat';

export interface GroupService {
  procedure_id: string;
  procedure_name: string;
  quantity?: number;
  minutes?: number;
}

export interface ServiceGroup {
  name: string;
  type: GroupType;
  value: number;
  allocated_amount: number;
  discount_type?: DiscountType;
  weekday_discount?: number;
  weekend_discount?: number;
  services: GroupService[];
}

interface Procedure { id: string; procedure_name: string; base_price?: number; }

interface Props {
  procedures: Procedure[];
  groups: ServiceGroup[];
  onChange: (g: ServiceGroup[]) => void;
}

const blank = (): ServiceGroup => ({
  name: '', type: 'count', value: 0, allocated_amount: 0,
  discount_type: 'percent', weekday_discount: 0, weekend_discount: 0, services: [],
});

export const ServiceGroupBuilder: React.FC<Props> = ({ procedures, groups, onChange }) => {
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [draft, setDraft] = useState<ServiceGroup>(blank());
  const [adding, setAdding] = useState(false);

  const openAdd = () => { setDraft(blank()); setEditingIdx(null); setAdding(true); };
  const openEdit = (i: number) => { setDraft({ ...groups[i] }); setEditingIdx(i); setAdding(true); };
  const cancel = () => { setAdding(false); setEditingIdx(null); };

  const commit = () => {
    if (!draft.name.trim()) return;
    const next = [...groups];
    if (editingIdx !== null) next[editingIdx] = draft;
    else next.push(draft);
    onChange(next);
    cancel();
  };

  const remove = (i: number) => {
    const next = groups.filter((_, x) => x !== i);
    onChange(next);
  };

  const addService = (id: string) => {
    if (!id || draft.services.find(s => s.procedure_id === id)) return;
    const p = procedures.find(x => x.id === id);
    if (!p) return;
    setDraft({ ...draft, services: [...draft.services, { procedure_id: p.id, procedure_name: p.procedure_name, quantity: 1, minutes: 30 }] });
  };

  const updateService = (i: number, patch: Partial<GroupService>) => {
    const services = draft.services.map((s, x) => x === i ? { ...s, ...patch } : s);
    setDraft({ ...draft, services });
  };

  const removeService = (i: number) => setDraft({ ...draft, services: draft.services.filter((_, x) => x !== i) });

  const valueLabel = draft.type === 'count' ? 'Count (times)' : draft.type === 'time' ? 'Total time (minutes)' : 'Money value (₹)';

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-semibold">Service Groups</Label>
        {!adding && (
          <Button type="button" size="sm" variant="outline" onClick={openAdd}>
            <Plus className="h-3 w-3 mr-1" /> Add group
          </Button>
        )}
      </div>

      {groups.length === 0 && !adding && (
        <p className="text-xs text-muted-foreground">No groups yet. Add one to define Count / Time / Money rules.</p>
      )}

      {groups.map((g, i) => (
        <Card key={i}>
          <CardContent className="py-3 flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-medium text-sm">{g.name}</span>
                <Badge variant="secondary" className="capitalize">{g.type}</Badge>
                <span className="text-xs text-muted-foreground">
                  {g.type === 'count' && `${g.value} times`}
                  {g.type === 'time' && `${g.value} min`}
                  {g.type === 'money' && `₹${g.value}`}
                  {' · '}Allocated ₹{g.allocated_amount}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">{g.services.length} service{g.services.length === 1 ? '' : 's'}</p>
            </div>
            <div className="flex gap-1">
              <Button type="button" size="icon" variant="ghost" onClick={() => openEdit(i)}>
                <Pencil className="h-3 w-3" />
              </Button>
              <Button type="button" size="icon" variant="ghost" onClick={() => remove(i)}>
                <X className="h-3 w-3 text-destructive" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}

      {adding && (
        <Card className="border-primary/40">
          <CardContent className="py-4 space-y-3">
            <div>
              <Label className="text-xs">Group Type</Label>
              <RadioGroup
                className="flex gap-4 mt-1"
                value={draft.type}
                onValueChange={(v) => setDraft({ ...draft, type: v as GroupType })}
              >
                {(['count', 'time', 'money'] as GroupType[]).map(t => (
                  <div key={t} className="flex items-center gap-1">
                    <RadioGroupItem value={t} id={`gt-${t}`} />
                    <Label htmlFor={`gt-${t}`} className="cursor-pointer capitalize text-sm">{t}</Label>
                  </div>
                ))}
              </RadioGroup>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs">Group name</Label>
                <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Hair Set" />
              </div>
              <div>
                <Label className="text-xs">{valueLabel}</Label>
                <Input type="number" min={0} value={draft.value} onChange={(e) => setDraft({ ...draft, value: Number(e.target.value) })} />
              </div>
              <div>
                <Label className="text-xs">Allocated ₹</Label>
                <Input type="number" min={0} value={draft.allocated_amount} onChange={(e) => setDraft({ ...draft, allocated_amount: Number(e.target.value) })} />
              </div>
            </div>

            {draft.type === 'money' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <Label className="text-xs">Discount type</Label>
                  <Select value={draft.discount_type || 'percent'} onValueChange={(v) => setDraft({ ...draft, discount_type: v as DiscountType })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percent">Percent</SelectItem>
                      <SelectItem value="flat">Flat</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Weekday discount</Label>
                  <Input type="number" min={0} value={draft.weekday_discount ?? 0} onChange={(e) => setDraft({ ...draft, weekday_discount: Number(e.target.value) })} />
                </div>
                <div>
                  <Label className="text-xs">Weekend discount</Label>
                  <Input type="number" min={0} value={draft.weekend_discount ?? 0} onChange={(e) => setDraft({ ...draft, weekend_discount: Number(e.target.value) })} />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label className="text-xs">Services</Label>
              <Select value="" onValueChange={addService}>
                <SelectTrigger><SelectValue placeholder="Add a service..." /></SelectTrigger>
                <SelectContent>
                  {procedures.map(p => (
                    <SelectItem key={p.id} value={p.id}>{p.procedure_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {draft.services.length > 0 && (
                <div className="space-y-1">
                  {draft.services.map((s, i) => (
                    <div key={s.procedure_id} className="flex items-center gap-2 text-sm border rounded-md px-2 py-1">
                      <span className="flex-1 truncate">{s.procedure_name}</span>
                      {draft.type === 'count' && (
                        <Input
                          type="number" min={1} className="h-7 w-20"
                          value={s.quantity ?? 1}
                          onChange={(e) => updateService(i, { quantity: Number(e.target.value) })}
                        />
                      )}
                      {draft.type === 'time' && (
                        <Input
                          type="number" min={1} className="h-7 w-24"
                          value={s.minutes ?? 30}
                          onChange={(e) => updateService(i, { minutes: Number(e.target.value) })}
                        />
                      )}
                      <Button type="button" size="icon" variant="ghost" className="h-7 w-7" onClick={() => removeService(i)}>
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={cancel}>Cancel</Button>
              <Button type="button" size="sm" onClick={commit}>
                <Save className="h-3 w-3 mr-1" /> Save Group
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
