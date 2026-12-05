import { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { DataPagination } from '@/components/ui/data-pagination';
import { Plus, Pencil, Trash2, Search, FileText, Pill, Filter } from 'lucide-react';
import { useTreatmentProtocols, TreatmentProtocolInput, ProtocolMedication } from '@/hooks/useTreatmentProtocols';
import { ProtocolMedicationEditor } from '@/admin/components/ProtocolMedicationEditor';
import { ExportDataButton } from '@/admin/components/ExportDataButton';
import { MasterBulkImportButton } from '@/components/bulk-upload';

const SEVERITY_LEVELS = [
  { value: 'any', label: 'Any Severity' },
  { value: 'mild', label: 'Mild' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'severe', label: 'Severe' },
];

const AGE_GROUPS = [
  { value: 'any', label: 'All Ages' },
  { value: 'pediatric', label: 'Pediatric' },
  { value: 'adult', label: 'Adult' },
  { value: 'geriatric', label: 'Geriatric' },
];

const TREATMENT_LINES = [
  { value: 1, label: '1st Line' },
  { value: 2, label: '2nd Line' },
  { value: 3, label: '3rd Line' },
];

const TreatmentProtocolManagement = () => {
  const queryClient = useQueryClient();
  const { protocols, isLoading, createProtocol, updateProtocol, deleteProtocol } = useTreatmentProtocols();
  
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProtocol, setEditingProtocol] = useState<typeof protocols[0] | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  
  const [formData, setFormData] = useState<TreatmentProtocolInput>({
    protocol_name: '',
    icd_code_id: null,
    severity_level: 'any',
    age_group: 'any',
    treatment_line: 1,
    medications: [],
    procedures: [],
    monitoring_notes: '',
    contraindications: [],
    clinical_references: [],
    is_system_protocol: true,
    is_active: true,
  });

  // Fetch ICD codes for dropdown
  const { data: icdCodes = [] } = useQuery({
    queryKey: ['icd-codes-for-protocol'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('icd_codes')
        .select('id, icd_code, description, category')
        .eq('is_active', true)
        .order('icd_code');
      if (error) throw error;
      return data;
    },
  });

  // Get unique categories from ICD codes
  const categories = useMemo(() => {
    const cats = new Set(icdCodes.map(c => c.category).filter(Boolean));
    return Array.from(cats).sort();
  }, [icdCodes]);

  // Filter protocols
  const filteredProtocols = useMemo(() => {
    return protocols.filter(p => {
      const matchesSearch = 
        p.protocol_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.icd_codes?.icd_code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.icd_codes?.description.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesCategory = filterCategory === 'all' || p.icd_codes?.category === filterCategory;
      
      return matchesSearch && matchesCategory;
    });
  }, [protocols, searchQuery, filterCategory]);

  // Pagination
  const paginatedProtocols = filteredProtocols.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const handleOpenDialog = (protocol?: typeof protocols[0]) => {
    if (protocol) {
      setEditingProtocol(protocol);
      setFormData({
        protocol_name: protocol.protocol_name,
        icd_code_id: protocol.icd_code_id,
        severity_level: protocol.severity_level,
        age_group: protocol.age_group,
        treatment_line: protocol.treatment_line,
        medications: protocol.medications,
        procedures: protocol.procedures,
        monitoring_notes: protocol.monitoring_notes || '',
        contraindications: protocol.contraindications || [],
        clinical_references: protocol.clinical_references || [],
        is_system_protocol: protocol.is_system_protocol,
        is_active: protocol.is_active,
      });
    } else {
      setEditingProtocol(null);
      setFormData({
        protocol_name: '',
        icd_code_id: null,
        severity_level: 'any',
        age_group: 'any',
        treatment_line: 1,
        medications: [],
        procedures: [],
        monitoring_notes: '',
        contraindications: [],
        clinical_references: [],
        is_system_protocol: true,
        is_active: true,
      });
    }
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formData.protocol_name) {
      return;
    }
    
    if (editingProtocol) {
      await updateProtocol.mutateAsync({ id: editingProtocol.id, ...formData });
    } else {
      await createProtocol.mutateAsync(formData);
    }
    setIsDialogOpen(false);
  };

  const handleDelete = async (id: string) => {
    if (confirm('Delete this treatment protocol?')) {
      await deleteProtocol.mutateAsync(id);
    }
  };

  const getSeverityColor = (level: string) => {
    switch (level) {
      case 'mild': return 'bg-green-100 text-green-700';
      case 'moderate': return 'bg-yellow-100 text-yellow-700';
      case 'severe': return 'bg-red-100 text-red-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  // Export data format
  const exportData = protocols.map(p => ({
    protocol_name: p.protocol_name,
    icd_code: p.icd_codes?.icd_code || '',
    diagnosis: p.icd_codes?.description || '',
    severity: p.severity_level,
    age_group: p.age_group,
    treatment_line: p.treatment_line,
    medications_count: p.medications.length,
    is_active: p.is_active,
  }));

  const exportColumns = [
    { key: 'protocol_name' as const, label: 'Protocol Name' },
    { key: 'icd_code' as const, label: 'ICD Code' },
    { key: 'diagnosis' as const, label: 'Diagnosis' },
    { key: 'severity' as const, label: 'Severity' },
    { key: 'age_group' as const, label: 'Age Group' },
    { key: 'treatment_line' as const, label: 'Treatment Line' },
    { key: 'medications_count' as const, label: 'Medications Count' },
    { key: 'is_active' as const, label: 'Active' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Treatment Protocols</h1>
          <p className="text-muted-foreground">Map diagnoses to standard drug regimens</p>
        </div>
        <div className="flex gap-2">
          <ExportDataButton
            data={exportData}
            columns={exportColumns}
            filename="treatment-protocols"
            variant="outline"
          />
          <MasterBulkImportButton
            entity="treatment_protocol"
            onComplete={() => queryClient.invalidateQueries({ queryKey: ['treatment-protocols'] })}
            label="Bulk Import"
            size="default"
          />
          <Button onClick={() => handleOpenDialog()}>
            <Plus className="h-4 w-4 mr-2" />
            Add Protocol
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Protocols ({filteredProtocols.length})
            </CardTitle>
            <div className="flex items-center gap-3">
              <Select value={filterCategory} onValueChange={setFilterCategory}>
                <SelectTrigger className="w-48">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Filter by category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map(cat => (
                    <SelectItem key={cat} value={cat!}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search protocols..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading...</div>
          ) : paginatedProtocols.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {searchQuery || filterCategory !== 'all' ? 'No matching protocols found' : 'No treatment protocols yet'}
            </div>
          ) : (
            <>
              <ScrollArea className="w-full whitespace-nowrap">
                <div className="min-w-[1000px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Protocol Name</TableHead>
                        <TableHead>ICD Code</TableHead>
                        <TableHead>Severity</TableHead>
                        <TableHead>Age Group</TableHead>
                        <TableHead>Line</TableHead>
                        <TableHead>Medications</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedProtocols.map((protocol) => (
                        <TableRow key={protocol.id}>
                          <TableCell className="font-medium max-w-[200px] truncate">
                            {protocol.protocol_name}
                          </TableCell>
                          <TableCell>
                            {protocol.icd_codes ? (
                              <div>
                                <div className="font-mono text-sm">{protocol.icd_codes.icd_code}</div>
                                <div className="text-xs text-muted-foreground max-w-[150px] truncate">
                                  {protocol.icd_codes.description}
                                </div>
                              </div>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge className={`${getSeverityColor(protocol.severity_level)} border-0`}>
                              {SEVERITY_LEVELS.find(s => s.value === protocol.severity_level)?.label}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {AGE_GROUPS.find(a => a.value === protocol.age_group)?.label}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary">
                              {TREATMENT_LINES.find(t => t.value === protocol.treatment_line)?.label}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Pill className="h-4 w-4 text-muted-foreground" />
                              <span>{protocol.medications.length}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={protocol.is_active ? 'default' : 'secondary'}>
                              {protocol.is_active ? 'Active' : 'Inactive'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button variant="ghost" size="icon" onClick={() => handleOpenDialog(protocol)}>
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => handleDelete(protocol.id)}>
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <ScrollBar orientation="horizontal" />
              </ScrollArea>

              <DataPagination
                currentPage={currentPage}
                totalItems={filteredProtocols.length}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setCurrentPage(1);
                }}
              />
            </>
          )}
        </CardContent>
      </Card>

      {/* Protocol Editor Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingProtocol ? 'Edit Treatment Protocol' : 'Create Treatment Protocol'}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6 py-4">
            {/* Protocol Name */}
            <div className="space-y-2">
              <Label>Protocol Name *</Label>
              <Input
                value={formData.protocol_name}
                onChange={(e) => setFormData({ ...formData, protocol_name: e.target.value })}
                placeholder="e.g., Atopic Dermatitis - Mild - Adults"
              />
            </div>

            {/* ICD Code Selection */}
            <div className="space-y-2">
              <Label>Linked ICD-10 Code</Label>
              <Select
                value={formData.icd_code_id || 'none'}
                onValueChange={(v) => setFormData({ ...formData, icd_code_id: v === 'none' ? null : v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select diagnosis code" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No linked diagnosis</SelectItem>
                  {icdCodes.map((code) => (
                    <SelectItem key={code.id} value={code.id}>
                      {code.icd_code} - {code.description}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Classification Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Severity Level</Label>
                <Select
                  value={formData.severity_level}
                  onValueChange={(v: any) => setFormData({ ...formData, severity_level: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SEVERITY_LEVELS.map((level) => (
                      <SelectItem key={level.value} value={level.value}>{level.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label>Age Group</Label>
                <Select
                  value={formData.age_group}
                  onValueChange={(v: any) => setFormData({ ...formData, age_group: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AGE_GROUPS.map((group) => (
                      <SelectItem key={group.value} value={group.value}>{group.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label>Treatment Line</Label>
                <Select
                  value={String(formData.treatment_line)}
                  onValueChange={(v) => setFormData({ ...formData, treatment_line: parseInt(v) })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TREATMENT_LINES.map((line) => (
                      <SelectItem key={line.value} value={String(line.value)}>{line.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Medication Editor */}
            <ProtocolMedicationEditor
              medications={formData.medications || []}
              onChange={(meds) => setFormData({ ...formData, medications: meds })}
            />

            {/* Monitoring Notes */}
            <div className="space-y-2">
              <Label>Monitoring Notes</Label>
              <Textarea
                value={formData.monitoring_notes}
                onChange={(e) => setFormData({ ...formData, monitoring_notes: e.target.value })}
                placeholder="Lab tests, follow-up intervals, side effects to monitor..."
                rows={3}
              />
            </div>

            {/* Contraindications */}
            <div className="space-y-2">
              <Label>Contraindications (one per line)</Label>
              <Textarea
                value={(formData.contraindications || []).join('\n')}
                onChange={(e) => setFormData({ 
                  ...formData, 
                  contraindications: e.target.value.split('\n').filter(Boolean) 
                })}
                placeholder="Pregnancy&#10;Liver disease&#10;Known allergy to..."
                rows={3}
              />
            </div>

            {/* Status Toggles */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Switch
                  checked={formData.is_system_protocol}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_system_protocol: checked })}
                />
                <Label>System Protocol (available to all clinics)</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={formData.is_active}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                />
                <Label>Active</Label>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
            <Button 
              onClick={handleSave} 
              disabled={createProtocol.isPending || updateProtocol.isPending || !formData.protocol_name}
            >
              {createProtocol.isPending || updateProtocol.isPending ? 'Saving...' : 'Save Protocol'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TreatmentProtocolManagement;
