import React, { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useDoctor360Metrics, useDoctorProfile, useDoctorPrescribing, Doctor360Range } from './hooks/useDoctor360Metrics';
import { OverviewTab } from './tabs/OverviewTab';
import { PerformanceTab } from './tabs/PerformanceTab';
import { PatientsTab } from './tabs/PatientsTab';
import { PrescribingTab } from './tabs/PrescribingTab';
import { ScheduleBranchesTab } from './tabs/ScheduleBranchesTab';
import { BusinessImpactTab } from './tabs/BusinessImpactTab';
import { InsightsTab } from './tabs/InsightsTab';
import { Stethoscope, ShieldCheck } from 'lucide-react';

export const Doctor360View: React.FC<{ doctorId: string; clinicId?: string | null }> = ({ doctorId, clinicId }) => {
  const [range, setRange] = useState<Doctor360Range>('30d');
  const { data: profile } = useDoctorProfile(doctorId);
  const { data: metrics, isLoading } = useDoctor360Metrics(doctorId, range, clinicId);
  const { data: rx } = useDoctorPrescribing(doctorId, range, clinicId);

  const p = profile?.profile;
  const doc = profile?.doc as any;
  const initials = (p?.full_name || 'D').split(' ').map(n => n[0]).join('').substring(0, 2);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-start gap-4 p-6 border-b">
        <Avatar className="w-16 h-16 ring-2 ring-primary/20">
          <AvatarImage src={p?.avatar_url || undefined} />
          <AvatarFallback className="bg-primary/10 text-primary font-bold">{initials}</AvatarFallback>
        </Avatar>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold">{p?.full_name || 'Staff member'}</h2>
            {doc?.is_verified && <Badge variant="secondary" className="gap-1"><ShieldCheck className="w-3 h-3" /> Verified</Badge>}
          </div>
          <p className="text-sm text-muted-foreground flex items-center gap-2 mt-1">
            <Stethoscope className="w-3.5 h-3.5" />
            {(doc?.specialization || []).join(', ') || ((profile as any)?.staffRole ? String((profile as any).staffRole).replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()) : 'General Practice')}
            {doc?.years_of_experience ? ` • ${doc.years_of_experience}y exp` : ''}
          </p>
          <p className="text-xs text-muted-foreground mt-1">{p?.email} {p?.phone ? `• ${p.phone}` : ''}</p>
        </div>
        <Select value={range} onValueChange={(v) => setRange(v as Doctor360Range)}>
          <SelectTrigger className="w-32 mr-10"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
            <SelectItem value="90d">Last 90 days</SelectItem>
            <SelectItem value="mtd">Month to date</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="overview" className="flex-1 flex flex-col overflow-hidden">
        <TabsList className="mx-6 mt-4 grid grid-cols-7 w-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="performance">Trends</TabsTrigger>
          <TabsTrigger value="patients">Patients</TabsTrigger>
          <TabsTrigger value="prescribing">Prescribing</TabsTrigger>
          <TabsTrigger value="schedule">Schedule</TabsTrigger>
          <TabsTrigger value="business">Business</TabsTrigger>
          <TabsTrigger value="insights">AI Insights</TabsTrigger>
        </TabsList>
        <div className="flex-1 overflow-y-auto p-6">
          <TabsContent value="overview"><OverviewTab metrics={metrics} loading={isLoading} /></TabsContent>
          <TabsContent value="performance"><PerformanceTab metrics={metrics} /></TabsContent>
          <TabsContent value="patients"><PatientsTab metrics={metrics} doctorId={doctorId} /></TabsContent>
          <TabsContent value="prescribing"><PrescribingTab rx={rx} /></TabsContent>
          <TabsContent value="schedule"><ScheduleBranchesTab schedules={profile?.schedules || []} /></TabsContent>
          <TabsContent value="business"><BusinessImpactTab metrics={metrics} /></TabsContent>
          <TabsContent value="insights"><InsightsTab metrics={metrics} rx={rx} doctorName={p?.full_name} /></TabsContent>
        </div>
      </Tabs>
    </div>
  );
};
