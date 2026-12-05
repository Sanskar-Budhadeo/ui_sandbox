import { useFamily } from '@/consumer/context/FamilyContext';
import React, { useState, useEffect } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { 
  Activity, Calendar, TrendingUp, FileText, Pill, Stethoscope,
  Clock, Heart, Loader2, ArrowUp, ArrowDown, Minus, Star
} from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { MobilePageTemplate } from '@/components/mobile/MobilePageTemplate';
import { MobileCard, MobileStatsCard, MobileSectionHeader } from '@/components/ui/mobile-card';
import { loadPatientProcedureSessions } from '@/lib/auditedQueries';

// interfaces
interface JourneyEvent {
  id: string;
  type: 'visit' | 'prescription' | 'procedure' | 'analysis' | 'lab';
  date: string;
  title: string;
  description: string;
  status?: string;
  doctor?: string;
  clinic?: string;
  score?: number;
  improvement?: number;
}

interface HealthScore {
  category: string;
  score: number;
  trend: 'up' | 'down' | 'stable';
  lastUpdated: string;
}

export const PatientJourney: React.FC = () => {
  const { user: authUser } = useAuth();
  const { activePatientId } = useFamily();
  const user = authUser ? { ...authUser, id: activePatientId || authUser.id } : authUser;
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [journeyEvents, setJourneyEvents] = useState<JourneyEvent[]>([]);
  const [healthScores, setHealthScores] = useState<HealthScore[]>([]);
  const [stats, setStats] = useState({
    totalVisits: 0,
    activePrescriptions: 0,
    upcomingAppointments: 0,
    procedureSessions: 0
  });

  useEffect(() => {
    if (user?.id) {
      fetchJourneyData();
    }
  }, [user?.id]);

  const fetchJourneyData = async () => {
    if (!user?.id) return;
    setLoading(true);

    try {
      const events: JourneyEvent[] = [];

      const { data: visits } = await supabase
        .from('patient_scan_sessions')
        .select('id, created_at, session_type, session_status, session_category, doctor_id')
        .eq('patient_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20);

      visits?.forEach((v: any) => {
        events.push({
          id: v.id,
          type: 'visit',
          date: v.created_at,
          title: `${v.session_type?.replace('_', ' ')} Session`,
          description: `${v.session_category || 'Clinical'} visit`,
          status: v.session_status
        });
      });

      const { data: prescriptions } = await supabase
        .from('prescriptions')
        .select('id, created_at, prescription_number, is_active, doctor_id')
        .eq('patient_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10);

      prescriptions?.forEach((p: any) => {
        events.push({
          id: p.id,
          type: 'prescription',
          date: p.created_at,
          title: `Prescription ${p.prescription_number || ''}`,
          description: p.is_active ? 'Active prescription' : 'Completed',
          status: p.is_active ? 'active' : 'completed',
          doctor: p.doctor?.full_name
        });
      });

      try {
        const procedures = await loadPatientProcedureSessions(user.id);

        (procedures || []).forEach((p: any) => {
          events.push({
            id: p.id,
            type: 'procedure',
            date: p.scheduled_date,
            title: `Procedure - Session ${p.session_number}`,
            description: `Status: ${p.status}`,
            status: p.status
          });
        });
      } catch (e) {
        console.error('Error fetching procedures:', e);
      }

      try {
        const { data: labs } = await (supabase as any)
          .from('lab_test_orders')
          .select('id, created_at, status')
          .eq('patient_id', user.id)
          .order('created_at', { ascending: false })
          .limit(10);

        (labs || []).forEach((l: any) => {
          events.push({
            id: l.id,
            type: 'lab',
            date: l.created_at,
            title: 'Lab Tests',
            description: `Status: ${l.status}`,
            status: l.status
          });
        });
      } catch (e) {
        console.error('Error fetching labs:', e);
      }

      events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      setJourneyEvents(events);

      const scores: HealthScore[] = [];

      const { data: skinAnalysis } = await supabase
        .from('comprehensive_facial_analysis')
        .select('id, created_at, skin_metrics')
        .eq('patient_id', user.id)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(2);

      if (skinAnalysis && skinAnalysis.length > 0) {
        const metrics = skinAnalysis[0].skin_metrics as any;
        const prevMetrics = skinAnalysis[1]?.skin_metrics as any;
        const currentScore = metrics?.overall_score || metrics?.overallScore || 75;
        const prevScore = prevMetrics?.overall_score || prevMetrics?.overallScore || currentScore;
        
        scores.push({
          category: 'Skin Health',
          score: currentScore,
          trend: currentScore > prevScore ? 'up' : currentScore < prevScore ? 'down' : 'stable',
          lastUpdated: skinAnalysis[0].created_at
        });
      }

      const { data: hairAnalysis } = await supabase
        .from('comprehensive_hair_analysis')
        .select('id, created_at, overall_health_score')
        .eq('patient_id', user.id)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(2);

      if (hairAnalysis && hairAnalysis.length > 0) {
        const currentScore = hairAnalysis[0].overall_health_score || 75;
        const prevScore = hairAnalysis[1]?.overall_health_score || currentScore;
        
        scores.push({
          category: 'Hair Health',
          score: currentScore,
          trend: currentScore > prevScore ? 'up' : currentScore < prevScore ? 'down' : 'stable',
          lastUpdated: hairAnalysis[0].created_at
        });
      }

      setHealthScores(scores);

      const procedureCount = events.filter(e => e.type === 'procedure').length;
      setStats({
        totalVisits: visits?.length || 0,
        activePrescriptions: prescriptions?.filter((p: any) => p.is_active).length || 0,
        upcomingAppointments: 0,
        procedureSessions: procedureCount
      });

    } catch (error) {
      console.error('Error fetching journey data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getEventIcon = (type: string) => {
    switch (type) {
      case 'visit': return <Stethoscope className="h-4 w-4" />;
      case 'prescription': return <Pill className="h-4 w-4" />;
      case 'procedure': return <Activity className="h-4 w-4" />;
      case 'analysis': return <TrendingUp className="h-4 w-4" />;
      case 'lab': return <FileText className="h-4 w-4" />;
      default: return <Clock className="h-4 w-4" />;
    }
  };

  const getEventColor = (type: string) => {
    switch (type) {
      case 'visit': return 'bg-category-cosmetic-light text-category-cosmetic border-category-cosmetic/20';
      case 'prescription': return 'bg-category-medicine-light text-category-medicine border-category-medicine/20';
      case 'procedure': return 'bg-category-skin-light text-category-skin border-category-skin/20';
      case 'analysis': return 'bg-category-hair-light text-category-hair border-category-hair/20';
      case 'lab': return 'bg-pink-100 text-pink-600 border-pink-200';
      default: return 'bg-muted text-muted-foreground border-border';
    }
  };

  const getStatusColor = (status?: string) => {
    if (!status) return 'secondary';
    if (['completed', 'active', 'done'].includes(status.toLowerCase())) return 'default';
    if (['pending', 'scheduled'].includes(status.toLowerCase())) return 'secondary';
    if (['cancelled', 'expired'].includes(status.toLowerCase())) return 'destructive';
    return 'outline';
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'up': return <ArrowUp className="h-4 w-4 text-scoring-excellent" />;
      case 'down': return <ArrowDown className="h-4 w-4 text-scoring-poor" />;
      default: return <Minus className="h-4 w-4 text-muted-foreground" />;
    }
  };

  return (
    <MobilePageTemplate loading={loading} animateContent={false}>
      {/* Header */}
      <h1 className="sr-only">My Health Journey</h1>

      {/* Quick Stats - Compact 2x2 grid */}
      <div className="grid grid-cols-2 gap-3">
        <MobileStatsCard
          label="Total Visits"
          value={stats.totalVisits}
          icon={<Stethoscope className="h-4 w-4 text-primary" />}
        />
        <MobileStatsCard
          label="Active Rx"
          value={stats.activePrescriptions}
          icon={<Pill className="h-4 w-4 text-primary" />}
        />
        <MobileStatsCard
          label="Procedures"
          value={stats.procedureSessions}
          icon={<Activity className="h-4 w-4 text-primary" />}
        />
        <MobileStatsCard
          label="Health Scores"
          value={healthScores.length}
          icon={<Star className="h-4 w-4 text-primary" />}
        />
      </div>

      {/* Health Scores */}
      {healthScores.length > 0 && (
        <div>
          <MobileSectionHeader title="Health Scores" />
          <div className="space-y-3">
            {healthScores.map((score, index) => (
              <MobileCard key={index}>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-sm text-foreground">{score.category}</span>
                  <div className="flex items-center gap-2">
                    {getTrendIcon(score.trend)}
                    <span className="text-xl font-bold text-foreground">{score.score}</span>
                  </div>
                </div>
                <Progress value={score.score} className="h-1.5 mb-2" />
                <p className="text-xs text-muted-foreground">
                  Updated {formatDistanceToNow(new Date(score.lastUpdated), { addSuffix: true })}
                </p>
              </MobileCard>
            ))}
          </div>
        </div>
      )}

      {/* Timeline */}
      <div>
        <MobileSectionHeader title="Activity Timeline" />
        <MobileCard noPadding>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <div className="px-4 pt-3">
              <TabsList className="w-full bg-muted/50 rounded-xl p-1">
                <TabsTrigger value="overview" className="flex-1 rounded-lg text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm">All</TabsTrigger>
                <TabsTrigger value="visits" className="flex-1 rounded-lg text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm">Visits</TabsTrigger>
                <TabsTrigger value="prescriptions" className="flex-1 rounded-lg text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm">Rx</TabsTrigger>
                <TabsTrigger value="procedures" className="flex-1 rounded-lg text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm">Procedures</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value={activeTab} className="px-4 pb-4">
              {journeyEvents.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground">
                  <Activity className="h-10 w-10 mx-auto mb-3 opacity-40" />
                  <p className="text-sm">No activity yet</p>
                </div>
              ) : (
                <div className="relative mt-3">
                  <div className="absolute left-[17px] top-0 bottom-0 w-px bg-border" />
                  
                  <div className="space-y-3">
                    {journeyEvents
                      .filter(e => activeTab === 'overview' || 
                        (activeTab === 'visits' && e.type === 'visit') ||
                        (activeTab === 'prescriptions' && e.type === 'prescription') ||
                        (activeTab === 'procedures' && e.type === 'procedure'))
                      .slice(0, 15)
                      .map((event) => (
                      <div key={event.id} className="relative flex gap-3">
                        <div className={`flex items-center justify-center w-9 h-9 rounded-full border z-10 bg-background shrink-0 ${getEventColor(event.type)}`}>
                          {getEventIcon(event.type)}
                        </div>
                        <div className="flex-1 min-w-0 pb-2">
                          <div className="bg-muted/30 rounded-xl p-3">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h4 className="font-medium text-sm text-foreground truncate">{event.title}</h4>
                                <p className="text-xs text-muted-foreground">{event.description}</p>
                                {event.doctor && (
                                  <p className="text-xs text-muted-foreground mt-0.5">Dr. {event.doctor}</p>
                                )}
                              </div>
                              <div className="text-right shrink-0">
                                <p className="text-xs text-muted-foreground">
                                  {format(new Date(event.date), 'MMM d')}
                                </p>
                                {event.status && (
                                  <Badge variant={getStatusColor(event.status)} className="mt-1 text-[10px] px-1.5 py-0">
                                    {event.status}
                                  </Badge>
                                )
                                }
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </MobileCard>
      </div>

      {/* Quick Actions - Full width on mobile */}
      <div>
        <MobileSectionHeader title="Quick Actions" />
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" className="h-auto py-3 flex flex-col gap-1.5 rounded-xl text-xs" onClick={() => navigate('/doctor-visits')}>
            <Stethoscope className="h-5 w-5" />
            <span>View Visits</span>
          </Button>
          <Button variant="outline" className="h-auto py-3 flex flex-col gap-1.5 rounded-xl text-xs" onClick={() => navigate('/treatment-plans')}>
            <Activity className="h-5 w-5" />
            <span>Procedures</span>
          </Button>
          <Button variant="outline" className="h-auto py-3 flex flex-col gap-1.5 rounded-xl text-xs" onClick={() => navigate('/reports')}>
            <FileText className="h-5 w-5" />
            <span>Reports</span>
          </Button>
          <Button variant="outline" className="h-auto py-3 flex flex-col gap-1.5 rounded-xl text-xs" onClick={() => navigate('/reports')}>
            <Clock className="h-5 w-5" />
            <span>Scan History</span>
          </Button>
        </div>
      </div>
    </MobilePageTemplate>
  );
};

export default PatientJourney;
