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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Search, Edit, Trash2, AlertTriangle, Upload } from 'lucide-react';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { format, isPast, addDays, isWithinInterval } from 'date-fns';
import { BulkUploadDialog, ColumnMapping, ValidationResult } from '@/components/bulk-upload';
import { useLookupValues } from '@/hooks/useLookupValues';

interface Device {
  id: string;
  clinic_id: string;
  branch_id: string | null;
  device_name: string;
  device_code: string;
  device_type: string;
  model_number: string | null;
  serial_number: string | null;
  purchase_date: string | null;
  warranty_expiry: string | null;
  amc_expiry: string | null;
  last_service_date: string | null;
  next_service_date: string | null;
  calibration_due_date: string | null;
  status: string;
}

const BULK_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Device Name', required: true, description: 'Name of the device' },
  { templateColumn: 'Device Code', required: true, description: 'Unique device code' },
  { templateColumn: 'Device Type', required: true, description: 'LASER, IPL, RF, HIFU, CRYO, LED, etc.' },
  { templateColumn: 'Model Number', required: false },
  { templateColumn: 'Serial Number', required: false },
  { templateColumn: 'Purchase Date', required: false, description: 'YYYY-MM-DD' },
  { templateColumn: 'Warranty Expiry', required: false, description: 'YYYY-MM-DD' },
  { templateColumn: 'AMC Expiry', required: false, description: 'YYYY-MM-DD' },
];

