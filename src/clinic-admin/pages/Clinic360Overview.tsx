import React from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, BarChart, Bar,
  PieChart, Pie, Cell, Legend,
} from 'recharts';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useClinic } from '@/hooks/useClinic';
import { TeamPerformance360 } from '../components/entity360/TeamPerformance360';
import { useClinic360 } from '../components/entity360/useClinic360';
import { Hero360, MetaPill, KpiTile, ChartCard, EmptyChart, ChartTooltip, CHART_COLORS, inr, inrShort } from '../components/entity360/Kit360';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { IndianRupee, Wallet, CalendarCheck, UserX, Receipt, Boxes, Building2, Loader2, MapPin, Phone, DoorOpen, Users } from 'lucide-react';

const PERIODS = [
  { v: '7', l: 'Last 7 days' }, { v: '30', l: 'Last 30 days' }, { v: '90', l: 'Last 90 days' },
];

function Donut({ data }: { data: { name: string; value: number }[] }) {
  if (!data.length) return <EmptyChart />;
  return (
    <ResponsiveContainer>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="85%" paddingAngle={3} cornerRadius={6} stroke="none">
          {data.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
        </Pie>
        <Tooltip content={<ChartTooltip />} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

function HBar({ data, money }: { data: { name: string; value: number }[]; money?: boolean }) {
  if (!data.length) return <EmptyChart />;
  return (
    <ResponsiveContainer>
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
        <defs>
          <linearGradient id="hbar" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={CHART_COLORS[0]} stopOpacity={0.55} />
            <stop offset="100%" stopColor={CHART_COLORS[0]} stopOpacity={1} />
          </linearGradient>
        </defs>
        <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis type="number" tickFormatter={money ? inrShort : undefined} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
        <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11, fill: 'hsl(var(--foreground))' }} axisLine={false} tickLine={false} />
        <Tooltip content={<ChartTooltip money={money} />} cursor={{ fill: 'hsl(var(--muted))' }} />
        <Bar dataKey="value" name={money ? 'Amount' : 'Count'} fill="url(#hbar)" radius={[0, 8, 8, 0]} barSize={14} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export default function Clinic360Overview() {
  const { clinicId } = useClinicAdminAuth();
  const { clinic } = useClinic();
  const [params, setParams] = useSearchParams();
  const branchId = params.get('branch') || null;
  const days = Number(params.get('days') || 30);
  const tab = params.get('tab') || 'overview';
  const set = (k: string, v: string | null) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    setParams(next, { replace: true });
  };
  const { data, isLoading, error } = useClinic360(clinicId, branchId, days);
  const branch = data?.branches.find((b: any) => b.id === branchId);
  const k = data?.kpis;

  return (
    <div className="space-y-6">
      <Hero360
        eyebrow={branch ? 'Branch 360°' : 'Clinic 360°'}
        title={branch ? branch.branch_name : (clinic as any)?.clinic_name || (clinic as any)?.name || 'Your clinic'}
        accent="at a glance"
        meta={data && <>
          <MetaPill>{data.branches.length} branches</MetaPill>
          <MetaPill>{data.doctors.length} doctors</MetaPill>
          <MetaPill>{data.staff.filter((s: any) => s.is_active).length} staff</MetaPill>
          <MetaPill>{data.resources.length} rooms & machines</MetaPill>
          {branch?.tax_mode && <MetaPill>Tax: {branch.tax_mode === 'none' ? 'No GST' : branch.tax_mode === 'gst' ? 'GST' : 'As clinic'}</MetaPill>}
        </>}
        actions={<>
          <Select value={branchId || 'all'} onValueChange={(v) => set('branch', v === 'all' ? null : v)}>
            <SelectTrigger className="h-10 w-48 border-white/15 bg-white/10 text-white"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All branches</SelectItem>
              {data?.branches.map((b: any) => <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={String(days)} onValueChange={(v) => set('days', v)}>
            <SelectTrigger className="h-10 w-40 border-white/15 bg-white/10 text-white"><SelectValue /></SelectTrigger>
            <SelectContent>{PERIODS.map((p) => <SelectItem key={p.v} value={p.v}>{p.l}</SelectItem>)}</SelectContent>
          </Select>
        </>}
      />

      {isLoading && <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>}
      {error && <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">Couldn't load this overview. Please refresh to try again.</CardContent></Card>}

      {data && k && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <KpiTile index={0} icon={IndianRupee} tone={1} label="Billed" value={inrShort(k.billed)} sub={`${k.invoices} bills`} />
            <KpiTile index={1} icon={Wallet} tone={2} label="Collected" value={inrShort(k.collected)} sub={k.billed ? `${Math.round((k.collected / k.billed) * 100)}% of billed` : '—'} />
            <KpiTile index={2} icon={Receipt} tone={4} label="Outstanding" value={inrShort(k.outstanding)} sub={`Avg bill ${inrShort(k.avgTicket)}`} />
            <KpiTile index={3} icon={CalendarCheck} tone={3} label="Visits" value={k.visits} sub={`${k.completed} completed`} />
            <KpiTile index={4} icon={UserX} tone={5} label="No-shows" value={k.noShows} sub={k.visits ? `${Math.round((k.noShows / k.visits) * 100)}% of visits` : '—'} />
            <KpiTile index={5} icon={Boxes} tone={6} label="Stock" value={inrShort(k.stockValue)} sub={`${k.lowStock} items low`} />
          </div>

          <Tabs value={tab} onValueChange={(v) => set('tab', v === 'overview' ? null : v)}>
            <TabsList className="h-auto flex-wrap gap-1">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="branches">Branches</TabsTrigger>
              <TabsTrigger value="team">Team</TabsTrigger>
              <TabsTrigger value="rooms">Rooms & machines</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="mt-4 space-y-4">
              <ChartCard title="Revenue & visits trend" subtitle="Billed and collected per day, with visit count" height={300}>
                <ResponsiveContainer>
                  <AreaChart data={data.trend} margin={{ left: 0, right: 8, top: 8 }}>
                    <defs>
                      {[0, 1].map((i) => (
                        <linearGradient key={i} id={`area${i}`} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={CHART_COLORS[i]} stopOpacity={0.35} />
                          <stop offset="100%" stopColor={CHART_COLORS[i]} stopOpacity={0} />
                        </linearGradient>
                      ))}
                    </defs>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} minTickGap={24} />
                    <YAxis yAxisId="m" tickFormatter={inrShort} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} width={56} />
                    <YAxis yAxisId="v" orientation="right" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} width={32} />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                    <Area yAxisId="m" type="monotone" dataKey="billed" name="Billed ₹" stroke={CHART_COLORS[0]} strokeWidth={2.5} fill="url(#area0)" />
                    <Area yAxisId="m" type="monotone" dataKey="collected" name="Collected ₹" stroke={CHART_COLORS[1]} strokeWidth={2.5} fill="url(#area1)" />
                    <Area yAxisId="v" type="monotone" dataKey="visits" name="Visits" stroke={CHART_COLORS[2]} strokeWidth={2} strokeDasharray="4 4" fill="none" />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>

              <div className="grid gap-4 lg:grid-cols-3">
                <ChartCard title="Where revenue comes from" subtitle="By bill item type"><Donut data={data.revenueMix} /></ChartCard>
                <ChartCard title="Visit outcomes" subtitle="Appointment status"><Donut data={data.statusMix} /></ChartCard>
                <ChartCard title="Booking sources" subtitle="How patients booked"><Donut data={data.sourceMix} /></ChartCard>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <ChartCard title="Top services" subtitle="Billed amount" height={300}><HBar data={data.topServices} money /></ChartCard>
                <ChartCard title="Doctor revenue" subtitle="Billed amount by doctor" height={300}><HBar data={data.doctorRevenue} money /></ChartCard>
              </div>

              {!branchId && data.branchCompare.length > 1 && (
                <ChartCard title="Branch comparison" subtitle="Revenue and visits side by side" height={280}>
                  <ResponsiveContainer>
                    <BarChart data={data.branchCompare} margin={{ top: 8 }}>
                      <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                      <YAxis yAxisId="m" tickFormatter={inrShort} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} width={56} />
                      <YAxis yAxisId="v" orientation="right" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} width={32} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: 'hsl(var(--muted))' }} />
                      <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                      <Bar yAxisId="m" dataKey="revenue" name="Revenue ₹" fill={CHART_COLORS[0]} radius={[8, 8, 0, 0]} barSize={28} />
                      <Bar yAxisId="v" dataKey="visits" name="Visits" fill={CHART_COLORS[2]} radius={[8, 8, 0, 0]} barSize={28} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>
              )}
            </TabsContent>

            <TabsContent value="branches" className="mt-4">
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {data.branches.map((b: any) => {
                  const cmp = data.branchCompare.find((c) => c.name === b.branch_name);
                  return (
                    <Card key={b.id} className="rounded-2xl border-border/60 hover:shadow-lg transition-shadow">
                      <CardContent className="space-y-3 p-5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-foreground">{b.branch_name}</p>
                            <p className="text-xs text-muted-foreground">{b.branch_code || '—'}{b.gstin ? ` · GSTIN ${b.gstin}` : ''}</p>
                          </div>
                          <Badge variant={b.is_active ? 'default' : 'secondary'}>{b.is_active ? 'Active' : 'Inactive'}</Badge>
                        </div>
                        {b.address && <p className="flex gap-1.5 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5 shrink-0" />{b.address}</p>}
                        {b.phone && <p className="flex gap-1.5 text-xs text-muted-foreground"><Phone className="h-3.5 w-3.5" />{b.phone}</p>}
                        <div className="grid grid-cols-4 gap-2 rounded-xl bg-muted/60 p-3 text-center">
                          <div><p className="text-sm font-semibold">{inrShort(cmp?.revenue || 0)}</p><p className="text-[10px] text-muted-foreground">Revenue</p></div>
                          <div><p className="text-sm font-semibold">{cmp?.visits || 0}</p><p className="text-[10px] text-muted-foreground">Visits</p></div>
                          <div><p className="text-sm font-semibold">{data.staff.filter((s: any) => s.branch_id === b.id && s.is_active).length}</p><p className="text-[10px] text-muted-foreground">Staff</p></div>
                          <div><p className="text-sm font-semibold">{data.resources.filter((r: any) => r.branch_id === b.id).length}</p><p className="text-[10px] text-muted-foreground">Rooms</p></div>
                        </div>
                        <Button variant="outline" size="sm" className="w-full" onClick={() => set('branch', b.id)}>
                          <Building2 className="mr-1.5 h-3.5 w-3.5" /> Open branch 360°
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </TabsContent>

            <TabsContent value="team" className="mt-4">
              {clinicId && <TeamPerformance360 key={branchId || "all"} clinicId={clinicId} branchId={branchId} />}
            </TabsContent>

            <TabsContent value="rooms" className="mt-4">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {data.resources.length === 0 && <p className="text-sm text-muted-foreground">No rooms or machines set up yet.</p>}
                {data.resources.map((r: any) => {
                  const pct = r.total_shot_capacity ? Math.min(100, Math.round((Number(r.shots_used || 0) / Number(r.total_shot_capacity)) * 100)) : null;
                  return (
                    <Card key={r.id} className="rounded-2xl border-border/60">
                      <CardContent className="space-y-2 p-4">
                        <div className="flex items-center gap-2">
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary"><DoorOpen className="h-4 w-4" /></span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{r.resource_name}</p>
                            <p className="text-xs capitalize text-muted-foreground">{String(r.resource_type || '').replace(/_/g, ' ')} · {data.branchName.get(r.branch_id) || 'All branches'}</p>
                          </div>
                        </div>
                        <Badge variant={r.is_active && r.is_available !== false ? 'default' : 'secondary'}>{r.is_active && r.is_available !== false ? 'Available' : 'Unavailable'}</Badge>
                        {pct != null && (
                          <div>
                            <div className="mb-1 flex justify-between text-[11px] text-muted-foreground"><span>Shots used</span><span>{pct}%</span></div>
                            <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} /></div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </TabsContent>
          </Tabs>
          <p className="text-center text-xs text-muted-foreground">Looking for a single treatment? Open it from <Link to="/clinic-admin/treatments" className="text-primary underline-offset-2 hover:underline">Treatments</Link> and choose 360° view.</p>
        </>
      )}
    </div>
  );
}
