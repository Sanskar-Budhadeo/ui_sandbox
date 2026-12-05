import { applyClinicStockAdjustment } from '@/lib/clinicStockAdjustment';
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Progress } from '@/components/ui/progress';
import { Plus, Search, ClipboardCheck, CheckCircle2, AlertTriangle, Package, Loader2, Play, Eye, X } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';

interface StockAudit {
  id: string;
  audit_number: string;
  audit_name: string;
  audit_date: string;
  audit_type: string;
  status: string;
  total_items: number;
  items_counted: number;
  variance_count: number;
  variance_value: number;
  notes: string | null;
  started_at: string;
  completed_at: string | null;
}

interface AuditItem {
  id: string;
  audit_id: string;
  inventory_item_id: string;
  batch_id: string | null;
  system_quantity: number;
  counted_quantity: number | null;
  variance: number;
  unit_cost: number;
  variance_value: number;
  notes: string | null;
  is_counted: boolean;
  adjustment_reason_id: string | null;
  inventory_items?: {
    item_name: string;
    item_code: string | null;
    unit_of_measure: string | null;
  };
  stock_batches?: {
    batch_number: string | null;
  };
}

interface InventoryItem {
  id: string;
  item_name: string;
  item_code: string | null;
  current_stock: number;
  purchase_price: number | null;
  item_type: string | null;
}

