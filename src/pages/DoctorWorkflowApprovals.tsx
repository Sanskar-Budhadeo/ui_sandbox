import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { DoctorBackButton } from '@/doctor/components/layout/DoctorBackButton';
import { AlertTriangle, CheckCircle, X, Clock, User, Calendar, FileText, Heart, Edit, XCircle } from 'lucide-react';
import { TreatmentSuggestionModal } from '@/components/doctor/TreatmentSuggestionModal';
interface TreatmentSuggestion {
  id: string;
  session_id: string;
  patient_id: string;
  doctor_id: string;
  suggested_treatments: any;
  doctor_approved_treatments?: any;
  approval_status: string;
  created_at: string;
  patient_name?: string;
}
export default function DoctorWorkflowApprovals() {
  const {
    user
  } = useDoctorAuth();
  const navigate = useNavigate();
  const [suggestions, setSuggestions] = useState<TreatmentSuggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSuggestion, setSelectedSuggestion] = useState<TreatmentSuggestion | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [approvalNotes, setApprovalNotes] = useState('');
  const [modifiedTreatments, setModifiedTreatments] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;
  const filtered = suggestions.filter(s =>
    !search.trim() || (s.patient_name || '').toLowerCase().includes(search.trim().toLowerCase())
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const {
    toast
  } = useToast();
  useEffect(() => {
    if (user?.id) {
      loadPendingApprovals();
    }
  }, [user?.id]);
  const loadPendingApprovals = async () => {
    if (!user) return;
    try {
      // First get treatment suggestions
      const {
        data: treatmentData,
        error: treatmentError
      } = await supabase.from('treatment_suggestions').select('*').eq('doctor_id', user.id).eq('approval_status', 'pending').order('created_at', {
        ascending: false
      });
      if (treatmentError) throw treatmentError;

      // Then get patient names separately
      if (treatmentData && treatmentData.length > 0) {
        const patientIds = treatmentData.map(t => t.patient_id);
        const {
          data: profilesData,
          error: profilesError
        } = await supabase.from('profiles').select('id, full_name').in('id', patientIds);
        if (profilesError) throw profilesError;
        const suggestionsWithPatientNames = treatmentData.map(suggestion => {
          const profile = profilesData?.find(p => p.id === suggestion.patient_id);
          return {
            ...suggestion,
            patient_name: profile?.full_name || 'Unknown Patient'
          };
        });
        setSuggestions(suggestionsWithPatientNames);
      } else {
        setSuggestions([]);
      }
    } catch (error) {
      console.error('Error loading pending approvals:', error);
      setSuggestions([]);
    } finally {
      setLoading(false);
    }
  };
  const handleApprove = async (suggestion: TreatmentSuggestion, modifications?: any) => {
    try {
      const {
        error
      } = await supabase.from('treatment_suggestions').update({
        approval_status: 'approved',
        doctor_approved_treatments: modifications || suggestion.suggested_treatments,
        updated_at: new Date().toISOString()
      }).eq('id', suggestion.id);
      if (error) throw error;
      await updatePatientTimeline(suggestion, 'approved', modifications);
      loadPendingApprovals();
      setSelectedSuggestion(null);
      setApprovalNotes('');
    } catch (error) {
      console.error('Error approving treatment:', error);
      toast({
        title: 'Error Approving Treatment',
        description: 'There was an error approving the treatment. Please try again.',
        variant: 'destructive'
      });
    }
  };
  const handleReject = async (suggestion: TreatmentSuggestion) => {
    try {
      const {
        error
      } = await supabase.from('treatment_suggestions').update({
        approval_status: 'rejected',
        updated_at: new Date().toISOString()
      }).eq('id', suggestion.id);
      if (error) throw error;
      await updatePatientTimeline(suggestion, 'rejected');
      loadPendingApprovals();
      setSelectedSuggestion(null);
      setApprovalNotes('');
    } catch (error) {
      console.error('Error rejecting treatment:', error);
      toast({
        title: 'Error Rejecting Treatment',
        description: 'There was an error rejecting the treatment. Please try again.',
        variant: 'destructive'
      });
    }
  };
  const updatePatientTimeline = async (suggestion: TreatmentSuggestion, action: 'approved' | 'rejected', modifications?: any) => {
    try {
      await supabase.from('patient_progress_entries').insert({
        patient_id: suggestion.patient_id,
        doctor_id: user?.id,
        progress_type: 'treatment_approval',
        progress_date: new Date().toISOString().split('T')[0],
        progress_data: {
          action,
          suggested_treatments: suggestion.suggested_treatments,
          approved_treatments: modifications || suggestion.suggested_treatments,
          approval_notes: approvalNotes
        },
        doctor_notes: approvalNotes
      });

      // The approval is already handled in the main handleApprove function
    } catch (error) {
      console.error('Error updating timeline:', error);
    }
  };
  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          <p className="text-gray-600">Loading treatment approvals...</p>
        </div>
      </div>;
  }
  return <div className="h-full flex flex-col">
      <div className="flex-1 overflow-auto p-6">
        {/* Status Badge */}
        {suggestions.length > 0}
        
        {suggestions.length > 0 ? <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Enhanced Suggestions List */}
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-semibold text-foreground">
                  Pending Reviews ({filtered.length})
                </h2>
                <Button variant="outline" size="sm" onClick={loadPendingApprovals} className="text-sm">
                  Refresh
                </Button>
              </div>
              <Input
                placeholder="Search patient name…"
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                className="h-10"
              />
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>
                  Showing {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length}
                </span>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>Prev</Button>
                  <span>Page {safePage} / {totalPages}</span>
                  <Button variant="outline" size="sm" disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)}>Next</Button>
                </div>
              </div>
              
              <div className="space-y-4">
                {pageItems.map(suggestion => <Card key={suggestion.id} className={`cursor-pointer transition-all duration-200 ${selectedSuggestion?.id === suggestion.id ? 'border-primary bg-primary/5 shadow-md' : 'hover:border-primary/50 hover:shadow-sm'}`} onClick={() => {
              setSelectedSuggestion(suggestion);
              setShowModal(true);
            }}>
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                            <User className="w-5 h-5 text-blue-600" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-gray-900">
                              {suggestion.patient_name}
                            </h3>
                            <p className="text-sm text-gray-500">
                              Session: {suggestion.session_id.slice(0, 12)}...
                            </p>
                          </div>
                        </div>
                        <Badge variant="secondary" className="bg-orange-100 text-orange-800">
                          <Clock className="w-3 h-3 mr-1" />
                          Pending Review
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="flex items-center justify-between text-sm text-gray-600">
                        <span>Submitted {new Date(suggestion.created_at).toLocaleDateString()}</span>
                        <span className="text-primary font-medium">
                          {selectedSuggestion?.id === suggestion.id ? 'Selected' : 'Click to review'}
                        </span>
                      </div>
                    </CardContent>
                  </Card>)}
              </div>
            </div>

            {/* No selection interface needed - modal handles everything */}
            <div className="space-y-6">
              <Card className="h-96">
                <CardContent className="flex flex-col items-center justify-center h-full text-center">
                  <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                    <Clock className="w-8 h-8 text-gray-400" />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">
                    Click on Treatment to Review
                  </h3>
                  <p className="text-gray-600 max-w-sm">
                    Click on any pending treatment suggestion from the list to open the detailed review modal
                  </p>
                </CardContent>
              </Card>
            </div>
          </div> : <Card className="max-w-2xl mx-auto">
            <CardContent className="py-16 text-center">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle className="w-10 h-10 text-green-600" />
              </div>
              <h3 className="text-2xl font-semibold text-gray-900 mb-3">
                All Caught Up! 🎉
              </h3>
              <p className="text-gray-600 mb-8 max-w-md mx-auto">
                No pending treatment approvals at the moment. Great work staying on top of patient care!
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button onClick={() => navigate('/doctor/new-session')} className="bg-blue-600 hover:bg-blue-700">
                  Create New Session
                </Button>
                <Button variant="outline" onClick={() => navigate('/doctor')}>
                  Back to Dashboard
                </Button>
              </div>
            </CardContent>
          </Card>}

        {/* Treatment Suggestion Modal */}
        <TreatmentSuggestionModal open={showModal} onOpenChange={setShowModal} suggestion={selectedSuggestion} onApprove={() => {
        if (selectedSuggestion) {
          handleApprove(selectedSuggestion);
        }
      }} onReject={() => {
        if (selectedSuggestion) {
          handleReject(selectedSuggestion);
        }
      }} onModify={() => {
        if (selectedSuggestion) {
          // Handle modification if needed
          handleApprove(selectedSuggestion, modifiedTreatments);
        }
      }} />
      </div>
    </div>;
}