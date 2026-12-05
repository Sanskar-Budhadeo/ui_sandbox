import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Save, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export function IntakeComplaintMapping({ clinicId, onPreview }: { clinicId: string | null; onPreview?: (form: any) => void }) {
  const client = useQueryClient();
  const [selectedId, setSelectedId] = useState('');
  const [complaints, setComplaints] = useState('');
  const query = useQuery({ queryKey: ['intake-form-templates', clinicId], enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase.from('intake_form_templates').select('*').eq('clinic_id', clinicId).order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const forms = (query.data ?? []).filter(f => f.is_active && Array.isArray(f.sections) && f.sections.length > 0);
  const general = forms.find(f => f.use_for_whatsapp);
  const mutation = useMutation({
    mutationFn: async ({ id, names, isGeneral }: { id: string; names: string[]; isGeneral: boolean }) => {
      if (!clinicId) throw new Error('Clinic unavailable');
      const { error } = await supabase.rpc('set_intake_form_routing', { p_clinic_id: clinicId, p_template_id: id, p_complaints: names, p_general: isGeneral });
      if (error) throw error;
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['intake-form-templates'] });
      void client.invalidateQueries({ queryKey: ['booking-complaints'] });
      toast.success('Intake mapping saved');
    }, onError: (e: Error) => toast.error(e.message),
  });
  return <section className="space-y-4 border-b border-border py-4">
    <h2 className="text-heading-sm">Appointment intake mapping</h2>
    {query.isError && <p role="alert" className="text-destructive">Forms could not be loaded.</p>}
    <div className="space-y-1.5 max-w-lg">
      <Label>General intake form</Label>
      <Select value={general?.id ?? 'builtin'} disabled={query.isLoading || mutation.isPending} onValueChange={id => {
        const form = id === 'builtin' ? general : forms.find(f => f.id === id);
        if (form) mutation.mutate({ id: form.id, names: form.complaint_names ?? [], isGeneral: id !== 'builtin' });
      }}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="builtin">Built-in general intake</SelectItem>{forms.map(f => <SelectItem key={f.id} value={f.id}>{f.form_name}</SelectItem>)}</SelectContent>
      </Select>
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1.5"><Label>Complaint-specific form</Label>
        <Select value={selectedId} onValueChange={id => { setSelectedId(id); setComplaints((forms.find(f => f.id === id)?.complaint_names ?? []).join(', ')); }}>
          <SelectTrigger><SelectValue placeholder="Choose intake form" /></SelectTrigger>
          <SelectContent>{forms.map(f => <SelectItem key={f.id} value={f.id}>{f.form_name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5"><Label htmlFor="mapped-complaints">Complaints (comma separated)</Label><Input id="mapped-complaints" value={complaints} onChange={e => setComplaints(e.target.value)} placeholder="Acne, Hair loss" disabled={!selectedId} /></div>
    </div>
    <Button disabled={!selectedId || mutation.isPending} onClick={() => mutation.mutate({ id: selectedId, names: complaints.split(',').map(n => n.trim()).filter(Boolean), isGeneral: general?.id === selectedId })}>
      {mutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />} Save mapping
    </Button>
    <div className="overflow-x-auto border border-border rounded-md"><Table>
      <TableHeader><TableRow><TableHead>Intake form</TableHead><TableHead>Mapped complaints</TableHead><TableHead>General fallback</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader>
      <TableBody>{forms.map(f => <TableRow key={f.id}>
        <TableCell className="font-medium">{f.form_name}</TableCell>
        <TableCell>{f.complaint_names?.join(', ') || '—'}</TableCell>
        <TableCell>{f.use_for_whatsapp ? 'Yes' : 'No'}</TableCell>
        <TableCell><div className="flex gap-2"><Button variant="outline" size="sm" onClick={() => { setSelectedId(f.id); setComplaints((f.complaint_names ?? []).join(', ')); }}>Edit mapping</Button>{onPreview && <Button variant="outline" size="sm" onClick={() => onPreview(f)}>Preview</Button>}</div></TableCell>
      </TableRow>)}{!forms.length && <TableRow><TableCell colSpan={4} className="text-muted-foreground">No active intake forms.</TableCell></TableRow>}</TableBody>
    </Table></div>
  </section>;
}