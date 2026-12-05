import React from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  PieChart, Pie, Cell, BarChart, RadialBarChart, RadialBar, PolarAngleAxis,
} from 'recharts';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useProcedure360 } from '../components/entity360/useProcedure360';
import { Hero360, MetaPill, KpiTile, ChartCard, EmptyChart, ChartTooltip, CHART_COLORS, inr, inrShort } from '../components/entity360/Kit360';
import { EXECUTOR_ROLE_OPTIONS } from '../components/procedure-form/ProcedureFormPage';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ArrowLeft, IndianRupee, ShoppingBag, CheckCircle2, Repeat, Loader2, ShieldCheck, Stethoscope, FileSignature, Check, X } from 'lucide-react';

const listOf = (v: any): string[] => (Array.isArray(v) ? v : v ? [v] : []).map((x: any) => (typeof x === 'string' ? x : x?.text || x?.label || '')).filter(Boolean);

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return <div className="flex justify-between gap-4 border-b border-border/50 py-2 text-sm last:border-0"><span className="text-muted-foreground">{label}</span><span className="text-right font-medium text-foreground">{value ?? '—'}</span></div>;
}

function Bars({ data, money }: { data: { name: string; value: number }[]; money?: boolean }) {
  if (!data.length) return <EmptyChart />;
  return (
    <ResponsiveContainer>
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
        <defs><linearGradient id="p360bar" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor={CHART_COLORS[1]} stopOpacity={0.5} /><stop offset="100%" stopColor={CHART_COLORS[0]} /></linearGradient></defs>
        <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis type="number" tickFormatter={money ? inrShort : undefined} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} allowDecimals={false} />
        <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: 'hsl(var(--foreground))' }} axisLine={false} tickLine={false} />
        <Tooltip content={<ChartTooltip money={money} />} cursor={{ fill: 'hsl(var(--muted))' }} />
        <Bar dataKey="value" name={money ? 'Amount' : 'Sessions'} fill="url(#p360bar)" radius={[0, 8, 8, 0]} barSize={14} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export default function Procedure360View() {
  const { id } = useParams();
  const { clinicId } = useClinicAdminAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'overview';
  const { data, isLoading, error } = useProcedure360(clinicId, id);

  if (isLoading) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  if (error || !data) return (
    <Card className="rounded-2xl"><CardContent className="space-y-3 py-12 text-center">
      <p className="text-sm text-muted-foreground">{error ? "Couldn't load this treatment. Please refresh to try again." : 'This treatment was not found in your clinic.'}</p>
      <Button asChild variant="outline"><Link to="/clinic-admin/treatments">Back to treatments</Link></Button>
    </CardContent></Card>
  );

  const p = data.proc;
  const k = data.kpis;
  const price = Number(p.base_price) || 0;
  const marginData = [{ name: 'Margin', value: Math.max(0, Math.round(data.margin)), fill: CHART_COLORS[0] }];

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2"><Link to="/clinic-admin/treatments"><ArrowLeft className="mr-1 h-4 w-4" />Treatments</Link></Button>
      <Hero360
        eyebrow="Treatment 360°"
        title={p.procedure_name}
        meta={<>
          <MetaPill>{p.procedure_category || 'Uncategorised'}</MetaPill>
          <MetaPill>{p.duration_minutes || 0} min</MetaPill>
          <MetaPill>{inr(price)}</MetaPill>
          <MetaPill>GST {p.gst_percent ?? 18}% · HSN {p.hsn_code || '—'}</MetaPill>
          <MetaPill>{p.is_active ? 'Active' : 'Inactive'}</MetaPill>
        </>}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile index={0} icon={IndianRupee} tone={1} label="Revenue (6 mo)" value={inrShort(k.revenue)} />
        <KpiTile index={1} icon={ShoppingBag} tone={2} label="Times billed" value={k.sold} />
        <KpiTile index={2} icon={CheckCircle2} tone={3} label="Sessions done" value={k.sessionsDone} />
        <KpiTile index={3} icon={Repeat} tone={4} label="Active courses" value={k.activeCourses} />
      </div>

      <Tabs value={tab} onValueChange={(v) => setParams(v === 'overview' ? {} : { tab: v }, { replace: true })}>
        <TabsList className="h-auto flex-wrap gap-1">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="who">Who can perform</TabsTrigger>
          <TabsTrigger value="pricing">Pricing & branches</TabsTrigger>
          <TabsTrigger value="bom">Consumables</TabsTrigger>
          <TabsTrigger value="rooms">Rooms & machines</TabsTrigger>
          <TabsTrigger value="care">Care & consent</TabsTrigger>
          <TabsTrigger value="packages">Packages</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-4">
          <ChartCard title="Monthly performance" subtitle="Revenue billed with sessions completed" height={290}>
            <ResponsiveContainer>
              <ComposedChart data={data.trend} margin={{ top: 8 }}>
                <defs><linearGradient id="p360rev" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={CHART_COLORS[0]} /><stop offset="100%" stopColor={CHART_COLORS[0]} stopOpacity={0.35} /></linearGradient></defs>
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="m" tickFormatter={inrShort} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} width={56} />
                <YAxis yAxisId="s" orientation="right" allowDecimals={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} width={32} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'hsl(var(--muted))' }} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                <Bar yAxisId="m" dataKey="revenue" name="Revenue ₹" fill="url(#p360rev)" radius={[8, 8, 0, 0]} barSize={32} />
                <Line yAxisId="s" type="monotone" dataKey="sessions" name="Sessions" stroke={CHART_COLORS[2]} strokeWidth={2.5} dot={{ r: 4, fill: CHART_COLORS[2] }} />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartCard>
          <div className="grid gap-4 lg:grid-cols-3">
            <ChartCard title="Revenue by branch">
              {data.revenueByBranch.length ? (
                <ResponsiveContainer><PieChart>
                  <Pie data={data.revenueByBranch} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="85%" paddingAngle={3} cornerRadius={6} stroke="none">
                    {data.revenueByBranch.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                  </Pie>
                  <Tooltip content={<ChartTooltip money />} /><Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                </PieChart></ResponsiveContainer>
              ) : <EmptyChart />}
            </ChartCard>
            <ChartCard title="Who performed it" subtitle="Completed sessions"><Bars data={data.topPerformers} /></ChartCard>
            <ChartCard title="Who sold it" subtitle="Billed amount"><Bars data={data.topSellers} money /></ChartCard>
          </div>
        </TabsContent>

        <TabsContent value="who" className="mt-4 grid gap-4 lg:grid-cols-3">
          <Card className="rounded-2xl border-border/60">
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><ShieldCheck className="h-4 w-4 text-primary" />Allowed roles</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {EXECUTOR_ROLE_OPTIONS.map((r) => {
                const on = data.allowedRoles.includes(r.key);
                return <Badge key={r.key} variant={on ? 'default' : 'outline'} className={on ? '' : 'text-muted-foreground'}>{on ? <Check className="mr-1 h-3 w-3" /> : <X className="mr-1 h-3 w-3" />}{r.label}</Badge>;
              })}
              <p className="w-full pt-2 text-xs text-muted-foreground">Doctor required: {p.requires_doctor ? 'Yes' : 'No'}</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-border/60">
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Stethoscope className="h-4 w-4 text-primary" />Assigned doctors</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {data.ownerDoctor && <Row label={data.ownerDoctor} value={<Badge variant="secondary">Owner</Badge>} />}
              {data.doctors.map((d, i) => <Row key={i} label={d.name} value={d.primary ? <Badge>Primary</Badge> : 'Assigned'} />)}
              {!data.ownerDoctor && !data.doctors.length && <p className="text-sm text-muted-foreground">No doctors assigned</p>}
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-border/60">
            <CardHeader className="pb-2"><CardTitle className="text-base">Staff who can perform ({data.eligibleStaff.length})</CardTitle></CardHeader>
            <CardContent className="max-h-80 space-y-1 overflow-y-auto">
              {data.eligibleStaff.map((s: any) => <Row key={s.id} label={s.full_name || 'Staff'} value={<span className="text-xs capitalize text-muted-foreground">{String(s.staff_role).replace(/_/g, ' ')} · {s.branch}</span>} />)}
              {!data.eligibleStaff.length && <p className="text-sm text-muted-foreground">No active staff in the allowed roles</p>}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pricing" className="mt-4 grid gap-4 lg:grid-cols-3">
          <Card className="rounded-2xl border-border/60">
            <CardHeader className="pb-2"><CardTitle className="text-base">Price & tax</CardTitle></CardHeader>
            <CardContent>
              <Row label="Base price" value={inr(price)} />
              <Row label="GST" value={`${p.gst_percent ?? 18}%`} />
              <Row label="HSN / SAC" value={p.hsn_code} />
              <Row label="Price editable at billing" value={p.price_editable ? 'Yes' : 'No'} />
              <Row label="Discount" value={p.discount_value ? `${p.discount_value}${p.discount_type === 'percent' ? '%' : ' ₹'}` : 'None'} />
              <Row label="Sessions in a course" value={p.sessions_required || p.max_sessions} />
              <Row label="Gap between sessions" value={p.gap_between_sessions ? `${p.gap_between_sessions} days` : null} />
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-border/60 lg:col-span-2"><CardContent className="p-0">
            <Table>
              <TableHeader><TableRow><TableHead>Branch</TableHead><TableHead>Offered</TableHead><TableHead className="text-right">Price</TableHead><TableHead>Tax</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.branchRows.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="font-medium">{b.name}</TableCell>
                    <TableCell>{b.offered ? <Badge>Offered</Badge> : <Badge variant="outline">Not offered</Badge>}</TableCell>
                    <TableCell className="text-right tabular-nums">{inr(b.price)}{b.overridden && <Badge variant="secondary" className="ml-2">Branch price</Badge>}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{b.taxMode === 'none' ? 'No GST' : b.taxMode === 'gst' ? 'GST' : 'As clinic'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="bom" className="mt-4 grid gap-4 lg:grid-cols-3">
          <ChartCard title="Margin after consumables" subtitle={`Cost ${inr(data.bomCost)} of ${inr(price)}`} height={230}>
            <ResponsiveContainer>
              <RadialBarChart innerRadius="70%" outerRadius="100%" data={marginData} startAngle={90} endAngle={-270}>
                <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                <RadialBar dataKey="value" cornerRadius={12} background={{ fill: 'hsl(var(--muted))' }} />
                <text x="50%" y="48%" textAnchor="middle" className="fill-foreground text-2xl font-semibold">{marginData[0].value}%</text>
                <text x="50%" y="60%" textAnchor="middle" className="fill-muted-foreground text-xs">gross margin</text>
              </RadialBarChart>
            </ResponsiveContainer>
          </ChartCard>
          <Card className="rounded-2xl border-border/60 lg:col-span-2"><CardContent className="p-0">
            <div className="flex items-center justify-between px-4 pt-4 text-sm"><span className="font-medium">Used each session</span><Badge variant={p.track_consumables === false ? 'outline' : 'default'}>Auto-deduct {p.track_consumables === false ? 'off' : 'on'}</Badge></div>
            <Table>
              <TableHeader><TableRow><TableHead>Item</TableHead><TableHead className="text-right">Qty</TableHead><TableHead className="text-right">Cost</TableHead><TableHead className="text-right">In stock</TableHead><TableHead>Rule</TableHead></TableRow></TableHeader>
              <TableBody>
                {!data.consumables.length && <TableRow><TableCell colSpan={5} className="py-8 text-center text-muted-foreground">No consumables mapped</TableCell></TableRow>}
                {data.consumables.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell className="text-right">{c.qty} {c.unit}</TableCell>
                    <TableCell className="text-right tabular-nums">{inr(c.cost)}</TableCell>
                    <TableCell className="text-right">{c.stock ?? '—'}</TableCell>
                    <TableCell>{c.required ? <Badge>Required</Badge> : <Badge variant="outline">Optional</Badge>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="rooms" className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {!data.resources.length && <p className="text-sm text-muted-foreground">No rooms or machines linked. Machine noted: {p.machine_used || '—'}</p>}
          {data.resources.map((r: any) => (
            <Card key={r.id} className="rounded-2xl border-border/60"><CardContent className="p-4">
              <p className="font-medium">{r.name}</p>
              <p className="text-xs capitalize text-muted-foreground">{String(r.type || '').replace(/_/g, ' ')} · {r.branch}</p>
              <div className="mt-2 flex gap-2">{r.required ? <Badge>Required</Badge> : <Badge variant="outline">Optional</Badge>}{r.minutes && <Badge variant="secondary">{r.minutes} min</Badge>}</div>
            </CardContent></Card>
          ))}
        </TabsContent>

        <TabsContent value="care" className="mt-4 grid gap-4 lg:grid-cols-3">
          {[
            ['Before the visit', [...listOf(p.pre_procedure_instructions), ...listOf(p.pre_care_instructions)]],
            ['After the visit', [...listOf(p.post_procedure_instructions), ...listOf(p.post_care_instructions)]],
            ['Precautions & not suitable for', [...listOf(p.precautions), ...listOf(p.contraindications)]],
          ].map(([title, items]: any) => (
            <Card key={title} className="rounded-2xl border-border/60">
              <CardHeader className="pb-2"><CardTitle className="text-base">{title}</CardTitle></CardHeader>
              <CardContent>{items.length ? <ul className="space-y-1.5 text-sm">{items.map((t: string, i: number) => <li key={i} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />{t}</li>)}</ul> : <p className="text-sm text-muted-foreground">Nothing added</p>}</CardContent>
            </Card>
          ))}
          <Card className="rounded-2xl border-border/60 lg:col-span-3"><CardContent className="flex flex-wrap items-center gap-3 p-4 text-sm">
            <FileSignature className="h-4 w-4 text-primary" />
            <span>Consent form: {p.consent_template_id ? <Badge>Linked</Badge> : <Badge variant="outline">Created automatically when booked</Badge>}</span>
            <span>Before/after photos: <b>{p.before_after_required ? 'Required' : 'Optional'}</b></span>
            <span>Checklist steps: <b>{Array.isArray(p.protocol_steps) ? p.protocol_steps.length : 0}</b></span>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="packages" className="mt-4">
          <Card className="rounded-2xl border-border/60"><CardContent className="p-0">
            <Table>
              <TableHeader><TableRow><TableHead>Package</TableHead><TableHead className="text-right">Sessions of this</TableHead><TableHead className="text-right">Price</TableHead><TableHead className="text-right">Valid for</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {!data.packages.length && <TableRow><TableCell colSpan={5} className="py-8 text-center text-muted-foreground">Not included in any package</TableCell></TableRow>}
                {data.packages.map((pk: any) => (
                  <TableRow key={pk.id}>
                    <TableCell className="font-medium">{pk.package_name}</TableCell>
                    <TableCell className="text-right">{pk.sessionsOfThis ?? '—'}</TableCell>
                    <TableCell className="text-right tabular-nums">{inr(pk.selling_price)}{pk.mrp > pk.selling_price && <span className="ml-1 text-xs text-muted-foreground line-through">{inr(pk.mrp)}</span>}</TableCell>
                    <TableCell className="text-right">{pk.validity_days ? `${pk.validity_days} days` : '—'}</TableCell>
                    <TableCell><Badge variant={pk.is_active ? 'default' : 'secondary'}>{pk.is_active ? 'Active' : 'Inactive'}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent></Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
