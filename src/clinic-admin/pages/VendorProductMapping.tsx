import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { Plus, Trash2, Search, Building2 } from 'lucide-react';
import { toast } from 'sonner';

interface VPMapping {
  id: string;
  vendor_id: string;
  inventory_item_id: string;
  vendor_sku: string | null;
  vendor_price: number | null;
  lead_time_days: number | null;
  is_preferred: boolean;
  vendor_name?: string;
  item_name?: string;
}

export default function VendorProductMapping() {
  const { clinicId } = useClinicAdminAuth();
  const [mappings, setMappings] = useState<VPMapping[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [filterVendor, setFilterVendor] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Form state
  const [formVendor, setFormVendor] = useState('');
  const [formItem, setFormItem] = useState('');
  const [formSku, setFormSku] = useState('');
  const [formPrice, setFormPrice] = useState('');
  const [formLeadTime, setFormLeadTime] = useState('');
  const [formPreferred, setFormPreferred] = useState(false);

  useEffect(() => {
    if (!clinicId) return;
    fetchAll();
  }, [clinicId]);

  const fetchAll = async () => {
    if (!clinicId) return;
    setLoading(true);
    try {
      const [mappingsRes, vendorsRes, itemsRes] = await Promise.all([
        supabase
          .from('vendor_product_mapping')
          .select('*, vendors(vendor_name), inventory_items(item_name)')
          .eq('clinic_id', clinicId)
          .order('created_at', { ascending: false }),
        supabase
          .from('vendors')
          .select('id, vendor_name')
          .eq('clinic_id', clinicId)
          .eq('is_active', true)
          .order('vendor_name'),
        supabase
          .from('inventory_items')
          .select('id, item_name')
          .eq('clinic_id', clinicId)
          .eq('is_active', true)
          .order('item_name'),
      ]);

      const mappingsData = (mappingsRes.data || []).map((m: any) => ({
        ...m,
        vendor_name: m.vendors?.vendor_name,
        item_name: m.inventory_items?.item_name,
      }));

      setMappings(mappingsData);
      setVendors(vendorsRes.data || []);
      setItems(itemsRes.data || []);
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async () => {
    if (!clinicId || !formVendor || !formItem) {
      toast.error('Please select vendor and item');
      return;
    }
    try {
      const { error } = await supabase.from('vendor_product_mapping').insert({
        clinic_id: clinicId,
        vendor_id: formVendor,
        inventory_item_id: formItem,
        vendor_sku: formSku || null,
        vendor_price: formPrice ? Number(formPrice) : null,
        lead_time_days: formLeadTime ? Number(formLeadTime) : null,
        is_preferred: formPreferred,
      });
      if (error) throw error;
      toast.success('Mapping added');
      setDialogOpen(false);
      resetForm();
      fetchAll();
    } catch (err: any) {
      toast.error(err.message || 'Failed to add mapping');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase.from('vendor_product_mapping').delete().eq('id', id);
      if (error) throw error;
      toast.success('Mapping removed');
      fetchAll();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete');
    }
  };

  const resetForm = () => {
    setFormVendor(''); setFormItem(''); setFormSku(''); setFormPrice(''); setFormLeadTime(''); setFormPreferred(false);
  };

  const filtered = mappings.filter(m => {
    if (filterVendor !== 'all' && m.vendor_id !== filterVendor) return false;
    if (searchTerm && !m.item_name?.toLowerCase().includes(searchTerm.toLowerCase()) && !m.vendor_name?.toLowerCase().includes(searchTerm.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="sr-only">Vendor Product Mapping</h1>
          <p className="text-muted-foreground">Link vendors to inventory items with pricing and lead times</p>
        </div>
        <Button onClick={() => { resetForm(); setDialogOpen(true); }}><Plus className="h-4 w-4 mr-1" />Add Mapping</Button>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search item or vendor…" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-9" />
        </div>
        <Select value={filterVendor} onValueChange={setFilterVendor}>
          <SelectTrigger className="w-[200px]"><Building2 className="h-4 w-4 mr-2" /><SelectValue placeholder="All Vendors" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Vendors</SelectItem>
            {vendors.map(v => <SelectItem key={v.id} value={v.id}>{v.vendor_name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Vendor</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Vendor SKU</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead className="text-right">Lead Time</TableHead>
                <TableHead>Preferred</TableHead>
                <TableHead className="w-12"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Loading…</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No mappings found</TableCell></TableRow>
              ) : filtered.map(m => (
                <TableRow key={m.id}>
                  <TableCell className="font-medium">{m.vendor_name || '—'}</TableCell>
                  <TableCell>{m.item_name || '—'}</TableCell>
                  <TableCell>{m.vendor_sku || '—'}</TableCell>
                  <TableCell className="text-right">{m.vendor_price != null ? `₹${Number(m.vendor_price).toLocaleString()}` : '—'}</TableCell>
                  <TableCell className="text-right">{m.lead_time_days != null ? `${m.lead_time_days}d` : '—'}</TableCell>
                  <TableCell>{m.is_preferred ? <Badge>Preferred</Badge> : <Badge variant="outline">No</Badge>}</TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(m.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Vendor–Product Mapping</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Vendor *</Label>
              <Select value={formVendor} onValueChange={setFormVendor}>
                <SelectTrigger><SelectValue placeholder="Select vendor" /></SelectTrigger>
                <SelectContent>{vendors.map(v => <SelectItem key={v.id} value={v.id}>{v.vendor_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Inventory Item *</Label>
              <Select value={formItem} onValueChange={setFormItem}>
                <SelectTrigger><SelectValue placeholder="Select item" /></SelectTrigger>
                <SelectContent>{items.map(i => <SelectItem key={i.id} value={i.id}>{i.item_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Vendor SKU</Label><Input value={formSku} onChange={e => setFormSku(e.target.value)} /></div>
              <div><Label>Vendor Price (₹)</Label><Input type="number" value={formPrice} onChange={e => setFormPrice(e.target.value)} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Lead Time (days)</Label><Input type="number" value={formLeadTime} onChange={e => setFormLeadTime(e.target.value)} /></div>
              <div className="flex items-center gap-2 pt-6"><Switch checked={formPreferred} onCheckedChange={setFormPreferred} /><Label>Preferred vendor</Label></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleAdd}>Add Mapping</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
