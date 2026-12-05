import { useLazyList } from '@/hooks/useLazyList';
import { LazyListFooter } from '@/components/ui/lazy-list-footer';
import { useQuery } from '@tanstack/react-query';
import { format, isAfter } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CalendarClock, Package, Sparkles } from 'lucide-react';
import { useFamily } from '@/consumer/context/FamilyContext';

interface PackageRow {
  id: string;
  status: string;
  total_sessions: number;
  sessions_used: number | null;
  sessions_remaining: number | null;
  valid_until: string;
  purchase_date: string;
  treatment_packages?: { package_name: string | null } | null;
  clinics?: { clinic_name: string | null } | null;
  package_session_usage?: Array<{
    id: string;
    session_number: number;
    session_date: string;
    status: string;
    procedure_name: string | null;
  }>;
}

export const MyTreatmentPlans = () => {
  const { activePatientId, activeMember } = useFamily();

  const { data: packages, isLoading } = useQuery({
    queryKey: ['patient-packages', activePatientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('patient_packages')
        .select(`
          id, status, total_sessions, sessions_used, sessions_remaining,
          valid_until, purchase_date,
          treatment_packages(package_name),
          clinics(clinic_name),
          package_session_usage(id, session_number, session_date, status, procedure_name)
        `)
        .eq('patient_id', activePatientId!)
        .order('purchase_date', { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as PackageRow[];
    },
    enabled: !!activePatientId,
  });

  const active = (packages ?? []).filter(
    p => p.status === 'active' && (p.sessions_remaining ?? 0) > 0,
  );
  const finished = (packages ?? []).filter(
    p => p.status !== 'active' || (p.sessions_remaining ?? 0) <= 0,
  );

  const activeLazy = useLazyList(active, 6);
  const pastLazy = useLazyList(finished, 6);

  const renderCard = (p: PackageRow) => {
    const used = p.sessions_used ?? 0;
    const total = p.total_sessions || 0;
    const remaining = p.sessions_remaining ?? Math.max(total - used, 0);
    const pct = total > 0 ? Math.round((used / total) * 100) : 0;
    const expired = !isAfter(new Date(p.valid_until), new Date());
    const history = [...(p.package_session_usage ?? [])].sort(
      (a, b) => new Date(b.session_date).getTime() - new Date(a.session_date).getTime(),
    );

    return (
      <Card key={p.id}>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <CardTitle className="text-heading-sm truncate">
                {p.treatment_packages?.package_name ?? 'Treatment package'}
              </CardTitle>
              <CardDescription className="text-body-xs truncate">
                {p.clinics?.clinic_name ?? 'Clinic'} · bought{' '}
                {format(new Date(p.purchase_date), 'dd MMM yyyy')}
              </CardDescription>
            </div>
            <Badge variant={expired ? 'destructive' : 'secondary'} className="text-body-xs shrink-0">
              {expired ? 'Expired' : `Valid till ${format(new Date(p.valid_until), 'dd MMM yy')}`}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-body-sm">
              <span className="text-muted-foreground">
                {used} of {total} sessions done
              </span>
              <span className="font-semibold text-primary">{remaining} left</span>
            </div>
            <Progress value={pct} className="h-2" />
          </div>

          {history.length > 0 && (
            <div className="space-y-2">
              <p className="text-body-xs font-medium text-muted-foreground uppercase tracking-wide">
                Session history
              </p>
              {history.slice(0, 5).map(s => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="text-body-sm font-medium truncate">
                      Session {s.session_number}
                      {s.procedure_name ? ` · ${s.procedure_name}` : ''}
                    </p>
                    <p className="text-body-xs text-muted-foreground">
                      {format(new Date(s.session_date), 'dd MMM yyyy')}
                    </p>
                  </div>
                  <Badge variant="outline" className="text-body-xs capitalize shrink-0">
                    {s.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}

          {!expired && remaining > 0 && (
            <div className="flex items-start gap-2 rounded-lg bg-accent/60 p-3">
              <CalendarClock className="h-4 w-4 text-primary mt-0.5 shrink-0" />
              <p className="text-body-xs text-accent-foreground">
                {remaining} session{remaining > 1 ? 's' : ''} still to be used before{' '}
                {format(new Date(p.valid_until), 'dd MMM yyyy')}. Book your next visit to stay on plan.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="p-4 space-y-4 max-w-2xl mx-auto">
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-primary" />
        <p className="text-body-sm text-muted-foreground">
          Treatment plans for{' '}
          <span className="font-medium text-foreground">
            {activeMember?.isSelf ? 'you' : activeMember?.fullName}
          </span>
        </p>
      </div>

      {isLoading ? (
        <Card>
          <CardContent className="py-12 text-center text-body-sm text-muted-foreground">
            Loading your treatment plans…
          </CardContent>
        </Card>
      ) : (packages ?? []).length === 0 ? (
        <Card>
          <CardContent className="py-12 flex flex-col items-center gap-3 text-center">
            <Package className="h-10 w-10 text-muted-foreground" />
            <p className="text-body-sm text-muted-foreground">
              No treatment packages yet. Once your clinic sells you a package, sessions used and
              remaining will show up here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Tabs defaultValue="active">
          <TabsList className="w-full flex-wrap">
            <TabsTrigger value="active" className="flex-1">
              Active ({active.length})
            </TabsTrigger>
            <TabsTrigger value="past" className="flex-1">
              Completed ({finished.length})
            </TabsTrigger>
          </TabsList>
          <TabsContent value="active" className="space-y-3 mt-3">
            {active.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center text-body-sm text-muted-foreground">
                  No active packages.
                </CardContent>
              </Card>
            ) : (
              <>
                {activeLazy.visible.map(renderCard)}
                <LazyListFooter hasMore={activeLazy.hasMore} shown={activeLazy.visible.length} total={activeLazy.total} onMore={activeLazy.loadMore} sentinelRef={activeLazy.sentinelRef} />
              </>
            )}
          </TabsContent>
          <TabsContent value="past" className="space-y-3 mt-3">
            {finished.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center text-body-sm text-muted-foreground">
                  Nothing completed yet.
                </CardContent>
              </Card>
            ) : (
              <>
                {pastLazy.visible.map(renderCard)}
                <LazyListFooter hasMore={pastLazy.hasMore} shown={pastLazy.visible.length} total={pastLazy.total} onMore={pastLazy.loadMore} sentinelRef={pastLazy.sentinelRef} />
              </>
            )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
};

export default MyTreatmentPlans;
