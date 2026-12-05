import React, { useState, useMemo, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Popover, PopoverContent, PopoverTrigger,
} from '@/components/ui/popover';
import { Zap, Pencil, X, Plus, Search, Package, ChevronLeft, ChevronRight, Filter } from 'lucide-react';
import { toast } from 'sonner';
import { useClinic } from '@/hooks/useClinic';
import { loadClinicDoctors } from '@/lib/clinicDoctors';

type Staff = { user_id: string; name: string };
type Procedure = { id: string; procedure_name: string; procedure_category: string };
type InvItem = { id: string; item_name: string; unit_of_measure: string };
type Mapping = {
  id?: string;
  procedure_id: string;
  inventory_item_id: string;
  default_quantity: number;
  is_required?: boolean;
  is_new?: boolean;
  is_dirty?: boolean;
};

const PAGE_SIZE = 25;

export default function AutoConsumptionTab() {
  const qc = useQueryClient();
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pendingEnable, setPendingEnable] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [drafts, setDrafts] = useState<Record<string, Mapping[]>>({}); // procedureId -> mappings
  const [dirty, setDirty] = useState<Set<string>>(new Set());

  // Clinic settings
  const { data: clinicRow } = useQuery({
    queryKey: ['auto-consume-clinic', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinics')
        .select('id, auto_consumption_enabled, auto_consumption_default_issued_by, auto_consumption_default_issued_to')
        .eq('id', clinicId!)
        .maybeSingle();
      if (error) throw error;
      return data as any;
    },
  });

  const enabled = !!clinicRow?.auto_consumption_enabled;

  // Staff list
  const { data: staff = [] } = useQuery<Staff[]>({
    queryKey: ['auto-consume-staff', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const doctors = await loadClinicDoctors(clinicId);
      return (doctors || []).map((d: any) => ({
        user_id: d.user_id,
        name: d.full_name || 'Staff',
      }));
    },
  });

  const staffName = (id?: string | null) =>
    id ? staff.find((s) => s.user_id === id)?.name ?? '—' : '—';

  // Procedures
  const { data: procedures = [] } = useQuery<Procedure[]>({
    queryKey: ['auto-consume-procedures', clinicId],
    enabled: !!clinicId && enabled,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('clinic_procedures')
        .select('id, procedure_name, procedure_category')
        .eq('clinic_id', clinicId!)
        .eq('is_active', true)
        .order('procedure_name');
      if (error) throw error;
      return (data || []) as Procedure[];
    },
  });

  // Unique categories
  const categories = useMemo(() => {
    const cats = new Set(procedures.map((p) => p.procedure_category).filter(Boolean));
    return Array.from(cats).sort();
  }, [procedures]);

  // Inventory items
  const { data: items = [] } = useQuery<InvItem[]>({
    queryKey: ['auto-consume-items', clinicId],
    enabled: !!clinicId && enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('inventory_items')
        .select('id, item_name, unit_of_measure')
        .eq('clinic_id', clinicId!)
        .eq('is_active', true)
        .order('item_name')
        .limit(1000);
      if (error) throw error;
      return (data || []) as InvItem[];
    },
  });
  const itemsMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  // Mappings
  const { data: mappings = [] } = useQuery<Mapping[]>({
    queryKey: ['auto-consume-mappings', clinicId],
    enabled: !!clinicId && enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('procedure_consumables_map')
        .select('id, procedure_id, inventory_item_id, default_quantity, is_required, clinic_procedures!inner(clinic_id)')
        .eq('clinic_procedures.clinic_id', clinicId!);
      if (error) {
        // Fallback if foreign key alias not matched
        const { data: fallbackData, error: fallbackError } = await supabase
          .from('procedure_consumables_map')
          .select('id, procedure_id, inventory_item_id, default_quantity, is_required');
        if (fallbackError) throw fallbackError;
        return (fallbackData || []) as Mapping[];
      }
      return (data || []) as Mapping[];
    },
  });

  // Initialize drafts when mappings load, preserving unsaved edits for dirty procedures
  React.useEffect(() => {
    const grouped: Record<string, Mapping[]> = {};
    mappings.forEach((m) => {
      if (!grouped[m.procedure_id]) grouped[m.procedure_id] = [];
      grouped[m.procedure_id].push({ ...m });
    });

    setDrafts((prevDrafts) => {
      const next: Record<string, Mapping[]> = { ...grouped };
      // Keep any dirty procedure drafts intact
      dirty.forEach((dirtyPid) => {
        if (prevDrafts[dirtyPid]) {
          next[dirtyPid] = prevDrafts[dirtyPid];
        }
      });
      return next;
    });
  }, [mappings]);

  // Toggle auto-consume
  const toggleAuto = useMutation({
    mutationFn: async (val: boolean) => {
      const { error } = await supabase
        .from('clinics')
        .update({ auto_consumption_enabled: val })
        .eq('id', clinicId!);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['auto-consume-clinic'] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const handleToggle = (val: boolean) => {
    if (val) {
      setPendingEnable(true);
      setSettingsOpen(true);
    } else {
      toggleAuto.mutate(false);
      toast.success('Auto Consumption disabled');
    }
  };

  // Save defaults
  const saveDefaults = useMutation({
    mutationFn: async (vals: { issued_by: string; issued_to: string }) => {
      const update: any = {
        auto_consumption_default_issued_by: vals.issued_by,
        auto_consumption_default_issued_to: vals.issued_to,
      };
      if (pendingEnable) update.auto_consumption_enabled = true;
      const { error } = await supabase.from('clinics').update(update).eq('id', clinicId!);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['auto-consume-clinic'] });
      setSettingsOpen(false);
      setPendingEnable(false);
      toast.success('Auto Consumption settings saved');
    },
    onError: (e: any) => toast.error(e.message),
  });

  // Save mapping for a procedure
  const saveProcedure = useMutation({
    mutationFn: async (procedureId: string) => {
      const current = drafts[procedureId] || [];
      const payload = current.map((c) => ({
        inventory_item_id: c.inventory_item_id,
        default_quantity: c.default_quantity || 1,
        is_required: c.is_required !== false,
      }));

      // Try secure RPC first for atomic save across all roles
      const { error: rpcError } = await supabase.rpc('save_procedure_consumables_map', {
        p_procedure_id: procedureId,
        p_items: payload,
      });

      if (!rpcError) return;

      // Fallback: direct table operations if RPC is unavailable
      const original = mappings.filter((m) => m.procedure_id === procedureId);
      const currentIds = new Set(current.filter((c) => c.id).map((c) => c.id));
      const toDelete = original.filter((o) => !currentIds.has(o.id));
      if (toDelete.length) {
        const { error } = await supabase
          .from('procedure_consumables_map')
          .delete()
          .in('id', toDelete.map((d) => d.id!));
        if (error) throw error;
      }
      const toInsert = current
        .filter((c) => !c.id)
        .map((c) => ({
          procedure_id: procedureId,
          inventory_item_id: c.inventory_item_id,
          default_quantity: c.default_quantity || 1,
          is_required: c.is_required !== false,
        }));
      if (toInsert.length) {
        const { error } = await supabase
          .from('procedure_consumables_map')
          .insert(toInsert);
        if (error) throw error;
      }
      const toUpdate = current.filter((c) => c.id && c.is_dirty);
      for (const u of toUpdate) {
        const { error } = await supabase
          .from('procedure_consumables_map')
          .update({
            default_quantity: u.default_quantity || 1,
            is_required: u.is_required !== false,
          })
          .eq('id', u.id!);
        if (error) throw error;
      }
    },
    onSuccess: (_data, procedureId) => {
      qc.invalidateQueries({ queryKey: ['auto-consume-mappings'] });
      setDirty((d) => {
        const next = new Set(d);
        next.delete(procedureId);
        return next;
      });
      toast.success('Saved');
    },
    onError: (e: any) => toast.error(e.message),
  });

  // Filtered procedure list with instant search and category filter
  const filteredProcedures = useMemo(() => {
    const term = search.trim().toLowerCase();
    return procedures.filter((p) => {
      const matchesSearch =
        !term ||
        p.procedure_name.toLowerCase().includes(term) ||
        (p.procedure_category && p.procedure_category.toLowerCase().includes(term));
      const matchesCat =
        selectedCategory === 'all' || p.procedure_category === selectedCategory;
      return matchesSearch && matchesCat;
    });
  }, [procedures, search, selectedCategory]);

  // Paginated procedures to prevent rendering hundreds of rows simultaneously
  const totalPages = Math.max(1, Math.ceil(filteredProcedures.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedProcedures = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredProcedures.slice(start, start + PAGE_SIZE);
  }, [filteredProcedures, safePage]);

  const handleSearchChange = (val: string) => {
    setSearch(val);
    setPage(1);
  };

  const handleCategoryChange = (val: string) => {
    setSelectedCategory(val);
    setPage(1);
  };

  const addItem = useCallback((pid: string, itemId: string) => {
    setDrafts((d) => {
      const list = d[pid] ? [...d[pid]] : [];
      if (list.some((m) => m.inventory_item_id === itemId)) return d;
      list.push({ procedure_id: pid, inventory_item_id: itemId, default_quantity: 1, is_required: true, is_new: true });
      return { ...d, [pid]: list };
    });
    setDirty((s) => new Set(s).add(pid));
  }, []);

  const toggleRequired = useCallback((pid: string, itemId: string) => {
    setDrafts((d) => ({
      ...d,
      [pid]: (d[pid] || []).map((m) =>
        m.inventory_item_id === itemId ? { ...m, is_required: m.is_required === false, is_dirty: true } : m,
      ),
    }));
    setDirty((s) => new Set(s).add(pid));
  }, []);

  const removeItem = useCallback((pid: string, itemId: string) => {
    setDrafts((d) => ({
      ...d,
      [pid]: (d[pid] || []).filter((m) => m.inventory_item_id !== itemId),
    }));
    setDirty((s) => new Set(s).add(pid));
  }, []);

  const updateQty = useCallback((pid: string, itemId: string, qty: number) => {
    setDrafts((d) => ({
      ...d,
      [pid]: (d[pid] || []).map((m) =>
        m.inventory_item_id === itemId ? { ...m, default_quantity: qty, is_dirty: true } : m,
      ),
    }));
    setDirty((s) => new Set(s).add(pid));
  }, []);

  const handleSave = useCallback((pid: string) => {
    saveProcedure.mutate(pid);
  }, [saveProcedure]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Zap className="h-5 w-5 text-primary" /> Auto Consumption
              </CardTitle>
              <CardDescription>
                Automatically deduct consumables from stock when a service is performed.
              </CardDescription>
            </div>
            <div className="flex items-center gap-3">
              {enabled && (
                <Button variant="outline" size="sm" onClick={() => setSettingsOpen(true)}>
                  <Pencil className="h-4 w-4 mr-1" /> Edit
                </Button>
              )}
              <Switch
                checked={enabled}
                onCheckedChange={handleToggle}
                disabled={toggleAuto.isPending}
              />
            </div>
          </div>
        </CardHeader>
        {enabled && (
          <CardContent className="flex flex-wrap gap-2 pt-0">
            <Badge variant="secondary">
              Issued By: {staffName(clinicRow?.auto_consumption_default_issued_by)}
            </Badge>
            <Badge variant="secondary">
              Issued To: {staffName(clinicRow?.auto_consumption_default_issued_to)}
            </Badge>
          </CardContent>
        )}
      </Card>

      {!enabled ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <Zap className="h-10 w-10 mx-auto mb-3 opacity-50" />
            Enable Auto Consumption to map products to services.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <CardTitle className="text-base">Service Mappings</CardTitle>
              <div className="flex flex-wrap items-center gap-2 max-w-lg w-full sm:w-auto">
                {categories.length > 0 && (
                  <Select value={selectedCategory} onValueChange={handleCategoryChange}>
                    <SelectTrigger className="h-9 w-40 text-xs">
                      <Filter className="h-3.5 w-3.5 mr-1.5 opacity-60" />
                      <SelectValue placeholder="All Categories" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Categories</SelectItem>
                      {categories.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search services..."
                    value={search}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    className="pl-9 h-9 text-xs"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => handleSearchChange('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {filteredProcedures.length === 0 ? (
              <div className="text-center text-sm text-muted-foreground py-8">
                No services found.
              </div>
            ) : (
              paginatedProcedures.map((p) => {
                const rows = drafts[p.id] || [];
                const isDirty = dirty.has(p.id);
                return (
                  <ProcedureRow
                    key={p.id}
                    procedure={p}
                    mappings={rows}
                    items={items}
                    itemsMap={itemsMap}
                    isDirty={isDirty}
                    isSaving={saveProcedure.isPending && saveProcedure.variables === p.id}
                    onAddItem={addItem}
                    onRemoveItem={removeItem}
                    onUpdateQty={updateQty}
                    onToggleRequired={toggleRequired}
                    onSave={handleSave}
                  />
                );
              })
            )}

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t pt-4 text-xs text-muted-foreground">
                <div>
                  Showing {(safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, filteredProcedures.length)} of{' '}
                  {filteredProcedures.length} services
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-8 text-xs"
                  >
                    <ChevronLeft className="h-3.5 w-3.5 mr-1" /> Previous
                  </Button>
                  <span className="px-2">
                    Page {safePage} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="h-8 text-xs"
                  >
                    Next <ChevronRight className="h-3.5 w-3.5 ml-1" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <SettingsDialog
        open={settingsOpen}
        onOpenChange={(o) => {
          setSettingsOpen(o);
          if (!o) setPendingEnable(false);
        }}
        staff={staff}
        initial={{
          issued_by: clinicRow?.auto_consumption_default_issued_by || '',
          issued_to: clinicRow?.auto_consumption_default_issued_to || '',
        }}
        onSave={(vals) => saveDefaults.mutate(vals)}
        saving={saveDefaults.isPending}
      />
    </div>
  );
}

interface ProcedureRowProps {
  procedure: Procedure;
  mappings: Mapping[];
  items: InvItem[];
  itemsMap: Map<string, InvItem>;
  isDirty: boolean;
  isSaving: boolean;
  onAddItem: (pid: string, itemId: string) => void;
  onRemoveItem: (pid: string, itemId: string) => void;
  onUpdateQty: (pid: string, itemId: string, qty: number) => void;
  onToggleRequired: (pid: string, itemId: string) => void;
  onSave: (pid: string) => void;
}

const ProcedureRow = React.memo(function ProcedureRow({
  procedure,
  mappings,
  items,
  itemsMap,
  isDirty,
  isSaving,
  onAddItem,
  onRemoveItem,
  onUpdateQty,
  onToggleRequired,
  onSave,
}: ProcedureRowProps) {
  const existingItemIds = useMemo(
    () => new Set(mappings.map((m) => m.inventory_item_id)),
    [mappings]
  );

  return (
    <div className="rounded-lg border p-3 flex flex-col md:flex-row md:items-start gap-3 bg-card">
      <div className="md:w-56 shrink-0">
        <div className="font-medium text-sm">{procedure.procedure_name}</div>
        <div className="text-xs text-muted-foreground">{procedure.procedure_category || 'General'}</div>
      </div>

      <div className="flex-1 flex flex-wrap gap-2 items-center">
        {mappings.map((r) => {
          const it = itemsMap.get(r.inventory_item_id);
          return (
            <div
              key={r.inventory_item_id}
              className="flex items-center gap-2 rounded-md border bg-muted/40 px-2 py-1"
            >
              <Package className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span className="text-xs font-medium max-w-[140px] truncate" title={it?.item_name}>
                {it?.item_name || '—'}
              </span>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                value={r.default_quantity}
                onChange={(e) =>
                  onUpdateQty(procedure.id, r.inventory_item_id, parseFloat(e.target.value) || 0)
                }
                className="h-7 w-16 text-xs px-1.5"
              />
              <span className="text-[11px] text-muted-foreground">
                {it?.unit_of_measure || ''}
              </span>
              <Badge
                variant={r.is_required !== false ? 'default' : 'outline'}
                className="h-6 text-[11px] px-1.5 cursor-pointer select-none hover:opacity-80 shrink-0"
                onClick={() => onToggleRequired(procedure.id, r.inventory_item_id)}
                title="Click to toggle Mandatory / Optional"
              >
                {r.is_required !== false ? 'Mandatory' : 'Optional'}
              </Badge>
              <button
                type="button"
                onClick={() => onRemoveItem(procedure.id, r.inventory_item_id)}
                className="text-muted-foreground hover:text-destructive p-0.5 rounded transition-colors"
                aria-label="Remove"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}

        <AddProductPopover
          items={items}
          existingItemIds={existingItemIds}
          onAdd={(itemId) => onAddItem(procedure.id, itemId)}
        />
      </div>

      <Button
        size="sm"
        disabled={!isDirty || isSaving}
        onClick={() => onSave(procedure.id)}
        className="shrink-0"
      >
        {isSaving ? 'Saving...' : 'Save'}
      </Button>
    </div>
  );
});

function AddProductPopover({
  items,
  existingItemIds,
  onAdd,
}: {
  items: InvItem[];
  existingItemIds: Set<string>;
  onAdd: (itemId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [itemSearch, setItemSearch] = useState('');

  // Only filter and compute available items when the popover is actually open
  const availableItems = useMemo(() => {
    if (!open) return [];
    const term = itemSearch.trim().toLowerCase();
    return items
      .filter((i) => !existingItemIds.has(i.id) && (!term || i.item_name.toLowerCase().includes(term)))
      .slice(0, 50);
  }, [open, items, existingItemIds, itemSearch]);

  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) setItemSearch('');
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 text-xs gap-1 border-dashed text-muted-foreground hover:text-foreground"
        >
          <Plus className="h-3.5 w-3.5" /> Add product
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-2" align="start">
        <div className="relative mb-2">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search consumable..."
            value={itemSearch}
            onChange={(e) => setItemSearch(e.target.value)}
            className="h-8 pl-8 text-xs"
            autoFocus
          />
        </div>
        <div className="max-h-56 overflow-y-auto space-y-1">
          {availableItems.length === 0 ? (
            <div className="text-center py-4 text-xs text-muted-foreground">
              {items.length === existingItemIds.size ? 'All products mapped' : 'No matching product'}
            </div>
          ) : (
            availableItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className="w-full flex items-center justify-between px-2 py-1.5 text-xs rounded hover:bg-muted text-left transition-colors"
                onClick={() => {
                  onAdd(item.id);
                  setOpen(false);
                  setItemSearch('');
                }}
              >
                <span className="font-medium truncate mr-2">{item.item_name}</span>
                {item.unit_of_measure && (
                  <span className="text-[10px] text-muted-foreground shrink-0">
                    {item.unit_of_measure}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function SettingsDialog({
  open, onOpenChange, staff, initial, onSave, saving,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  staff: Staff[];
  initial: { issued_by: string; issued_to: string };
  onSave: (v: { issued_by: string; issued_to: string }) => void;
  saving: boolean;
}) {
  const [issuedBy, setIssuedBy] = useState(initial.issued_by);
  const [issuedTo, setIssuedTo] = useState(initial.issued_to);

  React.useEffect(() => {
    if (open) {
      setIssuedBy(initial.issued_by);
      setIssuedTo(initial.issued_to);
    }
  }, [open, initial.issued_by, initial.issued_to]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Auto Consumption Settings</DialogTitle>
          <DialogDescription>
            Choose the default staff for stock issue and consumption entries.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Default Issued By *</Label>
            <Select value={issuedBy} onValueChange={setIssuedBy}>
              <SelectTrigger><SelectValue placeholder="Select staff" /></SelectTrigger>
              <SelectContent>
                {staff.map((s) => (
                  <SelectItem key={s.user_id} value={s.user_id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Default Issued To *</Label>
            <Select value={issuedTo} onValueChange={setIssuedTo}>
              <SelectTrigger><SelectValue placeholder="Select staff" /></SelectTrigger>
              <SelectContent>
                {staff.map((s) => (
                  <SelectItem key={s.user_id} value={s.user_id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            onClick={() => {
              if (!issuedBy || !issuedTo) {
                toast.error('Select both Issued By and Issued To');
                return;
              }
              onSave({ issued_by: issuedBy, issued_to: issuedTo });
            }}
            disabled={saving}
          >
            Add
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
