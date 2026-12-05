/**
 * Generic "already added" list for any onboarding checklist item.
 *
 * Reads the same table the checklist counts and renders every meaningful column
 * of each row (not just a title), so masters without a name column — doctor
 * consultation fees, for example — still show their real data instead of a
 * timestamp. Shows the first 20 records by default with a "show all" toggle.
 */
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Loader2, RefreshCw, Search } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { ChecklistItem } from '../../lib/onboardingChecklist';

const FETCH_LIMIT = 200;
const PREVIEW_ROWS = 20;

/** Columns that usually carry the human name of a master record. */
const TITLE_CANDIDATES = [
  'clinic_patient_id',
  'template_name',
  'procedure_name',
  'category_name',
  'type_name',
  'item_name',
  'branch_name',
  'brand_name',
  'vendor_name',
  'service_name',
  'package_name',
  'test_name',
  'medication_name',
  'drug_name',
  'product_name',
  'department_name',
  'area_name',
  'room_name',
  'location_name',
  'resource_name',
  'program_name',
  'provider_name',
  'account_name',
  'title',
  'name',
  'full_name',
  'label',
  'display_name',
  'status_name',
  'holiday_name',
  'consent_type',
  'question_text',
  'rule_name',
  'series_name',
  'invoice_number',
  'file_name',
  'code',
];

