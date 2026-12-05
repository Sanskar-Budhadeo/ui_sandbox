/**
 * Clinic Settings → Document Templates → Procedure mapping.
 * Pick a procedure, then choose exactly which approved consent forms and
 * prescription formats apply to it and at which DermaSheet step they appear.
 */
import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Link2, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  CLINIC_DOCUMENT_CATEGORY_LABEL,
  DERMASHEET_STEPS,
  useClinicDocumentTemplates,
  type ClinicDocumentCategory,
} from '@/hooks/useClinicDocumentTemplates';

interface ProcedureTemplateMappingProps {
  clinicId: string | null;
}

const DEFAULT_STEP: Record<ClinicDocumentCategory, string> = {
  consent: 'consent',
  prescription_format: 'rx',
  letterhead: 'rx',
  questionnaire: 'subjective',
  other: 'templates',
};

export function ProcedureTemplateMapping({ clinicId }: ProcedureTemplateMappingProps) {
  const queryClient = useQueryClient();
  const [procedureId, setProcedureId] = useState<string>('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const { templates, isLoading } = useClinicDocumentTemplates({
    clinicId,
    approvedOnly: true,
  });

  const { data: procedures = [] } = useQuery({
    queryKey: ['clinicProceduresForMapping', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data } = await supabase
        .from('clinic_procedures')
        .select('id, procedure_name')
        .eq('clinic_id', clinicId!)
        .order('procedure_name')
        .limit(500);
      return data ?? [];
    },
  });

  const { data: links = [], refetch } = useQuery({
    queryKey: ['templateProcedureLinks', clinicId, procedureId],
    enabled: !!procedureId,
    queryFn: async () => {
      const { data, error } = await (
        supabase.from('clinic_document_template_procedures' as any) as any
      )
        .select('id, template_id, dermasheet_step')
        .eq('procedure_id', procedureId);
      if (error) throw error;
      return (data ?? []) as { id: string; template_id: string; dermasheet_step: string | null }[];
    },
  });

  const linkByTemplate = useMemo(
    () => new Map(links.map((l) => [l.template_id, l])),
    [links]
  );

  const mappable = useMemo(
    () => templates.filter((t) => t.category !== 'other'),
    [templates]
  );

  const afterChange = async () => {
    await refetch();
    queryClient.invalidateQueries({ queryKey: ['clinicDocumentTemplates'] });
  };

  const toggle = async (templateId: string, category: ClinicDocumentCategory, on: boolean) => {
    if (!procedureId) return;
    setBusyId(templateId);
    try {
      const table = supabase.from('clinic_document_template_procedures' as any) as any;
      if (on) {
        const { error } = await table.insert({
          template_id: templateId,
          procedure_id: procedureId,
          dermasheet_step: DEFAULT_STEP[category],
        });
        if (error) throw error;
      } else {
        const existing = linkByTemplate.get(templateId);
        if (existing) {
          const { error } = await table.delete().eq('id', existing.id);
          if (error) throw error;
        }
      }
      await afterChange();
    } catch (e: any) {
      toast.error(e?.message || 'Could not update the mapping.');
    } finally {
      setBusyId(null);
    }
  };

  const setStep = async (templateId: string, step: string) => {
    const existing = linkByTemplate.get(templateId);
    if (!existing) return;
    setBusyId(templateId);
    try {
      const { error } = await (
        supabase.from('clinic_document_template_procedures' as any) as any
      )
        .update({ dermasheet_step: step })
        .eq('id', existing.id);
      if (error) throw error;
      await afterChange();
    } catch (e: any) {
      toast.error(e?.message || 'Could not update the step.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="card-minimal">
        <CardContent className="space-y-3 p-4">
          <div className="space-y-1.5">
            <Label className="text-xs">Procedure</Label>
            <Select value={procedureId} onValueChange={setProcedureId}>
              <SelectTrigger className="h-10 max-w-md">
                <SelectValue placeholder="Choose a procedure to map" />
              </SelectTrigger>
              <SelectContent>
                {(procedures as any[]).map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.procedure_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <p className="text-body-xs text-muted-foreground">
            Only approved templates can be mapped. Mapped documents show up on the chosen DermaSheet
            step and count towards the onboarding checklist for this procedure.
          </p>
        </CardContent>
      </Card>

      {!procedureId ? null : isLoading ? (
        <p className="text-body-sm text-muted-foreground">Loading templates…</p>
      ) : mappable.length === 0 ? (
        <p className="text-body-sm text-muted-foreground">
          No approved consent forms or prescription formats yet — upload and approve one first.
        </p>
      ) : (
        <div className="space-y-2">
          {mappable.map((t) => {
            const link = linkByTemplate.get(t.id);
            return (
              <Card key={t.id} className="card-minimal">
                <CardContent className="flex flex-wrap items-center gap-3 p-3">
                  <Checkbox
                    checked={!!link}
                    disabled={busyId === t.id}
                    onCheckedChange={(v) => toggle(t.id, t.category, !!v)}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body-sm font-medium">{t.template_name}</p>
                    <p className="truncate text-body-xs text-muted-foreground">
                      {CLINIC_DOCUMENT_CATEGORY_LABEL[t.category]} · v{t.version} ·{' '}
                      {t.language.toUpperCase()}
                    </p>
                  </div>
                  {link ? (
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px]">
                        <Link2 className="mr-1 h-2.5 w-2.5" /> Mapped
                      </Badge>
                      <Select
                        value={link.dermasheet_step ?? DEFAULT_STEP[t.category]}
                        onValueChange={(v) => setStep(t.id, v)}
                      >
                        <SelectTrigger className="h-9 w-44">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {DERMASHEET_STEPS.map((s) => (
                            <SelectItem key={s.value} value={s.value}>
                              {s.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ) : null}
                  {busyId === t.id ? (
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
