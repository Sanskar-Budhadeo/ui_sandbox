import { useClinic } from '@/hooks/useClinic';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useBranchContext } from '@/contexts/BranchContext';
import { useDoctorHeaderActions } from '@/doctor/components/layout/DoctorLayout';
import { DermaSheetHeaderActions } from '@/doctor/components/DermaSheetHeaderActions';
import { FileText, User, Calendar, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';

interface CaseSheet {
  id: string;
  patient_id: string;
  patient_name: string;
  chief_complaint: string | null;
  primary_diagnosis: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

interface Patient {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
}

export default function DermaSheetLanding() {
  const navigate = useNavigate();
  const { user } = useDoctorAuth();
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const { selectedBranchId } = useBranchContext();
  const scopeKey = `${clinicId || ''}:${selectedBranchId || 'all'}:${user?.id || ''}`;
  const activeScope = React.useRef(scopeKey);
  const loadVersion = React.useRef(0);
  activeScope.current = scopeKey;
  const { setActions, clearActions } = useDoctorHeaderActions();
  
  const [caseSheets, setCaseSheets] = useState<CaseSheet[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'recent' | 'patients'>('recent');
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'in_progress' | 'completed'>('all');
  const [page, setPage] = useState(1);
  const pageSize = 25;

  // Set header actions
  useEffect(() => {
    setActions(
      <DermaSheetHeaderActions
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />
    );
    return () => clearActions();
  }, [searchTerm, activeTab, setActions, clearActions]);

  useEffect(() => {
    loadData();
    return () => { activeScope.current = ''; loadVersion.current += 1; };
  }, [user, selectedBranchId, clinicId]);

  const loadData = async () => {
    const version = ++loadVersion.current;
    const isCurrent = () => activeScope.current === scopeKey && loadVersion.current === version;
    setCaseSheets([]); setPatients([]);
    if (!user || !clinicId) { setLoading(false); return; }
    const scope = scopeKey;
    activeScope.current = scope;
    setLoading(true);
    try {
      let patientsQuery = supabase.from('clinic_patient_relationships')
        .select('patient_id, patient:profiles!clinic_patient_relationships_patient_id_fkey(id, full_name, phone, email)')
        .eq('clinic_id', clinicId).eq('relationship_status', 'active').is('deleted_at', null).limit(100);
      if (selectedBranchId && selectedBranchId !== 'all') patientsQuery = patientsQuery.eq('branch_id', selectedBranchId);
      const { data: clinicPatients, error: patientError } = await patientsQuery;
      if (patientError) throw patientError;
      if (!isCurrent()) return;
      const mappedPatients = (clinicPatients || []).map((rel: any) => ({
        id: rel.patient?.id || rel.patient_id, full_name: rel.patient?.full_name || 'Unknown',
        phone: rel.patient?.phone, email: patientContactEmail(rel.patient?.email) || null,
      }));
      setPatients(mappedPatients);
      // Case sheets have no branch column; selected-branch membership owns the patient list.
      if (selectedBranchId && selectedBranchId !== 'all' && !mappedPatients.length) return;
      let sheetsQuery = supabase.from('derma_case_sheets')
        .select('id, patient_id, chief_complaint, primary_diagnosis, status, created_at, updated_at')
        .eq('clinic_id', clinicId).order('updated_at', { ascending: false }).limit(500);
      if (selectedBranchId && selectedBranchId !== 'all') sheetsQuery = sheetsQuery.in('patient_id', mappedPatients.map(p => p.id));

      const sheetsResponse = await sheetsQuery;

      if (sheetsResponse.error) throw sheetsResponse.error;

      // Get patient names for case sheets
      const patientIds = [...new Set((sheetsResponse.data || []).map(s => s.patient_id))];
      const patientNamesMap = new Map<string, string>();
      
      if (patientIds.length > 0) {
        const namesQuery = supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', patientIds);
        
        const { data: patientNames } = await namesQuery;
        
        (patientNames || []).forEach((p: any) => {
          patientNamesMap.set(p.id, p.full_name);
        });
      }

      const mappedSheets: CaseSheet[] = (sheetsResponse.data || []).map((sheet: any) => ({
        id: sheet.id,
        patient_id: sheet.patient_id,
        patient_name: patientNamesMap.get(sheet.patient_id) || 'Unknown Patient',
        chief_complaint: sheet.chief_complaint,
        primary_diagnosis: sheet.primary_diagnosis,
        status: sheet.status || 'draft',
        created_at: sheet.created_at,
        updated_at: sheet.updated_at
      }));
      if (!isCurrent()) return;
      setCaseSheets(mappedSheets);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      if (isCurrent()) setLoading(false);
    }
  };

  const matchesStatus = (status: string) => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'completed') return status === 'completed' || status === 'signed';
    if (statusFilter === 'in_progress') return status === 'in_progress' || status === 'active';
    return status === 'draft';
  };

  const filteredCaseSheets = caseSheets.filter(sheet =>
    matchesStatus(sheet.status) && (
      sheet.patient_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sheet.chief_complaint?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sheet.primary_diagnosis?.toLowerCase().includes(searchTerm.toLowerCase())
    )
  );

  const statusCounts = {
    all: caseSheets.length,
    draft: caseSheets.filter(s => s.status === 'draft').length,
    in_progress: caseSheets.filter(s => s.status === 'in_progress' || s.status === 'active').length,
    completed: caseSheets.filter(s => s.status === 'completed' || s.status === 'signed').length,
  };

  const totalPages = Math.max(1, Math.ceil(filteredCaseSheets.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pagedCaseSheets = filteredCaseSheets.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const filteredPatients = patients.filter(patient =>
    patient.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    patient.phone?.includes(searchTerm) ||
    patient.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleOpenCaseSheet = (patientId: string, caseSheetId?: string) => {
    const url = `/doctor/case-sheet/${patientId}${caseSheetId ? `?caseSheetId=${caseSheetId}` : ''}`;
    navigate(url);
  };

  const getStatusBadge = (status: string) => {
    const config: Record<string, { label: string; variant: 'default' | 'secondary' | 'outline' }> = {
      draft: { label: 'Draft', variant: 'secondary' },
      active: { label: 'In Progress', variant: 'default' },
      in_progress: { label: 'In Progress', variant: 'default' },
      completed: { label: 'Completed', variant: 'outline' },
      signed: { label: 'Completed', variant: 'outline' }
    };
    const { label, variant } = config[status] || config.draft;
    return <Badge variant={variant}>{label}</Badge>;
  };

  if (loading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-10 w-48 bg-muted rounded" />
        <div className="h-64 bg-muted rounded" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Content */}
      {activeTab === 'recent' ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5" />
              Recent Case Sheets
            </CardTitle>
            <CardDescription>
              Continue working on existing case sheets or view completed ones
            </CardDescription>
            <div className="flex flex-wrap gap-2 pt-3">
              {([
                { key: 'all', label: 'All' },
                { key: 'draft', label: 'Draft' },
                { key: 'in_progress', label: 'In Progress' },
                { key: 'completed', label: 'Completed' },
              ] as const).map(({ key, label }) => (
                <Button
                  key={key}
                  size="sm"
                  variant={statusFilter === key ? 'default' : 'outline'}
                  onClick={() => { setStatusFilter(key); setPage(1); }}
                >
                  {label}
                  <span className="ml-2 text-xs opacity-70">{statusCounts[key]}</span>
                </Button>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            {filteredCaseSheets.length === 0 ? (
              <div className="text-center py-12">
                <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No case sheets yet</h3>
                <p className="text-muted-foreground mb-4">
                  Create a new case sheet by selecting a patient
                </p>
                <Button onClick={() => setActiveTab('patients')}>
                  <Plus className="w-4 h-4 mr-2" />
                  Create Case Sheet
                </Button>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Patient</TableHead>
                    <TableHead>Chief Complaint</TableHead>
                    <TableHead>Diagnosis</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Last Updated</TableHead>
                    <TableHead className="text-right w-[170px] min-w-[170px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedCaseSheets.map((sheet) => (
                    <TableRow key={sheet.id} className="cursor-pointer hover:bg-muted/50" onClick={() => handleOpenCaseSheet(sheet.patient_id, sheet.id)}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4 text-muted-foreground" />
                          {sheet.patient_name}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate">
                        {sheet.chief_complaint || '-'}
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate">
                        {sheet.primary_diagnosis || '-'}
                      </TableCell>
                      <TableCell>{getStatusBadge(sheet.status)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 text-muted-foreground text-sm">
                          <Calendar className="w-3 h-3" />
                          {format(new Date(sheet.updated_at), 'MMM d, yyyy')}
                        </div>
                      </TableCell>
                      <TableCell className="text-right w-[170px] min-w-[170px]">
                        <Button
                          size="sm"
                          className="whitespace-nowrap shrink-0"
                          onClick={() => handleOpenCaseSheet(sheet.patient_id, sheet.id)}
                        >
                          Open
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {filteredCaseSheets.length > 0 && (
              <div className="flex items-center justify-between pt-4 text-sm text-muted-foreground">
                <span>
                  Showing {(currentPage - 1) * pageSize + 1}–
                  {Math.min(currentPage * pageSize, filteredCaseSheets.length)} of {filteredCaseSheets.length}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={currentPage <= 1}
                    onClick={() => setPage(currentPage - 1)}
                  >
                    Previous
                  </Button>
                  <span>Page {currentPage} of {totalPages}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="w-5 h-5" />
              Select Patient for New Case Sheet
            </CardTitle>
            <CardDescription>
              Choose a patient to create or continue their case sheet
            </CardDescription>
          </CardHeader>
          <CardContent>
            {filteredPatients.length === 0 ? (
              <div className="text-center py-12">
                <User className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No patients found</h3>
                <p className="text-muted-foreground">
                  Try a different search term or add new patients first
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Patient Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPatients.slice(0, 20).map((patient) => (
                    <TableRow key={patient.id} className="cursor-pointer hover:bg-muted/50" onClick={() => handleOpenCaseSheet(patient.id)}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4 text-muted-foreground" />
                          <Button variant="link" className="h-auto p-0 text-left" onClick={(event) => { event.stopPropagation(); handleOpenCaseSheet(patient.id); }}>
                            {patient.full_name}
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell>{patient.phone || '-'}</TableCell>
                      <TableCell>{patient.email || '-'}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          onClick={(event) => { event.stopPropagation(); handleOpenCaseSheet(patient.id); }}
                        >
                          <FileText className="w-4 h-4 mr-2" />
                          Open DermaSheet
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
