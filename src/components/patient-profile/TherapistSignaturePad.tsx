import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Check, PenLine } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { SignaturePad } from '@/components/signature/SignaturePad';

interface Props {
  session: {
    id: string;
    session_number: number;
    session_date: string | null;
    therapist_signature_data?: string | null;
    therapist_name?: string | null;
    therapist_signed_at?: string | null;
  };
  bookingId: string;
}

export const TherapistSignaturePad: React.FC<Props> = ({ session, bookingId }) => {
  const queryClient = useQueryClient();
  const [signing, setSigning] = useState(false);
  const [therapistName, setTherapistName] = useState(session.therapist_name || '');

  const isSigned = !!session.therapist_signature_data;

  const handleSave = async (signatureData: string) => {
    if (!therapistName.trim()) {
      toast.error('Please enter therapist name');
      return;
    }

    const { error } = await supabase
      .from('procedure_sessions')
      .update({
        therapist_signature_data: signatureData,
        therapist_name: therapistName.trim(),
        therapist_signed_at: new Date().toISOString(),
      } as any)
      .eq('id', session.id);

    if (error) {
      toast.error('Failed to save signature');
      return;
    }

    toast.success('Therapist sign-off saved');
    setSigning(false);
    queryClient.invalidateQueries({ queryKey: ['session-signatures', bookingId] });
  };

  if (isSigned) {
    return (
      <div className="flex items-center gap-3 py-2 border-b last:border-0">
        <Badge variant="default" className="text-xs bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/20">
          <Check className="h-3 w-3 mr-1" />Session {session.session_number}
        </Badge>
        <div className="flex items-center gap-2">
          <img src={session.therapist_signature_data!} alt="Signature" className="h-8 border rounded" />
          <span className="text-xs text-muted-foreground">
            {session.therapist_name} — {session.therapist_signed_at && format(new Date(session.therapist_signed_at), 'dd MMM yyyy HH:mm')}
          </span>
        </div>
      </div>
    );
  }

  if (signing) {
    return (
      <Card className="p-3 space-y-3 border-dashed">
        <p className="text-xs font-semibold">Session {session.session_number} — Therapist Sign-off</p>
        <div className="space-y-1.5">
          <Label className="text-xs">Therapist Name</Label>
          <Input value={therapistName} onChange={(e) => setTherapistName(e.target.value)} placeholder="Dr. Name" className="text-sm h-8" />
        </div>
        <SignaturePad
          onSave={handleSave}
          onCancel={() => setSigning(false)}
          width={360}
          height={150}
          title=""
          description="Sign to confirm treatment completion"
        />
      </Card>
    );
  }

  return (
    <div className="flex items-center gap-3 py-2 border-b last:border-0">
      <Badge variant="outline" className="text-xs">Session {session.session_number}</Badge>
      <Button size="sm" variant="outline" onClick={() => setSigning(true)}>
        <PenLine className="h-3 w-3 mr-1" />Sign Off
      </Button>
    </div>
  );
};
