import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowDown, ArrowUp, Copy, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  TARGET_OPTIONS,
  BUILT_IN_DEFAULTS,
  type WorkflowStep,
  type WorkflowTarget,
} from '@/lib/visitWorkflow';
import type { CompletenessKey } from '@/components/patient-profile/hooks/useVisitCompleteness';

const KEY_OPTIONS: CompletenessKey[] = [
  'vitals','casesheet','prescription','procedure','treatment_plan',
  'consent','scan','service','consumable','invoice','payment','feedback',
];

interface Props {
  value: WorkflowStep[];
  onChange: (next: WorkflowStep[]) => void;
  /** Bucket name used by the "Reset to built-in default" button. */
  resetBucket?: keyof typeof BUILT_IN_DEFAULTS;
}

export const renumberSteps = (steps: WorkflowStep[]): WorkflowStep[] =>
  steps.map((s, i) => ({ ...s, order: (i + 1) * 10 }));

const WorkflowStepsEditor: React.FC<Props> = ({ value, onChange, resetBucket }) => {
  const update = (idx: number, patch: Partial<WorkflowStep>) => {
    const next = value.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    onChange(next);
  };
  const remove = (idx: number) => onChange(renumberSteps(value.filter((_, i) => i !== idx)));
  const move = (idx: number, dir: -1 | 1) => {
    const j = idx + dir;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[idx], next[j]] = [next[j], next[idx]];
    onChange(renumberSteps(next));
  };
  const duplicate = (idx: number) => {
    const next = [...value];
    next.splice(idx + 1, 0, { ...value[idx], label: `${value[idx].label} (copy)` });
    onChange(renumberSteps(next));
  };
  const addStep = () => {
    const next: WorkflowStep = {
      key: 'service',
      label: 'New step',
      target: 'patient_service',
      mandatory: false,
      skippable: true,
      order: (value.length + 1) * 10,
    };
    onChange([...value, next]);
  };
  const reset = () => {
    if (!resetBucket) return;
    const def = BUILT_IN_DEFAULTS[resetBucket] || BUILT_IN_DEFAULTS.default;
    onChange(renumberSteps(def.map(s => ({ ...s }))));
  };

  return (
    <div className="space-y-3">
      {value.length === 0 && (
        <div className="text-sm text-muted-foreground border border-dashed rounded-md p-4 text-center">
          No steps yet. Click "Add step" to start.
        </div>
      )}

      {value.map((step, idx) => (
        <div key={idx} className="border rounded-lg p-3 bg-card space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs text-muted-foreground">Step #{idx + 1}</div>
            <div className="flex items-center gap-1">
              <Button size="icon" variant="ghost" onClick={() => move(idx, -1)} disabled={idx === 0}>
                <ArrowUp className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="ghost" onClick={() => move(idx, 1)} disabled={idx === value.length - 1}>
                <ArrowDown className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="ghost" onClick={() => duplicate(idx)}>
                <Copy className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="ghost" onClick={() => remove(idx)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Label</Label>
              <Input value={step.label} onChange={e => update(idx, { label: e.target.value })} />
            </div>
            <div>
              <Label className="text-xs">Completeness key</Label>
              <Select value={step.key} onValueChange={(v) => update(idx, { key: v as CompletenessKey })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {KEY_OPTIONS.map(k => (
                    <SelectItem key={k} value={k}>{k}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="md:col-span-2">
              <Label className="text-xs">Target ("Do it" button destination)</Label>
              <Select value={step.target} onValueChange={(v) => update(idx, { target: v as WorkflowTarget })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TARGET_OPTIONS.map(o => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Hint (optional)</Label>
              <Input value={step.hint || ''} onChange={e => update(idx, { hint: e.target.value })} />
            </div>
            <div className="flex items-end gap-6">
              <div className="flex items-center gap-2">
                <Switch
                  checked={step.mandatory}
                  onCheckedChange={(v) => update(idx, { mandatory: v, skippable: v ? false : step.skippable })}
                />
                <Label className="text-xs">Mandatory</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={step.skippable}
                  disabled={step.mandatory}
                  onCheckedChange={(v) => update(idx, { skippable: v })}
                />
                <Label className="text-xs">Skippable</Label>
              </div>
            </div>
          </div>
        </div>
      ))}

      <div className="flex items-center justify-between gap-2 pt-1">
        <Button variant="outline" size="sm" onClick={addStep}>
          <Plus className="h-4 w-4 mr-1" /> Add step
        </Button>
        {resetBucket && (
          <Button variant="ghost" size="sm" onClick={reset}>
            <RotateCcw className="h-4 w-4 mr-1" /> Reset to built-in ({resetBucket})
          </Button>
        )}
      </div>
    </div>
  );
};

export default WorkflowStepsEditor;
