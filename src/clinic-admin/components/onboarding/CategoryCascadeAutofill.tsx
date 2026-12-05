/**
 * Cascade helper for the onboarding checklist.
 *
 * Treatment categories are the root of the clinical catalogue, so once a clinic
 * has them this panel fills the two levels below them without retyping:
 *  - mode="procedures": copy procedures of the same categories from a reference
 *    clinic (a live clinic used as the training/template source) into this clinic,
 *    remapping category + procedure type by name.
 *  - mode="services": generate the bookable/billable service lines for every
 *    procedure that has none (consultation + Session 1..N, or one default line).
 */
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Layers, Loader2, Sparkles, Wand2 } from 'lucide-react';

interface Props {
  clinicId: string | null;
  mode: 'procedures' | 'services';
  onChanged: () => void;
}

interface CategoryRow {
  id: string;
  category_name: string;
  procedureCount: number;
  serviceCount: number;
}

interface SourceProcedure {
  id: string;
  procedure_name: string;
  categoryName: string | null;
  typeName: string | null;
  row: Record<string, any>;
}

const norm = (v?: string | null) => (v ?? '').trim().toLowerCase();

/** Columns copied when cloning a procedure from the reference clinic. */
const COPY_COLUMNS = [
  'procedure_name',
  'procedure_description',
  'procedure_category',
  'duration_minutes',
  'base_price',
  'requires_scan',
  'scan_type',
  'preparation_time',
  'recovery_time',
  'gap_between_sessions',
  'max_sessions',
  'sessions_required',
  'requires_doctor',
  'machine_used',
  'before_after_required',
  'analysis_type',
  'contraindications',
  'pre_care_instructions',
  'post_care_instructions',
  'patient_instructions',
  'precautions',
  'tax_type',
  'gst_percent',
  'hsn_code',
  'allowed_executor_roles',
] as const;

