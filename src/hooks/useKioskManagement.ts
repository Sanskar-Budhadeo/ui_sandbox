import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

interface KioskData {
  id: string;
  identifier: string;
  name: string;
  location?: string;
  settings?: any;
}

export const useKioskManagement = () => {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const assignKioskToDoctor = useCallback(async () => {
    setLoading(true);
    try {
      // Get the current user
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        toast.error('Authentication required');
        return null;
      }

      // Check if doctor already has an active kiosk
      const { data: existingKiosks, error: fetchError } = await supabase
        .from('doctor_kiosks')
        .select('*')
        .eq('doctor_id', user.id)
        .eq('status', 'active')
        .limit(1);

      if (fetchError) {
        console.error('Error fetching existing kiosks:', fetchError);
        toast.error('Failed to check existing kiosks');
        return null;
      }

      // If doctor already has a kiosk, use it
      if (existingKiosks && existingKiosks.length > 0) {
        const kiosk = existingKiosks[0];
        toast.success('Using existing kiosk');
        return {
          id: kiosk.id,
          identifier: kiosk.kiosk_identifier,
          name: kiosk.kiosk_name,
          location: kiosk.location,
          settings: kiosk.settings
        };
      }

      // Fetch doctor profile to build a deterministic identifier if needed
      const { data: doctorProfile } = await supabase
        .from('doctor_profiles')
        .select('medical_license_number')
        .eq('user_id', user.id)
        .single();

      // Try assigning via Edge Function first
      const { data, error } = await supabase.functions.invoke('assign-kiosk-to-doctor', {
        body: {
          kiosk_name: 'Primary Kiosk',
          location: 'Main Clinic',
          settings: {
            language: 'en',
            timeout: 300000,
            theme: 'medical'
          }
        }
      });

      if (!error && data?.success && data?.kiosk) {
        toast.success('Kiosk assigned successfully');
        return data.kiosk as KioskData;
      }

      // Fallback: create kiosk directly if function failed/unavailable
      if (error) {
        console.error('Edge function failed, falling back to direct insert:', error);
      }

      const license = doctorProfile?.medical_license_number || 'GEN';
      const kioskIdentifier = `KIOSK_${license}_${Date.now()}`;

      const { data: inserted, error: insertError } = await supabase
        .from('doctor_kiosks')
        .insert({
          doctor_id: user.id,
          kiosk_identifier: kioskIdentifier,
          kiosk_name: 'Primary Kiosk',
          location: 'Main Clinic',
          settings: {
            language: 'en',
            timeout: 300000,
            theme: 'medical'
          },
          last_activity: new Date().toISOString()
        })
        .select()
        .single();

      if (insertError) {
        console.error('Direct kiosk insert failed:', insertError);
        toast.error('Failed to assign kiosk');
        return null;
      }

      toast.success('Kiosk assigned');
      return {
        id: inserted.id,
        identifier: inserted.kiosk_identifier,
        name: inserted.kiosk_name,
        location: inserted.location,
        settings: inserted.settings
      } as KioskData;
    } catch (error) {
      console.error('Error in kiosk assignment:', error);
      toast.error('Failed to assign kiosk');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const enterKioskMode = useCallback(async () => {
    // Navigate to kiosk within doctor interface
    navigate('/doctor/kiosk');
  }, [navigate]);

  return {
    loading,
    assignKioskToDoctor,
    enterKioskMode
  };
};