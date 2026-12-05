import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { 
  Globe, 
  Trash2, 
  Check, 
  RotateCcw, 
  Loader2, 
  Sparkles, 
  AlertCircle,
  Info
} from 'lucide-react';
import { toast } from 'sonner';

export interface GlobalMastersImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clinicId: string;
  onSuccess: () => void;
}

interface GlobalProcedureType {
  id: string;
  type_name: string;
  type_code: string;
  analysis_category: string;
  description: string | null;
  icon_name: string | null;
  display_order: number;
  baseline_prompt_id?: string | null;
  followup_prompt_id?: string | null;
}

export function GlobalMastersImportDialog({
  open,
  onOpenChange,
  clinicId,
  onSuccess,
}: GlobalMastersImportDialogProps) {
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [allGlobalTypes, setAllGlobalTypes] = useState<GlobalProcedureType[]>([]);
  const [activeList, setActiveList] = useState<GlobalProcedureType[]>([]);
  const [existingCodes, setExistingCodes] = useState<Set<string>>(new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Load global procedure types and clinic existing types
  const loadData = async () => {
    if (!clinicId) return;
    setLoading(true);
    try {
      const [globalsRes, clinicRes] = await Promise.all([
        supabase
          .from('procedure_types')
          .select('*')
          .is('clinic_id', null)
          .eq('is_active', true)
          .order('display_order', { ascending: true }),
        supabase
          .from('procedure_types')
          .select('type_code, type_name')
          .eq('clinic_id', clinicId),
      ]);

      if (globalsRes.error) throw globalsRes.error;
      if (clinicRes.error) throw clinicRes.error;

      const clinicExisting = new Set<string>();
      (clinicRes.data || []).forEach((item: any) => {
        if (item.type_code) clinicExisting.add(item.type_code.toLowerCase());
        if (item.type_name) clinicExisting.add(item.type_name.toLowerCase());
      });
      setExistingCodes(clinicExisting);

      const globals: GlobalProcedureType[] = globalsRes.data || [];
      setAllGlobalTypes(globals);
      setActiveList(globals);

      // Default select items not already in the clinic
      const initialSelected = new Set<string>();
      globals.forEach((g) => {
        const isExisting =
          clinicExisting.has(g.type_code.toLowerCase()) ||
          clinicExisting.has(g.type_name.toLowerCase());
        if (!isExisting) {
          initialSelected.add(g.id);
        }
      });
      setSelectedIds(initialSelected);
    } catch (err: any) {
      console.error('Error loading global procedure types:', err);
      toast.error('Failed to load global masters: ' + (err.message || String(err)));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      loadData();
    }
  }, [open, clinicId]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectAll = () => {
    const next = new Set<string>();
    activeList.forEach((item) => {
      const isExisting =
        existingCodes.has(item.type_code.toLowerCase()) ||
        existingCodes.has(item.type_name.toLowerCase());
      if (!isExisting) {
        next.add(item.id);
      }
    });
    setSelectedIds(next);
  };

  const deselectAll = () => {
    setSelectedIds(new Set());
  };

  // Remove from current preview/import list for this clinic
  const handleExclude = (id: string, name: string) => {
    setActiveList((prev) => prev.filter((item) => item.id !== id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    toast.info(`Excluded "${name}" from this clinic's import (global master unaffected)`);
  };

  // Restore excluded items
  const handleRestoreAll = () => {
    setActiveList(allGlobalTypes);
    const restoredSelected = new Set<string>();
    allGlobalTypes.forEach((g) => {
      const isExisting =
        existingCodes.has(g.type_code.toLowerCase()) ||
        existingCodes.has(g.type_name.toLowerCase());
      if (!isExisting) {
        restoredSelected.add(g.id);
      }
    });
    setSelectedIds(restoredSelected);
    toast.success('Restored all global items to preview list');
  };

  // Save selected items to clinic
  const handleImport = async () => {
    const toImport = activeList.filter((item) => selectedIds.has(item.id));
    if (toImport.length === 0) {
      toast.error('Please select at least one procedure type to add.');
      return;
    }

    setImporting(true);
    try {
      const rowsToInsert = toImport.map((item) => ({
        clinic_id: clinicId,
        type_name: item.type_name,
        type_code: item.type_code,
        analysis_category: item.analysis_category,
        description: item.description,
        icon_name: item.icon_name,
        display_order: item.display_order,
        baseline_prompt_id: item.baseline_prompt_id || null,
        followup_prompt_id: item.followup_prompt_id || null,
        is_active: true,
      }));

      const { data: existing } = await supabase
        .from('procedure_types')
        .select('type_code')
        .in('type_code', rowsToInsert.map(r => r.type_code));
      const have = new Set((existing || []).map((e: any) => e.type_code));
      const fresh = rowsToInsert.filter(r => !have.has(r.type_code));
      const skipped = rowsToInsert.length - fresh.length;
      if (fresh.length === 0) {
        toast.info('All selected procedure types are already added — nothing new to import.');
        onSuccess();
        onOpenChange(false);
        return;
      }
      const { error } = await supabase.from('procedure_types').insert(fresh);
      if (error) throw error;

      toast.success(`Added ${fresh.length} procedure types${skipped ? ` (${skipped} already existed, skipped)` : ''}`);
      onSuccess();
      onOpenChange(false);
    } catch (err: any) {
      console.error('Error importing global procedure types:', err);
      toast.error('Failed to import: ' + (err.message || String(err)));
    } finally {
      setImporting(false);
    }
  };

  const selectableCount = activeList.filter(
    (item) =>
      !existingCodes.has(item.type_code.toLowerCase()) &&
      !existingCodes.has(item.type_name.toLowerCase())
  ).length;

  const excludedCount = allGlobalTypes.length - activeList.length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Globe className="h-5 w-5 text-primary" />
            Import Global Procedure Types
          </DialogTitle>
          <DialogDescription>
            Preview and customize pre-configured global master types. You can review the values,
            uncheck or delete items you don&apos;t want in this clinic, and add the rest.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 py-2 pr-1">
          {/* Information banner */}
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-xs text-blue-900 dark:text-blue-200">
            <Info className="h-4 w-4 shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
            <div>
              <span className="font-semibold">Clinic Customization Notice:</span> Deleting or excluding an item here only prevents it from being added to your clinic. Global masters remain safely preserved in the master database.
            </div>
          </div>

          {/* Action Bar */}
          <div className="flex items-center justify-between text-xs text-muted-foreground border-b pb-2">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs px-2"
                onClick={selectAll}
                disabled={loading || selectableCount === 0}
              >
                Select All ({selectableCount})
              </Button>
              <span>•</span>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs px-2"
                onClick={deselectAll}
                disabled={loading || selectedIds.size === 0}
              >
                Deselect All
              </Button>
            </div>

            <div className="flex items-center gap-2">
              {excludedCount > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs px-2 gap-1 text-amber-700 dark:text-amber-300 border-amber-300"
                  onClick={handleRestoreAll}
                >
                  <RotateCcw className="h-3 w-3" />
                  Restore {excludedCount} Excluded
                </Button>
              )}
              <Badge variant="secondary" className="font-mono text-[11px]">
                {selectedIds.size} of {selectableCount} selected
              </Badge>
            </div>
          </div>

          {/* Masters List */}
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Loading global procedure types...</p>
            </div>
          ) : activeList.length === 0 ? (
            <div className="text-center py-10 space-y-3">
              <AlertCircle className="h-10 w-10 text-muted-foreground mx-auto" />
              <p className="text-sm font-medium">All items have been excluded from preview</p>
              <Button variant="outline" size="sm" onClick={handleRestoreAll}>
                <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                Restore All Global Items
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {activeList.map((item) => {
                const isExisting =
                  existingCodes.has(item.type_code.toLowerCase()) ||
                  existingCodes.has(item.type_name.toLowerCase());
                const isSelected = selectedIds.has(item.id);

                return (
                  <div
                    key={item.id}
                    className={`flex items-start justify-between p-3.5 rounded-lg border transition-colors ${
                      isExisting
                        ? 'bg-muted/40 border-muted opacity-75'
                        : isSelected
                        ? 'bg-primary/5 border-primary/40'
                        : 'bg-card border-border hover:border-primary/20'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <Checkbox
                        id={`cb-${item.id}`}
                        checked={isSelected}
                        disabled={isExisting}
                        onCheckedChange={() => toggleSelect(item.id)}
                        className="mt-1"
                      />
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <label
                            htmlFor={`cb-${item.id}`}
                            className={`font-semibold text-sm cursor-pointer ${
                              isExisting ? 'line-through text-muted-foreground' : 'text-foreground'
                            }`}
                          >
                            {item.type_name}
                          </label>
                          <Badge variant="outline" className="font-mono text-[10px] uppercase">
                            {item.type_code}
                          </Badge>
                          <Badge variant="secondary" className="text-[10px] capitalize">
                            {item.analysis_category}
                          </Badge>
                          {isExisting ? (
                            <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[10px] gap-1">
                              <Check className="h-3 w-3" />
                              Already in Clinic
                            </Badge>
                          ) : (
                            <Badge className="bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300 text-[10px] gap-1">
                              <Sparkles className="h-3 w-3" />
                              Global Master
                            </Badge>
                          )}
                        </div>
                        {item.description && (
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            {item.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {!isExisting && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0 ml-2"
                        title="Exclude from this clinic (does not delete global record)"
                        onClick={() => handleExclude(item.id, item.type_name)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <DialogFooter className="border-t pt-3 flex items-center justify-between sm:justify-between w-full">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={importing}>
            Cancel
          </Button>
          <Button
            onClick={handleImport}
            disabled={importing || selectedIds.size === 0}
            className="gap-1.5"
          >
            {importing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            Add {selectedIds.size} to Clinic
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
