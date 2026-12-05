import { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Loader2, RefreshCw, XCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';

interface KeyResult { name: string; label: string; ok: boolean; status: number; detail: string; usesCredits: boolean; editable: boolean; latencyMs?: number; creditExhausted?: boolean; topUpUrl?: string }

export default function ApiKeyHealth() {
  const [results, setResults] = useState<KeyResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [checkedAt, setCheckedAt] = useState<string>();
  const [editing, setEditing] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);

  const run = async () => {
    setLoading(true);
    const { data, error } = await supabase.functions.invoke('api-key-health', { body: { action: 'test' } });
    setLoading(false);
    if (error) return toast.error('Could not run key tests');
    setResults(data.results); setCheckedAt(data.checkedAt);
  };
  useEffect(() => { run(); }, []);

  const save = async (name: string) => {
    setSaving(true);
    const { data, error } = await supabase.functions.invoke('api-key-health', { body: { action: 'save', name, value } });
    setSaving(false);
    if (error || data?.error) {
      let msg = data?.error;
      try { msg = msg || (await (error as any)?.context?.json())?.error; } catch { /* ignore */ }
      return toast.error(msg || 'Save failed');
    }
    toast.success('New key tested and saved. It applies to services within a minute.');
    setEditing(null); setValue(''); run();
  };

  const failed = results.filter((r) => !r.ok).length;
  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2"><KeyRound className="h-6 w-6 text-primary" />API Key Health</h1>
          <p className="text-sm text-muted-foreground">Live test of every paid/third-party key. {checkedAt && `Last checked ${new Date(checkedAt).toLocaleTimeString()}`}</p>
        </div>
        <div className="flex items-center gap-2">
          {results.length > 0 && <Badge variant={failed ? 'destructive' : 'default'}>{failed ? `${failed} failing` : 'All working'}</Badge>}
          <Button onClick={run} disabled={loading}>{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}<span className="ml-2">Test all</span></Button>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {results.map((r) => (
          <Card key={r.name} className={r.ok ? '' : 'border-destructive/50'}>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center justify-between text-base">
                <span>{r.label}</span>
                {r.ok ? <CheckCircle2 className="h-5 w-5 text-primary" /> : <XCircle className="h-5 w-5 text-destructive" />}
              </CardTitle>
              <p className="text-xs font-mono text-muted-foreground">{r.name}</p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2 text-xs">
                {r.usesCredits && <Badge variant="outline">Uses credits</Badge>}
                {r.creditExhausted && <Badge variant="destructive">Credits depleted</Badge>}
                {r.status > 0 && <Badge variant="secondary">HTTP {r.status}</Badge>}
                {r.latencyMs != null && <Badge variant="secondary">{r.latencyMs} ms</Badge>}
              </div>
              <p className={`text-sm break-words ${r.ok ? 'text-muted-foreground' : 'text-destructive'}`}>{r.detail}</p>
              {r.creditExhausted && r.topUpUrl && (
                <Button asChild size="sm" variant="outline"><a href={r.topUpUrl} target="_blank" rel="noopener noreferrer">Top up credits</a></Button>
              )}
              {r.editable && (editing === r.name ? (
                <div className="space-y-2">
                  <Input type="password" autoComplete="off" placeholder="Paste new key" value={value} onChange={(e) => setValue(e.target.value)} />
                  <div className="flex gap-2">
                    <Button size="sm" disabled={!value || saving} onClick={() => save(r.name)}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Test & save</Button>
                    <Button size="sm" variant="ghost" onClick={() => { setEditing(null); setValue(''); }}>Cancel</Button>
                  </div>
                </div>
              ) : (
                <Button size="sm" variant={r.ok ? 'outline' : 'default'} onClick={() => { setEditing(r.name); setValue(''); }}>Replace key</Button>
              ))}
            </CardContent>
          </Card>
        ))}
        {loading && !results.length && <p className="text-sm text-muted-foreground">Testing keys…</p>}
      </div>
    </div>
  );
}
