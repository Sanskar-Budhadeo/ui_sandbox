import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { BranchSelect } from '../components/BranchSelect';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Search, Edit, Building2, Phone, Mail, Upload, MoreVertical, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { BulkUploadDialog, ColumnMapping, ValidationResult } from '@/components/bulk-upload';

interface Vendor {
  id: string;
  vendor_name: string;
  vendor_code: string | null;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  gst_number: string | null;
  payment_terms: string | null;
  credit_limit: number | null;
  is_active: boolean | null;
  notes: string | null;
  created_at: string;
}

const BULK_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Vendor Name', required: true, description: 'Company/vendor name' },
  { templateColumn: 'Vendor Code', required: false, description: 'e.g. VND-001' },
  { templateColumn: 'Contact Person', required: false },
  { templateColumn: 'Email', required: false },
  { templateColumn: 'Phone', required: false },
  { templateColumn: 'Address', required: false },
  { templateColumn: 'GST Number', required: false },
  { templateColumn: 'Payment Terms', required: false, description: 'e.g. Net 30, COD' },
  { templateColumn: 'Credit Limit', required: false, description: 'Numeric value' },
];

const VendorManagement = () => {
  const { clinicId } = useClinicAdminAuth();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const { selectedBranchId } = useBranchFilter();
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [deletingVendor, setDeletingVendor] = useState<Vendor | null>(null);
  const [formData, setFormData] = useState({
    vendor_name: '', vendor_code: '', contact_person: '', email: '', phone: '',
    address: '', gst_number: '', payment_terms: 'Net 30', credit_limit: 0, notes: ''
  });

  useEffect(() => {
    setActions(
      <div className="flex items-center gap-2">
        <Button variant="outline" onClick={() => setShowBulkUpload(true)}>
          <Upload className="h-4 w-4 mr-2" />Bulk Upload
        </Button>
        <Button onClick={() => setIsDialogOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />Add Supplier
        </Button>
      </div>
    );
    return () => clearActions();
  }, [setActions, clearActions]);

  useEffect(() => {
    if (clinicId) fetchVendors();
  }, [clinicId]);

  const fetchVendors = async () => {
    if (!clinicId) return;
    setLoading(true);
    const { data, error } = await supabase.from('vendors').select('*').eq('clinic_id', clinicId).order('vendor_name');
    if (error) toast.error('Failed to fetch vendors');
    else setVendors(data || []);
    setLoading(false);
  };

  const handleSubmit = async () => {
    if (!clinicId || !formData.vendor_name) { toast.error('Vendor name is required'); return; }
    const vendorData = {
      clinic_id: clinicId, vendor_name: formData.vendor_name,
      vendor_code: formData.vendor_code || null, contact_person: formData.contact_person || null,
      email: formData.email || null, phone: formData.phone || null, address: formData.address || null,
      gst_number: formData.gst_number || null, payment_terms: formData.payment_terms || null,
      credit_limit: formData.credit_limit || 0, notes: formData.notes || null
    };
    if (editingVendor) {
      const { error } = await supabase.from('vendors').update(vendorData).eq('id', editingVendor.id);
      if (error) toast.error('Failed to update vendor');
      else { toast.success('Vendor updated successfully'); fetchVendors(); resetForm(); }
    } else {
      const { error } = await supabase.from('vendors').insert(vendorData);
      if (error) toast.error('Failed to add vendor');
      else { toast.success('Vendor added successfully'); fetchVendors(); resetForm(); }
    }
  };

  const resetForm = () => {
    setFormData({ vendor_name: '', vendor_code: '', contact_person: '', email: '', phone: '', address: '', gst_number: '', payment_terms: 'Net 30', credit_limit: 0, notes: '' });
    setEditingVendor(null);
    setIsDialogOpen(false);
  };

  const handleEdit = (vendor: Vendor) => {
    setEditingVendor(vendor);
    setFormData({
      vendor_name: vendor.vendor_name, vendor_code: vendor.vendor_code || '',
      contact_person: vendor.contact_person || '', email: vendor.email || '',
      phone: vendor.phone || '', address: vendor.address || '',
      gst_number: vendor.gst_number || '', payment_terms: vendor.payment_terms || 'Net 30',
      credit_limit: vendor.credit_limit || 0, notes: vendor.notes || ''
    });
    setIsDialogOpen(true);
  };

  const handleToggleActive = async (vendor: Vendor, checked: boolean) => {
    setVendors(prev => prev.map(v => v.id === vendor.id ? { ...v, is_active: checked } : v));
    const { error } = await supabase.from('vendors').update({ is_active: checked }).eq('id', vendor.id);
    if (error) {
      toast.error('Failed to update status');
      setVendors(prev => prev.map(v => v.id === vendor.id ? { ...v, is_active: !checked } : v));
    } else {
      toast.success(`Supplier marked ${checked ? 'Active' : 'Inactive'}`);
    }
  };

  const handleDelete = async () => {
    if (!deletingVendor) return;
    const { error } = await supabase.from('vendors').delete().eq('id', deletingVendor.id);
    if (error) {
      if (error.code === '23503' || /foreign key|violates/i.test(error.message)) {
        toast.error('Cannot delete — supplier is linked to existing purchase orders. Mark inactive instead.');
      } else {
        toast.error('Failed to delete supplier');
      }
    } else {
      toast.success('Supplier deleted');
      fetchVendors();
    }
    setDeletingVendor(null);
  };

  const filteredVendors = vendors.filter(v =>
    v.vendor_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    v.contact_person?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    v.vendor_code?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const validateRow = (row: Record<string, any>, rowIndex: number): ValidationResult => {
    if (!row['Vendor Name']?.trim()) return { row: rowIndex, status: 'error', message: 'Vendor Name is required', data: row };
    return { row: rowIndex, status: 'valid', data: row };
  };

  const importData = async (validRows: Record<string, any>[]) => {
    const records = validRows.map(r => ({
      vendor_name: r['Vendor Name']?.trim(),
      vendor_code: r['Vendor Code']?.trim() || null,
      contact_person: r['Contact Person']?.trim() || null,
      email: r['Email']?.trim() || null,
      phone: r['Phone']?.toString().trim() || null,
      address: r['Address']?.trim() || null,
      gst_number: r['GST Number']?.trim() || null,
      payment_terms: r['Payment Terms']?.trim() || 'Net 30',
      credit_limit: parseFloat(r['Credit Limit']) || 0,
      clinic_id: clinicId,
    }));
    const { error } = await supabase.from('vendors').insert(records);
    if (error) throw error;
    return { success: records.length, failed: 0 };
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <BranchSelect value={selectedBranchId} onChange={() => {}} />
      </div>
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingVendor ? 'Edit Vendor' : 'Add New Vendor'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <AiGenerateButton
              masterType="vendor"
              placeholder="e.g., Cipla Limited"
              onGenerated={(data) => setFormData(prev => ({
                ...prev,
                vendor_name: data.vendor_name || prev.vendor_name,
                vendor_code: data.vendor_code || prev.vendor_code,
                contact_person: data.contact_person || prev.contact_person,
                email: data.email || prev.email,
                phone: data.phone || prev.phone,
                address: data.address || prev.address,
                gst_number: data.gst_number || prev.gst_number,
                payment_terms: data.payment_terms || prev.payment_terms,
                credit_limit: data.credit_limit ?? prev.credit_limit,
                notes: data.notes || prev.notes,
              }))}
            />
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Vendor Name *</Label>
                <Input value={formData.vendor_name} onChange={(e) => setFormData({ ...formData, vendor_name: e.target.value })} placeholder="Company Name" />
              </div>
              <div className="space-y-2">
                <Label>Vendor Code</Label>
                <Input value={formData.vendor_code} onChange={(e) => setFormData({ ...formData, vendor_code: e.target.value })} placeholder="VND-001" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Contact Person</Label>
                <Input value={formData.contact_person} onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })} placeholder="John Doe" />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} placeholder="+91 9876543210" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Email</Label>
                <Input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} placeholder="vendor@example.com" />
              </div>
              <div className="space-y-2">
                <Label>GST Number</Label>
                <Input value={formData.gst_number} onChange={(e) => setFormData({ ...formData, gst_number: e.target.value })} placeholder="22AAAAA0000A1Z5" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Address</Label>
              <Textarea value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} placeholder="Full address" rows={2} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Payment Terms</Label>
                <Input value={formData.payment_terms} onChange={(e) => setFormData({ ...formData, payment_terms: e.target.value })} placeholder="Net 30, COD, etc." />
              </div>
              <div className="space-y-2">
                <Label>Credit Limit (₹)</Label>
                <Input type="number" value={formData.credit_limit} onChange={(e) => setFormData({ ...formData, credit_limit: parseFloat(e.target.value) || 0 })} placeholder="50000" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} placeholder="Additional notes about the vendor" rows={2} />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={resetForm}>Cancel</Button>
              <Button onClick={handleSubmit}>{editingVendor ? 'Update Vendor' : 'Add Vendor'}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search vendors..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9" />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : filteredVendors.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Building2 className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No vendors found. Add your first vendor to get started.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Payment Terms</TableHead>
                  <TableHead>Credit Limit</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredVendors.map((vendor) => (
                  <TableRow key={vendor.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{vendor.vendor_name}</p>
                        {vendor.vendor_code && <p className="text-xs text-muted-foreground">{vendor.vendor_code}</p>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        {vendor.contact_person && <p className="text-sm">{vendor.contact_person}</p>}
                        {vendor.phone && <p className="text-xs text-muted-foreground flex items-center gap-1"><Phone className="h-3 w-3" /> {vendor.phone}</p>}
                        {vendor.email && <p className="text-xs text-muted-foreground flex items-center gap-1"><Mail className="h-3 w-3" /> {vendor.email}</p>}
                      </div>
                    </TableCell>
                    <TableCell>{vendor.payment_terms || '-'}</TableCell>
                    <TableCell>₹{vendor.credit_limit?.toLocaleString() || 0}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={!!vendor.is_active}
                          onCheckedChange={(checked) => handleToggleActive(vendor, checked)}
                          aria-label="Toggle supplier active status"
                        />
                        <span className="text-xs text-muted-foreground">
                          {vendor.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleEdit(vendor)}>
                            <Edit className="h-4 w-4 mr-2" /> Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => setDeletingVendor(vendor)}
                          >
                            <Trash2 className="h-4 w-4 mr-2" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {clinicId && (
        <BulkUploadDialog
          open={showBulkUpload}
          onClose={() => setShowBulkUpload(false)}
          entityType="vendor"
          clinicId={clinicId}
          branchId={null}
          onComplete={fetchVendors}
          templateColumns={BULK_COLUMNS}
          validateRow={validateRow}
          importData={importData}
        />
      )}

      <AlertDialog open={!!deletingVendor} onOpenChange={(open) => !open && setDeletingVendor(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete supplier?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{deletingVendor?.vendor_name}</strong>. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default VendorManagement;
