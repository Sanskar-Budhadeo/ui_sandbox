import { useState, useEffect } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, Plus, Pencil, Brain, Upload } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { BulkUploadDialog, ColumnMapping, ValidationResult } from '@/components/bulk-upload';

const BULK_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Label', required: true, description: 'Display name' },
  { templateColumn: 'Type Key', required: true, description: 'Unique key (e.g. symmetry)' },
  { templateColumn: 'Icon', required: false, description: 'Emoji icon' },
  { templateColumn: 'Category', required: true, description: 'face, scalp, or both' },
  { templateColumn: 'Kind', required: true, description: 'assessment or simulation' },
  { templateColumn: 'Description', required: false },
  { templateColumn: 'Sort Order', required: false },
];

interface AssessmentType {
  id: string;
  type_key: string;
  label: string;
  icon: string;
  category: 'face' | 'scalp' | 'both';
  kind: 'assessment' | 'simulation';
  description: string | null;
  parameters_schema: Record<string, any>;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

const EMPTY_FORM: Omit<AssessmentType, 'id' | 'created_at'> = {
  type_key: '',
  label: '',
  icon: '📋',
  category: 'face',
  kind: 'assessment',
  description: null,
  parameters_schema: {},
  sort_order: 0,
  is_active: true,
};

export default function MasterAssessmentTypes() {
  const { clinic, loading: clinicLoading } = useClinic();
  const [types, setTypes] = useState<AssessmentType[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [schemaText, setSchemaText] = useState('{}');
  const [saving, setSaving] = useState(false);
  const [showBulkUpload, setShowBulkUpload] = useState(false);

  const validateRow = (row: Record<string, any>, rowIndex: number): ValidationResult => {
    if (!row['Label']?.trim()) return { row: rowIndex, status: 'error', message: 'Label is required', data: row };
    if (!row['Type Key']?.trim()) return { row: rowIndex, status: 'error', message: 'Type Key is required', data: row };
    const cat = (row['Category'] || '').toLowerCase();
    if (!['face', 'scalp', 'both'].includes(cat)) return { row: rowIndex, status: 'error', message: 'Category must be face, scalp, or both', data: row };
    const kind = (row['Kind'] || '').toLowerCase();
    if (!['assessment', 'simulation'].includes(kind)) return { row: rowIndex, status: 'error', message: 'Kind must be assessment or simulation', data: row };
    return { row: rowIndex, status: 'valid', data: row };
  };

  const importData = async (validRows: Record<string, any>[]) => {
    if (!clinic?.id) {
      throw new Error('Clinic context required');
    }
    const records = validRows.map(r => ({
      label: r['Label']?.trim(),
      type_key: r['Type Key']?.trim().toLowerCase().replace(/\s+/g, '_'),
      icon: r['Icon']?.trim() || '📋',
      category: r['Category']?.trim().toLowerCase(),
      kind: r['Kind']?.trim().toLowerCase(),
      description: r['Description']?.trim() || null,
      sort_order: parseInt(r['Sort Order']) || 0,
      parameters_schema: {},
      clinic_id: clinic.id,
    }));
    const { error } = await supabase.from('digital_twin_assessment_types' as any).insert(records as any);
    if (error) throw error;
    return { success: records.length, failed: 0 };
  };

  const fetchTypes = async () => {
    setLoading(true);
    let query = supabase
      .from('digital_twin_assessment_types' as any)
      .select('*');
    if (clinic?.id) {
      query = query.or(`clinic_id.is.null,clinic_id.eq.${clinic.id}`);
    } else {
      query = query.is('clinic_id', null);
    }
    const { data, error } = await query
      .order('kind')
      .order('sort_order');
    if (error) {
      toast.error('Failed to load assessment types');
    } else {
      setTypes((data || []) as unknown as AssessmentType[]);
    }
    setLoading(false);
  };

  useEffect(() => { fetchTypes(); }, [clinic?.id]);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setSchemaText('{}');
    setDialogOpen(true);
  };

  const openEdit = (t: AssessmentType) => {
    setEditingId(t.id);
    setForm({
      type_key: t.type_key,
      label: t.label,
      icon: t.icon,
      category: t.category,
      kind: t.kind,
      description: t.description,
      parameters_schema: t.parameters_schema,
      sort_order: t.sort_order,
      is_active: t.is_active,
    });
    setSchemaText(JSON.stringify(t.parameters_schema || {}, null, 2));
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.type_key || !form.label) {
      toast.error('Type key and label are required');
      return;
    }
    let parsedSchema = {};
    try {
      parsedSchema = JSON.parse(schemaText);
    } catch {
      toast.error('Invalid JSON in parameters schema');
      return;
    }

    if (!clinic?.id && !editingId) {
      toast.error('Clinic context required');
      return;
    }

    setSaving(true);
    const record: any = { ...form, parameters_schema: parsedSchema };

    if (editingId) {
      const { error } = await supabase
        .from('digital_twin_assessment_types' as any)
        .update(record as any)
        .eq('id', editingId);
      if (error) toast.error('Failed to update');
      else { toast.success('Updated'); setDialogOpen(false); fetchTypes(); }
    } else {
      record.clinic_id = clinic!.id;
      const { error } = await supabase
        .from('digital_twin_assessment_types' as any)
        .insert(record as any);
      if (error) toast.error(error.message);
      else { toast.success('Created'); setDialogOpen(false); fetchTypes(); }
    }
    setSaving(false);
  };

