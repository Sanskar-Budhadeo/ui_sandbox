
import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { usePatientSessions } from '@/hooks/usePatientSessions';
import { useSessionValidation } from '@/hooks/useSessionValidation';
import { useAuth } from '@/consumer/hooks/useAuth';
import { Plus, AlertCircle, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface BaselineSessionCreatorProps {
  patientId: string;
  doctorId: string;
  onSessionCreated: () => void;
}

export const BaselineSessionCreator: React.FC<BaselineSessionCreatorProps> = ({
  patientId,
  doctorId,
  onSessionCreated
}) => {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const [creating, setCreating] = useState(false);
  const [canCreateBaseline, setCanCreateBaseline] = useState(false);
  const [checkingExisting, setCheckingExisting] = useState(true);
  
  const { createBaselineSession } = usePatientSessions(patientId, doctorId);
  const { hasActiveBaselineSession } = useSessionValidation();
  const { session, validateSession } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const checkExistingBaseline = async () => {
      setCheckingExisting(true);
      const hasBaseline = await hasActiveBaselineSession(patientId, doctorId);
      setCanCreateBaseline(!hasBaseline);
      setCheckingExisting(false);
    };

    checkExistingBaseline();
  }, [patientId, doctorId, hasActiveBaselineSession]);

  const handleCreate = async () => {
    if (creating || !canCreateBaseline) return;
    
    setCreating(true);
    try {
      if (validateSession) {
        const isValid = await validateSession();
        if (!isValid) {
          throw new Error('Authentication session is invalid. Please log in again.');
        }
      }

      const sessionData = await createBaselineSession({
        session_notes: notes || undefined
      });
      
      setNotes('');
      setOpen(false);
      onSessionCreated();
      
      // Navigate to session-aware scan selection
      const searchParams = new URLSearchParams({
        patientId: patientId,
        sessionId: sessionData.id
      });
      
      navigate(`/doctor/scan?patientId=${patientId}&sessionId=${sessionData.id}&sessionType=baseline&categories=facial`);
      
    } catch (error) {
      console.error('Error creating baseline session:', error);
    } finally {
      setCreating(false);
    }
  };

  if (checkingExisting) {
    return (
      <Button disabled className="bg-gray-400">
        <Plus className="w-4 h-4 mr-2" />
        Checking...
      </Button>
    );
  }

  if (!canCreateBaseline) {
    return (
      <Button disabled variant="outline" className="opacity-50">
        <Plus className="w-4 h-4 mr-2" />
        Baseline Session Exists
      </Button>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-green-600 hover:bg-green-700">
          <Plus className="w-4 h-4 mr-2" />
          Create Baseline Session
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create Baseline Session</DialogTitle>
          <DialogDescription>
            Create the initial baseline session for this patient. You'll be taken to the analysis selection interface next.
          </DialogDescription>
        </DialogHeader>
        
        {!session && (
          <div className="flex items-center gap-2 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <AlertCircle className="w-4 h-4 text-yellow-600" />
            <span className="text-sm text-yellow-700">
              Authentication session not detected. Please refresh the page if you encounter issues.
            </span>
          </div>
        )}
        
        <div className="space-y-4">
          <div>
            <Label htmlFor="notes">Session Notes (Optional)</Label>
            <Textarea
              id="notes"
              placeholder="Add any notes about the baseline session..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
            />
          </div>
          
          <div className="bg-blue-50 p-3 rounded-lg">
            <div className="flex items-center gap-2 text-blue-800">
              <ArrowRight className="w-4 h-4" />
              <span className="text-sm font-medium">Next Steps:</span>
            </div>
            <ul className="text-sm text-blue-700 mt-1 ml-6 space-y-1">
              <li>• Select analysis type</li>
              <li>• Capture analysis data</li>
              <li>• Generate comprehensive report</li>
              <li>• Session will be marked as completed</li>
            </ul>
          </div>
          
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
              disabled={creating}
              className="bg-green-600 hover:bg-green-700"
            >
              {creating ? 'Creating...' : 'Create & Start Analysis'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
