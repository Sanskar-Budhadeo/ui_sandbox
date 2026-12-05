import { toast } from 'sonner';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { applyClinicDefaultsToSuggestion } from '@/lib/prescriptions/lastMedicationSettings';

export interface MedicationSuggestion {
  source: 'favorite' | 'inventory' | 'brand' | 'generic' | 'master';
  ref_id: string | null;
  brand_name: string;
  generic_name?: string | null;
  strength?: string | null;
  dosage_form?: string | null;
  manufacturer?: string | null;
  current_stock?: number | null;
  mrp?: number | null;
  // Favourite-only defaults
  default_dosage?: string | null;
  default_frequency?: string | null;
  default_frequency_label?: string | null;
  default_timing?: string | null;
  default_duration?: string | null;
  default_instructions?: string | null;
  default_application_method?: string | null;
  default_precautions?: string | null;
  shortcut_code?: string | null;
  favoriteId?: string;
}

interface Options {
  doctorId?: string;
  clinicId?: string;
}

/**
 * Medicine autocomplete for prescriptions.
 * Favourites (doctor's own brands) rank first, then clinic inventory brands
 * that are actually in stock, then the brand catalogue and generic drug master.
 */
export function useMedicationSuggestions({ doctorId, clinicId }: Options) {
  const [favorites, setFavorites] = useState<MedicationSuggestion[]>([]);
  const [saved, setSaved] = useState<MedicationSuggestion[]>([]);
  const [results, setResults] = useState<MedicationSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reqSeq = useRef(0);
  const embeddingCache = useRef<Map<string, string | null>>(new Map());
  const clinicDefaults = useRef<Map<string, any>>(new Map());
  const [defaultsVersion, setDefaultsVersion] = useState(0);

  const loadClinicDefaults = useCallback(async () => {
    if (!clinicId) return;
    const { data } = await supabase
      .from('clinic_medication_defaults' as any)
      .select('*')
      .eq('clinic_id', clinicId);
    const m = new Map<string, any>();
    ((data as any[]) || []).forEach((d) => m.set(d.medicine_key, d));
    clinicDefaults.current = m;
    setDefaultsVersion((v) => v + 1);
  }, [clinicId]);

  // Clinic-level medicine defaults (Clinic Admin → Medicines → Defaults)
  useEffect(() => {
    void loadClinicDefaults();
  }, [loadClinicDefaults]);

  const withDefaults = useCallback(
    (r: any) => applyClinicDefaultsToSuggestion(r, clinicDefaults.current),
    [],
  );

  const loadFavorites = useCallback(async () => {
    if (!doctorId) return;
    const { data, error } = await supabase
      .from('doctor_favorite_medications' as any)
      .select('*')
      .eq('doctor_id', doctorId)
      .order('usage_count', { ascending: false })
      .limit(300);
    if (error) {
      console.warn('favorite medications load failed', error);
      return;
    }
    const mapRow = (f: any): MedicationSuggestion => ({
        source: 'favorite' as const,
        ref_id: f.inventory_item_id ?? null,
        favoriteId: f.id,
        brand_name: f.brand_name,
        generic_name: f.generic_name,
        strength: f.strength,
        dosage_form: f.dosage_form,
        default_dosage: f.default_dosage,
        default_frequency: f.default_frequency,
        default_frequency_label: f.default_frequency_label,
        default_timing: f.default_timing,
        default_duration: f.default_duration,
        default_instructions: f.default_instructions,
        shortcut_code: f.shortcut_code,
      });
    const rows = (data as any[]) || [];
    setFavorites(rows.filter((f) => f.is_favorite !== false).map(mapRow));
    // Un-starred medicines stay searchable, listed just below favourites.
    setSaved(rows.filter((f) => f.is_favorite === false).map((f) => ({ ...mapRow(f), source: 'master' as const })));
  }, [doctorId]);

  useEffect(() => {
    void loadFavorites();
  }, [loadFavorites]);

  useEffect(() => {
    const onDefaultsChanged = () => {
      void loadClinicDefaults();
      void loadFavorites();
    };
    window.addEventListener('medikno:medication-defaults-changed', onDefaultsChanged);
    return () => window.removeEventListener('medikno:medication-defaults-changed', onDefaultsChanged);
  }, [loadClinicDefaults, loadFavorites]);

  const mergedResults = useRef<Map<string, any>>(new Map());

  const sortResults = (q: string, rows: any[]) => {
    const ql = q.toLowerCase();
    const rank = (r: any) => {
      const n = String(r.brand_name || '').toLowerCase();
      const g = String(r.generic_name || '').toLowerCase();
      const inStock = typeof r.current_stock === 'number' && r.current_stock > 0;
      let base = 3;
      if (n.startsWith(ql)) base = 0;
      else if (g.startsWith(ql)) base = 1;
      else if (n.includes(ql) || g.includes(ql)) base = 2;
      // Stock items float to the top within their relevance tier.
      return base * 2 + (inStock ? 0 : 1);
    };
    return [...rows].sort((a, b) =>
      rank(a) - rank(b) || String(a.brand_name || '').localeCompare(String(b.brand_name || ''))
    );
  };

  const dedupeKey = (r: any) => `${r.source}|${(r.brand_name || '').toLowerCase()}|${r.strength || ''}|${r.ref_id || ''}`;

  // Fast, direct ilike lookup against clinic inventory + brand/drug masters.
  // This must never be blocked by (or wait for) the slower semantic/RPC search.
  const directSearch = useCallback(
    async (q: string, seq: number) => {
      try {
        const tasks: PromiseLike<any>[] = [];

        if (clinicId) {
          tasks.push(
            supabase
              .from('inventory_items' as any)
              .select('id, item_name, generic_name, strength, dosage_form, manufacturer, current_stock, mrp')
              .eq('clinic_id', clinicId)
              .eq('is_active', true)
              .or(`item_name.ilike.%${q}%,generic_name.ilike.%${q}%`)
              .limit(20)
              .then(({ data, error }) =>
                error ? [] : ((data as any[]) || []).map((r) => ({
                  source: 'inventory', ref_id: r.id, brand_name: r.item_name,
                  generic_name: r.generic_name, strength: r.strength, dosage_form: r.dosage_form,
                  manufacturer: r.manufacturer, current_stock: r.current_stock, mrp: r.mrp,
                }))
              ),
            supabase
              .from('medications' as any)
              .select('id, name, generic_name, default_dosage, default_frequency, default_timing, default_duration, instructions')
              .eq('clinic_id', clinicId)
              .eq('is_active', true)
              .is('deleted_at', null)
              .or(`name.ilike.%${q}%,generic_name.ilike.%${q}%`)
              .limit(20)
              .then(({ data, error }) =>
                error ? [] : ((data as any[]) || []).map((r) => ({
                  source: 'master', ref_id: r.id, brand_name: r.name,
                  generic_name: r.generic_name,
                  default_dosage: r.default_dosage, default_frequency: r.default_frequency,
                  default_timing: r.default_timing, default_duration: r.default_duration,
                  default_instructions: r.instructions,
                }))
              ),
          );
        }

        tasks.push(
          supabase
            .from('drug_brands' as any)
            .select('id, brand_name, strength, manufacturer, mrp, drug_master_id, drug_master:drug_master_id(generic_name)')
            .eq('is_active', true)
            .or(clinicId ? `clinic_id.eq.${clinicId},clinic_id.is.null` : 'clinic_id.is.null')
            .ilike('brand_name', `%${q}%`)
            .limit(20)
            .then(({ data, error }) =>
              error ? [] : ((data as any[]) || []).map((r) => ({
                source: 'brand', ref_id: r.id, brand_name: r.brand_name,
                generic_name: r.drug_master?.generic_name ?? null,
                strength: r.strength, manufacturer: r.manufacturer, mrp: r.mrp,
              }))
            )
        );

        tasks.push(
          supabase
            .from('drug_master' as any)
            .select('id, drug_name, generic_name, strength, drug_form, manufacturer')
            .eq('is_active', true)
            .or(`drug_name.ilike.%${q}%,generic_name.ilike.%${q}%`)
            .limit(20)
            .then(({ data, error }) =>
              error ? [] : ((data as any[]) || []).map((r) => ({
                source: 'generic', ref_id: r.id, brand_name: r.drug_name,
                generic_name: r.generic_name, strength: r.strength,
                dosage_form: r.drug_form, manufacturer: r.manufacturer,
              }))
            )
        );

        const settled = await Promise.all(tasks);
        if (seq !== reqSeq.current) return;
        const ql = q.toLowerCase();
        const settledRows = settled.flat();
        const existingMasterNames = new Set(
          settledRows
            .filter((r: any) => r?.source === 'master' && r?.brand_name)
            .map((r: any) => String(r.brand_name).trim().toLowerCase()),
        );
        const savedDefaultMatches: MedicationSuggestion[] = [];
        clinicDefaults.current.forEach((d) => {
          const medName = String(d.medicine_name || d.medicine_key || '').trim();
          if (medName && medName.toLowerCase().includes(ql) && !existingMasterNames.has(medName.toLowerCase())) {
            savedDefaultMatches.push({
              source: 'master',
              ref_id: d.id ?? null,
              brand_name: medName,
              default_dosage: d.default_dosage,
              default_frequency: d.default_frequency,
              default_timing: d.default_timing,
              default_duration: d.default_duration,
              default_instructions: d.default_instructions ?? d.description ?? null,
              default_application_method: d.default_application_method ?? null,
              default_precautions: d.default_precautions ?? null,
            });
          }
        });
        const rows = [...settledRows, ...savedDefaultMatches];
        const map = mergedResults.current;
        map.clear();
        rows.forEach((r) => map.set(dedupeKey(r), r));
        setResults(sortResults(q, Array.from(map.values())).map(withDefaults));
      } catch (e) {
        console.warn('direct medication search failed', e);
      } finally {
        if (seq === reqSeq.current) setLoading(false);
      }
    },
    [clinicId]
  );

  // Slower, optional smart/semantic search. Runs alongside the direct search
  // and only ever adds extra matches — it never replaces or hides direct
  // results and never blocks the UI.
  const smartSearch = useCallback(
    async (q: string, seq: number) => {
      try {
        let queryEmbedding: string | null = null;
        if (q.length >= 3) {
          if (embeddingCache.current.has(q.toLowerCase())) {
            queryEmbedding = embeddingCache.current.get(q.toLowerCase()) ?? null;
          } else {
            embeddingCache.current.set(q.toLowerCase(), null);
            try {
              const { data: embData } = await supabase.functions.invoke('generate-embeddings', { body: { query_text: q } });
              const vec = (embData as any)?.embedding;
              queryEmbedding = Array.isArray(vec) ? `[${vec.join(',')}]` : null;
              embeddingCache.current.set(q.toLowerCase(), queryEmbedding);
            } catch {
              queryEmbedding = null;
            }
          }
        }

        const { data, error } = await supabase.rpc('search_prescribable_medications' as any, {
          p_query: q,
          p_clinic_id: clinicId ?? null,
          p_limit: 15,
          p_query_embedding: queryEmbedding,
        });
        if (error || seq !== reqSeq.current) return;
        const map = mergedResults.current;
        ((data as any[]) || []).forEach((r) => {
          const key = dedupeKey(r);
          if (!map.has(key)) map.set(key, r);
        });
        setResults(sortResults(q, Array.from(map.values())).map(withDefaults));
      } catch (e) {
        // Semantic search is best-effort only; swallow errors silently.
      }
    },
    [clinicId]
  );

  const search = useCallback(
    (query: string) => {
      if (timer.current) clearTimeout(timer.current);
      const q = query.trim();
      if (q.length < 1) {
        setResults([]);
        setLoading(false);
        mergedResults.current.clear();
        return;
      }
      setLoading(true);
      const seq = ++reqSeq.current;
      timer.current = setTimeout(() => {
        void directSearch(q, seq);
        void smartSearch(q, seq);
      }, 200);
    },
    [directSearch, smartSearch]
  );


  const isFavorite = useCallback(
    (brandName: string, strength?: string | null) =>
      favorites.find(
        (f) =>
          f.brand_name.toLowerCase() === (brandName || '').toLowerCase() &&
          (f.strength || '') === (strength || '')
      ),
    [favorites]
  );

  const toggleFavorite = useCallback(
    async (med: MedicationSuggestion & { strength?: string | null }) => {
      if (!doctorId) return;
      const existing = isFavorite(med.brand_name, med.strength);
      if (existing?.favoriteId) {
        const { error } = await supabase
          .from('doctor_favorite_medications' as any)
          .update({ is_favorite: false } as any)
          .eq('id', existing.favoriteId);
        if (error) { console.warn('favorite remove failed', error); toast.error('Could not remove favourite'); }
        else toast.success(`${med.brand_name} removed from favourites`);
      } else if (saved.find((f) => f.brand_name.toLowerCase() === (med.brand_name || '').toLowerCase() && (f.strength || '') === (med.strength || ''))?.favoriteId) {
        const row = saved.find((f) => f.brand_name.toLowerCase() === (med.brand_name || '').toLowerCase() && (f.strength || '') === (med.strength || ''))!;
        const { error } = await supabase.from('doctor_favorite_medications' as any).update({ is_favorite: true } as any).eq('id', row.favoriteId!);
        if (error) toast.error('Could not save favourite'); else toast.success(`${med.brand_name} added to favourites`);
      } else {
        const { error } = await supabase.from('doctor_favorite_medications' as any).insert({
          doctor_id: doctorId,
          clinic_id: clinicId ?? null,
          brand_name: med.brand_name,
          generic_name: med.generic_name ?? null,
          strength: med.strength ?? null,
          dosage_form: med.dosage_form ?? null,
          inventory_item_id: med.source === 'inventory' ? med.ref_id : null,
          drug_brand_id: med.source === 'brand' ? med.ref_id : null,
          default_dosage: med.default_dosage ?? null,
          default_frequency: med.default_frequency ?? null,
          default_frequency_label: med.default_frequency_label ?? null,
          default_timing: med.default_timing ?? null,
          default_duration: med.default_duration ?? null,
          default_instructions: med.default_instructions ?? null,
          shortcut_code: med.shortcut_code ?? null,
        } as any);
        if (error) { console.warn('favorite add failed', error); toast.error('Could not save favourite'); }
        else toast.success(`${med.brand_name} added to favourites`);
      }
      await loadFavorites();
    },
    [doctorId, clinicId, isFavorite, loadFavorites, saved]
  );

  const resolveShortcut = useCallback(
    (code: string): MedicationSuggestion | undefined => {
      const q = code.trim().toLowerCase();
      if (!q) return undefined;
      const favMatch = favorites.find((f) => (f.shortcut_code || '').toLowerCase() === q);
      if (favMatch) return favMatch;
      return results.find((r) => (r.shortcut_code || '').toLowerCase() === q);
    },
    [favorites, results]
  );

  const bumpUsage = useCallback(
    async (favoriteId?: string) => {
      if (!favoriteId) return;
      const current = favorites.find((f) => f.favoriteId === favoriteId);
      await supabase
        .from('doctor_favorite_medications' as any)
        .update({ usage_count: ((current as any)?.usage_count ?? 0) + 1 } as any)
        .eq('id', favoriteId);
    },
    [favorites]
  );

  /** Clinic-saved defaults (instructions, category) for a medicine already on the prescription. */
  const defaultFor = useCallback((name?: string | null, generic?: string | null) => {
    const m = clinicDefaults.current;
    return m.get(String(name || '').trim().toLowerCase()) || m.get(String(generic || '').trim().toLowerCase()) || null;
  }, []);

  const favoritesWithDefaults = useMemo(
    () => favorites.map(withDefaults),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [favorites, defaultsVersion, withDefaults],
  );
  const savedWithDefaults = useMemo(
    () => saved.map(withDefaults),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [saved, defaultsVersion, withDefaults],
  );

  return useMemo(
    () => ({ favorites: favoritesWithDefaults, saved: savedWithDefaults, results, loading, search, toggleFavorite, isFavorite, bumpUsage, resolveShortcut, reloadFavorites: loadFavorites, defaultFor, reloadClinicDefaults: loadClinicDefaults }),
    [favoritesWithDefaults, savedWithDefaults, results, loading, search, toggleFavorite, isFavorite, bumpUsage, resolveShortcut, loadFavorites, defaultFor, loadClinicDefaults]
  );
}
