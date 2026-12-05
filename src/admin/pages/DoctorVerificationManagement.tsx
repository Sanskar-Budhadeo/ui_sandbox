import React, { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { 
  CheckCircle, 
  XCircle, 
  Clock, 
  FileText, 
  ExternalLink,
  User,
  Phone,
  Mail,
  Building
} from 'lucide-react';

interface PendingDoctor {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  clinic_name: string | null;
  medical_license_number: string;
  verification_documents: string[];
  verification_submitted_at: string;
  verification_status: 'pending' | 'verified' | 'rejected';
  rejection_reason: string | null;
}

export default function DoctorVerificationManagement() {
  const queryClient = useQueryClient();
  const [pendingDoctors, setPendingDoctors] = useState<PendingDoctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const { toast } = useToast();

  useEffect(() => {
    fetchPendingDoctors();
  }, []);

  const fetchPendingDoctors = async () => {
    setLoading(true);
    
    const { data, error } = await supabase
      .from('doctor_profiles')
      .select(`
        id,
        user_id,
        phone,
        clinic_name,
        medical_license_number,
        verification_documents,
        verification_submitted_at,
        verification_status,
        rejection_reason,
        profiles!inner(full_name, email)
      `)
      .in('verification_status', ['pending', 'rejected'])
      .order('verification_submitted_at', { ascending: false });

    if (error) {
      toast({
        title: 'Error',
        description: 'Failed to fetch pending doctors',
        variant: 'destructive'
      });
      console.error(error);
    } else {
      const formattedData = data?.map(d => ({
        id: d.id,
        user_id: d.user_id,
        full_name: (d.profiles as any).full_name,
        email: (d.profiles as any).email,
        phone: d.phone,
        clinic_name: d.clinic_name,
        medical_license_number: d.medical_license_number,
        verification_documents: d.verification_documents as string[],
        verification_submitted_at: d.verification_submitted_at || '',
        verification_status: d.verification_status as any,
        rejection_reason: d.rejection_reason
      })) || [];
      
      setPendingDoctors(formattedData);
    }
    
    setLoading(false);
  };

  const handleApprove = async (doctorId: string, userId: string) => {
    const doc = pendingDoctors.find(d => d.id === doctorId);
    if (doc) {
      const missing: string[] = [];
      if (!doc.full_name?.trim()) missing.push('Full Name');
      if (!doc.email?.trim()) missing.push('Email');
      if (!doc.phone?.trim()) missing.push('Phone Number');
      if (!doc.medical_license_number?.trim()) missing.push('Medical License Number');
      if (missing.length > 0) {
        toast({
          title: 'Cannot Approve: Mandatory Information Missing',
          description: `Missing: ${missing.join(', ')}`,
          variant: 'destructive',
        });
        return;
      }
    }

    const notes = reviewNotes[doctorId] || '';
    
    const { error } = await supabase
      .from('doctor_profiles')
      .update({
        verification_status: 'verified',
        is_verified: true,
        verification_reviewed_at: new Date().toISOString(),
        verification_reviewed_by: (await supabase.auth.getUser()).data.user?.id,
        verification_notes: notes
      })
      .eq('id', doctorId);

    if (error) {
      toast({
        title: 'Error',
        description: 'Failed to approve doctor',
        variant: 'destructive'
      });
      console.error(error);
    } else {
      toast({
        title: 'Success',
        description: 'Doctor has been approved and can now login'
      });
      // Invalidate all doctor management queries so the list re-fetches with new status
      queryClient.invalidateQueries({ queryKey: ['doctors-management'] });
      queryClient.invalidateQueries({ queryKey: ['doctor-management-stats'] });
      fetchPendingDoctors();
    }
  };

  const handleReject = async (doctorId: string) => {
    const reason = reviewNotes[doctorId];
    
    if (!reason?.trim()) {
      toast({
        title: 'Error',
        description: 'Please provide a rejection reason',
        variant: 'destructive'
      });
      return;
    }

    const { error } = await supabase
      .from('doctor_profiles')
      .update({
        verification_status: 'rejected',
        verification_reviewed_at: new Date().toISOString(),
        verification_reviewed_by: (await supabase.auth.getUser()).data.user?.id,
        rejection_reason: reason
      })
      .eq('id', doctorId);

    if (error) {
      toast({
        title: 'Error',
        description: 'Failed to reject doctor',
        variant: 'destructive'
      });
      console.error(error);
    } else {
      toast({
        title: 'Doctor Rejected',
        description: 'The doctor has been notified'
      });
      // Invalidate doctor management queries
      queryClient.invalidateQueries({ queryKey: ['doctors-management'] });
      queryClient.invalidateQueries({ queryKey: ['doctor-management-stats'] });
      fetchPendingDoctors();
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[350px] py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      {pendingDoctors.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <CheckCircle className="h-12 w-12 text-success mb-4" />
            <p className="text-heading-md text-muted-foreground">
              No pending verifications
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {pendingDoctors.map((doctor) => (
            <Card key={doctor.id} className="border-2">
              <CardHeader className="pb-4">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <CardTitle className="text-heading-lg flex items-center gap-2">
                      <User className="h-5 w-5" />
                      {doctor.full_name}
                    </CardTitle>
                    <Badge 
                      variant={doctor.verification_status === 'rejected' ? 'destructive' : 'secondary'}
                      className="w-fit"
                    >
                      {doctor.verification_status === 'rejected' ? (
                        <>
                          <XCircle className="h-3 w-3 mr-1" />
                          Rejected
                        </>
                      ) : (
                        <>
                          <Clock className="h-3 w-3 mr-1" />
                          Pending Review
                        </>
                      )}
                    </Badge>
                  </div>
                  <div className="text-body-sm text-muted-foreground">
                    Submitted: {new Date(doctor.verification_submitted_at).toLocaleDateString()}
                  </div>
                </div>
              </CardHeader>
              
              <CardContent className="space-y-6">
                {/* Doctor Info Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <span className="text-body-md">{doctor.email}</span>
                  </div>
                  {doctor.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      <span className="text-body-md">{doctor.phone}</span>
                    </div>
                  )}
                  {doctor.clinic_name && (
                    <div className="flex items-center gap-2">
                      <Building className="h-4 w-4 text-muted-foreground" />
                      <span className="text-body-md">{doctor.clinic_name}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <span className="text-body-md font-mono text-sm">
                      License: {doctor.medical_license_number}
                    </span>
                  </div>
                </div>

                {/* Verification Documents */}
                <div className="space-y-2">
                  <h4 className="text-heading-sm font-semibold">Verification Documents</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {doctor.verification_documents.map((doc, idx) => (
                      <Button
                        key={idx}
                        variant="outline"
                        size="sm"
                        className="justify-start"
                        asChild
                      >
                        <a href={doc} target="_blank" rel="noopener noreferrer">
                          <FileText className="h-4 w-4 mr-2" />
                          Document {idx + 1}
                          <ExternalLink className="h-3 w-3 ml-auto" />
                        </a>
                      </Button>
                    ))}
                  </div>
                </div>

                {/* Rejection Reason (if rejected) */}
                {doctor.verification_status === 'rejected' && doctor.rejection_reason && (
                  <div className="space-y-2 p-3 bg-destructive/10 rounded-lg border border-destructive/20">
                    <h4 className="text-heading-sm font-semibold text-destructive">Rejection Reason</h4>
                    <p className="text-body-sm text-destructive/90">{doctor.rejection_reason}</p>
                  </div>
                )}

                {/* Review Notes */}
                {doctor.verification_status === 'pending' && (
                  <div className="space-y-2">
                    <label className="text-heading-sm font-semibold">Review Notes / Rejection Reason</label>
                    <Textarea
                      placeholder="Add notes or rejection reason..."
                      value={reviewNotes[doctor.id] || ''}
                      onChange={(e) => setReviewNotes(prev => ({
                        ...prev,
                        [doctor.id]: e.target.value
                      }))}
                      rows={3}
                      className="resize-none"
                    />
                  </div>
                )}

                {/* Action Buttons */}
                {doctor.verification_status === 'pending' && (
                  <div className="flex gap-3 pt-2">
                    <Button
                      onClick={() => handleApprove(doctor.id, doctor.user_id)}
                      className="flex-1"
                      variant="default"
                    >
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Approve Doctor
                    </Button>
                    <Button
                      onClick={() => handleReject(doctor.id)}
                      className="flex-1"
                      variant="destructive"
                    >
                      <XCircle className="h-4 w-4 mr-2" />
                      Reject
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