/** Never worth showing as a field chip. */
const HIDDEN_COLUMNS = new Set([
  'id',
  'clinic_id',
  'created_at',
  'updated_at',
  'created_by',
  'updated_by',
  'uploaded_by',
  'approved_by',
  'approved_at',
  'deleted_at',
  'lineage_id',
  'replaces_id',
  'file_path',
  'print_margins',
  'search_vector',
  'embedding',
]);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const labelise = (key: string) =>
  key.replace(/_id$/, '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

const prettify = (value: unknown): string => {
  if (value === null || value === undefined || value === '') return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.length ? `${value.length} item(s)` : '';
  if (typeof value === 'object') return '';
  const text = String(value);
  // ISO timestamps → short date
  if (/^\d{4}-\d{2}-\d{2}T/.test(text)) return text.slice(0, 10);
  return text;
};

interface Props {
  clinicId: string | null;
  item: ChecklistItem;
}

export function ChecklistExistingRecords({ clinicId, item }: Props) {
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);

  const { data, isLoading, isFetching, refetch, error } = useQuery({
    queryKey: ['checklistExisting', item.table, item.id, clinicId, item.documentCategory],
    enabled: !!item.table && (!!clinicId || !!item.global),
    queryFn: async (): Promise<Record<string, any>[]> => {
      // ── Special case: patients live across two tables ──────────────────────
      // clinic_patient_relationships only stores UUIDs; demographics are in
      // profiles. Join them so the "Already Added" tab shows real patient data.
      if (item.table === 'clinic_patient_relationships' && clinicId) {
        const { data: rels, error: relErr } = await (supabase
          .from('clinic_patient_relationships') as any)
          .select('id, clinic_id, patient_id, clinic_patient_id, created_at')
          .eq('clinic_id', clinicId)
          .is('deleted_at', null)
          .order('created_at', { ascending: false })
          .limit(FETCH_LIMIT);
        if (relErr) throw relErr;
        const relationships = (rels ?? []) as Record<string, any>[];
        if (!relationships.length) return [];
        const pids = Array.from(new Set(relationships.map((r) => String(r.patient_id)).filter(Boolean)));
        // Batch the profiles fetch in chunks of 200 to stay within URL limits
        const profileMap = new Map<string, Record<string, any>>();
        for (let i = 0; i < pids.length; i += 200) {
          const { data: profs } = await (supabase.from('profiles') as any)
            .select('id, full_name, phone, email, birth_date, gender, language_code, preferred_language, address_line1, occupation, reference, medical_conditions, allergies')
            .in('id', pids.slice(i, i + 200));
          (profs || []).forEach((p: any) => profileMap.set(String(p.id), p));
        }
        // Merge relationship row with profile fields so the generic renderer
        // can display all 12 patient columns without knowing the JOIN logic.
        return relationships.map((rel) => {
          const p = profileMap.get(String(rel.patient_id)) ?? {};
          const lang = p.language_code ?? p.preferred_language ?? '';
          const medCond = Array.isArray(p.medical_conditions)
            ? p.medical_conditions.join(', ')
            : p.medical_conditions ?? '';
          const allerg = Array.isArray(p.allergies)
            ? p.allergies.join(', ')
            : p.allergies ?? '';
          return {
            id: rel.id,
            clinic_patient_id: rel.clinic_patient_id ?? '',
            full_name: p.full_name ?? '',
            phone: p.phone ?? '',
            email: p.email ?? '',
            date_of_birth: p.birth_date ? String(p.birth_date).slice(0, 10) : '',
            gender: p.gender ?? '',
            language: lang,
            address: p.address_line1 ?? '',
            occupation: p.occupation ?? '',
            reference: p.reference ?? '',
            medical_conditions: medCond,
            allergies: allerg,
            clinic_id: rel.clinic_id,
            created_at: rel.created_at,
          };
        });
      }

      const base = () => {
        let q = (supabase.from(item.table as any) as any).select('*').limit(FETCH_LIMIT);
        if (item.documentCategory) q = q.eq('category', item.documentCategory);
        return q;
      };

      // Global reference tables are not clinic scoped; clinic-capable tables
      // include the platform-wide rows so inherited data is visible too.
      if (item.global || !clinicId) {
        const { data, error } = await base();
        if (error) throw error;
        return (data ?? []) as Record<string, any>[];
      }

      const filtered = await base().eq('clinic_id', clinicId);

      if (!filtered.error) {
        const clinicRows = (filtered.data ?? []) as Record<string, any>[];
        // Clinic-capable masters: always show a sample of the inherited global
        // rows too, so it is obvious the clinic is covered by platform data.
        if (item.globalCapable) {
          const { data: globalRows } = await (supabase.from(item.table as any) as any)
            .select('*')
            .is('clinic_id', null)
            .limit(PREVIEW_ROWS);
          return [...clinicRows, ...((globalRows ?? []) as Record<string, any>[])];
        }
        return clinicRows;
      }

      // Tables without a clinic_id column (e.g. procedure_services) — fall back
      // to an unfiltered read so the officer still sees what exists.
      const { data, error } = await base();
      if (error) throw error;
      return (data ?? []) as Record<string, any>[];
    },
  });

  const rows = data ?? [];

  /** Reference labels for doctor / branch / procedure / patient foreign keys. */
  const refIds = useMemo(() => {
    const doctors = new Set<string>();
    const branches = new Set<string>();
    const patients = new Set<string>();
    for (const row of rows) {
      if (typeof row.doctor_id === 'string') doctors.add(row.doctor_id);
      if (typeof row.branch_id === 'string') branches.add(row.branch_id);
      if (typeof row.patient_id === 'string') patients.add(row.patient_id);
    }
    return { doctors: [...doctors], branches: [...branches], patients: [...patients] };
  }, [rows]);

  const { data: refLabels } = useQuery({
    queryKey: ['checklistExistingRefs', refIds.doctors, refIds.branches, refIds.patients],
    enabled: refIds.doctors.length > 0 || refIds.branches.length > 0 || refIds.patients.length > 0,
    queryFn: async (): Promise<Record<string, string>> => {
      const map: Record<string, string> = {};
      if (refIds.doctors.length) {
        const { data } = await (supabase.from('doctor_profiles') as any)
          .select('id, user_id, full_name')
          .in('id', refIds.doctors);
        for (const d of (data ?? []) as any[]) {
          if (d.full_name) map[d.id] = d.full_name;
        }
        const missing = refIds.doctors.filter((idValue) => !map[idValue]);
        if (missing.length) {
          const { data: profs } = await (supabase.from('profiles') as any)
            .select('id, full_name')
            .in('id', missing);
          for (const p of (profs ?? []) as any[]) {
            if (p.full_name) map[p.id] = p.full_name;
          }
        }
      }
      if (refIds.branches.length) {
        const { data } = await (supabase.from('clinic_branches') as any)
          .select('id, branch_name')
          .in('id', refIds.branches);
        for (const b of (data ?? []) as any[]) {
          if (b.branch_name) map[b.id] = b.branch_name;
        }
      }
      if (refIds.patients.length) {
        const { data } = await (supabase.from('profiles') as any)
          .select('id, full_name, phone')
          .in('id', refIds.patients);
        for (const p of (data ?? []) as any[]) {
          if (p.full_name) map[p.id] = `${p.full_name}${p.phone ? ` (${p.phone})` : ''}`;
        }
      }
      return map;
    },
  });

  const titleColumn = useMemo(() => {
    const first = rows[0];
    if (!first) return null;
    return TITLE_CANDIDATES.find((c) => c in first && prettify(first[c])) ?? null;
  }, [rows]);

  /** Every column with at least one real value across the loaded rows. */
  const fieldColumns = useMemo(() => {
    if (!rows.length) return [] as string[];
    const keys = new Set<string>();
    for (const row of rows) Object.keys(row).forEach((k) => keys.add(k));
    return [...keys].filter((k) => {
      if (HIDDEN_COLUMNS.has(k) || k === titleColumn) return false;
      return rows.some((row) => {
        const value = row[k];
        if (typeof value === 'string' && UUID_RE.test(value) && !refLabels?.[value]) return false;
        return prettify(value) !== '';
      });
    });
  }, [rows, titleColumn, refLabels]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) =>
      Object.values(row).some(
        (v) => typeof v === 'string' && v.toLowerCase().includes(term),
      ),
    );
  }, [rows, search]);

  const shown = showAll || search.trim() ? visible : visible.slice(0, PREVIEW_ROWS);

  const renderValue = (row: Record<string, any>, column: string) => {
    const raw = row[column];
    if (typeof raw === 'string' && UUID_RE.test(raw)) return refLabels?.[raw] ?? '';
    return prettify(raw);
  };

  const rowTitle = (row: Record<string, any>) => {
    if (titleColumn && prettify(row[titleColumn])) return prettify(row[titleColumn]);
    if (typeof row.doctor_id === 'string' && refLabels?.[row.doctor_id]) {
      return refLabels[row.doctor_id];
    }
    return 'Record';
  };

  if (!clinicId && !item.global) {
    return <p className="py-4 text-body-sm text-muted-foreground">Select a clinic first.</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-9 pl-8"
            placeholder={`Search ${item.label.toLowerCase()}…`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Button variant="outline" size="sm" onClick={() => void refetch()} disabled={isFetching}>
          {isFetching ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 py-6 text-body-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading what is already added…
        </div>
      ) : error ? (
        <p className="py-4 text-body-sm text-muted-foreground">
          Could not read this master: {(error as Error).message}
        </p>
      ) : rows.length === 0 ? (
        <p className="py-4 text-body-sm text-muted-foreground">
          Nothing added for this clinic yet — use “Bulk import” or “Add manually”.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-body-xs text-muted-foreground">
              Showing {shown.length} of {visible.length} record{visible.length === 1 ? '' : 's'}
              {rows.length >= FETCH_LIMIT ? ` (first ${FETCH_LIMIT} loaded)` : ''}.
            </p>
            {!search.trim() && visible.length > PREVIEW_ROWS ? (
              <Button variant="ghost" size="sm" onClick={() => setShowAll((v) => !v)}>
                {showAll ? `Show first ${PREVIEW_ROWS}` : `Show all ${visible.length}`}
              </Button>
            ) : null}
          </div>
          <div className="max-h-[45vh] space-y-1.5 overflow-y-auto pr-1">
            {shown.map((row, index) => (
              <div
                key={row.id ?? index}
                className="rounded-lg border border-border bg-card px-3 py-2"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-body-sm font-medium">
                    {rowTitle(row)}
                  </span>
                  {row.clinic_id === null ? (
                    <Badge variant="outline" className="text-[10px]">
                      Global master
                    </Badge>
                  ) : null}
                  {'is_active' in row ? (
                    <Badge
                      variant={row.is_active ? 'default' : 'secondary'}
                      className="text-[10px]"
                    >
                      {row.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  ) : null}
                </div>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
                  {fieldColumns.map((c) => {
                    if (c === 'is_active') return null;
                    const text = renderValue(row, c);
                    if (!text) return null;
                    return (
                      <span key={c} className="text-body-xs text-muted-foreground">
                        <span className="text-muted-foreground/70">{labelise(c)}:</span>{' '}
                        <span className="text-foreground">{text}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
            {visible.length === 0 ? (
              <p className="py-3 text-body-sm text-muted-foreground">
                No record matches “{search}”.
              </p>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
