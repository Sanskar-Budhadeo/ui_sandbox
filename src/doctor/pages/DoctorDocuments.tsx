import { doctorClinicId, NO_CLINIC_ID } from '@/lib/doctorClinic';
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useClinic } from '@/hooks/useClinic';
import { useDocumentUpload } from '@/doctor/hooks/useDocumentUpload';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { FileText, Upload, Search, Download, Eye, Loader2, File, Image, FileType } from 'lucide-react';
import { format } from 'date-fns';
import { useLookupValues } from '@/hooks/useLookupValues';
import { openDocumentInNewTab } from '@/lib/storage/viewDocument';

export default function DoctorDocuments() {
  const { user } = useAuth();
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const { uploadDocument, isUploading, uploadProgress } = useDocumentUpload();
  const { data: docCategories = [] } = useLookupValues('document_category');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [uploadCategory, setUploadCategory] = useState('general');

  // Fetch doctor's patients for names and for expanding query scope
  const { data: patientMap = {} } = useQuery({
    queryKey: ['doctor-patient-names', user?.id, clinicId],
    queryFn: async () => {
      if (!user?.id || !clinicId) return {};
      const { data, error } = await supabase
        .from('clinic_patient_relationships')
        .select('patient_id')
        .eq('clinic_id', clinicId)
        .eq('relationship_status', 'active');
      if (error) throw error;
      
      const patientIds = (data || []).map(d => d.patient_id);
      if (patientIds.length === 0) return {};

      const { data: profiles, error: profileError } = await supabase
        .from('profiles')
        .select('id, full_name, phone')
        .in('id', patientIds);
      if (profileError) throw profileError;

      const map: Record<string, { full_name: string; phone: string | null }> = {};
      (profiles || []).forEach(p => {
        map[p.id] = { full_name: p.full_name || 'Unknown', phone: p.phone };
      });
      return map;
    },
    enabled: !!user?.id && !!clinicId,
  });

  const patientIds = Object.keys(patientMap);

  // Fetch documents for all of doctor's patients (not just doctor_id filter)
  const { data: documents = [], isLoading, refetch } = useQuery({
    queryKey: ['doctor-documents', user?.id, clinicId, patientIds],
    queryFn: async () => {
      if (!user?.id || !clinicId || patientIds.length === 0) return [];
      const { data, error } = await supabase
        .from('patient_documents')
        .select('*')
        .in('patient_id', patientIds)
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id && !!clinicId && patientIds.length > 0,
  });

  // Patient list for upload dialog
  const patients = patientIds.map(id => ({
    id,
    full_name: patientMap[id]?.full_name || 'Unknown',
  }));

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedPatientId || !user?.id) return;

    const result = await uploadDocument(file, {
      patientId: selectedPatientId,
      doctorId: user.id,
      clinicId,
    }, uploadCategory);

    if (result) {
      setUploadDialogOpen(false);
      setSelectedPatientId('');
      setUploadCategory('general');
      refetch();
    }
  };

  const filtered = documents.filter((doc: any) => {
    const patientName = patientMap[doc.patient_id]?.full_name || '';
    const matchesSearch = !searchQuery || 
      doc.document_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      patientName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = filterType === 'all' || doc.document_type === filterType;
    const matchesCategory = filterCategory === 'all' || doc.document_category === filterCategory;
    return matchesSearch && matchesType && matchesCategory;
  });

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'image': return <Image className="h-4 w-4 text-primary" />;
      case 'pdf': return <FileType className="h-4 w-4 text-destructive" />;
      default: return <File className="h-4 w-4 text-muted-foreground" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Patient Documents</h1>
          <p className="text-muted-foreground">Manage documents across all your patients</p>
        </div>
        <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
          <DialogTrigger asChild>
            <Button><Upload className="h-4 w-4 mr-2" /> Upload Document</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Upload Document</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Patient</Label>
                <Select value={selectedPatientId} onValueChange={setSelectedPatientId}>
                  <SelectTrigger><SelectValue placeholder="Select patient" /></SelectTrigger>
                  <SelectContent>
                    {patients.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Category</Label>
                <Select value={uploadCategory} onValueChange={setUploadCategory}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {docCategories.map(c => (
                      <SelectItem key={c.value_code} value={c.value_code}>{c.value_label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>File</Label>
                <Input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"
                  onChange={handleUpload}
                  disabled={isUploading || !selectedPatientId}
                />
                {isUploading && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> Uploading... {uploadProgress}%
                  </div>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by name or patient..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-9" />
        </div>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="image">Image</SelectItem>
            <SelectItem value="pdf">PDF</SelectItem>
            <SelectItem value="document">Document</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterCategory} onValueChange={setFilterCategory}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="Category" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {docCategories.map(c => (
              <SelectItem key={c.value_code} value={c.value_code}>{c.value_label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Documents List */}
      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <FileText className="h-12 w-12 mb-3" />
            <p className="font-medium">No documents found</p>
            <p className="text-sm">Upload documents for your patients to get started.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {filtered.map((doc: any) => (
            <Card key={doc.id} className="hover:shadow-sm transition-shadow">
              <CardContent className="flex items-center gap-4 py-4">
                <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                  {getTypeIcon(doc.document_type)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{doc.document_name}</p>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span>{patientMap[doc.patient_id]?.full_name || 'Unknown'}</span>
                    <span>•</span>
                    <span>{format(new Date(doc.created_at), 'dd MMM yyyy')}</span>
                  </div>
                </div>
                <Badge variant="outline" className="capitalize">
                  {doc.document_category?.replace(/_/g, ' ')}
                </Badge>
                <div className="flex gap-1">
                  {doc.file_url && (
                    <>
                      <Button aria-label="View" variant="ghost" size="icon" onClick={() => { const win = window.open('about:blank', '_blank'); openDocumentInNewTab(doc, win); }}>
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button aria-label="Download" variant="ghost" size="icon" asChild>
                        <a href={doc.file_url} download><Download className="h-4 w-4" /></a>
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
