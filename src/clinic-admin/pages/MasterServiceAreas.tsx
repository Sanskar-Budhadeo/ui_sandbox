import { useState, useEffect, useCallback } from 'react';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Search, Edit, Trash2, Package, ClipboardList, Upload } from 'lucide-react';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { BulkUploadDialog, ColumnMapping, ValidationResult } from '@/components/bulk-upload';

interface ServiceArea {
  id: string;
  clinic_id: string | null;
  area_name: string;
  area_code: string;
  body_region: string;
  price_multiplier: number;
  description: string | null;
  is_active: boolean;
  display_order: number;
}

const BODY_REGIONS = ['face', 'neck', 'chest', 'arms', 'hands', 'legs', 'body', 'head'];

const BULK_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Area Name', required: true, description: 'Name of the service area' },
  { templateColumn: 'Area Code', required: true, description: 'Unique area code' },
  { templateColumn: 'Body Region', required: true, description: 'face, neck, chest, arms, hands, legs, body, head' },
  { templateColumn: 'Price Multiplier', required: false, description: 'Default 1.00' },
  { templateColumn: 'Description', required: false },
];

export default function MasterServiceAreas() {
  const { clinic } = useClinic();
  const navigate = useNavigate();
  const [areas, setAreas] = useState<ServiceArea[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState<string>('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceArea | null>(null);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [form, setForm] = useState({ area_name: '', area_code: '', body_region: 'face', price_multiplier: '1.00', description: '' });
  const [linkedCounts, setLinkedCounts] = useState<Record<string, { packages: number; procedures: number }>>({});

  const fetchAreas = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from('service_areas' as any).select('*').order('display_order');
    if (error) { console.error(error); toast.error('Failed to load service areas'); }
    else setAreas((data as unknown as ServiceArea[]) || []);
    setLoading(false);
  }, []);

  const fetchLinkedCounts = useCallback(async () => {
    if (!clinic?.id) return;
    try {
      const [pkgRes, procRes] = await Promise.all([
        supabase.from('treatment_packages' as any).select('service_area_id').eq('clinic_id', clinic.id).not('service_area_id', 'is', null),
        supabase.from('clinic_procedures').select('service_area_id').not('service_area_id', 'is', null),
      ]);
      const counts: Record<string, { packages: number; procedures: number }> = {};
      (pkgRes.data || []).forEach((r: any) => {
        if (!counts[r.service_area_id]) counts[r.service_area_id] = { packages: 0, procedures: 0 };
        counts[r.service_area_id].packages++;
      });
      (procRes.data || []).forEach((r: any) => {
        if (!counts[r.service_area_id]) counts[r.service_area_id] = { packages: 0, procedures: 0 };
        counts[r.service_area_id].procedures++;
      });
      setLinkedCounts(counts);
    } catch (err) {
      console.error('Error fetching linked counts:', err);
    }
  }, [clinic?.id]);

  useEffect(() => { fetchAreas(); fetchLinkedCounts(); }, [fetchAreas, fetchLinkedCounts]);

  const filtered = areas.filter(a =>
    (regionFilter === 'all' || a.body_region === regionFilter) &&
    a.area_name.toLowerCase().includes(search.toLowerCase())
  );
  const { paginatedData: paginatedAreas, currentPage, pageSize, totalItems, setCurrentPage, setPageSize: handlePageSizeChange } = useTablePagination(filtered);

  // Global (clinic_id = null) masters are shared by every clinic — their
  // standard name/code must stay read-only so one clinic cannot rename a
  // standard service for everyone.
  const editingIsGlobal = !!editing && !editing.clinic_id;

  const handleSave = async () => {
    if (!form.area_name || !form.area_code) { toast.error('Name and code required'); return; }
    const payload: Record<string, any> = { ...form, price_multiplier: parseFloat(form.price_multiplier) || 1 };
    try {
      if (editing) {
        if (editingIsGlobal) {
          delete payload.area_name;
          delete payload.area_code;
        }
        const { error } = await supabase.from('service_areas' as any).update(payload as any).eq('id', editing.id);
        if (error) throw error;
        toast.success('Service area updated');
      } else {
        const { error } = await supabase.from('service_areas' as any).insert({ ...payload, clinic_id: clinic?.id, display_order: areas.length } as any);
        if (error) throw error;
        toast.success('Service area added');
      }
      setDialogOpen(false); setEditing(null);
      setForm({ area_name: '', area_code: '', body_region: 'face', price_multiplier: '1.00', description: '' });
      fetchAreas();
    } catch (err: any) { toast.error(err.message); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this service area?')) return;
    const { error } = await supabase.from('service_areas' as any).delete().eq('id', id);
    if (error) toast.error(error.message); else { toast.success('Deleted'); fetchAreas(); }
  };

  const openEdit = (a: ServiceArea) => {
    setEditing(a);
    setForm({ area_name: a.area_name, area_code: a.area_code, body_region: a.body_region, price_multiplier: String(a.price_multiplier), description: a.description || '' });
    setDialogOpen(true);
  };

  const getRegionColor = (region: string) => {
    const colors: Record<string, string> = { face: 'bg-purple-100 text-purple-800', neck: 'bg-blue-100 text-blue-800', chest: 'bg-pink-100 text-pink-800', arms: 'bg-green-100 text-green-800', hands: 'bg-amber-100 text-amber-800', legs: 'bg-cyan-100 text-cyan-800', body: 'bg-orange-100 text-orange-800', head: 'bg-indigo-100 text-indigo-800' };
    return colors[region] || 'bg-muted text-muted-foreground';
  };

  const validateRow = (row: Record<string, any>, rowIndex: number): ValidationResult => {
    if (!row['Area Name']?.trim()) return { row: rowIndex, status: 'error', message: 'Area Name is required', data: row };
    if (!row['Area Code']?.trim()) return { row: rowIndex, status: 'error', message: 'Area Code is required', data: row };
    if (!row['Body Region']?.trim()) return { row: rowIndex, status: 'error', message: 'Body Region is required', data: row };
    return { row: rowIndex, status: 'valid', data: row };
  };

  const importData = async (validRows: Record<string, any>[]) => {
    if (!clinic?.id) {
      throw new Error('Clinic context required for bulk upload');
    }
    const records = validRows.map(r => ({
      area_name: r['Area Name']?.trim(),
      area_code: r['Area Code']?.trim().toUpperCase(),
      body_region: r['Body Region']?.trim().toLowerCase() || 'body',
      price_multiplier: parseFloat(r['Price Multiplier']) || 1,
      description: r['Description']?.trim() || null,
      clinic_id: clinic.id,
      display_order: 0,
    }));
    const { error } = await supabase.from('service_areas' as any).insert(records as any);
    if (error) throw error;
    return { success: records.length, failed: 0 };
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Service Areas (Treatment Zones)</h1>
          <p className="text-sm text-muted-foreground">Body regions with price multipliers — linked to packages & procedures</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setShowBulkUpload(true)}>
            <Upload className="h-4 w-4 mr-2" />Bulk Upload
          </Button>
          <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) { setEditing(null); setForm({ area_name: '', area_code: '', body_region: 'face', price_multiplier: '1.00', description: '' }); } }}>
            <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-2" />Add Area</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editing ? 'Edit' : 'Add'} Service Area</DialogTitle></DialogHeader>
              <div className="space-y-4">
                {!editing && (
                  <AiGenerateButton
                    masterType="service_area"
                    placeholder="e.g. Full face laser zone"
                    onGenerated={(data) => setForm(f => ({
                      ...f,
                      area_name: data.area_name || f.area_name,
                      area_code: data.area_code || f.area_code,
                      body_region: data.body_region || f.body_region,
                      price_multiplier: data.price_multiplier?.toString() || f.price_multiplier,
                      description: data.description || f.description,
                    }))}
                  />
                )}
                {editingIsGlobal && (
                  <p className="text-xs text-muted-foreground bg-muted rounded-md px-3 py-2">
                    This is a standard (global) service area. Its name and code are read-only —
                    add a clinic-specific area if you need a different name.
                  </p>
                )}
                <div className="grid grid-cols-2 gap-4">
                  <div><Label>Area Name *</Label><Input value={form.area_name} disabled={editingIsGlobal} readOnly={editingIsGlobal} onChange={e => setForm(f => ({ ...f, area_name: e.target.value }))} /></div>
                  <div><Label>Area Code *</Label><Input value={form.area_code} disabled={editingIsGlobal} readOnly={editingIsGlobal} onChange={e => setForm(f => ({ ...f, area_code: e.target.value.toUpperCase() }))} /></div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Body Region</Label>
                    <Select value={form.body_region} onValueChange={v => setForm(f => ({ ...f, body_region: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{BODY_REGIONS.map(r => <SelectItem key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div><Label>Price Multiplier</Label><Input type="number" step="0.01" value={form.price_multiplier} onChange={e => setForm(f => ({ ...f, price_multiplier: e.target.value }))} /></div>
                </div>
                <div><Label>Description</Label><Input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
                <Button onClick={handleSave} className="w-full">{editing ? 'Update' : 'Add'}</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="flex gap-3">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search areas..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={regionFilter} onValueChange={setRegionFilter}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Region" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Regions</SelectItem>
            {BODY_REGIONS.map(r => <SelectItem key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Area Name</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Body Region</TableHead>
                <TableHead>Price Multiplier</TableHead>
                <TableHead>Linked</TableHead>
                <TableHead>Scope</TableHead>
                <TableHead className="w-24">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No areas found</TableCell></TableRow>
              ) : paginatedAreas.map(a => {
                const counts = linkedCounts[a.id];
                return (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{a.area_name}</TableCell>
                    <TableCell><code className="text-xs bg-muted px-1.5 py-0.5 rounded">{a.area_code}</code></TableCell>
                    <TableCell><Badge className={getRegionColor(a.body_region)}>{a.body_region}</Badge></TableCell>
                    <TableCell><span className="font-mono">{a.price_multiplier}×</span></TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        {counts?.packages ? (
                          <Badge variant="outline" className="text-xs cursor-pointer hover:bg-accent" onClick={() => navigate('/clinic-admin/packages')}>
                            <Package className="h-3 w-3 mr-1" />{counts.packages} pkg{counts.packages > 1 ? 's' : ''}
                          </Badge>
                        ) : null}
                        {counts?.procedures ? (
                          <Badge variant="outline" className="text-xs cursor-pointer hover:bg-accent" onClick={() => navigate('/clinic-admin/treatments')}>
                            <ClipboardList className="h-3 w-3 mr-1" />{counts.procedures} proc{counts.procedures > 1 ? 's' : ''}
                          </Badge>
                        ) : null}
                        {!counts && <span className="text-xs text-muted-foreground">—</span>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={a.clinic_id ? 'default' : 'secondary'}>
                        {a.clinic_id ? 'Clinic' : 'Global'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(a)}><Edit className="h-4 w-4" /></Button>
                        {a.clinic_id && <Button variant="ghost" size="icon" onClick={() => handleDelete(a.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <DataPagination currentPage={currentPage} totalItems={totalItems} pageSize={pageSize} onPageChange={setCurrentPage} onPageSizeChange={handlePageSizeChange} />

      {clinic?.id && (
        <BulkUploadDialog
          open={showBulkUpload}
          onClose={() => setShowBulkUpload(false)}
          entityType="service_area"
          clinicId={clinic.id}
          branchId={null}
          onComplete={fetchAreas}
          templateColumns={BULK_COLUMNS}
          validateRow={validateRow}
          importData={importData}
        />
      )}
    </div>
  );
}
