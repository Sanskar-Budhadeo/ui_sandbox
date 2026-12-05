import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { BranchSelect } from '../components/BranchSelect';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Plus, Pencil, Trash2, Thermometer, MapPin, Upload } from 'lucide-react';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { toast } from 'sonner';
import { BulkUploadDialog, ColumnMapping, ValidationResult } from '@/components/bulk-upload';
import { useLookupValues } from '@/hooks/useLookupValues';

interface StorageLocation {
  id: string;
  clinic_id: string;
  branch_id: string | null;
  location_name: string;
  location_code: string;
  location_type: string;
  parent_location_id: string | null;
  temperature_controlled: boolean;
  is_active: boolean;
}

const BULK_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Location Name', required: true, description: 'Name of the storage location' },
  { templateColumn: 'Location Code', required: false, description: 'Auto-generated if empty' },
  { templateColumn: 'Location Type', required: false, description: 'room, shelf, fridge, cabinet, drawer, freezer' },
  { templateColumn: 'Temperature Controlled', required: false, description: 'Yes or No' },
];

export default function MasterStorageLocations() {
  const { clinic } = useClinic();
  const { selectedBranchId } = useBranchFilter();
  const { data: locationTypes = [] } = useLookupValues('location_type');
  const [locations, setLocations] = useState<StorageLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<StorageLocation | null>(null);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [form, setForm] = useState({ location_name: '', location_code: '', location_type: 'shelf', temperature_controlled: false, parent_location_id: '' });

  const fetchLocations = useCallback(async () => {
    if (!clinic?.id) return;
    setLoading(true);
    try {
      let query = supabase.from('storage_locations' as any).select('*').eq('clinic_id', clinic.id).order('location_name');
      if (selectedBranchId) {
        query = query.or(`branch_id.eq.${selectedBranchId},branch_id.is.null`);
      }
      const { data, error } = await query;
      if (error) throw error;
      setLocations((data as unknown as StorageLocation[]) || []);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [clinic?.id, selectedBranchId]);

  useEffect(() => { fetchLocations(); }, [fetchLocations]);

  const openAdd = () => {
    setEditing(null);
    setForm({ location_name: '', location_code: '', location_type: 'shelf', temperature_controlled: false, parent_location_id: '' });
    setDialogOpen(true);
  };

  const openEdit = (loc: StorageLocation) => {
    setEditing(loc);
    setForm({ location_name: loc.location_name, location_code: loc.location_code, location_type: loc.location_type, temperature_controlled: loc.temperature_controlled, parent_location_id: loc.parent_location_id || '' });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!clinic?.id || !form.location_name.trim()) return;
    const payload: any = {
      clinic_id: clinic.id,
      branch_id: selectedBranchId || null,
      location_name: form.location_name.trim(),
      location_code: form.location_code.trim() || form.location_name.trim().toUpperCase().replace(/\s+/g, '_').slice(0, 20),
      location_type: form.location_type,
      temperature_controlled: form.temperature_controlled,
      parent_location_id: form.parent_location_id || null,
    };
    try {
      if (editing) {
        const { error } = await supabase.from('storage_locations' as any).update(payload).eq('id', editing.id);
        if (error) throw error;
        toast.success('Location updated');
      } else {
        const { error } = await supabase.from('storage_locations' as any).insert(payload);
        if (error) throw error;
        toast.success('Location added');
      }
      setDialogOpen(false);
      fetchLocations();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase.from('storage_locations' as any).delete().eq('id', id);
      if (error) throw error;
      toast.success('Location deleted');
      fetchLocations();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  // locationTypes now comes from useLookupValues

  const validateRow = (row: Record<string, any>, rowIndex: number): ValidationResult => {
    if (!row['Location Name']?.trim()) return { row: rowIndex, status: 'error', message: 'Location Name is required', data: row };
    return { row: rowIndex, status: 'valid', data: row };
  };

  const importData = async (validRows: Record<string, any>[]) => {
    const records = validRows.map(r => ({
      location_name: r['Location Name']?.trim(),
      location_code: r['Location Code']?.trim() || r['Location Name']?.trim().toUpperCase().replace(/\s+/g, '_').slice(0, 20),
      location_type: r['Location Type']?.trim().toLowerCase() || 'shelf',
      temperature_controlled: ['yes', 'true', '1'].includes((r['Temperature Controlled'] || '').toString().toLowerCase()),
      clinic_id: clinic?.id,
      branch_id: selectedBranchId || null,
    }));
    const { error } = await supabase.from('storage_locations' as any).insert(records as any);
    if (error) throw error;
    return { success: records.length, failed: 0 };
  };

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2"><MapPin className="h-5 w-5" /> Storage Locations</CardTitle>
              <CardDescription>Manage storage locations for inventory items per branch</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <BranchSelect value={selectedBranchId} onChange={() => {}} />
              <Button variant="outline" onClick={() => setShowBulkUpload(true)} size="sm">
                <Upload className="h-4 w-4 mr-1" /> Bulk Upload
              </Button>
              <Button onClick={openAdd} size="sm"><Plus className="h-4 w-4 mr-1" /> Add Location</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-center text-muted-foreground py-8">Loading...</p>
          ) : locations.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No storage locations configured. Add your first location.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {locations.map(loc => (
                <div key={loc.id} className="group border rounded-lg p-4 hover:border-primary/30 transition-colors">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-medium text-sm">{loc.location_name}</p>
                      <p className="text-xs text-muted-foreground">{loc.location_code}</p>
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(loc)}><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDelete(loc.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <Badge variant="outline" className="text-xs capitalize">{loc.location_type}</Badge>
                    {loc.temperature_controlled && (
                      <Badge variant="secondary" className="text-xs gap-1"><Thermometer className="h-3 w-3" /> Temp Controlled</Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit' : 'Add'} Storage Location</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {!editing && (
              <AiGenerateButton
                masterType="storage_location"
                placeholder="e.g. Temperature controlled pharma fridge"
                onGenerated={(data) => setForm(f => ({
                  ...f,
                  location_name: data.location_name || f.location_name,
                  location_code: data.location_code || f.location_code,
                  location_type: data.location_type || f.location_type,
                  temperature_controlled: data.temperature_controlled ?? f.temperature_controlled,
                }))}
              />
            )}
            <div>
              <Label>Name</Label>
              <Input value={form.location_name} onChange={e => setForm(f => ({ ...f, location_name: e.target.value }))} placeholder="e.g. Main Fridge" />
            </div>
            <div>
              <Label>Code</Label>
              <Input value={form.location_code} onChange={e => setForm(f => ({ ...f, location_code: e.target.value }))} placeholder="Auto-generated if empty" />
            </div>
            <div>
              <Label>Type</Label>
              <Select value={form.location_type} onValueChange={v => setForm(f => ({ ...f, location_type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {locationTypes.map(t => <SelectItem key={t.value_code} value={t.value_code} className="capitalize">{t.value_label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={form.temperature_controlled} onCheckedChange={v => setForm(f => ({ ...f, temperature_controlled: v }))} />
              <Label>Temperature Controlled</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={!form.location_name.trim()}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {clinic?.id && (
        <BulkUploadDialog
          open={showBulkUpload}
          onClose={() => setShowBulkUpload(false)}
          entityType="storage_location"
          clinicId={clinic.id}
          branchId={selectedBranchId || null}
          onComplete={fetchLocations}
          templateColumns={BULK_COLUMNS}
          validateRow={validateRow}
          importData={importData}
        />
      )}
    </>
  );
}
