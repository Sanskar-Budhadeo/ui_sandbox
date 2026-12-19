import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Instagram, TrendingUp, Users, Image, CheckCircle2, History } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
    <div className="min-h-full bg-white px-4 py-5 sm:px-6 space-y-5">
      {/* 1. Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-950">Marketing</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Create clinic social posts, manage patient marketing consent, and review post history
          </p>
        </div>
        <div className="shrink-0">
          <Button
            size="sm"
            onClick={() => navigate(`${basePath}/marketing/create`)}
            className="h-9 px-4 rounded-lg gap-1.5 bg-neutral-950 text-white hover:bg-neutral-800 hover:shadow-sm transition-all duration-150 text-xs sm:text-sm font-medium"
          >
            <Instagram className="h-4 w-4" />
            Create New Post
          </Button>
        </div>
      </div>

      {/* Consent Expiry Alerts */}
      <ConsentExpiryAlert />

      {/* 2. Marketing Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
        <div className="px-4 py-3.5 flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-[#FAF8F4] border border-neutral-200 flex items-center justify-center shrink-0">
            <Image className="h-4 w-4 text-neutral-800" />
          </div>
          <div>
            <div className="text-xl font-bold text-neutral-950 leading-none tabular-nums">{stats?.totalPosts || 0}</div>
            <div className="text-xs text-neutral-500 mt-1">Total Posts Created</div>
          </div>
        </div>

        <div className="px-4 py-3.5 flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-emerald-50 border border-emerald-200/80 flex items-center justify-center shrink-0">
            <Users className="h-4 w-4 text-emerald-700" />
          </div>
          <div>
            <div className="text-xl font-bold text-neutral-950 leading-none tabular-nums">{stats?.consentsGiven || 0}</div>
            <div className="text-xs text-neutral-500 mt-1">Patients with Consent</div>
          </div>
        </div>

        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-[#FAF8F4] border border-neutral-200 flex items-center justify-center shrink-0">
              <TrendingUp className="h-4 w-4 text-neutral-600" />
            </div>
            <div>
              <div className="text-sm font-semibold text-neutral-900 leading-none">Analytics</div>
              <div className="text-xs text-neutral-500 mt-1">Post performance</div>
            </div>
          </div>
          <Badge variant="outline" className="bg-[#FAF8F4] text-neutral-600 border-neutral-200 text-[11px] font-medium shrink-0">
            Coming Soon
          </Badge>
        </div>
      </div>

      {/* 3. Recommendations & Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8">
          <ContentSuggestions />
        </div>

        <Card className="lg:col-span-4 rounded-xl border border-neutral-200 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-neutral-950">Quick Actions</h2>
            <p className="text-xs text-neutral-500 mt-0.5">Tools &amp; workflows</p>
          </div>
          <div className="space-y-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate(`${basePath}/marketing/bulk`)}
              className="w-full justify-start h-9 px-3 rounded-lg border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 transition-all duration-150 text-xs font-medium"
            >
              <Image className="h-3.5 w-3.5 mr-2 shrink-0" />
              Bulk Create
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate(`${basePath}/marketing/consents`)}
              className="w-full justify-start h-9 px-3 rounded-lg border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 transition-all duration-150 text-xs font-medium"
            >
              <Users className="h-3.5 w-3.5 mr-2 shrink-0" />
              Get Consent
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate(`${basePath}/marketing/history`)}
              className="w-full justify-start h-9 px-3 rounded-lg border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 transition-all duration-150 text-xs font-medium"
            >
              <History className="h-3.5 w-3.5 mr-2 shrink-0" />
              View History
            </Button>
          </div>
        </Card>
      </div>

      {/* 4. Getting Started Checklist */}
      <Card className="rounded-xl border border-neutral-200 bg-[#FAF8F4]/60 p-4 shadow-none space-y-3">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          <h2 className="text-sm font-semibold text-neutral-950">Getting Started</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {[
            { step: '1', title: 'Get Patient Consent', desc: 'Request consent via Get Consent or kiosk' },
            { step: '2', title: 'Capture Images', desc: 'Document before/after progress in sessions' },
            { step: '3', title: 'Generate Posts', desc: 'AI creates captions and hashtags' },
            { step: '4', title: 'Customize Design', desc: 'Add clinic branding, logo, and layout' },
            { step: '5', title: 'Download & Share', desc: 'Export Instagram-ready images' },
          ].map((item) => (
            <div key={item.step} className="rounded-lg border border-neutral-200 bg-white p-3 space-y-1">
              <div className="flex items-center gap-1.5">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-neutral-950 text-white text-[10px] font-bold shrink-0">
                  {item.step}
                </span>
                <span className="text-xs font-semibold text-neutral-950 truncate">{item.title}</span>
              </div>
              <p className="text-[11px] text-neutral-500 leading-snug">{item.desc}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
