import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { SortableTableHead } from '@/components/ui/sortable-table-head';
import { useTableSort } from '@/hooks/useTableSort';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { 
  Pill, Search, Clock, CheckCircle, Package, AlertTriangle, 
  FileText, User, Calendar, Loader2, Eye, Printer, Syringe
} from 'lucide-react';
import { format } from 'date-fns';
import { PrescriptionProceduresList } from '@/shared/components/prescriptions';

interface Prescription {
  id: string;
  prescription_number: string;
  patient_id: string;
  doctor_id: string;
  prescription_html: string;
  medications?: any;
  procedures?: any[];
  created_at: string;
  patient?: { full_name: string; phone?: string };
  doctor?: { full_name: string };
  dispensing_status?: 'pending' | 'dispensed' | 'partial';
}

interface DispensingRecord {
  id: string;
  prescription_id: string;
  patient_id: string;
  dispensed_by: string;
  dispensed_at: string;
  status: string;
  notes: string;
}

interface InventoryItem {
  id: string;
  item_name: string;
  generic_name: string;
  current_stock: number;
  unit_of_measure: string;
  selling_price: number;
}

export default function DispensingPage() {
  const { user } = useAuth();
  const { clinic } = useClinic();
  const { toast } = useToast();
  
  const currentClinic = useRef(clinic?.id);
  currentClinic.current = clinic?.id;
  const [activeTab, setActiveTab] = useState('pending');
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [dispensingRecords, setDispensingRecords] = useState<DispensingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPrescription, setSelectedPrescription] = useState<Prescription | null>(null);
  const [showDispenseDialog, setShowDispenseDialog] = useState(false);
  const [showPreviewDialog, setShowPreviewDialog] = useState(false);
  const [dispensingItems, setDispensingItems] = useState<Array<{
    medication: string;
    inventory_item_id: string;
    batch_id: string;
    quantity: number;
    instructions: string;
    unit_price: number;
  }>>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [isDispensing, setIsDispensing] = useState(false);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    setDispensingRecords([]);
    setPrescriptions([]);
    setInventoryItems([]);
    setSelectedPrescription(null);
    setShowDispenseDialog(false);
    setLoading(false);
    if (clinic?.id) {
      fetchPrescriptions();
      fetchInventory();
      fetchDispensingRecords();
      const interval = setInterval(() => { fetchPrescriptions(); fetchDispensingRecords(); }, 30_000);
      return () => clearInterval(interval);
    }
  }, [clinic?.id]);

  const fetchPrescriptions = async () => {
    if (!clinic?.id) return;
    const requestedClinic = clinic.id;
    
    setLoading(true);
    try {
      const { data: rxData, error: rxError } = await supabase
        .from('prescriptions')
        .select(`
          *,
          procedures,
          patient:profiles!prescriptions_patient_id_fkey(full_name, phone),
          doctor:profiles!prescriptions_doctor_id_fkey(full_name)
        `)
        .eq('is_active', true)
        .eq('clinic_id', clinic.id)
        .order('created_at', { ascending: false })
        .limit(200);

      if (rxError) throw rxError;

      // Get dispensing records for these prescriptions
      const { data: dispensed } = await supabase
        .from('dispensing_records')
        .select('prescription_id')
        .eq('clinic_id', clinic.id);

      const dispensedIds = new Set(dispensed?.map(d => d.prescription_id) || []);
      
      const withStatus = (rxData || []).map((rx: any) => ({
        ...rx,
        dispensing_status: dispensedIds.has(rx.id) ? 'dispensed' : 'pending',
        procedures: Array.isArray(rx.procedures) ? rx.procedures : []
      })) as Prescription[];

      if (currentClinic.current !== requestedClinic) return;
      setPrescriptions(withStatus);
    } catch (error) {
      if (currentClinic.current !== requestedClinic) return;
      console.error('Error fetching prescriptions:', error);
      toast({ title: 'Error', description: 'Failed to load prescriptions', variant: 'destructive' });
    } finally {
      if (currentClinic.current === requestedClinic) setLoading(false);
    }
  };

  const fetchInventory = async () => {
    if (!clinic?.id) return;
    const requestedClinic = clinic.id;

    try {
      const { data, error } = await supabase
        .from('inventory_items')
        .select('id, item_name, generic_name, current_stock, unit_of_measure, selling_price')
        .eq('clinic_id', clinic.id)
        .eq('is_active', true)
        .gt('current_stock', 0)
        .order('item_name');

      if (error) throw error;
      if (currentClinic.current !== requestedClinic) return;
      setInventoryItems(data || []);
    } catch (error) {
      console.error('Error fetching inventory:', error);
    }
  };

  const fetchDispensingRecords = async () => {
    if (!clinic?.id) return;
    const requestedClinic = clinic.id;

    try {
      const { data, error } = await supabase
        .from('dispensing_records')
        .select('*')
        .eq('clinic_id', clinic.id)
        .order('dispensed_at', { ascending: false })
        .limit(100);

      if (error) throw error;
      if (currentClinic.current !== requestedClinic) return;
      setDispensingRecords((data || []) as DispensingRecord[]);
    } catch (error) {
      console.error('Error fetching dispensing records:', error);
    }
  };

  const handleDispense = async () => {
    if (!selectedPrescription || !clinic?.id || !user?.id) return;

    setIsDispensing(true);
    try {
      const { data: ownedRx, error: ownedError } = await supabase.from('prescriptions')
        .select('id').eq('id', selectedPrescription.id).eq('clinic_id', clinic.id)
        .eq('patient_id', selectedPrescription.patient_id).maybeSingle();
      if (ownedError || !ownedRx) throw new Error('Prescription is not available in this clinic');
      // Calculate total
      const total = dispensingItems.reduce((sum, item) => 
        sum + (item.quantity * (item.unit_price || 0)), 0
      );

      // Create dispensing record
      const { data: record, error: recordError } = await supabase
        .from('dispensing_records')
        .insert({
          clinic_id: clinic.id,
          prescription_id: selectedPrescription.id,
          patient_id: selectedPrescription.patient_id,
          dispensed_by: user.id,
          status: 'dispensed',
          notes
        })
        .select()
        .single();

      if (recordError) throw recordError;

      // Create dispensing items
      const items = dispensingItems
        .filter(i => i.inventory_item_id && i.quantity > 0)
        .map(item => ({
          dispensing_record_id: record.id,
          inventory_item_id: item.inventory_item_id,
          batch_id: item.batch_id || null,
          quantity: item.quantity,
          unit_price: item.unit_price,
          total_amount: item.quantity * (item.unit_price || 0),
          dosage_instructions: item.instructions
        }));

      if (items.length > 0) {
        const { error: itemsError } = await supabase
          .from('dispensing_items')
          .insert(items);

        if (itemsError) throw itemsError;
      }

      toast({ title: 'Success', description: 'Prescription dispensed successfully' });
      setShowDispenseDialog(false);
      setSelectedPrescription(null);
      setDispensingItems([]);
      setNotes('');
      fetchPrescriptions();
      fetchDispensingRecords();
    } catch (error) {
      console.error('Error dispensing:', error);
      toast({ title: 'Error', description: 'Failed to dispense prescription', variant: 'destructive' });
    } finally {
      setIsDispensing(false);
    }
  };

  // Extract medications from HTML for legacy prescriptions without structured data
  const extractMedicationsFromHtml = (html: string): Array<{name: string; dosage: string; frequency: string; duration: string}> => {
    if (!html) return [];
    const medications: Array<{name: string; dosage: string; frequency: string; duration: string}> = [];
    
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      
      // Look for medication table rows
      const rows = doc.querySelectorAll('tbody tr');
      rows.forEach(row => {
        const cells = row.querySelectorAll('td');
        if (cells.length >= 4) {
          const name = cells[1]?.querySelector('strong')?.textContent?.trim() || cells[1]?.textContent?.trim() || '';
          const dosage = cells[2]?.textContent?.trim() || '';
          const frequency = cells[3]?.querySelector('strong')?.textContent?.trim() || cells[3]?.textContent?.trim() || '';
          const duration = cells[5]?.textContent?.trim() || '';
          
          if (name && name !== '-' && !name.toLowerCase().includes('no medications')) {
            medications.push({ name, dosage, frequency, duration });
          }
        }
      });
      
      // Fallback: regex for common medication patterns
      if (medications.length === 0) {
        const medPatterns = [
          /(?:Tab\.|Cap\.|Cream|Gel|Ointment|Solution|Drops|Syrup)\s+[A-Za-z0-9\s]+/gi,
          /(?:Minoxidil|Finasteride|Tretinoin|Benzoyl|Clindamycin|Metronidazole|Ketoconazole|Biotin|Vitamin)[^<\n]{3,50}/gi
        ];
        
        medPatterns.forEach(pattern => {
          const matches = html.match(pattern);
          matches?.forEach(match => {
            if (!medications.some(m => m.name.toLowerCase().includes(match.toLowerCase().slice(0, 20)))) {
              medications.push({ name: match.trim(), dosage: '', frequency: '', duration: '' });
            }
          });
        });
      }
    } catch (error) {
      console.error('Error parsing prescription HTML:', error);
    }
    
    return medications;
  };

  const openDispenseDialog = (rx: Prescription) => {
    setSelectedPrescription(rx);
    
    // Try structured medications first, fallback to HTML extraction for legacy
    let meds = rx.medications;
    if (!meds || !Array.isArray(meds) || meds.length === 0) {
      meds = extractMedicationsFromHtml(rx.prescription_html);
    }
    
    const items = Array.isArray(meds) ? meds.map((med: any) => {
      const medName = med.name || med.medication || '';
      // Try to match with inventory (check both directions)
      const match = inventoryItems.find(inv => 
        inv.item_name.toLowerCase().includes(medName.toLowerCase()) ||
        inv.generic_name?.toLowerCase().includes(medName.toLowerCase()) ||
        medName.toLowerCase().includes(inv.item_name.toLowerCase()) ||
        medName.toLowerCase().includes(inv.generic_name?.toLowerCase() || '')
      );

      return {
        medication: medName,
        inventory_item_id: match?.id || '',
        batch_id: '',
        quantity: parseInt(med.quantity) || 1,
        instructions: `${med.dosage || ''} ${med.frequency || ''} ${med.duration || ''}`.trim() || med.instructions || '',
        unit_price: match?.selling_price || 0
      };
    }) : [];
    
    setDispensingItems(items);
    setShowDispenseDialog(true);
  };

  const openPreviewDialog = (rx: Prescription) => {
    setSelectedPrescription(rx);
    setShowPreviewDialog(true);
  };

  const filteredPrescriptions = prescriptions.filter(rx => {
    const matchesSearch = !searchTerm || 
      rx.prescription_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rx.patient?.full_name?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesTab = activeTab === 'all' ||
      (activeTab === 'pending' && rx.dispensing_status === 'pending') ||
      (activeTab === 'dispensed' && rx.dispensing_status === 'dispensed');
    
    return matchesSearch && matchesTab;
  });

  const { sortedData: sortedPrescriptions, sortColumn, sortDirection, handleSort } = useTableSort(filteredPrescriptions);

  const {
    paginatedData: paginatedPrescriptions,
    currentPage,
    pageSize,
    totalItems,
    setCurrentPage,
    setPageSize,
  } = useTablePagination(sortedPrescriptions);

  const pendingCount = prescriptions.filter(rx => rx.dispensing_status === 'pending').length;
  const dispensedCount = prescriptions.filter(rx => rx.dispensing_status === 'dispensed').length;
  const lowStockCount = inventoryItems.filter(i => i.current_stock < 10).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-amber-100 rounded-lg">
                <Clock className="h-6 w-6 text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{pendingCount}</p>
                <p className="text-sm text-muted-foreground">Pending Rx</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-green-100 rounded-lg">
                <CheckCircle className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{dispensedCount}</p>
                <p className="text-sm text-muted-foreground">Dispensed</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-blue-100 rounded-lg">
                <Package className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{inventoryItems.length}</p>
                <p className="text-sm text-muted-foreground">Items in Stock</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-red-100 rounded-lg">
                <AlertTriangle className="h-6 w-6 text-red-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{lowStockCount}</p>
                <p className="text-sm text-muted-foreground">Low Stock</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Pill className="h-5 w-5" />
              Prescription Dispensing
            </CardTitle>
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search prescriptions..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList>
              <TabsTrigger value="pending">
                Pending
                {pendingCount > 0 && (
                  <Badge variant="secondary" className="ml-2">{pendingCount}</Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="dispensed">Dispensed</TabsTrigger>
              <TabsTrigger value="all">All</TabsTrigger>
            </TabsList>

            <TabsContent value={activeTab} className="mt-4">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : paginatedPrescriptions.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No prescriptions found</p>
                </div>
              ) : (
                <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <SortableTableHead column="prescription_number" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort}>Rx #</SortableTableHead>
                      <TableHead>Patient</TableHead>
                      <TableHead>Doctor</TableHead>
                      <SortableTableHead column="created_at" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort}>Date</SortableTableHead>
                      <SortableTableHead column="dispensing_status" sortColumn={sortColumn} sortDirection={sortDirection} onSort={handleSort}>Status</SortableTableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedPrescriptions.map((rx) => (
                      <TableRow key={rx.id}>
                        <TableCell className="font-mono text-sm">
                          {rx.prescription_number || 'Prescription'}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <User className="h-4 w-4 text-muted-foreground" />
                            {rx.patient?.full_name || 'Unknown'}
                          </div>
                        </TableCell>
                        <TableCell>{rx.doctor?.full_name || 'Unknown'}</TableCell>
                        <TableCell>
                          {format(new Date(rx.created_at), 'dd MMM yyyy')}
                        </TableCell>
                        <TableCell>
                          <Badge variant={rx.dispensing_status === 'dispensed' ? 'default' : 'secondary'}>
                            {rx.dispensing_status === 'dispensed' ? 'Dispensed' : 'Pending'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right space-x-2">
                          <Button size="sm" variant="ghost" onClick={() => openPreviewDialog(rx)}>
                            <Eye className="h-4 w-4" />
                          </Button>
                          {rx.dispensing_status !== 'dispensed' && (
                            <Button size="sm" onClick={() => openDispenseDialog(rx)}>
                              <Package className="h-4 w-4 mr-2" />
                              Dispense
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <DataPagination
                  currentPage={currentPage}
                  totalItems={totalItems}
                  pageSize={pageSize}
                  onPageChange={setCurrentPage}
                  onPageSizeChange={setPageSize}
                />
                </>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Dispense Dialog */}
      <Dialog open={showDispenseDialog} onOpenChange={setShowDispenseDialog}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Dispense Prescription</DialogTitle>
          </DialogHeader>

          {selectedPrescription && (
            <div className="space-y-6">
              {/* Patient Info */}
              <div className="bg-muted/50 p-4 rounded-lg">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">Patient:</span>
                    <span className="ml-2 font-medium">{selectedPrescription.patient?.full_name}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Rx #:</span>
                    <span className="ml-2 font-mono">{selectedPrescription.prescription_number || 'Prescription'}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Date:</span>
                    <span className="ml-2">{format(new Date(selectedPrescription.created_at), 'dd MMM yyyy')}</span>
                  </div>
                </div>
              </div>

              {/* Medications */}
              <div className="space-y-4">
                <Label className="text-base font-semibold">Medications</Label>
                {dispensingItems.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No medications found in prescription</p>
                ) : (
                  dispensingItems.map((item, index) => (
                    <div key={index} className="border rounded-lg p-4 space-y-3">
                      <div className="font-medium">{item.medication || `Item ${index + 1}`}</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div>
                          <Label className="text-xs">Inventory Item</Label>
                          <Select
                            value={item.inventory_item_id}
                            onValueChange={(value) => {
                              const updated = [...dispensingItems];
                              updated[index].inventory_item_id = value;
                              const inv = inventoryItems.find(i => i.id === value);
                              if (inv) updated[index].unit_price = inv.selling_price || 0;
                              setDispensingItems(updated);
                            }}
                          >
                            <SelectTrigger className="mt-1">
                              <SelectValue placeholder="Select item..." />
                            </SelectTrigger>
                            <SelectContent>
                              {inventoryItems.map(inv => (
                                <SelectItem key={inv.id} value={inv.id}>
                                  {inv.item_name} ({inv.current_stock} {inv.unit_of_measure})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label className="text-xs">Quantity</Label>
                          <Input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => {
                              const updated = [...dispensingItems];
                              updated[index].quantity = parseInt(e.target.value) || 1;
                              setDispensingItems(updated);
                            }}
                            className="mt-1"
                          />
                        </div>
                        <div>
                          <Label className="text-xs">Unit Price (₹)</Label>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.unit_price}
                            onChange={(e) => {
                              const updated = [...dispensingItems];
                              updated[index].unit_price = parseFloat(e.target.value) || 0;
                              setDispensingItems(updated);
                            }}
                            className="mt-1"
                          />
                        </div>
                        <div>
                          <Label className="text-xs">Total</Label>
                          <div className="mt-1 p-2 bg-muted rounded text-right font-medium">
                            ₹{(item.quantity * (item.unit_price || 0)).toFixed(2)}
                          </div>
                        </div>
                      </div>
                      <div>
                        <Label className="text-xs">Instructions</Label>
                        <Input
                          value={item.instructions}
                          onChange={(e) => {
                            const updated = [...dispensingItems];
                            updated[index].instructions = e.target.value;
                            setDispensingItems(updated);
                          }}
                          placeholder="Dosage instructions"
                          className="mt-1"
                        />
                      </div>
                    </div>
                  ))
                )}

                {/* Total */}
                <div className="flex justify-end border-t pt-4">
                  <div className="text-right">
                    <span className="text-muted-foreground mr-4">Grand Total:</span>
                    <span className="text-xl font-bold">
                      ₹{dispensingItems.reduce((sum, item) => sum + (item.quantity * (item.unit_price || 0)), 0).toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Recommended Procedures (read-only) */}
              {selectedPrescription.procedures && selectedPrescription.procedures.length > 0 && (
                <div className="border-t pt-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Syringe className="h-4 w-4 text-category-medicine" />
                    <Label className="text-base font-semibold">Recommended Procedures</Label>
                    <Badge variant="secondary">{selectedPrescription.procedures.length}</Badge>
                  </div>
                  <div className="space-y-2">
                    {selectedPrescription.procedures.map((proc: any, index: number) => (
                      <div key={index} className="p-3 border rounded-lg bg-muted/30">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium">{proc.name}</span>
                          {proc.type && <Badge variant="outline" className="text-xs">{proc.type}</Badge>}
                          {proc.sessions && <Badge variant="secondary" className="text-xs">{proc.sessions} sessions</Badge>}
                        </div>
                        {proc.frequency && (
                          <p className="text-xs text-muted-foreground mt-1">{proc.frequency}</p>
                        )}
                        {proc.instructions && (
                          <p className="text-xs text-muted-foreground mt-1">{proc.instructions}</p>
                        )}
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground mt-2 italic">
                    * Procedure bookings are managed by the doctor in the patient's prescription view
                  </p>
                </div>
              )}

              {/* Notes */}
              <div>
                <Label>Notes</Label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any additional notes..."
                  className="mt-1"
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDispenseDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleDispense} disabled={isDispensing}>
              {isDispensing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Dispensing...
                </>
              ) : (
                <>
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Confirm Dispense
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={showPreviewDialog} onOpenChange={setShowPreviewDialog}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Prescription Preview</DialogTitle>
          </DialogHeader>

          {selectedPrescription && (
            <div className="space-y-4">
              <div 
                className="prose max-w-none p-4 border rounded-lg bg-white"
                dangerouslySetInnerHTML={{ 
                  __html: selectedPrescription.prescription_html?.replace(/^```html\n?/, '').replace(/\n?```$/, '') || '<p>No prescription content</p>' 
                }}
              />
              
              {/* Show procedures in preview */}
              {selectedPrescription.procedures && selectedPrescription.procedures.length > 0 && (
                <div className="p-4 border rounded-lg bg-muted/30">
                  <PrescriptionProceduresList
                    prescriptionId={selectedPrescription.id}
                    prescriptionNumber={selectedPrescription.prescription_number}
                    patientId={selectedPrescription.patient_id}
                    doctorId={selectedPrescription.doctor_id}
                    procedures={selectedPrescription.procedures}
                    readOnly={true}
                  />
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPreviewDialog(false)}>
              Close
            </Button>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4 mr-2" />
              Print
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
