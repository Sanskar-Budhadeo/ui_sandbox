import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Trash2, Plus, Loader2, Languages } from 'lucide-react';
import { toast } from 'sonner';

interface Lang { id: string; code: string; name: string; native_name: string | null; is_active: boolean; sort_order: number }

export default function PrescriptionLanguageManagement() {
  const [rows, setRows] = useState<Lang[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ code: '', name: '', native_name: '' });
  const db = supabase as any;

  const load = async () => {
    setLoading(true);
    const { data, error } = await db.from('prescription_languages').select('*').order('sort_order').order('name');
    if (error) toast.error(error.message);
    setRows(data || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const add = async () => {
    const code = form.code.trim().toLowerCase();
    if (!code || !form.name.trim()) return toast.error('Enter a code and a name');
    const { error } = await db.from('prescription_languages').insert({
      code, name: form.name.trim(), native_name: form.native_name.trim() || null,
      sort_order: rows.length + 1,
    });
    if (error) return toast.error(error.message.includes('duplicate') ? 'That code already exists' : error.message);
    setForm({ code: '', name: '', native_name: '' });
    toast.success('Language added');
    load();
  };

  const toggle = async (l: Lang) => {
    const { error } = await db.from('prescription_languages').update({ is_active: !l.is_active }).eq('id', l.id);
    if (error) return toast.error(error.message);
    load();
  };

  const remove = async (l: Lang) => {
    if (!confirm(`Remove ${l.name}? Doctors will no longer see it.`)) return;
    const { error } = await db.from('prescription_languages').delete().eq('id', l.id);
    if (error) return toast.error(error.message);
    toast.success('Language removed');
    load();
  };

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <div className="flex items-center gap-2">
        <Languages className="h-5 w-5 text-primary" />
        <h1 className="text-xl font-semibold">Prescription Languages</h1>
      </div>
      <p className="text-sm text-muted-foreground">
        Languages doctors can pick when printing or sending a bilingual prescription. Medicine names always stay in English.
      </p>
      <Card>
        <CardHeader><CardTitle className="text-base">Add language</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <Input placeholder="Code (e.g. as)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
          <Input placeholder="Name (e.g. Assamese)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input placeholder="Native name (optional)" value={form.native_name} onChange={(e) => setForm({ ...form, native_name: e.target.value })} />
          <Button onClick={add} className="gap-1"><Plus className="h-4 w-4" /> Add</Button>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-0 divide-y divide-border">
          {loading ? (
            <div className="p-6 flex justify-center"><Loader2 className="h-4 w-4 animate-spin" /></div>
          ) : rows.length === 0 ? (
            <div className="p-6 text-sm text-muted-foreground text-center">No languages yet.</div>
          ) : rows.map((l) => (
            <div key={l.id} className="flex items-center justify-between p-3">
              <div>
                <div className="text-sm font-medium">{l.name} {l.native_name && <span className="text-muted-foreground">· {l.native_name}</span>}</div>
                <div className="text-xs text-muted-foreground">Code: {l.code}</div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Switch checked={l.is_active} onCheckedChange={() => toggle(l)} /> {l.is_active ? 'Visible' : 'Hidden'}
                </div>
                <Button size="icon" variant="ghost" onClick={() => remove(l)} aria-label={`Remove ${l.name}`}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
