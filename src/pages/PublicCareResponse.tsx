import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CheckCircle2 } from 'lucide-react';

async function call(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('public-care-response', { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const detail = await error.context.json().catch(() => null);
      throw new Error(detail?.error || 'This link is unavailable');
    }
    throw error;
  }
  return data;
}
export default function PublicCareResponse() {
  const { token } = useParams();
  const [date, setDate] = useState('');
  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const load = useQuery({ queryKey: ['public-care', token], queryFn: () => call({ token, action: 'load' }), retry: false });
  const send = useMutation({ mutationFn: (action: string) => call({ token, action, ...(action === 'reschedule' ? { date } : {}), ...(action === 'feedback' ? { rating, comment } : {}) }) });
  const done = send.isSuccess || load.data?.completed;
  return <main className="min-h-screen bg-background px-4 py-10 text-foreground"><div className="mx-auto max-w-lg space-y-6">
    {load.data?.clinic?.logo_url && <img src={load.data.clinic.logo_url} alt="Clinic logo" className="h-16 max-w-full object-contain" />}
    <h1 className="text-2xl font-semibold">{load.data?.clinic?.clinic_name || 'Patient response'}</h1>
    {load.isLoading ? <p>Loading…</p> : load.error ? <p role="alert">{load.error.message}</p> : done ? <div className="space-y-3"><CheckCircle2 className="h-10 w-10 text-primary" /><h2 className="text-xl">Thank you. Your response has been received.</h2>{load.data?.kind === 'followup' && <p className="text-muted-foreground">The clinic team will contact you to arrange your appointment.</p>}</div> : load.data?.kind === 'followup' ? <div className="space-y-4"><h2 className="text-xl">Follow-up due {load.data.due_date}</h2><Button className="w-full" disabled={send.isPending} onClick={() => send.mutate('confirm')}>Confirm follow-up</Button><Label htmlFor="requested-date">Request another date</Label><Input id="requested-date" type="date" min={new Date().toLocaleDateString('en-CA')} value={date} onChange={e => setDate(e.target.value)} /><Button variant="outline" className="w-full" disabled={!date || send.isPending} onClick={() => send.mutate('reschedule')}>Request reschedule</Button></div> : <div className="space-y-4"><h2 className="text-xl">How likely are you to recommend this clinic?</h2><div className="grid grid-cols-6 gap-2">{Array.from({ length: 11 }, (_, n) => <Button key={n} variant={rating === n ? 'default' : 'outline'} aria-pressed={rating === n} onClick={() => setRating(n)}>{n}</Button>)}</div><div className="flex justify-between text-sm text-muted-foreground"><span>Not likely</span><span>Very likely</span></div><Label htmlFor="care-comment">Comments (optional)</Label><Textarea id="care-comment" maxLength={2000} value={comment} onChange={e => setComment(e.target.value)} /><Button className="w-full" disabled={rating === null || send.isPending} onClick={() => send.mutate('feedback')}>Submit feedback</Button></div>}
    {send.error && <p role="alert" className="text-destructive">{send.error.message}</p>}
    {load.data?.clinic?.phone && <p className="text-sm text-muted-foreground">For medical concerns, contact the clinic: <a href={`tel:${load.data.clinic.phone}`} className="text-primary">{load.data.clinic.phone}</a></p>}
  </div></main>;
}