import { useEffect, useState } from 'react';
import { invokeWhatsApp } from '@/lib/invokeWhatsApp';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

type Row = { id: string; phone: string; patient_name: string | null; bot_opted_out: boolean; status: string };
export function PatientBotPreferences({ clinicId }: { clinicId: string }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setRows([]); setBusy(true); setError('');
    const timer = setTimeout(async () => {
      try {
        const { data, error } = await invokeWhatsApp('clinic-whatsapp-bot', { body: { action: 'preferences', clinic_id: clinicId, page, filter, search } });
        if (error) throw error;
        if (active) { setRows(data.conversations || []); setTotal(data.total || 0); }
      } catch (e) { if (active) setError(e instanceof Error ? e.message : 'Unable to load patient preferences'); }
      finally { if (active) setBusy(false); }
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [clinicId, page, filter, search, revision]);
  const toggle = async (row: Row, enabled: boolean) => {
    if (enabled && !window.confirm('Resume automatic bot replies for this patient?')) return;
    setBusy(true);
    try {
      const { error } = await invokeWhatsApp('clinic-whatsapp-bot', { body: { action: enabled ? 'release' : 'opt_out', clinic_id: clinicId, conversation_id: row.id } });
      if (error) throw error;
      setRevision(v => v + 1); toast.success(enabled ? 'Bot replies enabled' : 'Bot replies stopped; staff will handle this chat');
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not save preference'); setBusy(false); }
  };
  return <section className="space-y-4">
    <h2 className="text-lg font-semibold">Patient bot preferences</h2>
    <div className="flex flex-wrap gap-2">
      <Input className="max-w-sm" aria-label="Search patient bot preferences" placeholder="Patient name or phone" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} />
      <Select value={filter} onValueChange={v => { setFilter(v); setPage(0); }}><SelectTrigger className="w-48"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All patients</SelectItem><SelectItem value="out">Opted out</SelectItem><SelectItem value="in">Opted in</SelectItem><SelectItem value="human">Staff handling</SelectItem></SelectContent></Select>
      <Button variant="outline" size="icon" disabled={busy} aria-label="Refresh patient preferences" onClick={() => setRevision(v => v + 1)}><RefreshCw className="h-4 w-4" /></Button>
    </div>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    <div className="overflow-x-auto border border-border rounded-md"><table className="w-full text-sm"><thead className="bg-muted text-left"><tr><th className="p-3">Patient</th><th className="p-3">Bot consent</th><th className="p-3">Handling</th><th className="p-3">Bot replies</th></tr></thead><tbody>{rows.map(row => <tr key={row.id} className="border-t border-border"><td className="p-3">{row.patient_name || 'Unidentified patient'}<div className="text-muted-foreground">{row.phone}</div></td><td className="p-3">{row.bot_opted_out ? 'Opted out' : 'Opted in'}</td><td className="p-3">{row.status === 'human' ? 'Staff' : 'Bot'}</td><td className="p-3"><Switch aria-label={`Bot replies for ${row.patient_name || row.phone}`} checked={!row.bot_opted_out && row.status === 'bot'} disabled={busy} onCheckedChange={v => void toggle(row, v)} /></td></tr>)}{!rows.length && <tr><td colSpan={4} className="p-6 text-muted-foreground">{busy ? 'Loading…' : error ? 'Preferences unavailable' : 'No matching patients'}</td></tr>}</tbody></table></div>
    <div className="flex items-center justify-end gap-3"><span className="text-sm text-muted-foreground">{total} patients · Page {page + 1}</span><Button size="icon" variant="outline" aria-label="Previous patients" disabled={busy || page === 0} onClick={() => setPage(v => v - 1)}><ChevronLeft className="h-4 w-4" /></Button><Button size="icon" variant="outline" aria-label="Next patients" disabled={busy || (page + 1) * 25 >= total} onClick={() => setPage(v => v + 1)}><ChevronRight className="h-4 w-4" /></Button></div>
  </section>;
}