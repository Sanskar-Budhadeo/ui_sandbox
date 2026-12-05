import React, { useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ReferenceArea,
} from 'recharts';
import { FileText, ImageIcon, Trash2, Loader2, Scale, TrendingUp } from 'lucide-react';
import {
  useBcaReportsByPatient, useDeleteBcaReport, type BcaReportRow,
} from '@/doctor/hooks/useBcaReports';
import { format } from 'date-fns';
import { toast } from 'sonner';

interface Props {
  open: boolean;
  onClose: () => void;
  patientId: string;
  patientName?: string;
}

interface MetricSpec {
  key: keyof BcaReportRow['metrics'];
  label: string;
  unit: string;
  band?: { from: number; to: number; label: string };
}

const TREND_METRICS: MetricSpec[] = [
  { key: 'weight_kg', label: 'Weight', unit: 'kg' },
  { key: 'bmi', label: 'BMI', unit: 'kg/m²', band: { from: 18.5, to: 24.9, label: 'Healthy 18.5–24.9' } },
  { key: 'body_fat_pct', label: 'Body Fat', unit: '%' },
  { key: 'muscle_mass_kg', label: 'Muscle Mass', unit: 'kg' },
  { key: 'body_water_pct', label: 'Body Water', unit: '%' },
  { key: 'visceral_fat_level', label: 'Visceral Fat', unit: 'level', band: { from: 1, to: 9, label: 'Healthy ≤9' } },
  { key: 'bmr_kcal', label: 'BMR', unit: 'kcal' },
];

