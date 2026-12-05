import { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Sparkles, CheckCircle2, AlertTriangle, PlusCircle, RefreshCw } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export type CategoryTableName = 'product_categories' | 'treatment_categories';

export interface CategoryColumns {
  category: string;
  subcategory?: string;
}

export interface ResolvedMapping {
  category_id: string | null;
  subcategory_id: string | null;
}

interface MappingMatch {
  input: { category: string; subcategory?: string | null };
  match: {
    category_id: string | null;
    subcategory_id: string | null;
    category_name: string | null;
    subcategory_name: string | null;
    source: 'clinic' | 'global' | 'create';
    confidence: number;
  };
}

interface CategoryRow {
  id: string;
  category_name: string;
  parent_id: string | null;
  level: number;
  clinic_id: string | null;
}

interface Props {
  rows: Record<string, any>[];
  clinicId: string;
  /** Optional branch scope — passed through for any future branch-scoped category creation. */
  branchId?: string | null;
  tableName: CategoryTableName;
  columns: CategoryColumns;
  onConfirm: (resolvedRows: Record<string, any>[]) => void;
  onSkip: () => void;
  onCancel: () => void;
}

export function SmartCategoryMappingStep({
  rows, clinicId, branchId = null, tableName, columns, onConfirm, onSkip, onCancel,
}: Props) {
  const [loading, setLoading] = useState(true);
  const [matches, setMatches] = useState<MappingMatch[]>([]);
  const [overrides, setOverrides] = useState<Map<string, ResolvedMapping & { create?: boolean }>>(new Map());
  const [allCategories, setAllCategories] = useState<CategoryRow[]>([]);
  const [confirming, setConfirming] = useState(false);
  // branchId is forwarded for future branch-scoped category creation; reference it so TS doesn't complain.
  void branchId;

  // Extract unique pairs (category + subcategory)
  const uniquePairs = useMemo(() => {
    const seen = new Map<string, { category: string; subcategory?: string | null }>();
    for (const row of rows) {
      const cat = (row[columns.category] || '').toString().trim();
      const sub = columns.subcategory ? (row[columns.subcategory] || '').toString().trim() : '';
      if (!cat) continue;
      const key = `${cat.toLowerCase()}||${sub.toLowerCase()}`;
      if (!seen.has(key)) seen.set(key, { category: cat, subcategory: sub || null });
    }
    return Array.from(seen.values());
  }, [rows, columns]);

  const pairKey = (cat: string, sub: string | null | undefined) =>
    `${cat.toLowerCase()}||${(sub || '').toLowerCase()}`;

  const runMapping = async () => {
    if (uniquePairs.length === 0) {
      onSkip();
      return;
    }
    setLoading(true);
    try {
      // Fetch all categories for dropdown
      const { data: cats } = await supabase
        .from(tableName as any)
        .select('id, category_name, parent_id, level, clinic_id')
        .or(`clinic_id.eq.${clinicId},clinic_id.is.null`)
        .eq('is_active', true);
      setAllCategories((cats || []) as unknown as CategoryRow[]);

      const { data, error } = await supabase.functions.invoke('ai-map-categories', {
        body: { clinic_id: clinicId, table: tableName, pairs: uniquePairs },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      const results: MappingMatch[] = data?.results || [];
      setMatches(results);

      // Initialize overrides — auto-accept high-confidence matches
      const init = new Map<string, ResolvedMapping & { create?: boolean }>();
      results.forEach((r) => {
        const k = pairKey(r.input.category, r.input.subcategory);
        init.set(k, {
          category_id: r.match.category_id,
          subcategory_id: r.match.subcategory_id,
          create: r.match.source === 'create',
        });
      });
      setOverrides(init);
    } catch (err: any) {
      console.error('AI mapping failed:', err);
      toast.error(err.message || 'AI mapping failed. You can skip and use auto-create.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runMapping();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const topLevelCats = useMemo(() => allCategories.filter(c => c.level === 0 || !c.parent_id), [allCategories]);
  const subCatsForParent = (parentId: string | null) =>
    parentId ? allCategories.filter(c => c.parent_id === parentId) : [];

  const updateOverride = (key: string, patch: Partial<ResolvedMapping & { create?: boolean }>) => {
    setOverrides(prev => {
      const next = new Map(prev);
      const cur = next.get(key) || { category_id: null, subcategory_id: null };
      next.set(key, { ...cur, ...patch });
      return next;
    });
  };

  const stats = useMemo(() => {
    let auto = 0, review = 0, create = 0;
    matches.forEach(m => {
      const k = pairKey(m.input.category, m.input.subcategory);
      const o = overrides.get(k);
      if (o?.create) create++;
      else if (m.match.confidence >= 0.85) auto++;
      else review++;
    });
    return { auto, review, create, total: matches.length };
  }, [matches, overrides]);

  const handleConfirm = async () => {
    setConfirming(true);
    try {
      // For pairs marked "create", insert into categories table now
      const createMap = new Map<string, ResolvedMapping>(); // pairKey -> resolved
      for (const m of matches) {
        const key = pairKey(m.input.category, m.input.subcategory);
        const o = overrides.get(key);
        if (!o?.create) {
          createMap.set(key, { category_id: o?.category_id || null, subcategory_id: o?.subcategory_id || null });
          continue;
        }

        // Find or create parent
        let parentId = o.category_id;
        if (!parentId) {
          const code = m.input.category.toLowerCase().replace(/\s+/g, '_').toUpperCase().slice(0, 20);
          const { data: parent, error: pErr } = await supabase
            .from(tableName as any)
            .insert({
              clinic_id: clinicId,
              category_name: m.input.category,
              category_code: code,
              parent_id: null,
              level: 0,
              display_order: allCategories.filter(c => !c.parent_id).length,
            } as any)
            .select('id')
            .single();
          if (pErr) {
            console.error('Failed to create category', pErr);
            createMap.set(key, { category_id: null, subcategory_id: null });
            continue;
          }
          parentId = (parent as any).id;
        }

        let subId = o.subcategory_id;
        if (!subId && m.input.subcategory) {
          const code = m.input.subcategory.toLowerCase().replace(/\s+/g, '_').toUpperCase().slice(0, 20);
          const { data: sub } = await supabase
            .from(tableName as any)
            .insert({
              clinic_id: clinicId,
              category_name: m.input.subcategory,
              category_code: code,
              parent_id: parentId,
              level: 1,
              display_order: 0,
            } as any)
            .select('id')
            .single();
          if (sub) subId = (sub as any).id;
        }

        createMap.set(key, { category_id: parentId, subcategory_id: subId });
      }

      // Build a name lookup including freshly inserted categories
      const nameLookup = new Map<string, string>();
      allCategories.forEach(c => nameLookup.set(c.id, c.category_name));
      // Also include the freshly created ones from input strings
      matches.forEach(m => {
        const k = pairKey(m.input.category, m.input.subcategory);
        const resolved = createMap.get(k);
        if (!resolved) return;
        if (resolved.category_id && !nameLookup.has(resolved.category_id)) {
          nameLookup.set(resolved.category_id, m.input.category);
        }
        if (resolved.subcategory_id && !nameLookup.has(resolved.subcategory_id) && m.input.subcategory) {
          nameLookup.set(resolved.subcategory_id, m.input.subcategory);
        }
      });

      // Apply mapping to every row
      const enriched = rows.map(row => {
        const cat = (row[columns.category] || '').toString().trim();
        const sub = columns.subcategory ? (row[columns.subcategory] || '').toString().trim() : '';
        const k = pairKey(cat, sub || null);
        const resolved = createMap.get(k) || { category_id: null, subcategory_id: null };
        return {
          ...row,
          __category_id: resolved.category_id,
          __subcategory_id: resolved.subcategory_id,
          __category_name: resolved.category_id ? (nameLookup.get(resolved.category_id) || null) : null,
          __subcategory_name: resolved.subcategory_id ? (nameLookup.get(resolved.subcategory_id) || null) : null,
        };
      });

      onConfirm(enriched);
    } catch (err: any) {
      toast.error(err.message || 'Failed to apply mapping');
    } finally {
      setConfirming(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center">
        <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary mb-4" />
        <p className="text-lg font-medium mb-1">AI mapping {uniquePairs.length} unique categories...</p>
        <p className="text-sm text-muted-foreground">Matching against your clinic and global catalogs</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 flex-1 overflow-hidden flex flex-col">
      <Alert>
        <Sparkles className="h-4 w-4" />
        <AlertDescription>
          Found <strong>{stats.total}</strong> unique categories ·{' '}
          <span className="text-scoring-excellent">✓ {stats.auto} auto-matched</span> ·{' '}
          <span className="text-scoring-average">⚠ {stats.review} need review</span> ·{' '}
          <span className="text-primary">+ {stats.create} will be created</span>
        </AlertDescription>
      </Alert>

      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={runMapping} disabled={loading}>
          <RefreshCw className="h-4 w-4 mr-1" /> Re-run AI
        </Button>
        <Button variant="outline" size="sm" onClick={onSkip}>
          Skip mapping (use auto-create)
        </Button>
      </div>

      <ScrollArea className="flex-1 min-h-0 border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Excel Value</TableHead>
              <TableHead>Mapped Category</TableHead>
              {columns.subcategory && <TableHead>Mapped Subcategory</TableHead>}
              <TableHead className="w-24">Source</TableHead>
              <TableHead className="w-24">Confidence</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {matches.map((m, idx) => {
              const key = pairKey(m.input.category, m.input.subcategory);
              const ov = overrides.get(key) || { category_id: null, subcategory_id: null };
              const conf = m.match.confidence;
              const isCreate = ov.create;
              const subCats = subCatsForParent(ov.category_id);

              return (
                <TableRow key={idx}>
                  <TableCell className="text-sm">
                    <div className="font-medium">{m.input.category}</div>
                    {m.input.subcategory && (
                      <div className="text-xs text-muted-foreground">↳ {m.input.subcategory}</div>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1 items-center">
                      <Select
                        value={isCreate ? '__create__' : (ov.category_id || '__none__')}
                        onValueChange={(val) => {
                          if (val === '__create__') {
                            updateOverride(key, { create: true, category_id: null, subcategory_id: null });
                          } else if (val === '__none__') {
                            updateOverride(key, { create: false, category_id: null, subcategory_id: null });
                          } else {
                            updateOverride(key, { create: false, category_id: val, subcategory_id: null });
                          }
                        }}
                      >
                        <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">— None —</SelectItem>
                          <SelectItem value="__create__">+ Create new "{m.input.category}"</SelectItem>
                          {topLevelCats.map(c => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.category_name} {c.clinic_id ? '' : '(global)'}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </TableCell>
                  {columns.subcategory && (
                    <TableCell>
                      {m.input.subcategory ? (
                        <Select
                          value={isCreate && !ov.subcategory_id ? '__create_sub__' : (ov.subcategory_id || '__none__')}
                          onValueChange={(val) => {
                            if (val === '__create_sub__') {
                              updateOverride(key, { create: true, subcategory_id: null });
                            } else if (val === '__none__') {
                              updateOverride(key, { subcategory_id: null });
                            } else {
                              updateOverride(key, { subcategory_id: val });
                            }
                          }}
                          disabled={!ov.category_id && !isCreate}
                        >
                          <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">— None —</SelectItem>
                            <SelectItem value="__create_sub__">+ Create new "{m.input.subcategory}"</SelectItem>
                            {subCats.map(c => (
                              <SelectItem key={c.id} value={c.id}>{c.category_name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  )}
                  <TableCell>
                    {isCreate ? (
                      <Badge variant="outline" className="text-xs"><PlusCircle className="h-3 w-3 mr-1" />Create</Badge>
                    ) : m.match.source === 'clinic' ? (
                      <Badge variant="default" className="text-xs">Clinic</Badge>
                    ) : (
                      <Badge variant="secondary" className="text-xs">Global</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {isCreate ? (
                      <span className="text-xs text-muted-foreground">—</span>
                    ) : conf >= 0.85 ? (
                      <span className="text-xs text-scoring-excellent flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" /> {(conf * 100).toFixed(0)}%
                      </span>
                    ) : (
                      <span className="text-xs text-scoring-average flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> {(conf * 100).toFixed(0)}%
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </ScrollArea>

      <div className="flex justify-end gap-2 pt-2 border-t">
        <Button variant="outline" onClick={onCancel} disabled={confirming}>Cancel</Button>
        <Button onClick={handleConfirm} disabled={confirming}>
          {confirming && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
          Confirm & Continue Import →
        </Button>
      </div>
    </div>
  );
}
