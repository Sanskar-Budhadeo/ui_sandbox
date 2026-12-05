import React, { useState, useEffect } from 'react';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import { Ticket, Plus, Edit, Trash2, Percent, Search, Calendar, Copy, Shuffle, Upload } from 'lucide-react';
import { format, isAfter, isBefore, parseISO } from 'date-fns';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { BulkUploadDialog, ColumnMapping, ValidationResult } from '@/components/bulk-upload';

interface PromoCode {
  id: string;
  code: string;
  description: string | null;
  discount_type: 'percentage' | 'flat';
  discount_value: number;
  max_discount: number | null;
  min_purchase: number;
  valid_from: string;
  valid_until: string | null;
  usage_limit: number | null;
  used_count: number;
  is_active: boolean;
  created_at: string;
}

const generateRandomCode = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

export const PromoCodesManagement = () => {
  const { clinicId } = useClinicAdminAuth();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<PromoCode | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'expired'>('all');
  const [showBulkUpload, setShowBulkUpload] = useState(false);

  const [formData, setFormData] = useState({
    code: '',
    description: '',
    discount_type: 'percentage' as 'percentage' | 'flat',
    discount_value: '',
    max_discount: '',
    min_purchase: '0',
    valid_from: format(new Date(), 'yyyy-MM-dd'),
    valid_until: '',
    usage_limit: '',
    is_active: true
  });

  useEffect(() => {
    setActions(
      <Button onClick={() => { resetForm(); setDialogOpen(true); }}>
        <Plus className="h-4 w-4 mr-2" />
        Create Promo Code
      </Button>
    );
    return () => clearActions();
  }, [setActions, clearActions]);

  useEffect(() => {
    if (clinicId) {
      fetchPromoCodes();
    }
  }, [clinicId]);

  const fetchPromoCodes = async () => {
    const { data, error } = await supabase
      .from('promo_codes')
      .select('*')
      .eq('clinic_id', clinicId)
      .order('created_at', { ascending: false });

    if (error) {
      toast.error('Error fetching promo codes');
    } else {
      setPromoCodes((data || []).map(p => ({
        ...p,
        discount_type: p.discount_type as 'percentage' | 'flat'
      })));
    }
    setLoading(false);
  };

  const resetForm = () => {
    setFormData({
      code: '',
      description: '',
      discount_type: 'percentage',
      discount_value: '',
      max_discount: '',
      min_purchase: '0',
      valid_from: format(new Date(), 'yyyy-MM-dd'),
      valid_until: '',
      usage_limit: '',
      is_active: true
    });
    setEditingCode(null);
  };

  const openEditDialog = (promo: PromoCode) => {
    setEditingCode(promo);
    setFormData({
      code: promo.code,
      description: promo.description || '',
      discount_type: promo.discount_type,
      discount_value: promo.discount_value.toString(),
      max_discount: promo.max_discount?.toString() || '',
      min_purchase: promo.min_purchase.toString(),
      valid_from: promo.valid_from.split('T')[0],
      valid_until: promo.valid_until ? promo.valid_until.split('T')[0] : '',
      usage_limit: promo.usage_limit?.toString() || '',
      is_active: promo.is_active
    });
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicId) return;

    if (!formData.code.trim()) {
      toast.error('Promo code is required');
      return;
    }

    const payload = {
      clinic_id: clinicId,
      code: formData.code.toUpperCase().trim(),
      description: formData.description || null,
      discount_type: formData.discount_type,
      discount_value: parseFloat(formData.discount_value) || 0,
      max_discount: formData.max_discount ? parseFloat(formData.max_discount) : null,
      min_purchase: parseFloat(formData.min_purchase) || 0,
      valid_from: formData.valid_from,
      valid_until: formData.valid_until || null,
      usage_limit: formData.usage_limit ? parseInt(formData.usage_limit) : null,
      is_active: formData.is_active
    };

    try {
      if (editingCode) {
        const { error } = await supabase
          .from('promo_codes')
          .update(payload)
          .eq('id', editingCode.id);

        if (error) throw error;
        toast.success('Promo code updated');
      } else {
        const { error } = await supabase
          .from('promo_codes')
          .insert(payload);

        if (error) throw error;
        toast.success('Promo code created');
      }

      setDialogOpen(false);
      resetForm();
      fetchPromoCodes();
    } catch (error: any) {
      console.error('Error saving promo code:', error);
      toast.error(error.message?.includes('unique') ? 'Code already exists' : 'Failed to save promo code');
    }
  };

  const deletePromoCode = async (id: string) => {
    if (!confirm('Are you sure you want to delete this promo code?')) return;

    const { error } = await supabase
      .from('promo_codes')
      .delete()
      .eq('id', id);

    if (error) {
      toast.error('Failed to delete promo code');
    } else {
      toast.success('Promo code deleted');
      fetchPromoCodes();
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast.success('Code copied to clipboard');
  };

  const getPromoStatus = (promo: PromoCode): { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' } => {
    if (!promo.is_active) return { label: 'Inactive', variant: 'secondary' };
    if (promo.valid_until && isAfter(new Date(), parseISO(promo.valid_until))) {
      return { label: 'Expired', variant: 'destructive' };
    }
    if (isBefore(new Date(), parseISO(promo.valid_from))) {
      return { label: 'Scheduled', variant: 'outline' };
    }
    if (promo.usage_limit && promo.used_count >= promo.usage_limit) {
      return { label: 'Exhausted', variant: 'destructive' };
    }
    return { label: 'Active', variant: 'default' };
  };

  const filteredPromoCodes = promoCodes.filter(promo => {
    const matchesSearch = promo.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      promo.description?.toLowerCase().includes(searchQuery.toLowerCase());
    
    if (!matchesSearch) return false;
    
    const status = getPromoStatus(promo);
    if (statusFilter === 'all') return true;
    if (statusFilter === 'active') return status.label === 'Active';
    if (statusFilter === 'inactive') return status.label === 'Inactive';
    if (statusFilter === 'expired') return status.label === 'Expired' || status.label === 'Exhausted';
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search codes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 w-64"
            />
          </div>
          <div className="flex gap-1">
            {(['all', 'active', 'inactive', 'expired'] as const).map(status => (
              <Button
                key={status}
                variant={statusFilter === status ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setStatusFilter(status)}
                className="capitalize"
              >
                {status}
              </Button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setShowBulkUpload(true)}>
            <Upload className="h-4 w-4 mr-2" />Bulk Upload
          </Button>
          <Button onClick={() => { resetForm(); setDialogOpen(true); }}>
            <Plus className="h-4 w-4 mr-2" /> Create Code
          </Button>
        </div>
      </div>

      {/* Dialog */}
      <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingCode ? 'Edit' : 'Create'} Promo Code</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <AiGenerateButton
              masterType="promo_code"
              placeholder="e.g., Summer 20% off on laser treatments"
              onGenerated={(data) => setFormData(prev => ({
                ...prev,
                code: data.code || prev.code,
                description: data.description || prev.description,
                discount_type: data.discount_type || prev.discount_type,
                discount_value: data.discount_value?.toString() || prev.discount_value,
                max_discount: data.max_discount?.toString() || prev.max_discount,
                min_purchase: data.min_purchase?.toString() || prev.min_purchase,
                valid_from: data.valid_from || prev.valid_from,
                valid_until: data.valid_until || prev.valid_until,
                usage_limit: data.usage_limit?.toString() || prev.usage_limit,
                is_active: data.is_active ?? prev.is_active,
              }))}
            />
            <div className="space-y-2">
              <Label>Promo Code *</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="e.g., SUMMER20"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                  className="uppercase"
                  required
                />
                <Button type="button" variant="outline" size="icon" onClick={() => setFormData({ ...formData, code: generateRandomCode() })}>
                  <Shuffle className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                placeholder="Summer sale discount..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label>Discount Type</Label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={formData.discount_type === 'percentage' ? 'default' : 'outline'}
                  onClick={() => setFormData({ ...formData, discount_type: 'percentage' })}
                  className="flex-1"
                >
                  <Percent className="h-4 w-4 mr-2" /> Percentage
                </Button>
                <Button
                  type="button"
                  variant={formData.discount_type === 'flat' ? 'default' : 'outline'}
                  onClick={() => setFormData({ ...formData, discount_type: 'flat' })}
                  className="flex-1"
                >
                  ₹ Flat Amount
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Discount Value *</Label>
                <Input
                  type="number"
                  placeholder={formData.discount_type === 'percentage' ? '10' : '500'}
                  value={formData.discount_value}
                  onChange={(e) => setFormData({ ...formData, discount_value: e.target.value })}
                  required
                />
              </div>
              {formData.discount_type === 'percentage' && (
                <div className="space-y-2">
                  <Label>Max Discount (₹)</Label>
                  <Input
                    type="number"
                    placeholder="500"
                    value={formData.max_discount}
                    onChange={(e) => setFormData({ ...formData, max_discount: e.target.value })}
                  />
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label>Minimum Purchase (₹)</Label>
              <Input
                type="number"
                placeholder="0"
                value={formData.min_purchase}
                onChange={(e) => setFormData({ ...formData, min_purchase: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Valid From *</Label>
                <Input
                  type="date"
                  value={formData.valid_from}
                  onChange={(e) => setFormData({ ...formData, valid_from: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Valid Until</Label>
                <Input
                  type="date"
                  value={formData.valid_until}
                  onChange={(e) => setFormData({ ...formData, valid_until: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Usage Limit</Label>
                <Input
                  type="number"
                  placeholder="Unlimited"
                  value={formData.usage_limit}
                  onChange={(e) => setFormData({ ...formData, usage_limit: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Active</Label>
                <div className="pt-2">
                  <Switch
                    checked={formData.is_active}
                    onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                  />
                </div>
              </div>
            </div>

            <Button type="submit" className="w-full">
              {editingCode ? 'Update' : 'Create'} Promo Code
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Promo Codes List */}
      {loading ? (
        <div className="text-center py-12 text-muted-foreground">Loading...</div>
      ) : filteredPromoCodes.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Ticket className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">No promo codes found</p>
            <p className="text-sm text-muted-foreground">Create your first promo code to offer discounts</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredPromoCodes.map((promo) => {
            const status = getPromoStatus(promo);
            const usagePercent = promo.usage_limit ? (promo.used_count / promo.usage_limit) * 100 : 0;
            
            return (
              <Card key={promo.id} className="relative overflow-hidden">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-lg font-bold tracking-wider">{promo.code}</span>
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => copyCode(promo.code)}>
                        <Copy className="h-3 w-3" />
                      </Button>
                    </div>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {promo.description || 'No description'}
                  </p>

                  {/* Discount Display */}
                  <div className="flex items-center gap-2 text-2xl font-bold text-green-600">
                    {promo.discount_type === 'percentage' ? (
                      <>{promo.discount_value}% OFF</>
                    ) : (
                      <>₹{promo.discount_value} OFF</>
                    )}
                  </div>

                  {/* Details */}
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    {promo.min_purchase > 0 && (
                      <div>
                        <p className="text-muted-foreground">Min. Purchase</p>
                        <p className="font-medium">₹{promo.min_purchase}</p>
                      </div>
                    )}
                    {promo.max_discount && (
                      <div>
                        <p className="text-muted-foreground">Max Discount</p>
                        <p className="font-medium">₹{promo.max_discount}</p>
                      </div>
                    )}
                  </div>

                  {/* Validity */}
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    <span>
                      {format(parseISO(promo.valid_from), 'MMM d, yyyy')}
                      {promo.valid_until && ` - ${format(parseISO(promo.valid_until), 'MMM d, yyyy')}`}
                    </span>
                  </div>

                  {/* Usage */}
                  {promo.usage_limit && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Used: {promo.used_count} / {promo.usage_limit}</span>
                        <span>{Math.round(usagePercent)}%</span>
                      </div>
                      <Progress value={usagePercent} className="h-1.5" />
                    </div>
                  )}

                  {!promo.usage_limit && (
                    <p className="text-xs text-muted-foreground">
                      Used: {promo.used_count} times (unlimited)
                    </p>
                  )}

                  {/* Actions */}
                  <div className="flex gap-2 pt-2 border-t">
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => openEditDialog(promo)}>
                      <Edit className="h-3 w-3 mr-1" /> Edit
                    </Button>
                    <Button variant="outline" size="sm" className="text-destructive" onClick={() => deletePromoCode(promo.id)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {clinicId && (
        <BulkUploadDialog
          open={showBulkUpload}
          onClose={() => setShowBulkUpload(false)}
          entityType="promo_code"
          clinicId={clinicId}
          onComplete={fetchPromoCodes}
          templateColumns={[
            { templateColumn: 'Code', required: true, description: 'Promo code (uppercase)' },
            { templateColumn: 'Description', required: false },
            { templateColumn: 'Discount Type', required: true, description: 'percentage or flat' },
            { templateColumn: 'Discount Value', required: true, description: 'Number' },
            { templateColumn: 'Max Discount', required: false, description: 'Max discount cap in INR' },
            { templateColumn: 'Min Purchase', required: false, description: 'Minimum purchase in INR' },
            { templateColumn: 'Valid From', required: false, description: 'YYYY-MM-DD' },
            { templateColumn: 'Valid Until', required: false, description: 'YYYY-MM-DD' },
            { templateColumn: 'Usage Limit', required: false },
          ]}
          validateRow={(row, idx) => {
            if (!row['Code']?.trim()) return { row: idx, status: 'error' as const, message: 'Code required', data: row };
            if (!row['Discount Type']?.trim()) return { row: idx, status: 'error' as const, message: 'Discount Type required', data: row };
            if (!row['Discount Value']) return { row: idx, status: 'error' as const, message: 'Discount Value required', data: row };
            return { row: idx, status: 'valid' as const, data: row };
          }}
          importData={async (rows) => {
            const records = rows.map(r => ({
              clinic_id: clinicId,
              code: r['Code']?.trim().toUpperCase(),
              description: r['Description']?.trim() || null,
              discount_type: r['Discount Type']?.trim().toLowerCase() || 'percentage',
              discount_value: parseFloat(r['Discount Value']) || 0,
              max_discount: r['Max Discount'] ? parseFloat(r['Max Discount']) : null,
              min_purchase: r['Min Purchase'] ? parseFloat(r['Min Purchase']) : 0,
              valid_from: r['Valid From']?.trim() || format(new Date(), 'yyyy-MM-dd'),
              valid_until: r['Valid Until']?.trim() || null,
              usage_limit: r['Usage Limit'] ? parseInt(r['Usage Limit']) : null,
              is_active: true,
            }));
            const { error } = await supabase.from('promo_codes').insert(records);
            if (error) throw error;
            return { success: records.length, failed: 0 };
          }}
        />
      )}
    </div>
  );
};

export default PromoCodesManagement;
