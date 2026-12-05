import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { UnifiedClinicWhatsAppHub } from '@/components/whatsapp/UnifiedClinicWhatsAppHub';

export default function ClinicWhatsAppManager() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const clinics = useQuery({ queryKey: ['whatsapp-manager-clinics', search], queryFn: async () => {
    let query = supabase.from('clinics').select('id, clinic_name').order('clinic_name').limit(100);
    if (search.trim()) query = query.ilike('clinic_name', `%${search.trim().replace(/[%_]/g, '')}%`);
    const { data, error } = await query;
    if (error) throw error;
    return data;
  }});
  const clinicId = params.get('clinic') || '';
  return <div className="min-w-0 space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold">WhatsApp & AI Clinic Manager</h1><div className="flex flex-wrap gap-2"><Button asChild variant="outline" size="sm"><Link to="/admin/whatsapp-partner">Fleet</Link></Button><Button asChild variant="outline" size="sm"><Link to="/admin/anythingllm">All workspaces</Link></Button></div></header>
    <div className="flex flex-col gap-3 border-y border-border py-4 sm:flex-row">
      <Input aria-label="Search clinics" placeholder="Search clinics…" value={search} onChange={e => setSearch(e.target.value)} className="sm:max-w-xs"/>
      <Select value={clinicId} onValueChange={id => { const next = new URLSearchParams(params); next.set('clinic', id); setParams(next); }}><SelectTrigger aria-label="Select clinic" className="sm:max-w-sm"><SelectValue placeholder="Select clinic"/></SelectTrigger><SelectContent>{(clinics.data || []).map(c => <SelectItem key={c.id} value={c.id}>{c.clinic_name}</SelectItem>)}</SelectContent></Select>
    </div>
    {clinics.isError && <div role="alert" className="text-destructive">Could not load clinics. <Button variant="outline" onClick={() => void clinics.refetch()}>Retry</Button></div>}
    {!clinicId ? <p className="py-8 text-muted-foreground">{clinics.isPending ? 'Loading clinics…' : 'Select a clinic to manage WhatsApp and AI.'}</p> : <UnifiedClinicWhatsAppHub key={clinicId} clinicId={clinicId} admin/>}
  </div>;
}