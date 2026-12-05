import React, { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useRoom360Metrics, Room360Range } from './hooks/useRoom360Metrics';
import { DoorOpen, MapPin, Clock, Activity, Users, Sparkles } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell } from 'recharts';
import { cn } from '@/lib/utils';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = Array.from({ length: 14 }, (_, i) => i + 8); // 8..21

const COLORS = ['hsl(var(--primary))', 'hsl(var(--scoring-good))', 'hsl(var(--scoring-average))', 'hsl(var(--category-medicine))', 'hsl(var(--category-skin))'];

export const Room360View: React.FC<{ roomId: string; clinicId?: string | null }> = ({ roomId, clinicId }) => {
  const [range, setRange] = useState<Room360Range>('30d');
  const { data, isLoading } = useRoom360Metrics(roomId, range, 10, clinicId);
  const m = data;
  const room = m?.room as any;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-start gap-4 p-6 border-b">
        <div className="w-14 h-14 rounded-lg bg-primary/10 flex items-center justify-center">
          <DoorOpen className="w-7 h-7 text-primary" />
        </div>
        <div className="flex-1">
          <h2 className="text-2xl font-bold">{room?.resource_name || 'Room'}</h2>
          <p className="text-sm text-muted-foreground flex items-center gap-2 mt-1">
            <MapPin className="w-3.5 h-3.5" />
            {room?.branches?.branch_name || '—'} • {room?.resource_type || 'room'}
            {room?.capacity ? ` • cap ${room.capacity}` : ''}
          </p>
          <div className="flex gap-2 mt-2">
            <Badge variant={room?.is_available ? 'secondary' : 'destructive'}>
              {room?.is_available ? 'Available' : 'Unavailable'}
            </Badge>
            {m && <Badge variant="outline">{m.utilizationPct}% utilized</Badge>}
          </div>
        </div>
        <Select value={range} onValueChange={(v) => setRange(v as Room360Range)}>
          <SelectTrigger className="w-32 mr-10"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
            <SelectItem value="90d">Last 90 days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="overview" className="flex-1 flex flex-col overflow-hidden">
        <TabsList className="mx-6 mt-4 grid h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 w-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="usage">Usage</TabsTrigger>
          <TabsTrigger value="heatmap">Heatmap</TabsTrigger>
          <TabsTrigger value="insights">AI Insights</TabsTrigger>
        </TabsList>
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}

          <TabsContent value="overview" className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card className="p-4">
                <p className="text-xs text-muted-foreground uppercase">Utilization</p>
                <p className={cn("text-2xl font-bold mt-1",
                  (m?.utilizationPct || 0) >= 75 ? 'text-scoring-excellent' :
                  (m?.utilizationPct || 0) >= 50 ? 'text-scoring-good' :
                  (m?.utilizationPct || 0) >= 25 ? 'text-scoring-average' : 'text-scoring-poor')}>
                  {m?.utilizationPct || 0}%
                </p>
                <p className="text-xs text-muted-foreground mt-1">{Math.round((m?.bookedMinutes || 0)/60)}h of {Math.round((m?.operationalMinutes || 0)/60)}h</p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted-foreground uppercase flex items-center gap-1"><Activity className="w-3 h-3" /> Bookings</p>
                <p className="text-2xl font-bold mt-1">{m?.totalBookings || 0}</p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted-foreground uppercase flex items-center gap-1"><Clock className="w-3 h-3" /> Avg Session</p>
                <p className="text-2xl font-bold mt-1">{m?.avgSession || 0}m</p>
              </Card>
              <Card className="p-4">
                <p className="text-xs text-muted-foreground uppercase flex items-center gap-1"><Users className="w-3 h-3" /> Doctors Used</p>
                <p className="text-2xl font-bold mt-1">{m?.byDoctor?.length || 0}</p>
              </Card>
            </div>

            <Card className="p-4">
              <h3 className="font-semibold mb-3">Daily booked minutes</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={m?.daily || []}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="minutes" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="usage" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="p-4">
                <h3 className="font-semibold mb-3">Top doctors using this room</h3>
                <div className="space-y-2">
                  {m?.byDoctor?.length ? m.byDoctor.map((d: any) => (
                    <div key={d.name} className="flex justify-between items-center text-sm">
                      <span className="truncate">{d.name}</span>
                      <Badge variant="secondary">{d.count} ({Math.round(d.minutes/60)}h)</Badge>
                    </div>
                  )) : <p className="text-sm text-muted-foreground">No data</p>}
                </div>
              </Card>
              <Card className="p-4">
                <h3 className="font-semibold mb-3">By appointment type</h3>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={m?.byType || []} dataKey="value" nameKey="name" innerRadius={40} outerRadius={75}>
                        {(m?.byType || []).map((_: any, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {(m?.byType || []).map((t: any, i: number) => (
                    <div key={t.name} className="flex items-center gap-1 text-xs">
                      <span className="w-2 h-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                      {t.name} ({t.value})
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="heatmap">
            <Card className="p-4">
              <h3 className="font-semibold mb-3">Hour × Day heatmap (bookings)</h3>
              <div className="overflow-x-auto">
                <table className="text-xs">
                  <thead>
                    <tr>
                      <th className="p-1"></th>
                      {HOURS.map(h => <th key={h} className="p-1 text-center w-8">{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {DAYS.map((d, di) => (
                      <tr key={d}>
                        <td className="p-1 font-semibold pr-2">{d}</td>
                        {HOURS.map(h => {
                          const v = m?.heat?.[`${di}-${h}`] || 0;
                          const intensity = Math.min(1, v / 5);
                          return <td key={h} className="p-0.5">
                            <div className="w-8 h-8 rounded flex items-center justify-center text-[10px]"
                              style={{ background: `hsl(var(--primary) / ${0.08 + intensity * 0.7})`, color: intensity > 0.5 ? 'white' : undefined }}>
                              {v || ''}
                            </div>
                          </td>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="insights">
            <Card className="p-6">
              <div className="flex items-center gap-2 mb-4">
                <Sparkles className="w-5 h-5 text-primary" />
                <h3 className="font-semibold">Optimization Suggestions</h3>
              </div>
              <ul className="space-y-3 text-sm">
                {(() => {
                  const tips: string[] = [];
                  const u = m?.utilizationPct || 0;
                  if (u < 30) tips.push(`Low utilization at ${u}% — consider opening to additional doctors or procedure types.`);
                  if (u > 85) tips.push(`Very high utilization at ${u}% — risk of bottleneck, consider adding a parallel room.`);
                  const peak = m?.byDoctor?.[0];
                  if (peak) tips.push(`${peak.name} accounts for the largest share (${peak.count} bookings) — diversify usage to reduce single-doctor dependency.`);
                  if (!m?.byType?.length) tips.push('No procedure type data — link procedures to this room in Resource Setup.');
                  if (!tips.length) tips.push('Room utilization is balanced. No urgent optimization needed.');
                  return tips.map((t, i) => <li key={i} className="flex gap-3"><span className="text-primary font-bold">{i+1}.</span><span>{t}</span></li>);
                })()}
              </ul>
            </Card>
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
};
