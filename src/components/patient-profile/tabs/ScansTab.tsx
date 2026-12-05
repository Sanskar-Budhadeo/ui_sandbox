import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { format } from 'date-fns';
import { Plus, ChevronDown, ChevronRight, GitBranch, ScanFace, FileText } from 'lucide-react';
import { useClinic } from '@/hooks/useClinic';
import { isMeaningfulScanSession } from '@/lib/scan-session';
import ScanReportDialog from './scans/ScanReportDialog';

interface Props { patientId: string; appointmentId?: string | null; }

type ScanKind = 'facial' | 'hair' | 'targeted';

const statusColors: Record<string, string> = {
  completed: 'bg-green-100 text-green-700',
  in_progress: 'bg-blue-100 text-blue-800',
  active: 'bg-blue-100 text-blue-800',
  pending: 'bg-amber-100 text-amber-800',
  failed: 'bg-red-100 text-red-700',
};

const kindBadgeClass: Record<ScanKind, string> = {
  facial: 'bg-category-cosmetic-light text-category-cosmetic',
  hair: 'bg-category-hair-light text-category-hair',
  targeted: 'bg-category-skin-light text-category-skin',
};

const KindBadges: React.FC<{ kinds: ScanKind[] }> = ({ kinds }) => (
  <div className="flex flex-wrap gap-1">
    {kinds.length === 0 && (
      <Badge variant="outline" className="text-[10px]">No analyses yet</Badge>
    )}
    {kinds.map((k) => (
      <Badge key={k} className={`text-[10px] capitalize ${kindBadgeClass[k]}`}>{k}</Badge>
    ))}
  </div>
);