export function CategoryCascadeAutofill({ clinicId, mode, onChanged }: Props) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [selected, setSelected] = useState<Record<string, boolean>>({});

  // procedures mode
  const [sourceClinics, setSourceClinics] = useState<{ id: string; name: string }[]>([]);
  const [sourceClinicId, setSourceClinicId] = useState<string>('');
  const [sourceProcedures, setSourceProcedures] = useState<SourceProcedure[]>([]);

  // services mode
  const [proceduresWithoutServices, setProceduresWithoutServices] = useState<
    { id: string; procedure_name: string; base_price: number; duration_minutes: number; sessions: number; categoryId: string | null }[]
  >([]);

  useEffect(() => {
    if (!clinicId) return;
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clinicId, mode]);

  const load = async () => {
    if (!clinicId) return;
    setLoading(true);
    try {
      const [{ data: cats }, { data: procs }] = await Promise.all([
        supabase
          .from('treatment_categories')
          .select('id, category_name')
          .or(`clinic_id.eq.${clinicId},clinic_id.is.null`)
          .eq('is_active', true)
          .order('category_name'),
        supabase
          .from('clinic_procedures')
          .select('id, procedure_name, base_price, duration_minutes, sessions_required, max_sessions, treatment_category_id')
          .eq('clinic_id', clinicId),
      ]);

      const procList = procs ?? [];
      const procIds = procList.map((p) => p.id);
      const { data: svcs } = procIds.length
        ? await supabase.from('procedure_services').select('id, procedure_id').in('procedure_id', procIds)
        : { data: [] as { id: string; procedure_id: string }[] };

      const servicesByProcedure = new Map<string, number>();
      (svcs ?? []).forEach((s) => {
        servicesByProcedure.set(s.procedure_id, (servicesByProcedure.get(s.procedure_id) ?? 0) + 1);
      });

      setCategories(
        (cats ?? []).map((c) => {
          const own = procList.filter((p) => p.treatment_category_id === c.id);
          return {
            id: c.id,
            category_name: c.category_name,
            procedureCount: own.length,
            serviceCount: own.reduce((sum, p) => sum + (servicesByProcedure.get(p.id) ?? 0), 0),
          };
        })
      );

      if (mode === 'services') {
        setProceduresWithoutServices(
          procList
            .filter((p) => !servicesByProcedure.has(p.id))
            .map((p) => ({
              id: p.id,
              procedure_name: p.procedure_name,
              base_price: Number(p.base_price) || 0,
              duration_minutes: Number(p.duration_minutes) || 30,
              sessions: Math.max(1, Number(p.sessions_required) || Number(p.max_sessions) || 1),
              categoryId: p.treatment_category_id ?? null,
            }))
        );
      } else {
        const { data: clinicRows } = await supabase
          .from('clinics')
          .select('id, clinic_name')
          .neq('id', clinicId)
          .order('clinic_name');
        setSourceClinics((clinicRows ?? []).map((c) => ({ id: c.id, name: c.clinic_name })));
      }
    } catch (e: any) {
      console.error('[cascade] load failed', e);
      toast.error(e?.message || 'Could not load the treatment categories.');
    } finally {
      setLoading(false);
    }
  };

  /** Load the reference clinic's procedures with human-readable parent names. */
  const loadSourceProcedures = async (sourceId: string) => {
    setBusy(true);
    try {
      const { data, error } = await supabase
        .from('clinic_procedures')
        .select('*')
        .eq('clinic_id', sourceId)
        .eq('is_active', true)
        .order('procedure_name');
      if (error) throw error;

      const rows = data ?? [];
      const catIds = [...new Set(rows.map((r) => r.treatment_category_id).filter(Boolean))] as string[];
      const typeIds = [...new Set(rows.map((r) => r.procedure_type_id).filter(Boolean))] as string[];

      const [{ data: srcCats }, { data: srcTypes }] = await Promise.all([
        catIds.length
          ? supabase.from('treatment_categories').select('id, category_name').in('id', catIds)
          : Promise.resolve({ data: [] as any[] }),
        typeIds.length
          ? supabase.from('procedure_types').select('id, type_name').in('id', typeIds)
          : Promise.resolve({ data: [] as any[] }),
      ]);

      const catName = new Map((srcCats ?? []).map((c: any) => [c.id, c.category_name]));
      const typeName = new Map((srcTypes ?? []).map((t: any) => [t.id, t.type_name]));

      setSourceProcedures(
        rows.map((r) => ({
          id: r.id,
          procedure_name: r.procedure_name,
          categoryName: r.treatment_category_id ? catName.get(r.treatment_category_id) ?? null : null,
          typeName: r.procedure_type_id ? typeName.get(r.procedure_type_id) ?? null : null,
          row: r,
        }))
      );
    } catch (e: any) {
      console.error('[cascade] source load failed', e);
      toast.error(e?.message || 'Could not read the reference clinic.');
    } finally {
      setBusy(false);
    }
  };

  const selectedCategoryIds = useMemo(
    () => categories.filter((c) => selected[c.id]).map((c) => c.id),
    [categories, selected]
  );
  const selectedCategoryNames = useMemo(
    () => new Set(categories.filter((c) => selected[c.id]).map((c) => norm(c.category_name))),
    [categories, selected]
  );

  /** Procedures in the reference clinic that match the ticked categories. */
  const matchingSourceProcedures = useMemo(() => {
    if (!selectedCategoryNames.size) return [];
    const existing = new Set<string>();
    return sourceProcedures.filter((p) => {
      if (!p.categoryName || !selectedCategoryNames.has(norm(p.categoryName))) return false;
      const key = norm(p.procedure_name);
      if (existing.has(key)) return false;
      existing.add(key);
      return true;
    });
  }, [sourceProcedures, selectedCategoryNames]);

  const copyProcedures = async () => {
    if (!clinicId || !matchingSourceProcedures.length) return;
    setBusy(true);
    try {
      const [{ data: ownProcs }, { data: ownTypes }] = await Promise.all([
        supabase.from('clinic_procedures').select('procedure_name').eq('clinic_id', clinicId),
        supabase
          .from('procedure_types')
          .select('id, type_name')
          .or(`clinic_id.eq.${clinicId},clinic_id.is.null`),
      ]);
      const already = new Set((ownProcs ?? []).map((p) => norm(p.procedure_name)));
      const typeByName = new Map((ownTypes ?? []).map((t: any) => [norm(t.type_name), t.id]));
      const categoryByName = new Map(categories.map((c) => [norm(c.category_name), c.id]));

      const records = matchingSourceProcedures
        .filter((p) => !already.has(norm(p.procedure_name)))
        .map((p) => {
          const record: Record<string, any> = { clinic_id: clinicId, is_active: true };
          COPY_COLUMNS.forEach((col) => {
            if (p.row[col] !== undefined && p.row[col] !== null) record[col] = p.row[col];
          });
          record.treatment_category_id = categoryByName.get(norm(p.categoryName)) ?? null;
          record.procedure_type_id = p.typeName ? typeByName.get(norm(p.typeName)) ?? null : null;
          return record;
        });

      if (!records.length) {
        toast.info('Every matching procedure already exists in this clinic.');
        return;
      }

      const { error } = await supabase.from('clinic_procedures').insert(records as any);
      if (error) throw error;
      toast.success(`${records.length} procedure${records.length === 1 ? '' : 's'} added from the reference clinic`);
      await load();
      onChanged();
    } catch (e: any) {
      console.error('[cascade] copy failed', e);
      toast.error(e?.message || 'Could not copy the procedures.');
    } finally {
      setBusy(false);
    }
  };

  /** Procedures in this clinic that are not linked to any treatment category. */
  const uncategorised = useMemo(
    () => proceduresWithoutServices.filter((p) => !p.categoryId),
    [proceduresWithoutServices]
  );
  const [includeUncategorised, setIncludeUncategorised] = useState(false);

  const targets = useMemo(() => {
    if (!selectedCategoryIds.length) return proceduresWithoutServices;
    return proceduresWithoutServices.filter(
      (p) =>
        (p.categoryId && selectedCategoryIds.includes(p.categoryId)) ||
        (!p.categoryId && includeUncategorised)
    );
  }, [proceduresWithoutServices, selectedCategoryIds, includeUncategorised]);


  const generateServices = async () => {
    if (!targets.length) return;
    setBusy(true);
    try {
      const records: Record<string, any>[] = [];
      targets.forEach((p) => {
        if (p.sessions > 1) {
          records.push({
            procedure_id: p.id,
            clinic_id: clinicId,
            service_name: 'Consultation',
            service_description: `Consultation before ${p.procedure_name}`,
            default_price: 0,
            duration_minutes: 15,
            is_included: true,
            display_order: 0,
          });
          const perSession = Math.round((p.base_price / p.sessions) * 100) / 100;
          for (let i = 1; i <= p.sessions; i += 1) {
            records.push({
              procedure_id: p.id,
              clinic_id: clinicId,
              service_name: `${p.procedure_name} — Session ${i}`,
              default_price: perSession,
              duration_minutes: p.duration_minutes,
              is_included: true,
              display_order: i,
            });
          }
        } else {
          records.push({
            procedure_id: p.id,
            clinic_id: clinicId,
            service_name: p.procedure_name,
            service_description: `Default service for ${p.procedure_name}`,
            default_price: p.base_price,
            duration_minutes: p.duration_minutes,
            is_included: true,
            display_order: 1,
          });
        }
      });

      const { error } = await supabase.from('procedure_services').insert(records as any);
      if (error) throw error;
      toast.success(`${records.length} service line${records.length === 1 ? '' : 's'} created`);
      await load();
      onChanged();
    } catch (e: any) {
      console.error('[cascade] service generation failed', e);
      toast.error(e?.message || 'Could not generate the services.');
    } finally {
      setBusy(false);
    }
  };

  if (!clinicId) return null;

  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 p-3 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Reading the clinical catalogue…
      </div>
    );
  }

  if (!categories.length) {
    return (
      <div className="rounded-lg border border-scoring-average/50 bg-scoring-average/10 p-3 text-sm">
        Load <span className="font-medium">Treatment categories</span> first — procedures and services
        cascade from them.
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-medium">
            <Layers className="h-4 w-4 text-primary" />
            Cascade from treatment categories
          </p>
          <p className="text-xs text-muted-foreground">
            {mode === 'procedures'
              ? 'Tick the categories this clinic offers and copy the matching procedures from a live reference clinic — category and procedure type are relinked automatically.'
              : 'Tick categories to generate the bookable service lines for their procedures (consultation + Session 1..N, or one default line).'}
          </p>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        <span className="font-medium text-foreground">proc</span> = procedures already in this clinic
        under that category, <span className="font-medium text-foreground">svc</span> = service lines on
        those procedures. <span className="font-medium text-foreground">0 proc / 0 svc</span> means the
        category exists (often a global master) but this clinic has nothing under it yet — copy procedures
        first, then generate services.
      </p>

      <div className="grid gap-1.5 sm:grid-cols-2">
        {categories.map((c) => (
          <label
            key={c.id}
            className="flex cursor-pointer items-center gap-2 rounded-md border border-border bg-background px-2.5 py-2"
          >
            <Checkbox
              checked={!!selected[c.id]}
              onCheckedChange={(v) => setSelected((prev) => ({ ...prev, [c.id]: !!v }))}
            />
            <span className="flex-1 truncate text-sm">{c.category_name}</span>
            <Badge variant="outline" className="text-[10px]">
              {c.procedureCount} proc
            </Badge>
            <Badge variant="outline" className="text-[10px]">
              {c.serviceCount} svc
            </Badge>
          </label>
        ))}
      </div>

      {mode === 'services' && uncategorised.length ? (
        <label className="flex cursor-pointer items-center gap-2 rounded-md border border-scoring-average/50 bg-scoring-average/10 px-2.5 py-2">
          <Checkbox
            checked={includeUncategorised}
            onCheckedChange={(v) => setIncludeUncategorised(!!v)}
          />
          <span className="flex-1 text-sm">
            Also include {uncategorised.length} procedure{uncategorised.length === 1 ? '' : 's'} that are
            not linked to any treatment category
          </span>
        </label>
      ) : null}


      {mode === 'procedures' ? (
        <div className="space-y-2">
          <Label className="text-xs uppercase tracking-wide text-muted-foreground">
            Reference clinic to copy from
          </Label>
          <Select
            value={sourceClinicId}
            onValueChange={(v) => {
              setSourceClinicId(v);
              void loadSourceProcedures(v);
            }}
          >
            <SelectTrigger className="h-10">
              <SelectValue placeholder="Pick a live clinic to use as the template" />
            </SelectTrigger>
            <SelectContent>
              {sourceClinics.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {sourceClinicId ? (
            <p className="text-xs text-muted-foreground">
              {matchingSourceProcedures.length} matching procedure
              {matchingSourceProcedures.length === 1 ? '' : 's'} found for the ticked categories
              {matchingSourceProcedures.length
                ? `: ${matchingSourceProcedures.slice(0, 6).map((p) => p.procedure_name).join(', ')}${
                    matchingSourceProcedures.length > 6 ? '…' : ''
                  }`
                : ''}
            </p>
          ) : null}

          <Button
            size="sm"
            disabled={busy || !matchingSourceProcedures.length}
            onClick={copyProcedures}
          >
            {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Wand2 className="mr-1.5 h-4 w-4" />}
            Copy {matchingSourceProcedures.length || ''} procedure
            {matchingSourceProcedures.length === 1 ? '' : 's'} into this clinic
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            {targets.length
              ? `${targets.length} procedure${targets.length === 1 ? '' : 's'} still have no service line: ${targets
                  .slice(0, 6)
                  .map((p) => p.procedure_name)
                  .join(', ')}${targets.length > 6 ? '…' : ''}`
              : proceduresWithoutServices.length
                ? 'The ticked categories have no procedure missing services — other categories still do, so tick those (or the box above for uncategorised procedures).'
                : 'Nothing to generate: every procedure in this clinic already has at least one service line.'}
          </p>

          <Button size="sm" disabled={busy || !targets.length} onClick={generateServices}>
            {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1.5 h-4 w-4" />}
            Generate services for {targets.length || ''} procedure{targets.length === 1 ? '' : 's'}
          </Button>
          <p className="text-xs text-muted-foreground">
            Prices are split from the procedure price across its sessions and every line is created as
            “included”, so nothing is double-billed. Fine-tune each line under Procedures › Services.
          </p>
        </div>
      )}
    </div>
  );
}