export const BcaHistoryDialog: React.FC<Props> = ({ open, onClose, patientId, patientName }) => {
  const { data: reports = [], isLoading } = useBcaReportsByPatient(open ? patientId : undefined);
  const deleteMut = useDeleteBcaReport();
  const [tab, setTab] = useState<'table' | 'trends'>('table');

  const sortedByDate = useMemo(() => {
    return [...reports].sort((a, b) => {
      const ad = a.measurement_date || a.created_at;
      const bd = b.measurement_date || b.created_at;
      return new Date(ad).getTime() - new Date(bd).getTime();
    });
  }, [reports]);

  const handleDelete = async (row: BcaReportRow) => {
    if (!confirm('Delete this BCA report? This cannot be undone.')) return;
    try {
      await deleteMut.mutateAsync({ id: row.id, patient_id: row.patient_id, case_sheet_id: row.case_sheet_id });
      toast.success('BCA report deleted');
    } catch (e: any) {
      toast.error(e?.message || 'Failed to delete');
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-category-skin" />
            BCA Report History {patientName && <span className="text-sm text-muted-foreground font-normal">· {patientName}</span>}
            <Badge variant="outline" className="ml-2">{reports.length} report{reports.length === 1 ? '' : 's'}</Badge>
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="py-12 text-center text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2" />Loading…
          </div>
        ) : reports.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground">
            <Scale className="h-10 w-10 mx-auto mb-2 opacity-40" />
            No BCA reports captured yet for this patient.
          </div>
        ) : (
          <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
            <TabsList>
              <TabsTrigger value="table"><FileText className="h-3.5 w-3.5 mr-1.5" />Table</TabsTrigger>
              <TabsTrigger value="trends"><TrendingUp className="h-3.5 w-3.5 mr-1.5" />Trends</TabsTrigger>
            </TabsList>

            <TabsContent value="table">
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Machine</TableHead>
                      <TableHead className="text-right">Weight</TableHead>
                      <TableHead className="text-right">BMI</TableHead>
                      <TableHead className="text-right">Body Fat %</TableHead>
                      <TableHead className="text-right">Muscle</TableHead>
                      <TableHead className="text-right">Visceral</TableHead>
                      <TableHead>Source</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reports.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="text-xs whitespace-nowrap">
                          {r.measurement_date
                            ? format(new Date(r.measurement_date), 'dd MMM yyyy')
                            : format(new Date(r.created_at), 'dd MMM yyyy')}
                        </TableCell>
                        <TableCell className="text-xs">{r.machine_brand || '—'}</TableCell>
                        <TableCell className="text-right text-xs tabular-nums">{r.metrics?.weight_kg ?? '—'}</TableCell>
                        <TableCell className="text-right text-xs tabular-nums">{r.metrics?.bmi ?? '—'}</TableCell>
                        <TableCell className="text-right text-xs tabular-nums">{r.metrics?.body_fat_pct ?? '—'}</TableCell>
                        <TableCell className="text-right text-xs tabular-nums">{r.metrics?.muscle_mass_kg ?? '—'}</TableCell>
                        <TableCell className="text-right text-xs tabular-nums">{r.metrics?.visceral_fat_level ?? '—'}</TableCell>
                        <TableCell>
                          {r.source_file_url ? (
                            <a
                              href={r.source_file_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs underline"
                            >
                              {r.source_file_type === 'pdf' ? <FileText className="h-3 w-3" /> : <ImageIcon className="h-3 w-3" />}
                              {r.source_file_type === 'pdf' ? 'PDF' : 'Image'}
                            </a>
                          ) : '—'}
                        </TableCell>
                        <TableCell>
                          {r.extraction_status === 'completed' && <Badge variant="outline" className="text-[10px] text-scoring-excellent border-scoring-excellent/40">OK</Badge>}
                          {r.extraction_status === 'processing' && <Badge variant="secondary" className="text-[10px]">…</Badge>}
                          {r.extraction_status === 'failed' && <Badge variant="destructive" className="text-[10px]">Failed</Badge>}
                          {r.extraction_status === 'manual' && <Badge variant="outline" className="text-[10px]">Manual</Badge>}
                        </TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0"
                            onClick={() => handleDelete(r)}
                            disabled={deleteMut.isPending}
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>

            <TabsContent value="trends">
              {sortedByDate.length < 2 ? (
                <Card className="p-8 text-center text-muted-foreground text-sm">
                  Trend graphs appear once at least two BCA reports are captured. Currently {sortedByDate.length}.
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {TREND_METRICS.map((m) => {
                    const series = sortedByDate
                      .map((r) => ({
                        date: r.measurement_date || r.created_at.slice(0, 10),
                        value: r.metrics?.[m.key] as number | null | undefined,
                      }))
                      .filter((p) => p.value !== null && p.value !== undefined && Number.isFinite(p.value as number));
                    if (series.length < 2) return null;
                    return (
                      <Card key={m.key as string} className="p-3">
                        <div className="text-xs font-semibold mb-2 flex items-center justify-between">
                          <span>{m.label} <span className="text-muted-foreground font-normal">({m.unit})</span></span>
                          <Badge variant="outline" className="text-[10px]">{series.length} points</Badge>
                        </div>
                        <div className="h-44">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={series} margin={{ top: 4, right: 8, bottom: 4, left: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                              <XAxis dataKey="date" fontSize={10} tickFormatter={(d) => format(new Date(d), 'd MMM')} />
                              <YAxis fontSize={10} domain={['auto', 'auto']} />
                              <Tooltip
                                contentStyle={{ fontSize: 11 }}
                                labelFormatter={(d) => format(new Date(d as string), 'dd MMM yyyy')}
                              />
                              {m.band && (
                                <ReferenceArea
                                  y1={m.band.from} y2={m.band.to}
                                  fill="hsl(var(--scoring-excellent))" fillOpacity={0.08}
                                  label={{ value: m.band.label, position: 'insideTopLeft', fontSize: 9, fill: 'hsl(var(--muted-foreground))' }}
                                />
                              )}
                              <Line
                                type="monotone"
                                dataKey="value"
                                stroke="hsl(var(--category-skin))"
                                strokeWidth={2}
                                dot={{ r: 3 }}
                              />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
};
