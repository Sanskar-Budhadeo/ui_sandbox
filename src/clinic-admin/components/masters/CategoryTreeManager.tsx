import { useState, useRef, useCallback } from 'react';
import { CategoryNode } from '../../hooks/useCategoryHierarchy';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ChevronRight, Plus, Pencil, Trash2, Globe, Building2, Search, Upload, Download, Clock, IndianRupee, Sparkles, Loader2, Boxes, EyeOff, Eye } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import { useDisabledMasters } from '@/clinic-admin/hooks/useDisabledMasters';
import { BulkUploadDialog, type ColumnMapping, type ValidationResult, type EntityType } from '@/components/bulk-upload';

interface CategoryTreeManagerProps {
  title: string;
  description: string;
  tree: CategoryNode[];
  loading: boolean;
  onAdd: (data: { category_name: string; category_code: string; parent_id: string | null; level: number; description?: string; base_price?: number; duration_minutes?: number; tax_type?: string; is_billable?: boolean }) => Promise<void>;
  onUpdate: (id: string, data: Partial<CategoryNode>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  levelLabels?: string[];
  itemCounts?: Record<string, number>;
  onSeedCatalog?: () => Promise<void>;
  showSeedButton?: boolean;
  tableName: 'product_categories' | 'treatment_categories'; // table the tree edits/imports into
  masterTableName?: string; // used for disable/hide feature; defaults to tableName
  showHiddenToggle?: boolean;
  entityType?: EntityType; // controls bulk upload dialog title; defaults to 'treatment_category'
}

interface FormData {
  category_name: string;
  category_code: string;
  description: string;
  base_price: number;
  duration_minutes: number;
  tax_type: string;
  is_billable: boolean;
}

const TAX_TYPES = [
  { value: 'procedure', label: 'Procedure Tax' },
  { value: 'consultation', label: 'Consultation Tax' },
  { value: 'product', label: 'Product Tax' },
];

export const CategoryTreeManager = ({
  title,
  description,
  tree,
  loading,
  onAdd,
  onUpdate,
  onDelete,
  levelLabels = ['Category', 'Subcategory'],
  itemCounts = {},
  onSeedCatalog,
  showSeedButton = false,
  tableName,
  masterTableName,
  showHiddenToggle = true,
  entityType = 'treatment_category',
}: CategoryTreeManagerProps) => {
  const { clinic } = useClinic();
  const effectiveMasterTable = masterTableName ?? tableName;
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingNode, setEditingNode] = useState<CategoryNode | null>(null);
  const [parentForNew, setParentForNew] = useState<{ id: string | null; level: number }>({ id: null, level: 1 });
  const [form, setForm] = useState<FormData>({ category_name: '', category_code: '', description: '', base_price: 0, duration_minutes: 30, tax_type: 'procedure', is_billable: true });
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkData, setBulkData] = useState<any[]>([]);
  const [bulkImporting, setBulkImporting] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [showDisabled, setShowDisabled] = useState(false);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { isDisabled, toggle: toggleDisabled, isToggling } = useDisabledMasters(effectiveMasterTable);

  const bulkTemplateColumns: ColumnMapping[] = [
    { templateColumn: 'Category Name', required: true, description: 'Parent category name (required)' },
    { templateColumn: 'Category Code', required: true, description: 'Unique code e.g. SKIN_TREATMENTS' },
    { templateColumn: 'Parent Category', required: false, description: 'Name of parent category (leave blank for top-level)' },
    { templateColumn: 'Level', required: false, description: '1 = Category, 2 = Subcategory (auto-detected from Parent)' },
    { templateColumn: 'Description', required: false, description: 'Optional description' },
  ];

  const validateCategoryRow = useCallback((row: Record<string, any>, rowIndex: number): ValidationResult => {
    const name = row['Category Name']?.toString().trim();
    const code = row['Category Code']?.toString().trim();
    if (!name) return { row: rowIndex, status: 'error', message: 'Category Name is required', data: row };
    if (!code) return { row: rowIndex, status: 'error', message: 'Category Code is required', data: row };
    return { row: rowIndex, status: 'valid', data: row };
  }, []);

  const importCategoryData = useCallback(async (validRows: Record<string, any>[]) => {
    if (!clinic?.id) return { success: 0, failed: 0 };
    let success = 0, failed = 0;

    const { data: existing } = await supabase.from(tableName as any).select('*').eq('clinic_id', clinic.id);
    const allCats = (existing as any[]) || [];

    for (const row of validRows) {
      try {
        const catName = row['Category Name']?.toString().trim();
        const catCode = row['Category Code']?.toString().trim() || catName.toUpperCase().replace(/\s+/g, '_').slice(0, 20);
        const parentName = row['Parent Category']?.toString().trim();
        const levelRaw = parseInt(row['Level']) || 0;

        let parentId: string | null = null;
        let level = levelRaw || (parentName ? 2 : 1);

        if (parentName) {
          let parent = allCats.find((c: any) => c.category_name === parentName && c.level === 1);
          if (!parent) {
            const { data: newP, error } = await supabase.from(tableName as any).insert({
              category_name: parentName,
              category_code: parentName.toUpperCase().replace(/\s+/g, '_').slice(0, 20),
              parent_id: null, level: 1, clinic_id: clinic.id,
              display_order: allCats.filter((c: any) => c.level === 1).length,
            } as any).select().single();
            if (error) throw error;
            parent = newP;
            allCats.push(parent);
          }
          parentId = parent.id;
          level = 2;
        }

        // Check duplicate
        const dup = allCats.find((c: any) => c.category_code === catCode && c.clinic_id === clinic.id);
        if (dup) { success++; continue; }

        const { data: newCat, error } = await supabase.from(tableName as any).insert({
          category_name: catName,
          category_code: catCode,
          parent_id: parentId,
          level,
          clinic_id: clinic.id,
          description: row['Description']?.toString().trim() || null,
          display_order: allCats.filter((c: any) => c.parent_id === parentId).length,
        } as any).select().single();
        if (error) throw error;
        allCats.push(newCat);
        success++;
      } catch {
        failed++;
      }
    }
    return { success, failed };
  }, [clinic?.id, tableName]);

  const currentLevel = editingNode?.level || parentForNew.level;

  const openAddDialog = (parentId: string | null, level: number) => {
    setEditingNode(null);
    setParentForNew({ id: parentId, level });
    setForm({ category_name: '', category_code: '', description: '', base_price: 0, duration_minutes: 30, tax_type: 'procedure', is_billable: true });
    setDialogOpen(true);
  };

  const openEditDialog = (node: CategoryNode) => {
    setEditingNode(node);
    setForm({
      category_name: node.category_name,
      category_code: node.category_code,
      description: node.description || '',
      base_price: (node as any).base_price || 0,
      duration_minutes: (node as any).duration_minutes || 30,
      tax_type: (node as any).tax_type || 'procedure',
      is_billable: (node as any).is_billable !== false,
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.category_name.trim()) return;
    const code = form.category_code.trim() || form.category_name.trim().toUpperCase().replace(/\s+/g, '_').slice(0, 20);

    if (editingNode) {
      const updateData: any = { category_name: form.category_name.trim(), category_code: code, description: form.description || null };
      await onUpdate(editingNode.id, updateData);
    } else {
      const addData: any = { category_name: form.category_name.trim(), category_code: code, parent_id: parentForNew.id, level: parentForNew.level, description: form.description || undefined };
      await onAdd(addData);
    }
    setDialogOpen(false);
  };

  const handleAiGenerate = async () => {
    if (!form.category_name.trim()) {
      toast.error('Enter a name first');
      return;
    }
    setAiGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-generate-master-data', {
        body: {
          master_type: 'treatment_category',
          hint: form.category_name.trim(),
          context: { level: String(currentLevel), is_treatment: 'false' },
        },
      });
      if (error) throw error;
      if (data?.data) {
        const d = data.data;
        setForm(f => ({
          ...f,
          category_code: d.category_code || f.category_code,
          description: d.description || f.description,
          base_price: d.base_price ?? f.base_price,
          duration_minutes: d.duration_minutes ?? f.duration_minutes,
          tax_type: d.tax_type || f.tax_type,
        }));
        toast.success('AI filled fields');
      }
    } catch (e: any) {
      toast.error(e.message || 'AI generation failed');
    } finally {
      setAiGenerating(false);
    }
  };

  // Bulk upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target?.result, { type: 'binary' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws) as any[];
        setBulkData(rows);
        setBulkOpen(true);
      } catch {
        toast.error('Failed to parse file');
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = '';
  };

  const handleBulkImport = async () => {
    if (!clinic?.id || bulkData.length === 0) return;
    setBulkImporting(true);
    let success = 0, failed = 0;

    // Get all existing categories to find/create
    const { data: existing } = await supabase.from(tableName as any).select('*').eq('clinic_id', clinic.id);
    const allCats = (existing as any[]) || [];

    for (const row of bulkData) {
      try {
        const catName = String(row['Category'] || row['Category Name'] || '').trim();
        const subName = String(row['Subcategory'] || row['Subcategory Name'] || '').trim();
        if (!catName) { failed++; continue; }

        // Find or create category (level 1)
        let cat = allCats.find((c: any) => c.category_name === catName && c.level === 1);
        if (!cat) {
          const { data: newCat, error } = await supabase.from(tableName as any).insert({
            category_name: catName,
            category_code: catName.toUpperCase().replace(/\s+/g, '_').slice(0, 20),
            parent_id: null, level: 1, clinic_id: clinic.id, display_order: allCats.filter((c: any) => c.level === 1).length,
          } as any).select().single();
          if (error) throw error;
          cat = newCat;
          allCats.push(cat);
        }

        // Find or create subcategory (level 2) if provided
        if (subName) {
          let sub = allCats.find((c: any) => c.category_name === subName && c.level === 2 && c.parent_id === cat.id);
          if (!sub) {
            const { data: newSub, error } = await supabase.from(tableName as any).insert({
              category_name: subName,
              category_code: subName.toUpperCase().replace(/\s+/g, '_').slice(0, 20),
              parent_id: cat.id, level: 2, clinic_id: clinic.id, display_order: allCats.filter((c: any) => c.parent_id === cat.id).length,
            } as any).select().single();
            if (error) throw error;
            sub = newSub;
            allCats.push(sub);
          }
        }
        success++;
      } catch {
        failed++;
      }
    }
    toast.success(`Imported ${success} categories${failed > 0 ? `, ${failed} failed` : ''}`);
    setBulkImporting(false);
    setBulkOpen(false);
    setBulkData([]);
    window.location.reload();
  };

  const downloadTemplate = () => {
    const ws = XLSX.utils.json_to_sheet([
      { 'Category': 'Skin Treatments', 'Subcategory': 'Laser' },
      { 'Category': 'Skin Treatments', 'Subcategory': 'Chemical Peels' },
      { 'Category': 'Hair Treatments', 'Subcategory': 'PRP Hair' },
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Categories');
    XLSX.writeFile(wb, 'treatment_categories_template.xlsx');
  };

  // Filter tree: hide disabled globals unless showDisabled is on
  const filterDisabled = (nodes: CategoryNode[]): CategoryNode[] => {
    return nodes
      .filter(node => {
        const global = !node.clinic_id;
        if (global && isDisabled(node.id) && !showDisabled) return false;
        return true;
      })
      .map(node => ({
        ...node,
        children: node.children ? filterDisabled(node.children) : [],
      }));
  };

  const visibleTree = filterDisabled(tree);

  const filteredTree = search
    ? visibleTree.filter(node => {
        const matchSelf = node.category_name.toLowerCase().includes(search.toLowerCase());
        const matchChild = node.children?.some(c =>
          c.category_name.toLowerCase().includes(search.toLowerCase()) ||
          c.children?.some(gc => gc.category_name.toLowerCase().includes(search.toLowerCase()))
        );
        return matchSelf || matchChild;
      })
    : visibleTree;

  const isGlobal = (node: CategoryNode) => !node.clinic_id;

  const TreeNode = ({ node, depth = 0 }: { node: CategoryNode; depth?: number }) => {
    const hasChildren = node.children && node.children.length > 0;
    const canAddChild = node.level < 2;
    const global = isGlobal(node);
    const disabled = global && isDisabled(node.id);
    const nodeData = node as any;

    return (
      <Collapsible defaultOpen={depth < 1}>
        <div
          onClick={() => setSelectedNodeId(prev => prev === node.id ? null : node.id)}
          className={cn(
            "group flex items-center gap-2 py-2.5 px-3 rounded-lg hover:bg-muted/50 transition-colors cursor-pointer border",
            selectedNodeId === node.id ? "bg-primary/10 border-primary ring-1 ring-primary/40" : "border-transparent",
            depth === 0 && (selectedNodeId === node.id ? "bg-primary/10" : "bg-muted/30"),
            depth === 1 && "ml-6",
            depth === 2 && "ml-12",
            disabled && "opacity-50",
          )}>
          {hasChildren ? (
            <CollapsibleTrigger className="p-0.5">
              <ChevronRight className="h-4 w-4 transition-transform data-[state=open]:rotate-90 text-muted-foreground" />
            </CollapsibleTrigger>
          ) : (
            <div className="w-5" />
          )}

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className={cn("font-medium text-sm truncate", disabled && "line-through")}>{node.category_name}</span>
              <Badge variant="outline" className="text-[10px] shrink-0">
                {levelLabels[node.level - 1]}
              </Badge>
              {global && (
                <Badge variant="secondary" className="text-[10px] shrink-0 gap-1">
                  <Globe className="h-3 w-3" /> Global
                </Badge>
              )}
              {!global && (
                <Badge variant="secondary" className="text-[10px] shrink-0 gap-1 bg-primary/10 text-primary">
                  <Building2 className="h-3 w-3" /> Clinic
                </Badge>
              )}
              {disabled && (
                <Badge variant="destructive" className="text-[10px] shrink-0 gap-1">
                  <EyeOff className="h-3 w-3" /> Hidden
                </Badge>
              )}
              {itemCounts[node.id] != null && itemCounts[node.id] > 0 && (
                <Badge variant="outline" className="text-[10px] shrink-0 gap-1">
                  {itemCounts[node.id]} items
                </Badge>
              )}
            </div>
            {node.description && (
              <p className="text-xs text-muted-foreground truncate mt-0.5">{node.description}</p>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {/* Hide/Show toggle for global masters */}
            {global && showHiddenToggle && (
              <Button
                variant="ghost"
                size="icon"
                className={cn("h-7 w-7", disabled ? "text-scoring-good" : "text-muted-foreground opacity-0 group-hover:opacity-100")}
                onClick={() => toggleDisabled(node.id)}
                disabled={isToggling}
                title={disabled ? 'Show for this clinic' : 'Hide for this clinic'}
              >
                {disabled ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              </Button>
            )}
            {canAddChild && !disabled && (
              <Button variant="ghost" size="icon" className="h-7 w-7 text-primary" onClick={() => openAddDialog(node.id, node.level + 1)} title={`Add ${levelLabels[node.level]}`}>
                <Plus className="h-3.5 w-3.5" />
              </Button>
            )}
            {!global && (
              <>
                <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => openEditDialog(node)} title="Edit">
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => onDelete(node.id)} title="Delete">
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
          </div>
        </div>

        {hasChildren && (
          <CollapsibleContent>
            {node.children!.map(child => (
              <TreeNode key={child.id} node={child} depth={depth + 1} />
            ))}
          </CollapsibleContent>
        )}
      </Collapsible>
    );
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">Loading...</CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <CardTitle>{title}</CardTitle>
              <CardDescription>{description}</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={async () => {
                const nodesToExport = visibleTree.length > 0 ? visibleTree : tree;
                const rows: Record<string, string>[] = [];
                nodesToExport.forEach(parent => {
                  if (parent.children && parent.children.length > 0) {
                    parent.children.forEach(child => {
                      rows.push({
                        Category: parent.category_name,
                        'Category Code': parent.category_code,
                        Subcategory: child.category_name,
                        'Subcategory Code': child.category_code,
                        Description: child.description || parent.description || '',
                        Active: (child.is_active ?? true) ? 'Yes' : 'No',
                      });
                    });
                  } else {
                    rows.push({
                      Category: parent.category_name,
                      'Category Code': parent.category_code,
                      Subcategory: '',
                      'Subcategory Code': '',
                      Description: parent.description || '',
                      Active: (parent.is_active ?? true) ? 'Yes' : 'No',
                    });
                  }
                });

                if (rows.length === 0) {
                  try {
                    const query = supabase.from(tableName as any).select('*');
                    if (clinic?.id) {
                      query.or(`clinic_id.eq.${clinic.id},clinic_id.is.null`);
                    }
                    const { data: dbData } = await query;
                    (dbData || []).forEach((item: any) => {
                      rows.push({
                        Category: item.category_name,
                        'Category Code': item.category_code || item.category_name.toUpperCase().replace(/\s+/g, '_'),
                        Subcategory: '',
                        'Subcategory Code': '',
                        Description: item.description || '',
                        Active: (item.is_active ?? true) ? 'Yes' : 'No',
                      });
                    });
                  } catch (e) {
                    console.error('Export DB fallback error:', e);
                  }
                }

                if (rows.length === 0) {
                  toast.error('No categories found to export');
                  return;
                }

                const ws = XLSX.utils.json_to_sheet(rows);
                ws['!cols'] = [{ wch: 25 }, { wch: 18 }, { wch: 25 }, { wch: 18 }, { wch: 30 }, { wch: 10 }];
                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, ws, 'Categories');
                const filename = title.toLowerCase().replace(/[^a-z0-9]+/g, '_') + '_export.xlsx';
                XLSX.writeFile(wb, filename);
                toast.success(`Exported ${rows.length} category records successfully`);
              }}>
                <Download className="h-4 w-4 mr-1" /> Export
              </Button>
              <Button variant="outline" size="sm" onClick={downloadTemplate}>
                <Upload className="h-4 w-4 mr-1" /> Template
              </Button>
              <Button variant="outline" size="sm" onClick={() => setShowBulkUpload(true)}>
                <Upload className="h-4 w-4 mr-1" /> Bulk Upload
              </Button>
              <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFileUpload} />
              <Button onClick={() => openAddDialog(null, 1)} size="sm">
                <Plus className="h-4 w-4 mr-1" /> Add {levelLabels[0]}
              </Button>
            </div>
          </div>
          <div className="flex items-center gap-3 mt-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search categories..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
            </div>
            {showHiddenToggle && (
              <Button
                variant={showDisabled ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => setShowDisabled(!showDisabled)}
                className="gap-1.5 shrink-0"
              >
                {showDisabled ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                {showDisabled ? 'Showing hidden' : 'Show hidden'}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {filteredTree.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Boxes className="h-12 w-12 mb-4 text-muted-foreground/30" />
              <p className="text-muted-foreground mb-2">No categories found.</p>
              {showSeedButton && onSeedCatalog && (
                <div className="space-y-2 mt-2">
                  <p className="text-sm text-muted-foreground">Get started quickly with a pre-built aesthetics catalog</p>
                  <Button onClick={async () => { setSeeding(true); await onSeedCatalog(); setSeeding(false); }} disabled={seeding} variant="default" size="sm">
                    {seeding ? <><Loader2 className="h-4 w-4 mr-1 animate-spin" /> Seeding...</> : <><Sparkles className="h-4 w-4 mr-1" /> Seed Aesthetics Catalog</>}
                  </Button>
                </div>
              )}
              {!showSeedButton && <p className="text-sm text-muted-foreground">Add your first category to get started.</p>}
            </div>
          ) : (
            <div className="space-y-1">
              {filteredTree.map(node => (
                <TreeNode key={node.id} node={node} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingNode ? 'Edit' : 'Add'} {levelLabels[(editingNode?.level || parentForNew.level) - 1]}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <Label>Name</Label>
                <Input value={form.category_name} onChange={e => setForm(f => ({ ...f, category_name: e.target.value }))} placeholder="e.g. Chemical Peel" />
              </div>
              <div className="pt-5">
                <Button type="button" variant="outline" size="sm" onClick={handleAiGenerate} disabled={aiGenerating || !form.category_name.trim()}>
                  {aiGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            <div>
              <Label>Code</Label>
              <Input value={form.category_code} onChange={e => setForm(f => ({ ...f, category_code: e.target.value }))} placeholder="Auto-generated if empty" />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Optional description" rows={2} />
            </div>

          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={!form.category_name.trim()}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Upload Preview Dialog */}
      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Bulk Upload Preview</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{bulkData.length} rows found. Columns expected: Category, Subcategory</p>
          {bulkData.length > 0 && (
            <div className="max-h-60 overflow-auto border rounded-md">
              <table className="w-full text-xs">
                <thead className="bg-muted sticky top-0">
                  <tr>
                    {Object.keys(bulkData[0]).map(k => <th key={k} className="p-2 text-left font-medium">{k}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {bulkData.slice(0, 20).map((row, i) => (
                    <tr key={i} className="border-t">
                      {Object.values(row).map((v, j) => <td key={j} className="p-2">{String(v)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
              {bulkData.length > 20 && <p className="text-xs text-muted-foreground p-2">...and {bulkData.length - 20} more rows</p>}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkOpen(false)}>Cancel</Button>
            <Button onClick={handleBulkImport} disabled={bulkImporting}>
              {bulkImporting ? <><Loader2 className="h-4 w-4 animate-spin mr-1" /> Importing...</> : `Import ${bulkData.length} rows`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <BulkUploadDialog
        open={showBulkUpload}
        onClose={() => setShowBulkUpload(false)}
        entityType={entityType}
        clinicId={clinic?.id}
        onComplete={() => { setShowBulkUpload(false); window.location.reload(); }}
        templateColumns={bulkTemplateColumns}
        validateRow={validateCategoryRow}
        importData={importCategoryData}
      />
    </>
  );
};