const StockAudits = () => {
  const { clinicId, user } = useClinicAdminAuth();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const { selectedBranchId } = useBranchFilter();
  const [audits, setAudits] = useState<StockAudit[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  
  // New audit dialog
  const [isNewAuditOpen, setIsNewAuditOpen] = useState(false);
  const [newAuditForm, setNewAuditForm] = useState({
    audit_name: '',
    audit_type: 'full',
    category_filter: [] as string[],
    notes: ''
  });
  const [creatingAudit, setCreatingAudit] = useState(false);
  
  // Audit detail/counting view
  const [selectedAudit, setSelectedAudit] = useState<StockAudit | null>(null);
  const [auditItems, setAuditItems] = useState<AuditItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [savingCount, setSavingCount] = useState<string | null>(null);

  // Categories
  const [categories, setCategories] = useState<string[]>([]);

  useEffect(() => {
    setAudits([]); setAuditItems([]); setSelectedAudit(null);
    if (clinicId) {
      fetchAudits();
      fetchCategories();
    }
  }, [clinicId, selectedBranchId]);

  const fetchAudits = async () => {
    if (!clinicId) return;
    setLoading(true);
    let query = supabase
      .from('stock_audits')
      .select('*')
      .eq('clinic_id', clinicId)
      .order('created_at', { ascending: false });
    if (selectedBranchId) query = query.eq('branch_id', selectedBranchId);
    const { data, error } = await query;

    if (!error) setAudits(data || []);
    setLoading(false);
  };

  const fetchCategories = async () => {
    if (!clinicId) return;
    const { data } = await supabase
      .from('inventory_items')
      .select('item_category')
      .eq('clinic_id', clinicId)
      .not('item_category', 'is', null);
    
    const unique = [...new Set((data || []).map(d => d.item_category).filter(Boolean))] as string[];
    setCategories(unique);
  };

  const createAudit = async () => {
    if (!clinicId || !user?.id || !newAuditForm.audit_name) {
      toast.error('Please enter an audit name');
      return;
    }

    setCreatingAudit(true);

    // Get inventory items for the audit
    let query = supabase
      .from('inventory_items')
      .select('id, item_name, item_code, current_stock, purchase_price, item_category')
      .eq('clinic_id', clinicId)
      .eq('is_active', true);

    if (selectedBranchId) query = query.eq('branch_id', selectedBranchId);
    if (newAuditForm.audit_type === 'partial' && newAuditForm.category_filter.length > 0) {
      query = query.in('item_category', newAuditForm.category_filter);
    }

    const { data: items, error: itemsError } = await query;

    if (itemsError || !items?.length) {
      toast.error(items?.length === 0 ? 'No items to audit' : 'Failed to fetch inventory items');
      setCreatingAudit(false);
      return;
    }

    // Create audit
    const { data: audit, error: auditError } = await supabase
      .from('stock_audits')
      .insert({
        clinic_id: clinicId,
        audit_name: newAuditForm.audit_name,
        audit_type: newAuditForm.audit_type,
        category_filter: newAuditForm.category_filter.length > 0 ? newAuditForm.category_filter : null,
        notes: newAuditForm.notes || null,
        started_by: user?.id,
        total_items: (items as any[]).length,
        branch_id: selectedBranchId || null
      })
      .select()
      .single();

    if (auditError) {
      toast.error('Failed to create audit');
      console.error(auditError);
      setCreatingAudit(false);
      return;
    }

    // Create audit items
    const auditItemsData = (items as any[]).map((item: any) => ({
      audit_id: audit.id,
      inventory_item_id: item.id,
      system_quantity: item.current_stock || 0,
      unit_cost: item.purchase_price || 0
    }));

    const { error: insertError } = await supabase
      .from('stock_audit_items')
      .insert(auditItemsData);

    if (insertError) {
      toast.error('Failed to create audit items');
      console.error(insertError);
    } else {
      toast.success(`Audit ${audit.audit_number} created with ${(items as any[]).length} items`);
      fetchAudits();
      setIsNewAuditOpen(false);
      setNewAuditForm({ audit_name: '', audit_type: 'full', category_filter: [], notes: '' });
    }

    setCreatingAudit(false);
  };

  const openAuditDetail = async (audit: StockAudit) => {
    if (!clinicId) return;
    const { data: parent, error: parentError } = await supabase.from('stock_audits').select('id').eq('id', audit.id).eq('clinic_id', clinicId).maybeSingle();
    if (parentError || !parent) { toast.error('Audit unavailable in this clinic'); return; }
    setSelectedAudit(audit);
    setLoadingItems(true);

    const { data, error } = await supabase
      .from('stock_audit_items')
      .select(`
        *,
        inventory_items (item_name, item_code, unit_of_measure),
        stock_batches (batch_number)
      `)
      .eq('audit_id', audit.id)
      .order('is_counted', { ascending: true });

    if (!error) setAuditItems(data || []);
    setLoadingItems(false);
  };

  const updateItemCount = async (itemId: string, countedQty: number) => {
    if (!clinicId || !selectedAudit || !auditItems.some(i => i.id === itemId)) return;
    const { data: parent } = await supabase.from('stock_audits').select('id').eq('id', selectedAudit.id).eq('clinic_id', clinicId).maybeSingle();
    if (!parent) { toast.error('Audit unavailable in this clinic'); return; }
    setSavingCount(itemId);

    const { error } = await supabase
      .from('stock_audit_items')
      .update({
        counted_quantity: countedQty,
        is_counted: true,
        counted_at: new Date().toISOString(),
        counted_by: user?.id
      })
      .eq('id', itemId).eq('audit_id', selectedAudit.id);

    if (error) {
      toast.error('Failed to save count');
    } else {
      setAuditItems(prev => prev.map(item => 
        item.id === itemId 
          ? { ...item, counted_quantity: countedQty, is_counted: true, variance: countedQty - item.system_quantity }
          : item
      ));

      // Update audit progress
      const countedItems = auditItems.filter(i => i.is_counted || i.id === itemId).length;
      await supabase
        .from('stock_audits')
        .update({ items_counted: countedItems })
        .eq('id', selectedAudit.id).eq('clinic_id', clinicId);
    }

    setSavingCount(null);
  };

  const completeAudit = async () => {
    if (!selectedAudit || !clinicId) return;

    const uncounted = auditItems.filter(i => !i.is_counted);
    if (uncounted.length > 0) {
      toast.error(`${uncounted.length} items still need to be counted`);
      return;
    }

    const varianceItems = auditItems.filter(i => i.variance !== 0);
    const totalVarianceValue = auditItems.reduce((sum, i) => sum + (i.variance_value || 0), 0);

    const { error } = await supabase
      .from('stock_audits')
      .update({
        status: 'completed',
        completed_by: user?.id,
        completed_at: new Date().toISOString(),
        variance_count: varianceItems.length,
        variance_value: totalVarianceValue
      })
      .eq('id', selectedAudit.id).eq('clinic_id', clinicId);

    if (error) {
      toast.error('Failed to complete audit');
    } else {
      toast.success('Audit completed successfully');
      setSelectedAudit(null);
      fetchAudits();
    }
  };

  const applyAdjustments = async () => {
    if (!selectedAudit || !clinicId) return;
    let applied: number;
    try {
      applied = await applyClinicStockAdjustment({ clinicId, branchId: selectedBranchId || null, rows: [], auditId: selectedAudit.id, fileName: selectedAudit.audit_number || 'stock_audit' });
    } catch (error: any) { toast.error(error.message); return; }
    toast.success(`Applied ${applied} stock adjustments`);
    setSelectedAudit(null);
    fetchAudits();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'in_progress': return 'secondary';
      case 'pending_review': return 'outline';
      case 'completed': return 'default';
      case 'cancelled': return 'destructive';
      default: return 'secondary';
    }
  };

  const filteredAudits = audits.filter(a => {
    const matchesSearch = a.audit_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.audit_number?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || a.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const progress = selectedAudit && selectedAudit.total_items > 0 
    ? (auditItems.filter(i => i.is_counted).length / selectedAudit.total_items) * 100 
    : 0;

  // Set header actions
  useEffect(() => {
    setActions(
      <Button onClick={() => setIsNewAuditOpen(true)}>
        <Plus className="h-4 w-4 mr-2" /> New Audit
      </Button>
    );
    return () => clearActions();
  }, [setActions, clearActions]);

  return (
    <div className="space-y-6">

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Audits</p>
                <p className="text-2xl font-bold">{audits.length}</p>
              </div>
              <ClipboardCheck className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">In Progress</p>
                <p className="text-2xl font-bold">{audits.filter(a => a.status === 'in_progress').length}</p>
              </div>
              <Play className="h-8 w-8 text-amber-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Completed</p>
                <p className="text-2xl font-bold">{audits.filter(a => a.status === 'completed').length}</p>
              </div>
              <CheckCircle2 className="h-8 w-8 text-scoring-excellent" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Variance</p>
                <p className="text-2xl font-bold text-destructive">
                  ₹{audits.reduce((sum, a) => sum + Math.abs(a.variance_value || 0), 0).toLocaleString()}
                </p>
              </div>
              <AlertTriangle className="h-8 w-8 text-destructive" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Audit List */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search audits..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="pending_review">Pending Review</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : filteredAudits.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <ClipboardCheck className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No audits found. Create your first audit to get started.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Audit #</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Progress</TableHead>
                  <TableHead>Variance</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAudits.map((audit) => (
                  <TableRow key={audit.id}>
                    <TableCell className="font-medium">{audit.audit_number}</TableCell>
                    <TableCell>{audit.audit_name}</TableCell>
                    <TableCell className="capitalize">{audit.audit_type}</TableCell>
                    <TableCell>{format(new Date(audit.audit_date), 'dd MMM yyyy')}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Progress 
                          value={audit.total_items > 0 ? (audit.items_counted / audit.total_items) * 100 : 0} 
                          className="w-20 h-2"
                        />
                        <span className="text-xs text-muted-foreground">
                          {audit.items_counted}/{audit.total_items}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {audit.variance_count > 0 ? (
                        <span className="text-destructive font-medium">
                          {audit.variance_count} items (₹{Math.abs(audit.variance_value).toLocaleString()})
                        </span>
                      ) : audit.status === 'completed' ? (
                        <span className="text-scoring-excellent">No variance</span>
                      ) : (
                        '-'
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={getStatusColor(audit.status)}>
                        {audit.status.replace('_', ' ').charAt(0).toUpperCase() + audit.status.slice(1).replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" onClick={() => openAuditDetail(audit)}>
                        {audit.status === 'in_progress' ? (
                          <><Play className="h-4 w-4 mr-1" /> Continue</>
                        ) : (
                          <><Eye className="h-4 w-4 mr-1" /> View</>
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* New Audit Dialog */}
      <Dialog open={isNewAuditOpen} onOpenChange={setIsNewAuditOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Stock Audit</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Audit Name *</Label>
              <Input
                value={newAuditForm.audit_name}
                onChange={(e) => setNewAuditForm({ ...newAuditForm, audit_name: e.target.value })}
                placeholder="e.g., January 2026 Full Count"
              />
            </div>

            <div className="space-y-2">
              <Label>Audit Type</Label>
              <Select
                value={newAuditForm.audit_type}
                onValueChange={(v) => setNewAuditForm({ ...newAuditForm, audit_type: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="full">Full Audit (All Items)</SelectItem>
                  <SelectItem value="partial">Partial Audit (Selected Categories)</SelectItem>
                  <SelectItem value="cycle">Cycle Count (Subset)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {newAuditForm.audit_type === 'partial' && categories.length > 0 && (
              <div className="space-y-2">
                <Label>Select Categories</Label>
                <div className="grid grid-cols-2 gap-2">
                  {categories.map(cat => (
                    <label key={cat} className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={newAuditForm.category_filter.includes(cat)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setNewAuditForm({ 
                              ...newAuditForm, 
                              category_filter: [...newAuditForm.category_filter, cat] 
                            });
                          } else {
                            setNewAuditForm({ 
                              ...newAuditForm, 
                              category_filter: newAuditForm.category_filter.filter(c => c !== cat) 
                            });
                          }
                        }}
                      />
                      {cat}
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                value={newAuditForm.notes}
                onChange={(e) => setNewAuditForm({ ...newAuditForm, notes: e.target.value })}
                placeholder="Optional notes..."
                rows={2}
              />
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setIsNewAuditOpen(false)}>
                Cancel
              </Button>
              <Button onClick={createAudit} disabled={creatingAudit}>
                {creatingAudit ? (
                  <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Creating...</>
                ) : (
                  'Create Audit'
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Audit Detail/Counting Dialog */}
      <Dialog open={!!selectedAudit} onOpenChange={(open) => !open && setSelectedAudit(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle>{selectedAudit?.audit_number} - {selectedAudit?.audit_name}</DialogTitle>
                <p className="text-sm text-muted-foreground mt-1">
                  {selectedAudit?.audit_type} audit • {selectedAudit?.audit_date ? format(new Date(selectedAudit.audit_date), 'dd MMM yyyy') : 'N/A'}
                </p>
              </div>
              {selectedAudit?.status === 'in_progress' && (
                <div className="flex items-center gap-2">
                  <Progress value={progress} className="w-32 h-2" />
                  <span className="text-sm text-muted-foreground">{Math.round(progress)}%</span>
                </div>
              )}
            </div>
          </DialogHeader>

          {loadingItems ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="space-y-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead className="text-right">System Qty</TableHead>
                    <TableHead className="text-right w-32">Counted Qty</TableHead>
                    <TableHead className="text-right">Variance</TableHead>
                    <TableHead className="text-right">Value</TableHead>
                    <TableHead className="w-20">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {auditItems.map((item) => (
                    <TableRow key={item.id} className={item.variance !== 0 && item.is_counted ? 'bg-destructive/5' : ''}>
                      <TableCell className="font-medium">
                        {item.inventory_items?.item_name}
                        {item.stock_batches?.batch_number && (
                          <span className="text-xs text-muted-foreground block">
                            Batch: {item.stock_batches.batch_number}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {item.inventory_items?.item_code || '-'}
                      </TableCell>
                      <TableCell className="text-right">{item.system_quantity}</TableCell>
                      <TableCell className="text-right">
                        {selectedAudit?.status === 'in_progress' ? (
                          <Input
                            type="number"
                            min={0}
                            className="w-24 text-right"
                            defaultValue={item.counted_quantity ?? ''}
                            disabled={savingCount === item.id}
                            onBlur={(e) => {
                              const val = parseFloat(e.target.value);
                              if (!isNaN(val)) updateItemCount(item.id, val);
                            }}
                          />
                        ) : (
                          item.counted_quantity ?? '-'
                        )}
                      </TableCell>
                      <TableCell className={`text-right font-medium ${item.variance !== 0 ? 'text-destructive' : 'text-scoring-excellent'}`}>
                        {item.is_counted ? (
                          item.variance > 0 ? `+${item.variance}` : item.variance
                        ) : '-'}
                      </TableCell>
                      <TableCell className="text-right">
                        {item.is_counted && item.variance !== 0 
                          ? `₹${Math.abs(item.variance_value).toLocaleString()}`
                          : '-'
                        }
                      </TableCell>
                      <TableCell>
                        {item.is_counted ? (
                          <CheckCircle2 className="h-5 w-5 text-scoring-excellent" />
                        ) : (
                          <span className="text-muted-foreground text-xs">Pending</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {selectedAudit?.status === 'in_progress' && (
                <div className="flex justify-end gap-2 pt-4 border-t">
                  <Button variant="outline" onClick={() => setSelectedAudit(null)}>
                    Save & Close
                  </Button>
                  <Button 
                    onClick={applyAdjustments}
                    disabled={auditItems.some(i => !i.is_counted)}
                  >
                    Complete & Apply Adjustments
                  </Button>
                </div>
              )}

              {selectedAudit?.status === 'completed' && (
                <div className="bg-muted/50 rounded-lg p-4">
                  <h4 className="font-medium mb-2">Audit Summary</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">Total Items:</span>
                      <span className="ml-2 font-medium">{selectedAudit.total_items}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Items with Variance:</span>
                      <span className="ml-2 font-medium text-destructive">{selectedAudit.variance_count}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Total Variance Value:</span>
                      <span className="ml-2 font-medium text-destructive">
                        ₹{Math.abs(selectedAudit.variance_value).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default StockAudits;
