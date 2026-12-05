import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Search, Loader2 } from 'lucide-react';

export function DiagnosisPicker({ onSelect, mappedNames = [] }: { onSelect: (description: string, code: string) => void; mappedNames?: string[] }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<{ icd_code: string; description: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const [container, setContainer] = useState<HTMLElement>();
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      const q = search.trim().replace(/[^\p{L}\p{N}\s.-]/gu, '').slice(0, 100);
      let query = supabase.from('icd_codes').select('icd_code,description').eq('is_active', true).order('description').limit(60);
      if (q) query = query.or(`description.ilike.%${q}%,icd_code.ilike.%${q}%`);
      let diseaseQuery = supabase.from('diseases').select('label,icd10').eq('is_active', true).order('label').limit(60);
      if (q) diseaseQuery = diseaseQuery.or(`label.ilike.%${q}%,icd10.ilike.%${q}%`);
      const [codes, diseases] = await Promise.all([query, diseaseQuery]);
      const combined = [...mappedNames.filter(name => name.toLowerCase().includes(q.toLowerCase())).map(description => ({description,icd_code:''})), ...(diseases.data || []).map(d => ({description:d.label,icd_code:d.icd10 || ''})), ...(codes.data || [])];
      const unique = new Map<string, {description:string;icd_code:string}>();
      combined.forEach(row => { const key = row.description.toLowerCase(); if (!unique.has(key) || row.icd_code) unique.set(key,row); });
      if (!cancelled) { setRows([...unique.values()]); setFailed(!!codes.error && !!diseases.error); setLoading(false); }
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [open, search, JSON.stringify(mappedNames)]);
  return <Popover open={open} onOpenChange={v => { setOpen(v); if (v) setContainer(trigger.current?.closest<HTMLElement>('[role="dialog"]') || undefined); }}>
    <PopoverTrigger asChild><Button ref={trigger} type="button" variant="outline" size="sm" className="gap-2"><Search className="h-4 w-4" />Search diagnosis</Button></PopoverTrigger>
    <PopoverContent container={container} className="w-80 max-w-[calc(100vw-2rem)] p-0">
      <Command shouldFilter={false}><CommandInput value={search} onValueChange={setSearch} placeholder="Diagnosis or ICD code" /><CommandList>
        {loading ? <div className="p-4"><Loader2 className="h-4 w-4 animate-spin" /></div> : failed ? <p role="alert" className="p-4 text-sm">Diagnosis search unavailable. Try again.</p> : !rows.length ? <p className="p-4 text-sm text-muted-foreground">No matching diagnoses</p> : rows.map(row => <CommandItem key={`${row.description}-${row.icd_code}`} value={`${row.description}-${row.icd_code}`} onSelect={() => { onSelect(row.description, row.icd_code); setOpen(false); }}><span className="flex-1">{row.description}</span><span className="ml-2 text-xs text-muted-foreground">{row.icd_code}</span></CommandItem>)}
        {search.trim() && <CommandItem value={`custom-${search}`} onSelect={() => { onSelect(search.trim(), ''); setOpen(false); }}>Use “{search.trim()}”</CommandItem>}
      </CommandList></Command>
    </PopoverContent>
  </Popover>;
}