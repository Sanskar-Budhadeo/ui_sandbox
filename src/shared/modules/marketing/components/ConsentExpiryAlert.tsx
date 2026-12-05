import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertCircle, Calendar, Mail } from 'lucide-react';
import { format, addDays } from 'date-fns';
import { useNavigate, useLocation } from 'react-router-dom';
import { useClinicDoctorIds } from '@/hooks/useClinicDoctorIds';

export const ConsentExpiryAlert: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const basePath = location.pathname.startsWith('/clinic-admin') ? '/clinic-admin' : '/doctor';
  const { doctorIds } = useClinicDoctorIds();

  const { data: expiringConsents } = useQuery({
    queryKey: ['expiring-consents', doctorIds],
    queryFn: async () => {
      const now = new Date();
      const thirtyDaysFromNow = addDays(now, 30);

      const { data, error } = await supabase
        .from('patient_marketing_consent')
        .select(`
          *,
          patient:profiles!patient_id (
            id,
            full_name,
            email
          )
        `)
        .in('doctor_id', doctorIds)
        .eq('consent_given', true)
        .not('consent_expiry_date', 'is', null)
        .gte('consent_expiry_date', now.toISOString())
        .lte('consent_expiry_date', thirtyDaysFromNow.toISOString())
        .order('consent_expiry_date', { ascending: true });

      if (error) throw error;
      return data;
    },
    enabled: doctorIds.length > 0
  });

  if (!expiringConsents || expiringConsents.length === 0) {
    return null;
  }

  return (
    <Card className="p-6 bg-orange-500/5 border-orange-500/20">
      <div className="flex items-start gap-4">
        <div className="p-2 rounded-full bg-orange-500/10">
          <AlertCircle className="h-5 w-5 text-orange-600" />
        </div>
        <div className="flex-1">
          <h3 className="font-semibold mb-2 text-orange-900 dark:text-orange-100">
            {expiringConsents.length} Consent{expiringConsents.length > 1 ? 's' : ''} Expiring Soon
          </h3>
          <p className="text-sm text-orange-700 dark:text-orange-300 mb-4">
            The following patients have marketing consents expiring within 30 days. Consider requesting renewal.
          </p>
          <div className="space-y-2 mb-4">
            {expiringConsents.slice(0, 3).map((consent) => (
              <div
                key={consent.id}
                className="flex items-center justify-between text-sm p-2 rounded bg-background/50"
              >
                <div className="flex items-center gap-2">
                  <span className="font-medium">
                    {consent.patient.full_name || 'Unnamed Patient'}
                  </span>
                  <span className="text-muted-foreground">•</span>
                  <div className="flex items-center gap-1 text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    Expires {format(new Date(consent.consent_expiry_date), 'MMM d, yyyy')}
                  </div>
                </div>
              </div>
            ))}
            {expiringConsents.length > 3 && (
              <p className="text-sm text-muted-foreground">
                +{expiringConsents.length - 3} more
              </p>
            )}
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate(`${basePath}/marketing/consents`)}
            className="border-orange-500/20 hover:bg-orange-500/10"
          >
            <Mail className="h-4 w-4 mr-2" />
            Manage Consents
          </Button>
        </div>
      </div>
    </Card>
  );
};
