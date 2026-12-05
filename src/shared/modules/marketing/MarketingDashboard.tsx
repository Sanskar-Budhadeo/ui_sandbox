import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Instagram, TrendingUp, Users, Image } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { ConsentExpiryAlert } from './components/ConsentExpiryAlert';
import { ContentSuggestions } from './components/ContentSuggestions';
import { useClinicDoctorIds } from '@/hooks/useClinicDoctorIds';

export default function MarketingDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const basePath = location.pathname.startsWith('/clinic-admin') ? '/clinic-admin' : '/doctor';
  const { doctorIds, isLoading: doctorIdsLoading } = useClinicDoctorIds();

  const { data: stats } = useQuery({
    queryKey: ['marketing-stats', doctorIds],
    queryFn: async () => {
      const [postsResult, consentsResult] = await Promise.all([
        supabase
          .from('marketing_posts')
          .select('id', { count: 'exact', head: true })
          .in('doctor_id', doctorIds),
        supabase
          .from('patient_marketing_consent')
          .select('id', { count: 'exact', head: true })
          .in('doctor_id', doctorIds)
          .eq('consent_given', true)
      ]);

      return {
        totalPosts: postsResult.count || 0,
        consentsGiven: consentsResult.count || 0
      };
    },
    enabled: doctorIds.length > 0
  });

  return (
    <div className="space-y-6">
      {/* Consent Expiry Alerts */}
      <ConsentExpiryAlert />

      {/* Content Suggestions */}
      <ContentSuggestions />

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-6">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-lg bg-primary/10">
              <Image className="h-6 w-6 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats?.totalPosts || 0}</p>
              <p className="text-sm text-muted-foreground">Total Posts Created</p>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-lg bg-green-500/10">
              <Users className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats?.consentsGiven || 0}</p>
              <p className="text-sm text-muted-foreground">Patients with Consent</p>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-lg bg-blue-500/10">
              <TrendingUp className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">Coming Soon</p>
              <p className="text-sm text-muted-foreground">Analytics</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card className="p-6">
        <h3 className="text-lg font-semibold mb-4">Quick Actions</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Button 
            size="lg"
            onClick={() => navigate(`${basePath}/marketing/create`)}
          >
            <Instagram className="h-4 w-4 mr-2" />
            Create New Post
          </Button>
          <Button 
            size="lg"
            variant="outline"
            onClick={() => navigate(`${basePath}/marketing/bulk`)}
          >
            <Image className="h-4 w-4 mr-2" />
            Bulk Create
          </Button>
          <Button 
            size="lg"
            variant="outline"
            onClick={() => navigate(`${basePath}/marketing/consents`)}
          >
            <Users className="h-4 w-4 mr-2" />
            Get Consent
          </Button>
          <Button 
            size="lg"
            variant="outline"
            onClick={() => navigate(`${basePath}/marketing/history`)}
          >
            <Image className="h-4 w-4 mr-2" />
            View History
          </Button>
        </div>
      </Card>

      {/* Guide */}
      <Card className="p-6 bg-gradient-to-br from-primary/5 to-accent/5 border-primary/10">
        <h3 className="text-lg font-semibold mb-2">Getting Started</h3>
        <ol className="space-y-2 text-sm text-muted-foreground mb-4">
          <li><strong>1. Get Patient Consent:</strong> Request marketing consent from patients via the "Get Consent" button or through your kiosk</li>
          <li><strong>2. Capture Images:</strong> Use photo profiles to document before/after progress during sessions</li>
          <li><strong>3. Generate Posts:</strong> AI creates professional captions and hashtags automatically</li>
          <li><strong>4. Customize Design:</strong> Add your clinic branding, logo, and choose layout templates</li>
          <li><strong>5. Download & Share:</strong> Get Instagram-ready images to boost your social presence!</li>
        </ol>
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate(`${basePath}/marketing/consents`)}
        >
          Request Consent
        </Button>
      </Card>
    </div>
  );
}
