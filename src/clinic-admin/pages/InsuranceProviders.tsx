import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Search, Edit, Shield, Phone, Mail, Globe, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Textarea } from '@/components/ui/textarea';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { BulkUploadDialog, ColumnMapping, ValidationResult } from '@/components/bulk-upload';

interface InsuranceProvider {
  id: string;
  provider_name: string;
  provider_code: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  website: string | null;
  address: string | null;
  claim_submission_email: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
}

const BULK_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Provider Name', required: true, description: 'Insurance provider name' },
  { templateColumn: 'Provider Code', required: false, description: 'Short code' },
  { templateColumn: 'Contact Email', required: false },
  { templateColumn: 'Contact Phone', required: false },
  { templateColumn: 'Website', required: false },
  { templateColumn: 'Address', required: false },
  { templateColumn: 'Claims Email', required: false, description: 'Claims submission email' },
  { templateColumn: 'Notes', required: false },
];

const InsuranceProviders = () => {
  const { clinicId } = useClinicAdminAuth();
  const [providers, setProviders] = useState<InsuranceProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [editingProvider, setEditingProvider] = useState<InsuranceProvider | null>(null);
  const [formData, setFormData] = useState({
    provider_name: '',
    provider_code: '',
    contact_email: '',
    contact_phone: '',
    website: '',
    address: '',
    claim_submission_email: '',
    notes: '',
    is_active: true,
  });

  useEffect(() => {
    if (clinicId) fetchProviders();
  }, [clinicId]);

  const fetchProviders = async () => {
    if (!clinicId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('insurance_providers')
      .select('*')
      .eq('clinic_id', clinicId)
      .order('provider_name');

    if (error) {
      toast.error('Failed to fetch insurance providers');
    } else {
      setProviders((data || []) as InsuranceProvider[]);
    }
    setLoading(false);
  };

  const handleSubmit = async () => {
    if (!clinicId || !formData.provider_name) {
      toast.error('Provider name is required');
      return;
    }

    const providerData = {
      clinic_id: clinicId,
      provider_name: formData.provider_name,
      provider_code: formData.provider_code || null,
      contact_email: formData.contact_email || null,
      contact_phone: formData.contact_phone || null,
      website: formData.website || null,
      address: formData.address || null,
      claim_submission_email: formData.claim_submission_email || null,
      notes: formData.notes || null,
      is_active: formData.is_active,
    };

    if (editingProvider) {
      const { error } = await supabase
        .from('insurance_providers')
        .update(providerData)
        .eq('id', editingProvider.id);

      if (error) {
        toast.error('Failed to update provider');
      } else {
        toast.success('Provider updated successfully');
        fetchProviders();
        resetForm();
      }
    } else {
      const { error } = await supabase
        .from('insurance_providers')
        .insert(providerData);

      if (error) {
        toast.error('Failed to add provider');
      } else {
        toast.success('Provider added successfully');
        fetchProviders();
        resetForm();
      }
    }
  };

  const resetForm = () => {
    setFormData({
      provider_name: '',
      provider_code: '',
      contact_email: '',
      contact_phone: '',
      website: '',
      address: '',
      claim_submission_email: '',
      notes: '',
      is_active: true,
    });
    setEditingProvider(null);
    setIsDialogOpen(false);
  };

  const handleEdit = (provider: InsuranceProvider) => {
    setEditingProvider(provider);
    setFormData({
      provider_name: provider.provider_name,
      provider_code: provider.provider_code || '',
      contact_email: provider.contact_email || '',
      contact_phone: provider.contact_phone || '',
      website: provider.website || '',
      address: provider.address || '',
      claim_submission_email: provider.claim_submission_email || '',
      notes: provider.notes || '',
      is_active: provider.is_active,
    });
    setIsDialogOpen(true);
  };

  const handleToggleActive = async (provider: InsuranceProvider) => {
    const { error } = await supabase
      .from('insurance_providers')
      .update({ is_active: !provider.is_active })
      .eq('id', provider.id);

    if (error) {
      toast.error('Failed to update provider status');
    } else {
      fetchProviders();
    }
  };

  const filteredProviders = providers.filter(p =>
    p.provider_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.provider_code?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground">Manage standardized list of insurance providers for claims</p>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setShowBulkUpload(true)}>
            <Upload className="h-4 w-4 mr-2" />Bulk Upload
          </Button>
          <Button onClick={() => setIsDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add Provider
          </Button>
        </div>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingProvider ? 'Edit Provider' : 'Add Insurance Provider'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <AiGenerateButton
              masterType="insurance_provider"
              placeholder="e.g., Star Health Insurance"
              onGenerated={(data) => setFormData(prev => ({
                ...prev,
                provider_name: data.provider_name || prev.provider_name,
                provider_code: data.provider_code || prev.provider_code,
                contact_email: data.contact_email || prev.contact_email,
                contact_phone: data.contact_phone || prev.contact_phone,
                website: data.website || prev.website,
                address: data.address || prev.address,
                claim_submission_email: data.claim_submission_email || prev.claim_submission_email,
                notes: data.notes || prev.notes,
                is_active: data.is_active ?? prev.is_active,
              }))}
            />
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Provider Name *</Label>
                <Input
                  value={formData.provider_name}
                  onChange={(e) => setFormData({ ...formData, provider_name: e.target.value })}
                  placeholder="e.g., Star Health Insurance"
                />
              </div>
              <div className="space-y-2">
                <Label>Provider Code</Label>
                <Input
                  value={formData.provider_code}
                  onChange={(e) => setFormData({ ...formData, provider_code: e.target.value })}
                  placeholder="e.g., STARHEALTH"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Contact Email</Label>
                <Input
                  type="email"
                  value={formData.contact_email}
                  onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                  placeholder="contact@provider.com"
                />
              </div>
              <div className="space-y-2">
                <Label>Contact Phone</Label>
                <Input
                  value={formData.contact_phone}
                  onChange={(e) => setFormData({ ...formData, contact_phone: e.target.value })}
                  placeholder="+91 1800..."
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Website</Label>
                <Input
                  value={formData.website}
                  onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                  placeholder="https://provider.com"
                />
              </div>
              <div className="space-y-2">
                <Label>Claims Submission Email</Label>
                <Input
                  type="email"
                  value={formData.claim_submission_email}
                  onChange={(e) => setFormData({ ...formData, claim_submission_email: e.target.value })}
                  placeholder="claims@provider.com"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Address</Label>
              <Textarea
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="Full address"
                rows={2}
              />
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Any additional notes..."
                rows={2}
              />
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
              />
              <Label>Active</Label>
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={resetForm}>Cancel</Button>
              <Button onClick={handleSubmit}>
                {editingProvider ? 'Update Provider' : 'Add Provider'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search providers..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : filteredProviders.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Shield className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No insurance providers found. Add your first provider to get started.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Provider</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Website</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProviders.map((provider) => (
                  <TableRow key={provider.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Shield className="h-4 w-4 text-primary" />
                        <div>
                          <p className="font-medium">{provider.provider_name}</p>
                          {provider.provider_code && (
                            <p className="text-xs text-muted-foreground">{provider.provider_code}</p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        {provider.contact_phone && (
                          <p className="text-xs text-muted-foreground flex items-center gap-1">
                            <Phone className="h-3 w-3" /> {provider.contact_phone}
                          </p>
                        )}
                        {provider.contact_email && (
                          <p className="text-xs text-muted-foreground flex items-center gap-1">
                            <Mail className="h-3 w-3" /> {provider.contact_email}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {provider.website && (
                        <a 
                          href={provider.website} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-xs text-primary hover:underline flex items-center gap-1"
                        >
                          <Globe className="h-3 w-3" /> Visit
                        </a>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={provider.is_active ? 'default' : 'secondary'}>
                        {provider.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Switch
                          checked={provider.is_active}
                          onCheckedChange={() => handleToggleActive(provider)}
                        />
                        <Button variant="ghost" size="sm" onClick={() => handleEdit(provider)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                      </div>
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
          entityType="insurance_provider"
          clinicId={clinicId}
          onComplete={fetchProviders}
          templateColumns={BULK_COLUMNS}
          validateRow={(row, idx) => {
            if (!row['Provider Name']?.trim()) return { row: idx, status: 'error' as const, message: 'Provider Name required', data: row };
            return { row: idx, status: 'valid' as const, data: row };
          }}
          importData={async (rows) => {
            const records = rows.map(r => ({
              clinic_id: clinicId,
              provider_name: r['Provider Name']?.trim(),
              provider_code: r['Provider Code']?.trim() || null,
              contact_email: r['Contact Email']?.trim() || null,
              contact_phone: r['Contact Phone']?.trim() || null,
              website: r['Website']?.trim() || null,
              address: r['Address']?.trim() || null,
              claim_submission_email: r['Claims Email']?.trim() || null,
              notes: r['Notes']?.trim() || null,
              is_active: true,
            }));
            const { error } = await supabase.from('insurance_providers').insert(records);
            if (error) throw error;
            return { success: records.length, failed: 0 };
          }}
        />
      )}
    </div>
  );
};

export default InsuranceProviders;
