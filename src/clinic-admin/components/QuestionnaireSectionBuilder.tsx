/**
 * Clinic Settings → Document Templates → DermaSheet sections.
 * Build clinic-specific questionnaire blocks that appear as extra DermaSheet
 * sections, each optionally bound to an approved questionnaire template file.
 */
import { useState } from 'react';
import { Plus, Save, Trash2, Loader2, ClipboardList } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  useClinicQuestionnaireSections,
  type ClinicQuestionnaireSection,
  type QuestionnaireField,
  type QuestionnaireFieldType,
} from '@/hooks/useClinicQuestionnaireSections';
import { useClinicDocumentTemplates } from '@/hooks/useClinicDocumentTemplates';

const FIELD_TYPES: { value: QuestionnaireFieldType; label: string }[] = [
  { value: 'text', label: 'Short text' },
  { value: 'textarea', label: 'Long text' },
  { value: 'number', label: 'Number' },
  { value: 'select', label: 'Choice' },
  { value: 'checkbox', label: 'Yes / no' },
  { value: 'date', label: 'Date' },
];

const slug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 48);

interface QuestionnaireSectionBuilderProps {
  clinicId: string | null;
}

export function QuestionnaireSectionBuilder({ clinicId }: QuestionnaireSectionBuilderProps) {
  const { sections, isLoading, saveSection, isSaving, deleteSection } =
    useClinicQuestionnaireSections(clinicId);
  const { templates } = useClinicDocumentTemplates({
    clinicId,
    category: 'questionnaire',
    approvedOnly: true,
  });

  const [editing, setEditing] = useState<Partial<ClinicQuestionnaireSection> | null>(null);

  const startNew = () =>
    setEditing({
      title: '',
      section_key: '',
      description: '',
      template_id: null,
      fields: [],
      display_order: sections.length,
      is_active: true,
    });

  const updateField = (index: number, patch: Partial<QuestionnaireField>) => {
    setEditing((prev) => {
      if (!prev) return prev;
      const fields = [...(prev.fields ?? [])];
      fields[index] = { ...fields[index], ...patch };
      return { ...prev, fields };
    });
  };

  const save = async () => {
    if (!clinicId || !editing) return;
    if (!editing.title?.trim()) {
      toast.error('Give the section a title.');
      return;
    }
    if (!(editing.fields ?? []).length) {
      toast.error('Add at least one question.');
      return;
    }
    await saveSection({
      id: editing.id,
      clinicId,
      title: editing.title.trim(),
      sectionKey: (editing.section_key || slug(editing.title)) as string,
      description: editing.description ?? null,
      templateId: editing.template_id ?? null,
      fields: (editing.fields ?? []).map((f) => ({
        ...f,
        key: f.key || slug(f.label || 'question'),
      })) as QuestionnaireField[],
      displayOrder: editing.display_order ?? 0,
      isActive: editing.is_active ?? true,
    });
    setEditing(null);
  };

  return (
    <div className="space-y-4">
      <Card className="card-minimal">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <h3 className="text-heading-sm">DermaSheet questionnaire sections</h3>
            <p className="text-body-xs text-muted-foreground">
              These appear as extra blocks in the DermaSheet “Questionnaires” tab and can be bound to
              an uploaded questionnaire document.
            </p>
          </div>
          <Button onClick={startNew}>
            <Plus className="mr-1.5 h-4 w-4" /> New section
          </Button>
        </CardContent>
      </Card>

      {editing ? (
        <Card className="card-elevated">
          <CardContent className="space-y-4 p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs">
                  Section title <span className="text-destructive">*</span>
                </Label>
                <Input
                  className="h-10"
                  value={editing.title ?? ''}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  placeholder="e.g. Hair loss intake"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Bound questionnaire document</Label>
                <Select
                  value={editing.template_id ?? 'none'}
                  onValueChange={(v) =>
                    setEditing({ ...editing, template_id: v === 'none' ? null : v })
                  }
                >
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder="Not bound" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Not bound to a document</SelectItem>
                    {templates.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.template_name} (v{t.version})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs">Instructions for the person filling it</Label>
                <Textarea
                  rows={2}
                  value={editing.description ?? ''}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs">Questions</Label>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      fields: [
                        ...(editing.fields ?? []),
                        { key: '', label: '', type: 'text' } as QuestionnaireField,
                      ],
                    })
                  }
                >
                  <Plus className="mr-1.5 h-3.5 w-3.5" /> Add question
                </Button>
              </div>
              {(editing.fields ?? []).map((f, i) => (
                <div
                  key={i}
                  className="grid gap-2 rounded-xl border border-border p-3 sm:grid-cols-[1fr_auto_auto]"
                >
                  <Input
                    className="h-10"
                    placeholder="Question label"
                    value={f.label}
                    onChange={(e) => updateField(i, { label: e.target.value })}
                  />
                  <Select
                    value={f.type}
                    onValueChange={(v) => updateField(i, { type: v as QuestionnaireFieldType })}
                  >
                    <SelectTrigger className="h-10 w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FIELD_TYPES.map((t) => (
                        <SelectItem key={t.value} value={t.value}>
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        fields: (editing.fields ?? []).filter((_, idx) => idx !== i),
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                  {f.type === 'select' ? (
                    <Input
                      className="h-10 sm:col-span-3"
                      placeholder="Choices, comma separated"
                      value={(f.options ?? []).join(', ')}
                      onChange={(e) =>
                        updateField(i, {
                          options: e.target.value
                            .split(',')
                            .map((o) => o.trim())
                            .filter(Boolean),
                        })
                      }
                    />
                  ) : null}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Switch
                  checked={editing.is_active ?? true}
                  onCheckedChange={(v) => setEditing({ ...editing, is_active: v })}
                />
                <span className="text-body-sm">Active in DermaSheet</span>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button onClick={save} disabled={isSaving}>
                  {isSaving ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-1.5 h-4 w-4" />
                  )}
                  Save section
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="space-y-2">
        {isLoading ? (
          <p className="text-body-sm text-muted-foreground">Loading…</p>
        ) : sections.length === 0 ? (
          <p className="text-body-sm text-muted-foreground">
            No clinic sections yet. Create one to extend the DermaSheet.
          </p>
        ) : (
          sections.map((s) => (
            <Card key={s.id} className="card-minimal">
              <CardContent className="flex flex-wrap items-center gap-3 p-3">
                <ClipboardList className="h-5 w-5 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body-sm font-medium">{s.title}</p>
                  <p className="truncate text-body-xs text-muted-foreground">
                    {s.fields.length} question{s.fields.length === 1 ? '' : 's'}
                    {s.template_id ? ' · bound to a document' : ''}
                  </p>
                </div>
                {!s.is_active ? (
                  <Badge variant="secondary" className="text-[10px]">
                    Inactive
                  </Badge>
                ) : null}
                <Button variant="outline" size="sm" onClick={() => setEditing(s)}>
                  Edit
                </Button>
                <Button variant="ghost" size="icon" onClick={() => deleteSection(s.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
