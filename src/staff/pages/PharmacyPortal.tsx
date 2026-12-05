import { searchMyClinicPatients } from '@/lib/patients/searchClinicPatients';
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
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { supabase } from '@/integrations/supabase/client';
import { 
  Pill, Search, Clock, CheckCircle, Package, AlertTriangle, 
  FileText, User, Calendar, Loader2, ArrowLeft, Plus, Trash2 
} from 'lucide-react';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { StaffTaskBoard } from '../components/StaffTaskBoard';


interface Prescription {
  id: string;
  prescription_number: string;
  patient_id: string;
  doctor_id: string;
  prescription_html: string;
  medications: any;
  created_at: string;
  patient?: { full_name: string; phone?: string };
  doctor?: { full_name: string };
  dispensing_status?: 'pending' | 'dispensed' | 'partial';
}

interface InventoryItem {
  id: string;
  item_name: string;
  generic_name: string;
  current_stock: number;
  unit_of_measure: string;
  selling_price: number;
  batches?: { id: string; batch_number: string; expiry_date: string; quantity_available: number }[];
}

export const PharmacyPortal: React.FC = () => {
  const { staffProfile } = useStaffAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  
  const currentClinic = useRef(staffProfile?.clinic_id);
  currentClinic.current = staffProfile?.clinic_id;
  const [activeTab, setActiveTab] = useState('pending');
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPrescription, setSelectedPrescription] = useState<Prescription | null>(null);
  const [showDispenseDialog, setShowDispenseDialog] = useState(false);
  const [dispensingItems, setDispensingItems] = useState<Array<{
    medication: string;
    inventory_item_id: string;
    batch_id: string;
    quantity: number;
    instructions: string;
  }>>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [isDispensing, setIsDispensing] = useState(false);
  const [notes, setNotes] = useState('');
  const [showManualEntry, setShowManualEntry] = useState(false);
  const [manualPatientSearch, setManualPatientSearch] = useState('');
  const [manualPatients, setManualPatients] = useState<Array<{ id: string; full_name: string; phone: string }>>([]);
  const [manualSelectedPatient, setManualSelectedPatient] = useState<{ id: string; full_name: string } | null>(null);
  const [manualItems, setManualItems] = useState<Array<{
    medication: string;
    inventory_item_id: string;
    quantity: number;
    instructions: string;
  }>>([{ medication: '', inventory_item_id: '', quantity: 1, instructions: '' }]);
  const [manualNotes, setManualNotes] = useState('');
  const [isManualDispensing, setIsManualDispensing] = useState(false);

  useEffect(() => {
    setPrescriptions([]);
    setInventoryItems([]);
    setSelectedPrescription(null);
    setShowDispenseDialog(false);
    setLoading(false);
    fetchPrescriptions();
    fetchInventory();
  }, [staffProfile?.clinic_id, staffProfile?.branch_id]);

  const fetchPrescriptions = async () => {
    if (!staffProfile?.clinic_id || !staffProfile.branch_id) return;
    const requestedClinic = staffProfile.clinic_id;
    
    setLoading(true);
    try {
      // Get prescriptions that need dispensing
      const { data: rxData, error: rxError } = await supabase
        .from('prescriptions')
        .select(`
          *,
          patient:patient_id(full_name, phone),
          doctor:doctor_id(full_name)
        `)
        .eq('is_active', true)
        .eq('clinic_id', staffProfile.clinic_id)
        .order('created_at', { ascending: false })
        .limit(100);

      if (rxError) throw rxError;

      // Get dispensing records
      const { data: dispensed } = await supabase
        .from('dispensing_records')
        .select('prescription_id')
        .eq('branch_id', staffProfile.branch_id).eq('clinic_id', staffProfile.clinic_id);

      const dispensedIds = new Set(dispensed?.map(d => d.prescription_id) || []);
      
      const withStatus = (rxData || []).map((rx: any) => ({
        ...rx,
        dispensing_status: dispensedIds.has(rx.id) ? 'dispensed' : 'pending'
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
    if (!staffProfile?.clinic_id || !staffProfile.branch_id) return;
    const requestedClinic = staffProfile.clinic_id;

    try {
      // Get clinic_id from branch
      const { data: branch } = await supabase
        .from('clinic_branches')
        .select('clinic_id')
        .eq('id', staffProfile.branch_id).eq('clinic_id', staffProfile.clinic_id)
        .single();

      if (!branch?.clinic_id) return;

      const { data, error } = await supabase
        .from('inventory_items')
        .select(`
          id, item_name, generic_name, current_stock, unit_of_measure, selling_price
        `)
        .eq('clinic_id', branch.clinic_id)
        .eq('is_active', true)
        .gt('current_stock', 0);

      if (error) throw error;
      if (currentClinic.current !== requestedClinic) return;
      setInventoryItems(data || []);
    } catch (error) {
      console.error('Error fetching inventory:', error);
    }
  };

  const handleDispense = async () => {
    if (!selectedPrescription || !staffProfile) return;

    setIsDispensing(true);
    try {
      const { data: ownedRx, error: ownedError } = await supabase.from('prescriptions')
        .select('id').eq('id', selectedPrescription.id).eq('clinic_id', staffProfile.clinic_id)
        .eq('patient_id', selectedPrescription.patient_id).maybeSingle();
      if (ownedError || !ownedRx) throw new Error('Prescription is not available in this clinic');
      // Get clinic_id
      const { data: branch } = await supabase
        .from('clinic_branches')
        .select('clinic_id')
        .eq('id', staffProfile.branch_id).eq('clinic_id', staffProfile.clinic_id)
        .single();

      if (!branch?.clinic_id) throw new Error('Branch not found');

      // Create dispensing record
      const { data: record, error: recordError } = await supabase
        .from('dispensing_records')
        .insert({
          clinic_id: branch.clinic_id,
          branch_id: staffProfile.branch_id,
          prescription_id: selectedPrescription.id,
          patient_id: selectedPrescription.patient_id,
          dispensed_by: staffProfile.user_id,
          status: 'dispensed',
          notes
        })
        .select()
        .single();

      if (recordError) throw recordError;

      // Create dispensing items
      const items = dispensingItems.filter(i => i.inventory_item_id && i.quantity > 0).map(item => ({
        dispensing_record_id: record.id,
        inventory_item_id: item.inventory_item_id,
        batch_id: item.batch_id || null,
        quantity: item.quantity,
        dosage_instructions: item.instructions
      }));

      if (items.length > 0) {
        const { error: itemsError } = await supabase
          .from('dispensing_items')
          .insert(items);

        if (itemsError) throw itemsError;
      }

      toast({ title: 'Dispensed', description: 'Prescription has been dispensed successfully' });
      setShowDispenseDialog(false);
      setSelectedPrescription(null);
      setDispensingItems([]);
      setNotes('');
      fetchPrescriptions();
    } catch (error) {
      console.error('Error dispensing:', error);
      toast({ title: 'Error', description: 'Failed to dispense prescription', variant: 'destructive' });
    } finally {
      setIsDispensing(false);
    }
  };

  const openDispenseDialog = (rx: Prescription) => {
    setSelectedPrescription(rx);
    
    // Parse medications from prescription
    const meds = rx.medications || [];
    const items = Array.isArray(meds) ? meds.map((med: any) => ({
      medication: med.name || med.medication || '',
      inventory_item_id: '',
      batch_id: '',
      quantity: parseInt(med.quantity) || 1,
      instructions: med.dosage || med.instructions || ''
    })) : [];
    
    setDispensingItems(items);
    setShowDispenseDialog(true);
  };

  const searchPatients = async (query: string) => {
    setManualPatientSearch(query);
    if (query.length < 2) { setManualPatients([]); return; }
    const data = await searchMyClinicPatients(query, (staffProfile as any)?.clinic_id);
    setManualPatients(data.slice(0, 10) as any[]);
  };

  const handleManualDispense = async () => {
    if (!manualSelectedPatient || !staffProfile) return;
    setIsManualDispensing(true);
    try {
      const { data: branch } = await supabase
        .from('clinic_branches')
        .select('clinic_id')
        .eq('id', staffProfile.branch_id).eq('clinic_id', staffProfile.clinic_id)
        .single();
      if (!branch?.clinic_id) throw new Error('Branch not found');

      const validItems = manualItems.filter(i => i.inventory_item_id && i.quantity > 0);

      const { data: record, error: recordError } = await supabase
        .from('dispensing_records')
        .insert({
          clinic_id: branch.clinic_id,
          branch_id: staffProfile.branch_id,
          patient_id: manualSelectedPatient.id,
          dispensed_by: staffProfile.user_id,
          status: 'dispensed',
          notes: `Manual entry${manualNotes ? ` — ${manualNotes}` : ''}`
        } as any)
        .select()
        .single();

      if (recordError) throw recordError;

      if (validItems.length > 0) {
        await supabase.from('dispensing_items').insert(
          validItems.map(item => ({
            dispensing_record_id: record.id,
            inventory_item_id: item.inventory_item_id,
            quantity: item.quantity,
            dosage_instructions: item.instructions
          }))
        );
      }

      toast({ title: 'Dispensed', description: 'Manual dispensing recorded' });
      setShowManualEntry(false);
      setManualSelectedPatient(null);
      setManualItems([{ medication: '', inventory_item_id: '', quantity: 1, instructions: '' }]);
      setManualNotes('');
      fetchPrescriptions();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message || 'Failed', variant: 'destructive' });
    } finally {
      setIsManualDispensing(false);
    }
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

  return (
    <div className="space-y-6">
      <div className="w-full space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate('/staff/calendar')}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="sr-only">
                <Pill className="h-6 w-6 text-primary" />
                Pharmacy Portal
              </h1>
              <p className="text-muted-foreground">Dispense prescriptions and manage medications</p>
            </div>
          </div>
          <Button onClick={() => setShowManualEntry(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Manual Entry
          </Button>
        </div>

        {/* Plain-language pending work for the pharmacist */}
        <StaffTaskBoard
          quickLinks={[
            { label: 'Hand over medicines', description: 'Dispense a pending prescription', to: '/staff/pharmacy' },
            { label: 'Bill the medicines', description: 'Send the patient to billing', to: '/staff/billing' },
            { label: 'Daily opening / closing list', description: 'Tick off your shift checks', to: '/staff/tasks' },
          ]}
        />



        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-amber-100 rounded-lg">
                  <Clock className="h-6 w-6 text-amber-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">
                    {prescriptions.filter(rx => rx.dispensing_status === 'pending').length}
                  </p>
                  <p className="text-sm text-muted-foreground">Pending</p>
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
                  <p className="text-2xl font-bold">
                    {prescriptions.filter(rx => rx.dispensing_status === 'dispensed').length}
                  </p>
                  <p className="text-sm text-muted-foreground">Dispensed Today</p>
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
                  <p className="text-2xl font-bold">
                    {inventoryItems.filter(i => i.current_stock < 10).length}
                  </p>
                  <p className="text-sm text-muted-foreground">Low Stock Items</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Prescriptions List */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Prescriptions</CardTitle>
              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by Rx# or patient..."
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
                <TabsTrigger value="pending">Pending</TabsTrigger>
                <TabsTrigger value="dispensed">Dispensed</TabsTrigger>
                <TabsTrigger value="all">All</TabsTrigger>
              </TabsList>

              <TabsContent value={activeTab} className="mt-4">
                {loading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : filteredPrescriptions.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No prescriptions found</p>
                  </div>
                ) : (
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
                      {sortedPrescriptions.map((rx) => (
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
                            <div className="flex items-center gap-2">
                              <Calendar className="h-4 w-4 text-muted-foreground" />
                              {format(new Date(rx.created_at), 'dd MMM yyyy')}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={rx.dispensing_status === 'dispensed' ? 'default' : 'secondary'}>
                              {rx.dispensing_status === 'dispensed' ? 'Dispensed' : 'Pending'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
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
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      {/* Dispense Dialog */}
      <Dialog open={showDispenseDialog} onOpenChange={setShowDispenseDialog}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Dispense Prescription</DialogTitle>
          </DialogHeader>

          {selectedPrescription && (
            <div className="space-y-6">
              {/* Patient Info */}
              <div className="bg-muted/50 p-4 rounded-lg">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">Patient:</span>
                    <span className="ml-2 font-medium">{selectedPrescription.patient?.full_name}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Rx #:</span>
                    <span className="ml-2 font-mono">{selectedPrescription.prescription_number || 'Prescription'}</span>
                  </div>
                </div>
              </div>

              {/* Medications */}
              <div className="space-y-4">
                <Label className="text-base font-semibold">Medications</Label>
                {dispensingItems.map((item, index) => (
                  <div key={index} className="border rounded-lg p-4 space-y-3">
                    <div className="font-medium">{item.medication || `Item ${index + 1}`}</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <div>
                        <Label className="text-xs">Inventory Item</Label>
                        <select
                          className="w-full mt-1 border rounded-md p-2 text-sm"
                          value={item.inventory_item_id}
                          onChange={(e) => {
                            const updated = [...dispensingItems];
                            updated[index].inventory_item_id = e.target.value;
                            setDispensingItems(updated);
                          }}
                        >
                          <option value="">Select item...</option>
                          {inventoryItems.map(inv => (
                            <option key={inv.id} value={inv.id}>
                              {inv.item_name} ({inv.current_stock} {inv.unit_of_measure})
                            </option>
                          ))}
                        </select>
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
                  </div>
                ))}
              </div>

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

      {/* Manual Entry Dialog */}
      <Dialog open={showManualEntry} onOpenChange={setShowManualEntry}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5" />
              Manual Dispensing Entry
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-6">
            {/* Patient Search */}
            <div>
              <Label>Patient *</Label>
              {manualSelectedPatient ? (
                <div className="flex items-center gap-2 mt-1 p-2 border rounded-lg bg-muted/50">
                  <User className="h-4 w-4" />
                  <span className="font-medium">{manualSelectedPatient.full_name}</span>
                  <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setManualSelectedPatient(null)}>
                    Change
                  </Button>
                </div>
              ) : (
                <div className="mt-1 space-y-2">
                  <Input
                    placeholder="Search by name or phone..."
                    value={manualPatientSearch}
                    onChange={(e) => searchPatients(e.target.value)}
                  />
                  {manualPatients.length > 0 && (
                    <div className="border rounded-lg max-h-40 overflow-y-auto">
                      {manualPatients.map(p => (
                        <button
                          key={p.id}
                          className="w-full p-2 text-left hover:bg-accent text-sm flex items-center gap-2"
                          onClick={() => { setManualSelectedPatient(p); setManualPatients([]); setManualPatientSearch(''); }}
                        >
                          <User className="h-3 w-3 text-muted-foreground" />
                          {p.full_name}
                          {p.phone && <span className="text-muted-foreground ml-auto">{p.phone}</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Medication Items */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label className="text-base font-semibold">Medications</Label>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setManualItems(prev => [...prev, { medication: '', inventory_item_id: '', quantity: 1, instructions: '' }])}
                >
                  <Plus className="h-3 w-3 mr-1" />
                  Add Item
                </Button>
              </div>
              {manualItems.map((item, index) => (
                <div key={index} className="border rounded-lg p-3 mb-2 space-y-2">
                  <div className="flex items-center justify-between">
                    <Input
                      placeholder="Medication name"
                      value={item.medication}
                      onChange={(e) => {
                        const updated = [...manualItems];
                        updated[index].medication = e.target.value;
                        setManualItems(updated);
                      }}
                      className="flex-1 mr-2"
                    />
                    {manualItems.length > 1 && (
                      <Button variant="ghost" size="icon-sm" onClick={() => setManualItems(prev => prev.filter((_, i) => i !== index))}>
                        <Trash2 className="h-3 w-3 text-destructive" />
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    <div>
                      <Label className="text-xs">Inventory Item</Label>
                      <select
                        className="w-full mt-1 border rounded-md p-2 text-sm bg-background"
                        value={item.inventory_item_id}
                        onChange={(e) => {
                          const updated = [...manualItems];
                          updated[index].inventory_item_id = e.target.value;
                          setManualItems(updated);
                        }}
                      >
                        <option value="">Select item...</option>
                        {inventoryItems.map(inv => (
                          <option key={inv.id} value={inv.id}>
                            {inv.item_name} ({inv.current_stock} {inv.unit_of_measure})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label className="text-xs">Quantity</Label>
                      <Input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => {
                          const updated = [...manualItems];
                          updated[index].quantity = parseInt(e.target.value) || 1;
                          setManualItems(updated);
                        }}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Instructions</Label>
                      <Input
                        value={item.instructions}
                        onChange={(e) => {
                          const updated = [...manualItems];
                          updated[index].instructions = e.target.value;
                          setManualItems(updated);
                        }}
                        placeholder="Dosage instructions"
                        className="mt-1"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Notes */}
            <div>
              <Label>Notes</Label>
              <Textarea
                value={manualNotes}
                onChange={(e) => setManualNotes(e.target.value)}
                placeholder="Additional notes..."
                className="mt-1"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowManualEntry(false)}>Cancel</Button>
            <Button onClick={handleManualDispense} disabled={isManualDispensing || !manualSelectedPatient}>
              {isManualDispensing ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Dispensing...</>
              ) : (
                <><CheckCircle className="h-4 w-4 mr-2" />Dispense</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