const ScansTab: React.FC<Props> = ({ patientId }) => {
  const navigate = useNavigate();
  const { clinic } = useClinic();
  const [reportSessionId, setReportSessionId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [filter, setFilter] = useState<'all' | ScanKind>('all');

  const { data, isLoading } = useQuery({
    queryKey: ['patient-scan-sessions', patientId, clinic?.id],
    queryFn: async () => {
      let q = supabase
        .from('patient_scan_sessions')
        .select('id, session_type, session_category, session_status, session_date, completion_percentage, created_at, completed_at, clinic_id, parent_session_id, baseline_session_id')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false });
      if (clinic?.id) q = q.eq('clinic_id', clinic.id);
      const { data: sessions } = await q;
      const list = sessions || [];
      const ids = list.map((s: any) => s.id);
      const tally = (rows: any[] | null | undefined) => {
        const map: Record<string, number> = {};
        (rows || []).forEach((r: any) => {
          if (!r?.session_id) return;
          map[r.session_id] = (map[r.session_id] || 0) + 1;
        });
        return map;
      };
      let photos: Record<string, number> = {};
      let facial: Record<string, number> = {};
      let hair: Record<string, number> = {};
      let skin: Record<string, number> = {};
      let legacy: Record<string, number> = {};
      const thumbs: Record<string, string> = {};
      const scores: Record<string, number> = {};
      const setThumb = (sid: string | null, url: any) => {
        if (sid && !thumbs[sid] && typeof url === 'string' && url.startsWith('http')) thumbs[sid] = url;
      };
      if (ids.length) {
        const [s1, s2, s3, s4, s5] = await Promise.all([
          supabase.from('scans').select('session_id').in('session_id', ids),
          supabase.from('comprehensive_facial_analysis').select('session_id, primary_image_url, forehead_image_url').in('session_id', ids),
          supabase.from('comprehensive_hair_analysis').select('session_id, frontal_image_url, crown_image_url, overall_health_score').in('session_id', ids),
          supabase.from('targeted_skin_analysis').select('session_id, image_url').in('session_id', ids),
          supabase.from('analysis_results').select('session_id').in('session_id', ids),
        ]);
        photos = tally(s1.data);
        facial = tally(s2.data);
        hair = tally(s3.data);
        skin = tally(s4.data);
        legacy = tally(s5.data);
        (s2.data || []).forEach((r: any) => setThumb(r.session_id, r.primary_image_url || r.forehead_image_url));
        (s4.data || []).forEach((r: any) => setThumb(r.session_id, r.image_url));
        (s3.data || []).forEach((r: any) => {
          setThumb(r.session_id, r.frontal_image_url || r.crown_image_url);
          if (r.session_id && typeof r.overall_health_score === 'number') scores[r.session_id] = Math.round(r.overall_health_score);
        });
      }
      return list
        .map((s: any) => {
          const p = photos[s.id] || 0;
          const f = facial[s.id] || 0;
          const h = hair[s.id] || 0;
          const sk = skin[s.id] || 0;
          const lg = legacy[s.id] || 0;
          const kinds: ScanKind[] = [];
          if (f) kinds.push('facial');
          if (h) kinds.push('hair');
          if (sk) kinds.push('targeted');
          return {
            ...s,
            photos_count: p,
            facial_count: f,
            hair_count: h,
            skin_count: sk,
            legacy_count: lg,
            artifacts_count: p + f + h + sk + lg,
            kinds,
            thumb_url: thumbs[s.id] || null,
            score: scores[s.id] ?? null,
          };
        })
        .filter(isMeaningfulScanSession);
    },
    enabled: !!patientId,
  });

  const tree = useMemo(() => {
    const sessions = data || [];
    const byId: Record<string, any> = {};
    sessions.forEach((s: any) => { byId[s.id] = { ...s, followUps: [] as any[] }; });
    const roots: any[] = [];
    sessions.forEach((s: any) => {
      const parent = s.parent_session_id || s.baseline_session_id;
      if (parent && byId[parent]) {
        byId[parent].followUps.push(byId[s.id]);
      } else {
        roots.push(byId[s.id]);
      }
    });
    Object.values(byId).forEach((n: any) => {
      n.followUps.sort((a: any, b: any) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
    });
    roots.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    return roots;
  }, [data]);

  const matchesFilter = (n: any) =>
    filter === 'all' ? true : (n.kinds as ScanKind[]).includes(filter);

  const filteredTree = useMemo(() => {
    if (filter === 'all') return tree;
    return tree
      .map((root: any) => {
        const fu = root.followUps.filter(matchesFilter);
        if (matchesFilter(root) || fu.length) {
          return { ...root, followUps: fu };
        }
        return null;
      })
      .filter(Boolean);
  }, [tree, filter]);

  const toggle = (id: string) => setExpanded((m) => ({ ...m, [id]: !m[id] }));

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading scans...</div>;

  const renderRow = (s: any, isFollowUp = false) => {
    const parts: string[] = [];
    if (s.photos_count) parts.push(`${s.photos_count} photo${s.photos_count === 1 ? '' : 's'}`);
    if (s.facial_count) parts.push(`${s.facial_count} facial`);
    if (s.skin_count) parts.push(`${s.skin_count} skin`);
    if (s.hair_count) parts.push(`${s.hair_count} hair`);
    if (s.legacy_count) parts.push(`${s.legacy_count} analysis`);
    const summary = parts.length ? parts.join(' · ') : 'No captures yet';
    const fuCount = !isFollowUp ? (s.followUps?.length || 0) : 0;
    const isOpen = expanded[s.id];

    return (
      <Card
        key={s.id}
        className="flex overflow-hidden cursor-pointer hover:bg-muted/40 transition-colors"
        onClick={() => setReportSessionId(s.id)}
      >
        <div className="relative w-24 sm:w-28 shrink-0 bg-muted">
          {s.thumb_url ? (
            <img src={s.thumb_url} alt="Scan photo" className="h-full w-full object-cover" loading="lazy" />
          ) : (
            <div className="h-full min-h-24 w-full flex items-center justify-center text-muted-foreground">
              <ScanFace className="h-8 w-8" />
            </div>
          )}
          {s.score != null && (
            <span className="absolute top-1.5 left-1.5 rounded-full bg-background/90 px-2 py-0.5 text-[10px] font-semibold text-primary shadow">
              {s.score}/100
            </span>
          )}
        </div>
        <div className="flex-1 min-w-0">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {!isFollowUp && fuCount > 0 && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6"
                  onClick={(e) => { e.stopPropagation(); toggle(s.id); }}
                >
                  {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                </Button>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant={isFollowUp ? 'secondary' : 'outline'} className="text-xs">
                    {isFollowUp ? 'Follow-up' : 'Baseline'}
                  </Badge>
                  <KindBadges kinds={s.kinds} />
                  {!isFollowUp && fuCount > 0 && (
                    <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                      <GitBranch className="h-3 w-3" /> {fuCount} follow-up{fuCount === 1 ? '' : 's'}
                    </span>
                  )}
                </div>
                {s.session_category && (
                  <p className="text-xs text-muted-foreground mt-1 capitalize">
                    {String(s.session_category).replace(/_/g, ' ')}
                  </p>
                )}
              </div>
            </div>
            {(() => {
              const hasResults = (s.artifacts_count || 0) > 0;
              const isDone = hasResults || s.session_status === 'completed' || !!s.completed_at;
              const effectiveStatus = isDone ? 'completed' : (s.session_status || 'in_progress');
              return (
                <Badge variant="outline" className={`text-xs capitalize ${statusColors[effectiveStatus] || ''}`}>
                  {effectiveStatus.replace(/_/g, ' ')}
                </Badge>
              );
            })()}
          </div>
        </CardHeader>
        <CardContent className="text-sm space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              {format(new Date(s.session_date || s.created_at), 'dd MMM yyyy')}
            </span>
            <p className="text-xs text-muted-foreground text-right">{summary}</p>
          </div>
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={(e) => { e.stopPropagation(); setReportSessionId(s.id); }}>
            <FileText className="h-3.5 w-3.5 mr-1" /> Open AI Report
          </Button>
        </CardContent>
        </div>
      </Card>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="text-lg font-semibold text-foreground">Scan Sessions ({data?.length || 0})</h3>
        <Button size="sm" onClick={() => navigate(`/doctor/analysis/${patientId}`)}>
          <Plus className="h-4 w-4 mr-1" />
          New Scan
        </Button>
      </div>

      <Tabs value={filter} onValueChange={(v) => setFilter(v as any)}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="facial">Facial</TabsTrigger>
          <TabsTrigger value="hair">Hair</TabsTrigger>
          <TabsTrigger value="targeted">Targeted</TabsTrigger>
        </TabsList>
      </Tabs>

      {filteredTree.length === 0 && (
        <p className="text-muted-foreground text-sm">
          {filter === 'all' ? 'No AI scans yet' : `No ${filter} scans yet for this patient.`}
        </p>
      )}

      <div className="space-y-3">
        {filteredTree.map((root: any) => (
          <div key={root.id} className="space-y-2">
            {renderRow(root, false)}
            {expanded[root.id] && root.followUps.length > 0 && (
              <div className="pl-6 border-l-2 border-border ml-4 space-y-2">
                {root.followUps.map((fu: any) => renderRow(fu, true))}
              </div>
            )}
          </div>
        ))}
      </div>

      <ScanReportDialog
        sessionId={reportSessionId}
        patientId={patientId}
        onClose={() => setReportSessionId(null)}
      />
    </div>
  );
};

export default ScansTab;
