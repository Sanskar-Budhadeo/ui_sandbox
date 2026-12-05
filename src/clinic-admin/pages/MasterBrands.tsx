import { useState, useEffect, useCallback } from 'react';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';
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
import { Plus, Search, Edit, Trash2, Globe, Building2, Package, Upload } from 'lucide-react';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { useQuery } from '@tanstack/react-query';
import { BulkUploadDialog, ColumnMapping, ValidationResult } from '@/components/bulk-upload';

interface Brand {
  id: string;
  clinic_id: string | null;
  brand_name: string;
  brand_code: string;
  manufacturer_name: string | null;
  country_of_origin: string | null;
  logo_url: string | null;
  website: string | null;
  description: string | null;
  is_active: boolean;
  display_order: number;
}

const BULK_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Brand Name', required: true, description: 'Name of the brand' },
  { templateColumn: 'Brand Code', required: true, description: 'Unique brand code' },
  { templateColumn: 'Manufacturer', required: false, description: 'Manufacturer name' },
  { templateColumn: 'Country', required: false, description: 'Country of origin' },
  { templateColumn: 'Website', required: false, description: 'Brand website URL' },
  { templateColumn: 'Description', required: false, description: 'Brand description' },
];

export default function MasterBrands() {
  const { clinic } = useClinic();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Brand | null>(null);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [form, setForm] = useState({ brand_name: '', brand_code: '', manufacturer_name: '', country_of_origin: '', website: '', description: '' });

  // Fetch inventory item counts per brand
  const { data: brandItemCounts = {} } = useQuery({
    queryKey: ['brand-item-counts', clinic?.id],
    queryFn: async () => {
      if (!clinic?.id) return {};
      const { data, error } = await supabase
        .from('inventory_items')
        .select('brand_id')
        .eq('clinic_id', clinic.id)
        .eq('is_active', true)
        .not('brand_id', 'is', null);
      if (error) return {};
      const counts: Record<string, number> = {};
      (data || []).forEach((item: any) => {
        counts[item.brand_id] = (counts[item.brand_id] || 0) + 1;
      });
      return counts;
    },
    enabled: !!clinic?.id,
  });

  const fetchBrands = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('brands' as any)
      .select('*')
      .order('display_order');
    if (error) { console.error(error); toast.error('Failed to load brands'); }
    else setBrands((data as unknown as Brand[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchBrands(); }, [fetchBrands]);

  const filtered = brands.filter(b =>
    b.brand_name.toLowerCase().includes(search.toLowerCase()) ||
    b.manufacturer_name?.toLowerCase().includes(search.toLowerCase()) || ''
  );
  const { paginatedData: paginatedBrands, currentPage, pageSize, totalItems, setCurrentPage, setPageSize: handlePageSizeChange } = useTablePagination(filtered);

  const handleSave = async () => {
    if (!form.brand_name || !form.brand_code) { toast.error('Name and code required'); return; }
    try {
      if (editing) {
        const { error } = await supabase.from('brands' as any).update(form as any).eq('id', editing.id);
        if (error) throw error;
        toast.success('Brand updated');
      } else {
        const { error } = await supabase.from('brands' as any).insert({ ...form, clinic_id: clinic?.id, display_order: brands.length } as any);
        if (error) throw error;
        toast.success('Brand added');
      }
      setDialogOpen(false);
      setEditing(null);
      setForm({ brand_name: '', brand_code: '', manufacturer_name: '', country_of_origin: '', website: '', description: '' });
      fetchBrands();
    } catch (err: any) { toast.error(err.message); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this brand?')) return;
    const { error } = await supabase.from('brands' as any).delete().eq('id', id);
    if (error) toast.error(error.message);
    else { toast.success('Brand deleted'); fetchBrands(); }
  };

  const openEdit = (b: Brand) => {
    setEditing(b);
    setForm({ brand_name: b.brand_name, brand_code: b.brand_code, manufacturer_name: b.manufacturer_name || '', country_of_origin: b.country_of_origin || '', website: b.website || '', description: b.description || '' });
    setDialogOpen(true);
  };

  const validateRow = (row: Record<string, any>, rowIndex: number): ValidationResult => {
    if (!row['Brand Name']?.trim()) return { row: rowIndex, status: 'error', message: 'Brand Name is required', data: row };
    if (!row['Brand Code']?.trim()) return { row: rowIndex, status: 'error', message: 'Brand Code is required', data: row };
    return { row: rowIndex, status: 'valid', data: row };
  };

  const importData = async (validRows: Record<string, any>[]) => {
    const records = validRows.map(r => ({
      brand_name: r['Brand Name']?.trim(),
      brand_code: r['Brand Code']?.trim().toUpperCase(),
      manufacturer_name: r['Manufacturer']?.trim() || null,
      country_of_origin: r['Country']?.trim() || null,
      website: r['Website']?.trim() || null,
      description: r['Description']?.trim() || null,
      clinic_id: clinic?.id,
      display_order: 0,
    }));
    const { error } = await supabase.from('brands' as any).insert(records as any);
    if (error) throw error;
    return { success: records.length, failed: 0 };
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Brand & Manufacturer Master</h1>
          <p className="text-sm text-muted-foreground">Manage product brands and manufacturers</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setShowBulkUpload(true)}>
            <Upload className="h-4 w-4 mr-2" />Bulk Upload
          </Button>
          <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) { setEditing(null); setForm({ brand_name: '', brand_code: '', manufacturer_name: '', country_of_origin: '', website: '', description: '' }); } }}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4 mr-2" />Add Brand</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editing ? 'Edit Brand' : 'Add Brand'}</DialogTitle></DialogHeader>
              <div className="space-y-4">
                {!editing && (
                  <AiGenerateButton
                    masterType="brand"
                    placeholder="e.g. Cetaphil skincare brand from France"
                    onGenerated={(data) => setForm(f => ({
                      ...f,
                      brand_name: data.brand_name || f.brand_name,
                      brand_code: data.brand_code || f.brand_code,
                      manufacturer_name: data.manufacturer_name || f.manufacturer_name,
                      country_of_origin: data.country_of_origin || f.country_of_origin,
                      website: data.website || f.website,
                      description: data.description || f.description,
                    }))}
                  />
                )}
                <div className="grid grid-cols-2 gap-4">
                  <div><Label>Brand Name *</Label><Input value={form.brand_name} onChange={e => setForm(f => ({ ...f, brand_name: e.target.value }))} /></div>
                  <div><Label>Brand Code *</Label><Input value={form.brand_code} onChange={e => setForm(f => ({ ...f, brand_code: e.target.value.toUpperCase() }))} /></div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div><Label>Manufacturer</Label><Input value={form.manufacturer_name} onChange={e => setForm(f => ({ ...f, manufacturer_name: e.target.value }))} /></div>
                  <div><Label>Country</Label><Input value={form.country_of_origin} onChange={e => setForm(f => ({ ...f, country_of_origin: e.target.value }))} /></div>
                </div>
                <div><Label>Website</Label><Input value={form.website} onChange={e => setForm(f => ({ ...f, website: e.target.value }))} /></div>
                <div><Label>Description</Label><Input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
                <Button onClick={handleSave} className="w-full">{editing ? 'Update' : 'Add'} Brand</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search brands..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Brand</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Manufacturer</TableHead>
                <TableHead>Country</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Scope</TableHead>
                <TableHead className="w-24">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No brands found</TableCell></TableRow>
              ) : paginatedBrands.map(b => (
                <TableRow key={b.id}>
                  <TableCell className="font-medium">{b.brand_name}</TableCell>
                  <TableCell><code className="text-xs bg-muted px-1.5 py-0.5 rounded">{b.brand_code}</code></TableCell>
                  <TableCell>{b.manufacturer_name || '—'}</TableCell>
                  <TableCell>{b.country_of_origin || '—'}</TableCell>
                  <TableCell>
                    {brandItemCounts[b.id] ? (
                      <Badge variant="secondary" className="gap-1">
                        <Package className="h-3 w-3" />
                        {brandItemCounts[b.id]}
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">0</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={b.clinic_id ? 'default' : 'secondary'}>
                      {b.clinic_id ? <Building2 className="h-3 w-3 mr-1" /> : <Globe className="h-3 w-3 mr-1" />}
                      {b.clinic_id ? 'Clinic' : 'Global'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(b)}><Edit className="h-4 w-4" /></Button>
                      {b.clinic_id && <Button variant="ghost" size="icon" onClick={() => handleDelete(b.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <DataPagination currentPage={currentPage} totalItems={totalItems} pageSize={pageSize} onPageChange={setCurrentPage} onPageSizeChange={handlePageSizeChange} />

      {clinic?.id && (
        <BulkUploadDialog
          open={showBulkUpload}
          onClose={() => setShowBulkUpload(false)}
          entityType="brand"
          clinicId={clinic.id}
          onComplete={fetchBrands}
          templateColumns={BULK_COLUMNS}
          validateRow={validateRow}
          importData={importData}
        />
      )}
    </div>
  );
}