  const toggleActive = async (t: AssessmentType) => {
    const { error } = await supabase
      .from('digital_twin_assessment_types' as any)
      .update({ is_active: !t.is_active } as any)
      .eq('id', t.id);
    if (error) toast.error('Failed to toggle');
    else fetchTypes();
  };

  if (clinicLoading || loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const assessments = types.filter(t => t.kind === 'assessment');
  const simulations = types.filter(t => t.kind === 'simulation');

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Brain className="h-5 w-5" />
                Assessment & Simulation Types
              </CardTitle>
              <CardDescription>Manage Digital Twin assessment and simulation types available to doctors</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowBulkUpload(true)}>
                <Upload className="h-4 w-4 mr-1" /> Bulk Upload
              </Button>
              <Button onClick={openAdd} size="sm">
                <Plus className="h-4 w-4 mr-1" /> Add Type
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Assessments */}
          <div>
            <h3 className="text-sm font-semibold mb-2">Assessments</h3>
            <TypesTable types={assessments} onEdit={openEdit} onToggle={toggleActive} />
          </div>

          {/* Simulations */}
          <div>
            <h3 className="text-sm font-semibold mb-2">Simulations</h3>
            <TypesTable types={simulations} onEdit={openEdit} onToggle={toggleActive} />
          </div>
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit' : 'Add'} Assessment Type</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {!editingId && (
              <AiGenerateButton
                masterType="assessment_type"
                placeholder="e.g. Facial symmetry assessment for pre-treatment"
                buttonLabel="AI Auto-Fill"
                onGenerated={(data) => {
                  setForm(f => ({ ...f, ...data }));
                  if (data.parameters_schema) setSchemaText(JSON.stringify(data.parameters_schema, null, 2));
                }}
              />
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Label *</Label>
                <Input value={form.label} onChange={e => setForm(f => ({ ...f, label: e.target.value }))} placeholder="Symmetry Analysis" />
              </div>
              <div>
                <Label>Type Key *</Label>
                <Input value={form.type_key} onChange={e => setForm(f => ({ ...f, type_key: e.target.value }))} placeholder="symmetry" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <Label>Icon</Label>
                <Input value={form.icon} onChange={e => setForm(f => ({ ...f, icon: e.target.value }))} placeholder="⚖️" />
              </div>
              <div>
                <Label>Kind</Label>
                <Select value={form.kind} onValueChange={v => setForm(f => ({ ...f, kind: v as any }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="assessment">Assessment</SelectItem>
                    <SelectItem value="simulation">Simulation</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Category</Label>
                <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v as any }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="face">Face</SelectItem>
                    <SelectItem value="scalp">Scalp</SelectItem>
                    <SelectItem value="both">Both</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Description</Label>
              <Textarea
                value={form.description || ''}
                onChange={e => setForm(f => ({ ...f, description: e.target.value || null }))}
                placeholder="Optional description"
                rows={2}
              />
            </div>
            <div>
              <Label>Sort Order</Label>
              <Input type="number" value={form.sort_order} onChange={e => setForm(f => ({ ...f, sort_order: parseInt(e.target.value) || 0 }))} />
            </div>
            <div>
              <Label>Parameters Schema (JSON)</Label>
              <Textarea
                value={schemaText}
                onChange={e => setSchemaText(e.target.value)}
                placeholder='{"zones": ["Zone 1", "Zone 2"]}'
                rows={6}
                className="font-mono text-xs"
              />
              <p className="text-xs text-muted-foreground mt-1">
                For simulations: define zones, areas, volume_options, density_options etc.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              {editingId ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <BulkUploadDialog
        open={showBulkUpload}
        onClose={() => setShowBulkUpload(false)}
        entityType="assessment_type"
        onComplete={fetchTypes}
        templateColumns={BULK_COLUMNS}
        validateRow={validateRow}
        importData={importData}
      />
    </div>
  );
}

function TypesTable({ types, onEdit, onToggle }: {
  types: AssessmentType[];
  onEdit: (t: AssessmentType) => void;
  onToggle: (t: AssessmentType) => void;
}) {
  if (types.length === 0) {
    return <p className="text-sm text-muted-foreground py-4 text-center">No types found</p>;
  }
  return (
    <div className="border rounded-lg overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Icon</TableHead>
            <TableHead>Label</TableHead>
            <TableHead>Key</TableHead>
            <TableHead>Category</TableHead>
            <TableHead className="text-center">Order</TableHead>
            <TableHead className="text-center">Active</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {types.map(t => (
            <TableRow key={t.id} className={!t.is_active ? 'opacity-50' : ''}>
              <TableCell className="text-lg">{t.icon}</TableCell>
              <TableCell className="font-medium">{t.label}</TableCell>
              <TableCell><code className="text-xs bg-muted px-1.5 py-0.5 rounded">{t.type_key}</code></TableCell>
              <TableCell>
                <Badge variant="outline" className="capitalize text-xs">{t.category}</Badge>
              </TableCell>
              <TableCell className="text-center">{t.sort_order}</TableCell>
              <TableCell className="text-center">
                <Switch checked={t.is_active} onCheckedChange={() => onToggle(t)} />
              </TableCell>
              <TableCell className="text-right">
                <Button size="sm" variant="ghost" onClick={() => onEdit(t)}>
                  <Pencil className="h-3 w-3" />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
