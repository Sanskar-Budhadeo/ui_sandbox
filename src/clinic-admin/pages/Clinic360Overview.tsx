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

  const hasTrendData = Boolean(data?.trend?.some((d: any) => (d.billed || 0) > 0 || (d.collected || 0) > 0 || (d.visits || 0) > 0));
  const clinicTitle = branch ? branch.branch_name : (clinic as any)?.clinic_name || (clinic as any)?.name || 'Your clinic';

  return (
    <div className="min-h-full bg-white space-y-5">
      {/* Compact Page Heading & Grouped Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-neutral-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-neutral-950">{clinicTitle}</h1>
            <Badge variant="outline" className="bg-[#FAF8F4] text-neutral-700 border-neutral-200 text-[11px] font-medium">
              {branch ? 'Branch 360°' : 'Clinic 360°'}
            </Badge>
          </div>
          <p className="text-sm text-neutral-500 mt-0.5">
            {data
              ? `${data.branches.length} branches · ${data.doctors.length} doctors · ${data.staff.filter((s: any) => s.is_active).length} staff · ${data.resources.length} rooms & machines`
              : 'Clinic operations, revenue, and visit performance'}
            {branch?.tax_mode ? ` · Tax: ${branch.tax_mode === 'none' ? 'No GST' : branch.tax_mode === 'gst' ? 'GST' : 'As clinic'}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Select value={branchId || 'all'} onValueChange={(v) => set('branch', v === 'all' ? null : v)}>
            <SelectTrigger className="h-9 w-44 rounded-lg border-neutral-200 bg-white text-xs sm:text-sm text-neutral-900">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All branches</SelectItem>
              {data?.branches.map((b: any) => <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={String(days)} onValueChange={(v) => set('days', v)}>
            <SelectTrigger className="h-9 w-36 rounded-lg border-neutral-200 bg-white text-xs sm:text-sm text-neutral-900">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>{PERIODS.map((p) => <SelectItem key={p.v} value={p.v}>{p.l}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      {isLoading && <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-neutral-500" /></div>}
      {error && <Card className="rounded-xl border-neutral-200"><CardContent className="py-10 text-center text-sm text-neutral-500">Couldn't load this overview. Please refresh to try again.</CardContent></Card>}

      {data && k && (
        <>
          {/* Compact 6-KPI Summary Row */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
            {[
              { icon: IndianRupee, label: 'Billed', value: inrShort(k.billed), sub: `${k.invoices} bills`, tone: 'text-emerald-700 bg-emerald-50 border-emerald-200/80' },
              { icon: Wallet, label: 'Collected', value: inrShort(k.collected), sub: k.billed ? `${Math.round((k.collected / k.billed) * 100)}% of billed` : '—', tone: 'text-neutral-800 bg-[#FAF8F4] border-neutral-200' },
              { icon: Receipt, label: 'Outstanding', value: inrShort(k.outstanding), sub: `Avg bill ${inrShort(k.avgTicket)}`, tone: 'text-amber-700 bg-amber-50 border-amber-200/80' },
              { icon: CalendarCheck, label: 'Visits', value: k.visits, sub: `${k.completed} completed`, tone: 'text-neutral-800 bg-[#FAF8F4] border-neutral-200' },
              { icon: UserX, label: 'No-shows', value: k.noShows, sub: k.visits ? `${Math.round((k.noShows / k.visits) * 100)}% of visits` : '—', tone: 'text-neutral-600 bg-[#FAF8F4] border-neutral-200' },
              { icon: Boxes, label: 'Stock', value: inrShort(k.stockValue), sub: `${k.lowStock} items low`, tone: 'text-neutral-800 bg-[#FAF8F4] border-neutral-200' },
            ].map((item) => (
              <div key={item.label} className="px-3.5 py-3 flex items-start gap-2.5">
                <div className={`h-8 w-8 rounded-lg border flex items-center justify-center shrink-0 ${item.tone}`}>
                  <item.icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">{item.label}</div>
                  <div className="text-base font-bold text-neutral-950 leading-tight mt-0.5 tabular-nums">{item.value}</div>
                  <div className="text-[11px] text-neutral-500 truncate mt-0.5">{item.sub}</div>
                </div>
              </div>
            ))}
          </div>

          <Tabs value={tab} onValueChange={(v) => set('tab', v === 'overview' ? null : v)} className="space-y-4">
            <TabsList className="h-auto bg-[#FAF8F4] border border-neutral-200 p-1 rounded-xl flex-wrap justify-start gap-1">
              <TabsTrigger value="overview" className="rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium text-neutral-600 data-[state=active]:bg-neutral-950 data-[state=active]:text-white">Overview</TabsTrigger>
              <TabsTrigger value="branches" className="rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium text-neutral-600 data-[state=active]:bg-neutral-950 data-[state=active]:text-white">Branches</TabsTrigger>
              <TabsTrigger value="team" className="rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium text-neutral-600 data-[state=active]:bg-neutral-950 data-[state=active]:text-white">Team</TabsTrigger>
              <TabsTrigger value="rooms" className="rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium text-neutral-600 data-[state=active]:bg-neutral-950 data-[state=active]:text-white">Rooms & machines</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="mt-0 space-y-4">
              {hasTrendData ? (
                <ChartCard title="Revenue & visits trend" subtitle="Billed and collected per day, with visit count" height={280}>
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
              ) : (
                <Card className="rounded-xl border border-neutral-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div>
                      <h3 className="text-sm font-semibold text-neutral-950">Revenue &amp; visits trend</h3>
                      <p className="text-xs text-neutral-500">Billed and collected per day, with visit count</p>
                    </div>
                  </div>
                  <div className="rounded-lg border border-dashed border-neutral-200 bg-[#FAF8F4]/60 px-4 py-6 text-center">
                    <p className="text-sm font-medium text-neutral-900">No billing or visit activity in this period</p>
                    <p className="text-xs text-neutral-500 mt-1">
                      Daily revenue and visit trends will appear here once invoices or visits are recorded.
                    </p>
                  </div>
                </Card>
              )}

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
