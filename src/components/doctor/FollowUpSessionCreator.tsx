
import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { usePatientSessions } from '@/hooks/usePatientSessions';
import { useSessionValidation } from '@/hooks/useSessionValidation';
import { Calendar, UserPlus, AlertCircle, CheckCircle, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/components/ui/use-toast';

interface FollowUpSessionCreatorProps {
  patientId: string;
  doctorId: string;
  onSessionCreated: () => void;
  triggerButton?: React.ReactNode;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  initialBaselineId?: string;
}

export const FollowUpSessionCreator: React.FC<FollowUpSessionCreatorProps> = ({
  patientId,
  doctorId,
  onSessionCreated,
  triggerButton,
  isOpen: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  initialBaselineId
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = controlledOnOpenChange || setInternalOpen;
  const [notes, setNotes] = useState('');
  const [selectedBaselineId, setSelectedBaselineId] = useState(initialBaselineId || '');
  const [creating, setCreating] = useState(false);
  const [validBaselineSessions, setValidBaselineSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [validationError, setValidationError] = useState<string>('');
  
  const { createFollowUpSession } = usePatientSessions(patientId, doctorId);
  const { getCompletedBaselineSessions, validateFollowUpCreation, getFollowUpSessions } = useSessionValidation();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    const loadValidBaselines = async () => {
      setLoading(true);
      setValidationError('');
      
      try {
        const sessions = await getCompletedBaselineSessions(patientId, doctorId);
        
        // Get follow-up counts for each baseline
        const sessionsWithFollowUps = await Promise.all(
          sessions.map(async (session) => {
            const followUps = await getFollowUpSessions(session.id);
            return {
              ...session,
              followUpCount: followUps.length,
              lastFollowUpDate: followUps.length > 0 ? 
                new Date(Math.max(...followUps.map(f => new Date(f.session_date).getTime()))) : null
            };
          })
        );
        
        setValidBaselineSessions(sessionsWithFollowUps);
        
        if (sessionsWithFollowUps.length === 0) {
          setValidationError('No completed baseline sessions with scans found. Please complete a baseline session first.');
        }
      } catch (error) {
        console.error('Error loading baseline sessions:', error);
        setValidationError('Failed to load baseline sessions. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    if (open) {
      loadValidBaselines();
    }
  }, [open, patientId, doctorId, getCompletedBaselineSessions, getFollowUpSessions]);

  const handleCreate = async () => {
    if (creating || !selectedBaselineId) return;
    
    setCreating(true);
    setValidationError('');
    
    try {
      // Validate the follow-up creation
      const validation = await validateFollowUpCreation(patientId, doctorId, selectedBaselineId);
      
      if (!validation.valid) {
        setValidationError(validation.error || 'Validation failed');
        return;
      }

      const session = await createFollowUpSession({
        baseline_session_id: selectedBaselineId,
        session_notes: notes || undefined
      });
      
      setNotes('');
      setSelectedBaselineId('');
      setOpen(false);
      onSessionCreated();
      
      toast({
        title: "✅ Follow-up Session Created",
        description: "Follow-up session created successfully and linked to baseline",
      });
      
      // Navigate to scan interface for the new follow-up session
      navigate(`/doctor/scan?patientId=${patientId}&sessionId=${session.id}&sessionType=follow_up&categories=facial`);
      
    } catch (error) {
      console.error('Error creating follow-up session:', error);
      setValidationError('Failed to create follow-up session. Please try again.');
      
      toast({
        title: "❌ Error",
        description: "Failed to create follow-up session",
        variant: "destructive",
      });
    } finally {
      setCreating(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const selectedBaseline = validBaselineSessions.find(s => s.id === selectedBaselineId);

  const defaultTrigger = (
    <Button variant="outline" disabled={loading}>
      <UserPlus className="w-4 h-4 mr-2" />
      {loading ? 'Checking...' : 'Add Follow-up Session'}
    </Button>
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {triggerButton || defaultTrigger}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create Follow-up Session</DialogTitle>
          <DialogDescription>
            Create a follow-up session linked to a completed baseline session with scans.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4">
          {loading ? (
            <div className="flex items-center justify-center py-4">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
              <span className="ml-2 text-sm text-gray-600">Loading available baseline sessions...</span>
            </div>
          ) : (
            <>
              {validationError && (
                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <AlertCircle className="w-4 h-4 text-red-600" />
                  <span className="text-sm text-red-700">{validationError}</span>
                </div>
              )}

              <div>
                <Label htmlFor="baseline-session">Select Completed Baseline Session</Label>
                <Select value={selectedBaselineId} onValueChange={setSelectedBaselineId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a completed baseline session..." />
                  </SelectTrigger>
                  <SelectContent>
                    {validBaselineSessions.map((session) => (
                      <SelectItem key={session.id} value={session.id}>
                        <div className="flex flex-col">
                          <div className="flex items-center gap-2">
                            <CheckCircle className="w-3 h-3 text-green-500" />
                            <span>Baseline - {formatDate(session.session_date)}</span>
                          </div>
                          <div className="text-xs text-gray-500 mt-1">
                            Status: {session.session_status} • With Scans
                            {session.followUpCount > 0 && (
                              <span> • {session.followUpCount} follow-up{session.followUpCount !== 1 ? 's' : ''}</span>
                            )}
                          </div>
                          {session.session_notes && (
                            <div className="text-xs text-gray-400 mt-1">
                              {session.session_notes.substring(0, 40)}...
                            </div>
                          )}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                
                {validBaselineSessions.length === 0 && !loading && (
                  <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg mt-2">
                    <AlertCircle className="w-4 h-4 text-amber-600" />
                    <span className="text-sm text-amber-700">
                      No completed baseline sessions with scans available. Complete a baseline session with scans first.
                    </span>
                  </div>
                )}
              </div>

              {/* Show baseline context when selected */}
              {selectedBaseline && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <h4 className="font-medium text-blue-900 mb-2 flex items-center gap-2">
                    <ArrowRight className="w-4 h-4" />
                    Selected Baseline Context
                  </h4>
                  <div className="text-sm text-blue-700 space-y-1">
                    <p>Date: {formatDate(selectedBaseline.session_date)}</p>
                    <p>Status: {selectedBaseline.session_status}</p>
                    {selectedBaseline.followUpCount > 0 && (
                      <p>Previous follow-ups: {selectedBaseline.followUpCount}</p>
                    )}
                    {selectedBaseline.session_notes && (
                      <p className="text-blue-600">Notes: {selectedBaseline.session_notes}</p>
                    )}
                  </div>
                </div>
              )}

              <div>
                <Label htmlFor="notes">Session Notes (Optional)</Label>
                <Textarea
                  id="notes"
                  placeholder="Add any notes about this follow-up session..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={4}
                />
              </div>
              
              <div className="bg-blue-50 p-3 rounded-lg">
                <div className="flex items-center gap-2 text-blue-800">
                  <Calendar className="w-4 h-4" />
                  <span className="text-sm font-medium">Follow-up Process:</span>
                </div>
                <ul className="text-sm text-blue-700 mt-1 ml-6 space-y-1">
                  <li>• Linked to selected baseline session</li>
                  <li>• Capture new analysis data</li>
                  <li>• Compare against baseline results</li>
                  <li>• Generate progress report</li>
                  <li>• Review treatment effectiveness</li>
                </ul>
              </div>
            </>
          )}
          
          <div className="flex justify-end space-x-2">
            <Button
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={creating}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={creating || !selectedBaselineId || validBaselineSessions.length === 0 || loading || !!validationError}
            >
              {creating ? 'Creating...' : 'Create Follow-up Session'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
