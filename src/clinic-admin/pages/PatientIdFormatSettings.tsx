import { useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Hash, Plus, Trash2, Save, Info } from 'lucide-react';
import {
  useClinicPatientIdRules,
  previewPatientId,
  PATTERN_TOKENS,
  DEFAULT_RULE,
  type PatientIdRuleInput,
  type ResetScope,
} from '@/hooks/useClinicPatientIdRules';

const RESET_SCOPES: { value: ResetScope; label: string }[] = [
  { value: 'monthly', label: 'Every month (resets to start number)' },
  { value: 'yearly', label: 'Every year' },
  { value: 'daily', label: 'Every day' },
  { value: 'never', label: 'Never (continuous)' },
];

interface RuleEditorProps {
  title: string;
  description: string;
  value: PatientIdRuleInput;
  clinicCode?: string | null;
  branchCode?: string | null;
  nextNumber?: number;
  showPerBranchToggle?: boolean;
  onChange: (v: PatientIdRuleInput) => void;
  onSave: () => void;
  onDelete?: () => void;
  saving?: boolean;
}

const RuleEditor = ({
  title,
  description,
  value,
  clinicCode,
  branchCode,
  nextNumber,
  showPerBranchToggle,
  onChange,
  onSave,
  onDelete,
  saving,
}: RuleEditorProps) => {
  const preview = previewPatientId(value, {
    clinicCode,
    branchCode,
    languageCode: 'M',
    nextNumber,
  });

  const insertToken = (token: string) => onChange({ ...value, pattern: `${value.pattern}${token}` });

  return (
    <div className="rounded-xl border border-stone-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
      <div className="p-4 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-body-sm font-medium">{title}</p>
          <p className="text-body-xs text-muted-foreground">{description}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="font-mono text-body-sm">{preview || '—'}</Badge>
          {onDelete && (
            <Button variant="ghost" size="icon" onClick={onDelete} aria-label="Remove override">
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-body-xs">Pattern</Label>
        <Input
          value={value.pattern}
          onChange={(e) => onChange({ ...value, pattern: e.target.value })}
          placeholder="{YY}{MM}{SEQ:4}"
          className="h-10 font-mono"
        />
        <div className="flex flex-wrap gap-1.5 pt-1">
          {PATTERN_TOKENS.map((t) => (
            <button
              key={t.token}
              type="button"
              title={t.description}
              onClick={() => insertToken(t.token)}
              className="rounded-full border border-border bg-muted px-2.5 py-1 text-body-xs font-mono hover:bg-accent"
            >
              {t.token}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-2">
          <Label className="text-body-xs">Number resets</Label>
          <Select value={value.reset_scope} onValueChange={(v) => onChange({ ...value, reset_scope: v as ResetScope })}>
            <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
            <SelectContent>
              {RESET_SCOPES.map((s) => (
                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label className="text-body-xs">Number length</Label>
          <Input
            type="number"
            min={1}
            max={10}
            value={value.sequence_length}
            onChange={(e) => onChange({ ...value, sequence_length: Math.max(parseInt(e.target.value, 10) || 1, 1) })}
            className="h-10"
          />
        </div>
        <div className="space-y-2">
          <Label className="text-body-xs">Start number</Label>
          <Input
            type="number"
            min={1}
            value={value.start_number}
            onChange={(e) => onChange({ ...value, start_number: Math.max(parseInt(e.target.value, 10) || 1, 1) })}
            className="h-10"
          />
        </div>
      </div>

      {showPerBranchToggle && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-[#FCFCFB] px-3.5 py-2.5">
          <div>
            <p className="text-body-sm font-medium text-slate-800">Separate running number per branch</p>
            <p className="text-body-xs text-stone-600">
              Off: one shared sequence for the whole clinic. On: unique branch codes are required.
            </p>
          </div>
          <Switch
            checked={value.sequence_per_branch}
            className="shrink-0"
            onCheckedChange={(c) => onChange({ ...value, sequence_per_branch: c,
              pattern: c && !value.pattern.includes('{BRANCH_CODE}') ? `{BRANCH_CODE}-${value.pattern}` : value.pattern })}
          />
        </div>
      )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-[#FEFEFD] px-4 py-3">
        <label className="flex items-center gap-2.5 cursor-pointer">
          <Switch checked={value.is_active} onCheckedChange={(c) => onChange({ ...value, is_active: c })} />
          <span className="text-xs font-medium text-stone-700">Rule Active</span>
        </label>
        <Button onClick={onSave} disabled={saving} size="sm" className="bg-slate-900 hover:bg-slate-800 text-white">
          <Save className="mr-2 h-4 w-4" /> Save Changes
        </Button>
      </div>
    </div>
  );
};

export default function PatientIdFormatSettings() {
  const { clinic, clinicRule, branchRules, branches, counters, isLoading, saveRule, deleteRule } =
    useClinicPatientIdRules();

  const [clinicDraft, setClinicDraft] = useState<PatientIdRuleInput | null>(null);
  const [branchDrafts, setBranchDrafts] = useState<Record<string, PatientIdRuleInput>>({});
  const [newBranchId, setNewBranchId] = useState<string>('');

  const effectiveClinicDraft: PatientIdRuleInput = useMemo(() => {
    if (clinicDraft) return clinicDraft;
    if (clinicRule) return { ...clinicRule, branch_id: null };
    return { ...DEFAULT_RULE, branch_id: null };
  }, [clinicDraft, clinicRule]);

  const nextNumberFor = (branchId: string | null, perBranch: boolean) => {
    const key = perBranch ? branchId : null;
    const rows = counters.filter((c) => (c.branch_id ?? null) === (key ?? null));
    if (!rows.length) return undefined;
    const latest = rows.sort((a, b) => (a.scope_key < b.scope_key ? 1 : -1))[0];
    return latest.last_number + 1;
  };

  const availableBranches = branches.filter(
    (b) => !branchRules.some((r) => r.branch_id === b.id) && !branchDrafts[b.id],
  );

  const draftFor = (branchId: string): PatientIdRuleInput => {
    if (branchDrafts[branchId]) return branchDrafts[branchId];
    const existing = branchRules.find((r) => r.branch_id === branchId);
    if (existing) return { ...existing, branch_id: branchId };
    return { ...DEFAULT_RULE, branch_id: branchId };
  };

  return (
    <div className="space-y-4">
      <Card className="card-minimal">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-heading-sm">
            <Hash className="h-5 w-5 text-primary" /> Patient ID Format
          </CardTitle>
          <CardDescription>
            Define how patient IDs are generated for this clinic. Branches can override the clinic rule.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-start gap-2 rounded-xl bg-accent/60 p-3 text-body-xs text-accent-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Example: <span className="font-mono">{'{YY}{MM}{SEQ:4}'}</span> with monthly reset produces
              <span className="font-mono"> 26040001, 26040002 …</span> and restarts at
              <span className="font-mono"> 26050001</span> next month. IDs already assigned never change.
            </span>
          </div>

          {isLoading ? (
            <p className="text-body-sm text-muted-foreground">Loading…</p>
          ) : (
            <>
              <RuleEditor
                title="Clinic default"
                description="Used by every branch that has no override."
                value={effectiveClinicDraft}
                clinicCode={clinic?.clinic_code}
                branchCode={branches[0]?.branch_code}
                nextNumber={nextNumberFor(null, false)}
                showPerBranchToggle
                onChange={setClinicDraft}
                saving={saveRule.isPending}
                onSave={() => saveRule.mutate({ ...effectiveClinicDraft, id: clinicRule?.id })}
              />

              <Separator />

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-body-sm font-medium">Branch overrides</p>
                    <p className="text-body-xs text-muted-foreground">
                      Optional — only add where a branch numbers patients differently.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select value={newBranchId} onValueChange={setNewBranchId}>
                      <SelectTrigger className="h-10 w-[200px]">
                        <SelectValue placeholder="Select branch" />
                      </SelectTrigger>
                      <SelectContent>
                        {availableBranches.map((b) => (
                          <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      variant="outline"
                      className="h-10"
                      disabled={!newBranchId}
                      onClick={() => {
                        setBranchDrafts((d) => ({
                          ...d,
                          [newBranchId]: { ...effectiveClinicDraft, id: undefined, branch_id: newBranchId },
                        }));
                        setNewBranchId('');
                      }}
                    >
                      <Plus className="mr-2 h-4 w-4" /> Add override
                    </Button>
                  </div>
                </div>

                {[...branchRules.flatMap((r) => r.branch_id ? [r.branch_id] : []), ...Object.keys(branchDrafts)]
                  .filter((id, i, arr) => arr.indexOf(id) === i)
                  .map((branchId) => {
                    const branch = branches.find((b) => b.id === branchId);
                    const existing = branchRules.find((r) => r.branch_id === branchId);
                    const draft = draftFor(branchId);
                    return (
                      <RuleEditor
                        key={branchId}
                        title={branch?.branch_name || 'Branch'}
                        description={`Branch code: ${branch?.branch_code || '—'}`}
                        value={draft}
                        clinicCode={clinic?.clinic_code}
                        branchCode={branch?.branch_code}
                        nextNumber={nextNumberFor(branchId, draft.sequence_per_branch)}
                        showPerBranchToggle
                        onChange={(v) => setBranchDrafts((d) => ({ ...d, [branchId]: v }))}
                        saving={saveRule.isPending}
                        onSave={() => saveRule.mutate({ ...draft, id: existing?.id })}
                        onDelete={() => {
                          if (existing) deleteRule.mutate(existing.id);
                          setBranchDrafts((d) => {
                            const next = { ...d };
                            delete next[branchId];
                            return next;
                          });
                        }}
                      />
                    );
                  })}

                {branchRules.length === 0 && Object.keys(branchDrafts).length === 0 && (
                  <p className="text-body-xs text-muted-foreground">
                    No branch overrides — every branch uses the clinic default.
                  </p>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
