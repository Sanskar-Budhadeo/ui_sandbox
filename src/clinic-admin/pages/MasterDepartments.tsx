import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Edit, Trash2, Upload } from 'lucide-react';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { BulkUploadDialog, ColumnMapping, ValidationResult } from '@/components/bulk-upload';

interface Department {
  id: string;
  clinic_id: string;
  department_name: string;
  department_code: string;
  parent_department_id: string | null;
  description: string | null;
  is_active: boolean;
  display_order: number;
}

const BULK_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Department Name', required: true, description: 'Name of the department' },
  { templateColumn: 'Department Code', required: true, description: 'Unique department code' },
  { templateColumn: 'Parent Department', required: false, description: 'Name of parent department (leave empty for top-level)' },
  { templateColumn: 'Description', required: false },
];

export default function MasterDepartments() {
  const { clinic } = useClinic();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [form, setForm] = useState({ department_name: '', department_code: '', parent_department_id: '', description: '' });

  const fetchDepartments = useCallback(async () => {
    if (!clinic?.id) return;
    setLoading(true);
    const { data, error } = await supabase.from('departments' as any).select('*').eq('clinic_id', clinic.id).order('display_order');
    if (error) { console.error(error); toast.error('Failed to load departments'); }
    else setDepartments((data as unknown as Department[]) || []);
    setLoading(false);
  }, [clinic?.id]);

  useEffect(() => { fetchDepartments(); }, [fetchDepartments]);

  const getChildren = (parentId: string) => departments.filter(d => d.parent_department_id === parentId);
  const getParentName = (id: string | null) => departments.find(d => d.id === id)?.department_name || '—';

  const handleSave = async () => {
    if (!form.department_name || !form.department_code || !clinic?.id) { toast.error('Name and code required'); return; }
    const payload: any = { ...form, clinic_id: clinic.id, display_order: departments.length };
    if (!payload.parent_department_id) payload.parent_department_id = null;
    try {
      if (editing) {
        const { error } = await supabase.from('departments' as any).update({ department_name: form.department_name, department_code: form.department_code, parent_department_id: form.parent_department_id || null, description: form.description || null } as any).eq('id', editing.id);
        if (error) throw error;
        toast.success('Department updated');
      } else {
        const { error } = await supabase.from('departments' as any).insert(payload);
        if (error) throw error;
        toast.success('Department added');
      }
      setDialogOpen(false); setEditing(null);
      setForm({ department_name: '', department_code: '', parent_department_id: '', description: '' });
      fetchDepartments();
    } catch (err: any) { toast.error(err.message); }
  };

  const handleDelete = async (id: string) => {
    const children = getChildren(id);
    if (children.length > 0) { toast.error('Cannot delete department with sub-departments'); return; }
    if (!confirm('Delete this department?')) return;
    const { error } = await supabase.from('departments' as any).delete().eq('id', id);
    if (error) toast.error(error.message); else { toast.success('Deleted'); fetchDepartments(); }
  };

  const openEdit = (d: Department) => {
    setEditing(d);
    setForm({ department_name: d.department_name, department_code: d.department_code, parent_department_id: d.parent_department_id || '', description: d.description || '' });
    setDialogOpen(true);
  };

  const validateRow = (row: Record<string, any>, rowIndex: number): ValidationResult => {
    if (!row['Department Name']?.trim()) return { row: rowIndex, status: 'error', message: 'Department Name is required', data: row };
    if (!row['Department Code']?.trim()) return { row: rowIndex, status: 'error', message: 'Department Code is required', data: row };
    return { row: rowIndex, status: 'valid', data: row };
  };

  const importData = async (validRows: Record<string, any>[]) => {
    const records = validRows.map(r => {
      const parentName = r['Parent Department']?.trim();
      const parentDept = parentName ? departments.find(d => d.department_name.toLowerCase() === parentName.toLowerCase()) : null;
      return {
        department_name: r['Department Name']?.trim(),
        department_code: r['Department Code']?.trim().toUpperCase(),
        parent_department_id: parentDept?.id || null,
        description: r['Description']?.trim() || null,
        clinic_id: clinic?.id,
        display_order: 0,
      };
    });
    const { error } = await supabase.from('departments' as any).insert(records as any);
    if (error) throw error;
    return { success: records.length, failed: 0 };
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Department Hierarchy</h1>
          <p className="text-sm text-muted-foreground">Organize clinic departments and sub-departments</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setShowBulkUpload(true)}>
            <Upload className="h-4 w-4 mr-2" />Bulk Upload
          </Button>
          <Dialog open={dialogOpen} onOpenChange={o => { setDialogOpen(o); if (!o) { setEditing(null); setForm({ department_name: '', department_code: '', parent_department_id: '', description: '' }); } }}>
            <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-2" />Add Department</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editing ? 'Edit' : 'Add'} Department</DialogTitle></DialogHeader>
              <div className="space-y-4">
                {!editing && (
                  <AiGenerateButton
                    masterType="department"
                    placeholder="e.g. Laser treatment department"
                    onGenerated={(data) => setForm(f => ({
                      ...f,
                      department_name: data.department_name || f.department_name,
                      department_code: data.department_code || f.department_code,
                      description: data.description || f.description,
                    }))}
                  />
                )}
                <div className="grid grid-cols-2 gap-4">
                  <div><Label>Name *</Label><Input value={form.department_name} onChange={e => setForm(f => ({ ...f, department_name: e.target.value }))} /></div>
                  <div><Label>Code *</Label><Input value={form.department_code} onChange={e => setForm(f => ({ ...f, department_code: e.target.value.toUpperCase() }))} /></div>
                </div>
                <div>
                  <Label>Parent Department</Label>
                  <Select value={form.parent_department_id} onValueChange={v => setForm(f => ({ ...f, parent_department_id: v === 'none' ? '' : v }))}>
                    <SelectTrigger><SelectValue placeholder="None (Top Level)" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None (Top Level)</SelectItem>
                      {departments.filter(d => !d.parent_department_id && d.id !== editing?.id).map(d => (
                        <SelectItem key={d.id} value={d.id}>{d.department_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div><Label>Description</Label><Input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
                <Button onClick={handleSave} className="w-full">{editing ? 'Update' : 'Add'}</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Department</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Parent</TableHead>
                <TableHead>Sub-Depts</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-24">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : departments.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No departments. Add your first department above.</TableCell></TableRow>
              ) : departments.map(d => (
                <TableRow key={d.id}>
                  <TableCell className={d.parent_department_id ? 'pl-8' : 'font-medium'}>{d.parent_department_id ? '└ ' : ''}{d.department_name}</TableCell>
                  <TableCell><code className="text-xs bg-muted px-1.5 py-0.5 rounded">{d.department_code}</code></TableCell>
                  <TableCell>{getParentName(d.parent_department_id)}</TableCell>
                  <TableCell>{getChildren(d.id).length}</TableCell>
                  <TableCell><Badge variant={d.is_active ? 'default' : 'secondary'}>{d.is_active ? 'Active' : 'Inactive'}</Badge></TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(d)}><Edit className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(d.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {clinic?.id && (
        <BulkUploadDialog
          open={showBulkUpload}
          onClose={() => setShowBulkUpload(false)}
          entityType="department"
          clinicId={clinic.id}
          onComplete={fetchDepartments}
          templateColumns={BULK_COLUMNS}
          validateRow={validateRow}
          importData={importData}
        />
      )}
    </div>
  );
}
