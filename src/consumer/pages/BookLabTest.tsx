import React, { useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LabTestBookingDialog } from '@/components/lab/LabTestBookingDialog';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';

export const BookLabTest = () => {
  const [showDialog, setShowDialog] = useState(false);

  const { data: user } = useQuery({
    queryKey: ['current-user-lab'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data: profile } = await supabase
        .from('profiles')
        .select('id, full_name')
        .eq('id', user.id)
        .single();
      return profile;
    },
  });

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="text-center space-y-3">
        <div className="w-16 h-16 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
          <FlaskConical className="w-8 h-8 text-primary" />
        </div>
        <h1 className="sr-only">Book Lab Tests</h1>
        <p className="text-muted-foreground">
          Browse available lab investigations and book your tests online.
        </p>
      </div>

      <div className="flex justify-center">
        <Button size="lg" onClick={() => setShowDialog(true)}>
          <FlaskConical className="h-5 w-5 mr-2" />
          Browse & Book Lab Tests
        </Button>
      </div>

      {user && (
        <LabTestBookingDialog
          open={showDialog}
          onOpenChange={setShowDialog}
          patientId={user.id}
          patientName={user.full_name || ''}
          onSuccess={() => setShowDialog(false)}
        />
      )}
    </div>
  );
};

export default BookLabTest;