export default function MasterDevices() {
  const { clinic } = useClinic();
  const [devices, setDevices] = useState<Device[]>([]);
  const { data: deviceTypes = [] } = useLookupValues('device_type');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Device | null>(null);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [form, setForm] = useState({
    device_name: '', device_code: '', device_type: 'LASER', model_number: '', serial_number: '',
    purchase_date: '', warranty_expiry: '', amc_expiry: '', next_service_date: '', calibration_due_date: ''
  });

  const fetchDevices = useCallback(async () => {
    if (!clinic?.id) return;
    setLoading(true);
    const { data, error } = await supabase.from('device_master' as any).select('*').eq('clinic_id', clinic.id).order('device_name');
    if (error) { console.error(error); toast.error('Failed to load devices'); }
    else setDevices((data as unknown as Device[]) || []);
    setLoading(false);
  }, [clinic?.id]);

  useEffect(() => { fetchDevices(); }, [fetchDevices]);

  const filtered = devices.filter(d => d.device_name.toLowerCase().includes(search.toLowerCase()) || d.device_code.toLowerCase().includes(search.toLowerCase()));
  const { paginatedData: paginatedDevices, currentPage, pageSize, totalItems, setCurrentPage, setPageSize: handlePageSizeChange } = useTablePagination(filtered);

  const isExpiringSoon = (dateStr: string | null) => {
    if (!dateStr) return false;
    const date = new Date(dateStr);
    return isWithinInterval(date, { start: new Date(), end: addDays(new Date(), 30) });
  };

  const isExpired = (dateStr: string | null) => dateStr ? isPast(new Date(dateStr)) : false;

  const handleSave = async () => {
    if (!form.device_name || !form.device_code || !clinic?.id) { toast.error('Name and code required'); return; }
    const payload: any = { ...form, clinic_id: clinic.id };
    Object.keys(payload).forEach(k => { if (payload[k] === '') payload[k] = null; });
    payload.device_name = form.device_name;
    payload.device_code = form.device_code;
    payload.device_type = form.device_type;
    try {
      if (editing) {
        const { error } = await supabase.from('device_master' as any).update(payload).eq('id', editing.id);
        if (error) throw error;
        toast.success('Device updated');
      } else {
        const { error } = await supabase.from('device_master' as any).insert(payload);
        if (error) throw error;
        toast.success('Device added');
      }
      setDialogOpen(false); setEditing(null);
      setForm({ device_name: '', device_code: '', device_type: 'LASER', model_number: '', serial_number: '', purchase_date: '', warranty_expiry: '', amc_expiry: '', next_service_date: '', calibration_due_date: '' });
      fetchDevices();
    } catch (err: any) { toast.error(err.message); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this device?')) return;
    const { error } = await supabase.from('device_master' as any).delete().eq('id', id);
    if (error) toast.error(error.message); else { toast.success('Deleted'); fetchDevices(); }
  };

  const openEdit = (d: Device) => {
    setEditing(d);
    setForm({
      device_name: d.device_name, device_code: d.device_code, device_type: d.device_type,
      model_number: d.model_number || '', serial_number: d.serial_number || '',
      purchase_date: d.purchase_date || '', warranty_expiry: d.warranty_expiry || '',
      amc_expiry: d.amc_expiry || '', next_service_date: d.next_service_date || '',
      calibration_due_date: d.calibration_due_date || ''
    });
    setDialogOpen(true);
  };

  const getStatusBadge = (d: Device) => {
    if (d.status === 'inactive') return <Badge variant="secondary">Inactive</Badge>;
    if (d.status === 'maintenance') return <Badge className="bg-amber-100 text-amber-800">Maintenance</Badge>;
    return <Badge className="bg-green-100 text-green-800">Active</Badge>;
  };

  const validateRow = (row: Record<string, any>, rowIndex: number): ValidationResult => {
    if (!row['Device Name']?.trim()) return { row: rowIndex, status: 'error', message: 'Device Name is required', data: row };
    if (!row['Device Code']?.trim()) return { row: rowIndex, status: 'error', message: 'Device Code is required', data: row };
    if (!row['Device Type']?.trim()) return { row: rowIndex, status: 'error', message: 'Device Type is required', data: row };
    return { row: rowIndex, status: 'valid', data: row };
  };

  const importData = async (validRows: Record<string, any>[]) => {
    const records = validRows.map(r => ({
      device_name: r['Device Name']?.trim(),
      device_code: r['Device Code']?.trim().toUpperCase(),
      device_type: r['Device Type']?.trim().toUpperCase() || 'OTHER',
      model_number: r['Model Number']?.trim() || null,
      serial_number: r['Serial Number']?.trim() || null,
      purchase_date: r['Purchase Date']?.trim() || null,
      warranty_expiry: r['Warranty Expiry']?.trim() || null,
      amc_expiry: r['AMC Expiry']?.trim() || null,
      clinic_id: clinic?.id,
    }));
    const { error } = await supabase.from('device_master' as any).insert(records as any);
    if (error) throw error;
    return { success: records.length, failed: 0 };
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Device & Equipment Master</h1>
          <p className="text-sm text-muted-foreground">LASER, IPL, RF, HIFU devices with warranty & maintenance tracking</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setShowBulkUpload(true)}>
            <Upload className="h-4 w-4 mr-2" />Bulk Upload
          </Button>
          <Dialog open={dialogOpen} onOpenChange={o => { setDialogOpen(o); if (!o) setEditing(null); }}>
            <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-2" />Add Device</Button></DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>{editing ? 'Edit' : 'Add'} Device</DialogTitle></DialogHeader>
              <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
                {!editing && (
                  <AiGenerateButton
                    masterType="device"
                    placeholder="e.g. Candela GentleMax Pro laser"
                    onGenerated={(data) => setForm(f => ({
                      ...f,
                      device_name: data.device_name || f.device_name,
                      device_code: data.device_code || f.device_code,
                      device_type: data.device_type || f.device_type,
                      model_number: data.model_number || f.model_number,
                      serial_number: data.serial_number || f.serial_number,
                    }))}
                  />
                )}
                <div className="grid grid-cols-2 gap-4">
                  <div><Label>Device Name *</Label><Input value={form.device_name} onChange={e => setForm(f => ({ ...f, device_name: e.target.value }))} /></div>
                  <div><Label>Device Code *</Label><Input value={form.device_code} onChange={e => setForm(f => ({ ...f, device_code: e.target.value.toUpperCase() }))} /></div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Device Type</Label>
                    <Select value={form.device_type} onValueChange={v => setForm(f => ({ ...f, device_type: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{deviceTypes.map(t => <SelectItem key={t.value_code} value={t.value_code}>{t.value_label}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div><Label>Model Number</Label><Input value={form.model_number} onChange={e => setForm(f => ({ ...f, model_number: e.target.value }))} /></div>
                </div>
                <div><Label>Serial Number</Label><Input value={form.serial_number} onChange={e => setForm(f => ({ ...f, serial_number: e.target.value }))} /></div>
                <div className="grid grid-cols-2 gap-4">
                  <div><Label>Purchase Date</Label><Input type="date" value={form.purchase_date} onChange={e => setForm(f => ({ ...f, purchase_date: e.target.value }))} /></div>
                  <div><Label>Warranty Expiry</Label><Input type="date" value={form.warranty_expiry} onChange={e => setForm(f => ({ ...f, warranty_expiry: e.target.value }))} /></div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div><Label>AMC Expiry</Label><Input type="date" value={form.amc_expiry} onChange={e => setForm(f => ({ ...f, amc_expiry: e.target.value }))} /></div>
                  <div><Label>Next Service Date</Label><Input type="date" value={form.next_service_date} onChange={e => setForm(f => ({ ...f, next_service_date: e.target.value }))} /></div>
                </div>
                <div><Label>Calibration Due</Label><Input type="date" value={form.calibration_due_date} onChange={e => setForm(f => ({ ...f, calibration_due_date: e.target.value }))} /></div>
                <Button onClick={handleSave} className="w-full">{editing ? 'Update' : 'Add'} Device</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search devices..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Device</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Serial No.</TableHead>
                <TableHead>Warranty</TableHead>
                <TableHead>AMC</TableHead>
                <TableHead>Next Service</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-24">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">No devices found</TableCell></TableRow>
              ) : paginatedDevices.map(d => (
                <TableRow key={d.id}>
                  <TableCell>
                    <div><span className="font-medium">{d.device_name}</span></div>
                    <div className="text-xs text-muted-foreground">{d.model_number}</div>
                  </TableCell>
                  <TableCell><Badge variant="outline">{d.device_type}</Badge></TableCell>
                  <TableCell className="font-mono text-xs">{d.serial_number || '—'}</TableCell>
                  <TableCell>
                    {d.warranty_expiry ? (
                      <span className={isExpired(d.warranty_expiry) ? 'text-destructive' : isExpiringSoon(d.warranty_expiry) ? 'text-amber-600' : ''}>
                        {isExpired(d.warranty_expiry) && <AlertTriangle className="h-3 w-3 inline mr-1" />}
                        {format(new Date(d.warranty_expiry), 'dd MMM yy')}
                      </span>
                    ) : '—'}
                  </TableCell>
                  <TableCell>
                    {d.amc_expiry ? (
                      <span className={isExpired(d.amc_expiry) ? 'text-destructive' : isExpiringSoon(d.amc_expiry) ? 'text-amber-600' : ''}>
                        {isExpired(d.amc_expiry) && <AlertTriangle className="h-3 w-3 inline mr-1" />}
                        {format(new Date(d.amc_expiry), 'dd MMM yy')}
                      </span>
                    ) : '—'}
                  </TableCell>
                  <TableCell>
                    {d.next_service_date ? (
                      <span className={isExpired(d.next_service_date) ? 'text-destructive font-medium' : isExpiringSoon(d.next_service_date) ? 'text-amber-600' : ''}>
                        {isExpired(d.next_service_date) && <AlertTriangle className="h-3 w-3 inline mr-1" />}
                        {format(new Date(d.next_service_date), 'dd MMM yy')}
                      </span>
                    ) : '—'}
                  </TableCell>
                  <TableCell>{getStatusBadge(d)}</TableCell>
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
      <DataPagination currentPage={currentPage} totalItems={totalItems} pageSize={pageSize} onPageChange={setCurrentPage} onPageSizeChange={handlePageSizeChange} />

      {clinic?.id && (
        <BulkUploadDialog
          open={showBulkUpload}
          onClose={() => setShowBulkUpload(false)}
          entityType="device"
          clinicId={clinic.id}
          onComplete={fetchDevices}
          templateColumns={BULK_COLUMNS}
          validateRow={validateRow}
          importData={importData}
        />
      )}
    </div>
  );
}
