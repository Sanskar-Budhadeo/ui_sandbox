/**
 * DermaSheet → Questionnaires.
 * Renders the clinic's own questionnaire sections as extra case-sheet blocks,
 * with the bound template document one click away.
 */
import { useEffect, useMemo, useState } from 'react';
import { ClipboardList, Eye, Loader2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DocumentTemplatePreview,
  type DocumentPreviewSource,
} from '@/components/templates/DocumentTemplatePreview';
import {
  useClinicQuestionnaireSections,
  useQuestionnaireResponses,
  type ClinicQuestionnaireSection,
} from '@/hooks/useClinicQuestionnaireSections';
import { useClinicDocumentTemplates } from '@/hooks/useClinicDocumentTemplates';

interface ClinicQuestionnairesTabProps {
  clinicId?: string | null;
  caseSheetId?: string | null;
  patientId?: string | null;
  procedureId?: string | null;
}

export function ClinicQuestionnairesTab({
  clinicId,
  caseSheetId,
  patientId,
  procedureId,
}: ClinicQuestionnairesTabProps) {
  const { sections, isLoading } = useClinicQuestionnaireSections(clinicId, true);
  const { responses, saveResponses, isSaving } = useQuestionnaireResponses(caseSheetId);
  const { templates, getSignedUrl } = useClinicDocumentTemplates({
    clinicId,
    category: 'questionnaire',
    approvedOnly: true,
  });

  const [answers, setAnswers] = useState<Record<string, Record<string, any>>>({});
  const [preview, setPreview] = useState<DocumentPreviewSource | null>(null);

  useEffect(() => {
    setAnswers(responses as Record<string, Record<string, any>>);
  }, [responses]);

  const templateById = useMemo(() => new Map(templates.map((t) => [t.id, t])), [templates]);

  const visible = useMemo(
    () => sections.filter((s) => !s.procedure_id || !procedureId || s.procedure_id === procedureId),
    [sections, procedureId]
  );

  const setAnswer = (sectionId: string, key: string, value: any) =>
    setAnswers((prev) => ({ ...prev, [sectionId]: { ...(prev[sectionId] ?? {}), [key]: value } }));

  const save = async (section: ClinicQuestionnaireSection) => {
    if (!clinicId || !caseSheetId) return;
    await saveResponses({
      clinicId,
      caseSheetId,
      sectionId: section.id,
      patientId,
      answers: answers[section.id] ?? {},
    });
  };

  if (isLoading) {
    return <p className="text-body-sm text-muted-foreground">Loading clinic questionnaires…</p>;
  }

  if (visible.length === 0) {
    return (
      <p className="py-6 text-center text-body-sm text-muted-foreground">
        No clinic questionnaire sections yet. A clinic admin can add them in Settings → Document
        Templates → DermaSheet sections.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {visible.map((section) => {
        const bound = section.template_id ? templateById.get(section.template_id) : null;
        const value = answers[section.id] ?? {};
        return (
          <Card key={section.id} className="card-minimal">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
              <CardTitle className="flex items-center gap-2 text-heading-sm">
                <ClipboardList className="h-4 w-4 text-primary" />
                {section.title}
              </CardTitle>
              {bound ? (
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-[10px]">
                    {bound.template_name} v{bound.version}
                  </Badge>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setPreview({
                        filePath: bound.file_path,
                        fileName: bound.file_name,
                        fileType: bound.file_type,
                      })
                    }
                  >
                    <Eye className="mr-1.5 h-3.5 w-3.5" /> View form
                  </Button>
                </div>
              ) : null}
            </CardHeader>
            <CardContent className="space-y-3">
              {section.description ? (
                <p className="text-body-xs text-muted-foreground">{section.description}</p>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2">
                {section.fields.map((field) => (
                  <div
                    key={field.key}
                    className={field.type === 'textarea' ? 'space-y-1.5 sm:col-span-2' : 'space-y-1.5'}
                  >
                    <Label className="text-xs">{field.label}</Label>
                    {field.type === 'textarea' ? (
                      <Textarea
                        rows={3}
                        value={value[field.key] ?? ''}
                        onChange={(e) => setAnswer(section.id, field.key, e.target.value)}
                      />
                    ) : field.type === 'checkbox' ? (
                      <div className="flex h-10 items-center gap-2">
                        <Checkbox
                          checked={!!value[field.key]}
                          onCheckedChange={(v) => setAnswer(section.id, field.key, !!v)}
                        />
                        <span className="text-body-sm text-muted-foreground">Yes</span>
                      </div>
                    ) : field.type === 'select' ? (
                      <Select
                        value={value[field.key] ?? ''}
                        onValueChange={(v) => setAnswer(section.id, field.key, v)}
                      >
                        <SelectTrigger className="h-10">
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                        <SelectContent>
                          {(field.options ?? []).map((o) => (
                            <SelectItem key={o} value={o}>
                              {o}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        className="h-10"
                        type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                        value={value[field.key] ?? ''}
                        onChange={(e) => setAnswer(section.id, field.key, e.target.value)}
                      />
                    )}
                  </div>
                ))}
              </div>
              <div className="flex justify-end">
                <Button size="sm" onClick={() => save(section)} disabled={isSaving || !caseSheetId}>
                  {isSaving ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-1.5 h-4 w-4" />
                  )}
                  Save answers
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}

      <DocumentTemplatePreview
        open={!!preview}
        onOpenChange={(o) => !o && setPreview(null)}
        source={preview}
        getSignedUrl={getSignedUrl}
      />
    </div>
  );
}
