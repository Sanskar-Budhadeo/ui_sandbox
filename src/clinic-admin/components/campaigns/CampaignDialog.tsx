import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FileText } from 'lucide-react';
import { toast } from 'sonner';
import TemplatePickerDialog from './TemplatePickerDialog';
import VariableReplacer from './VariableReplacer';
import { fetchSegmentCount } from '@/hooks/useSegmentCustomerCount';

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  clinicId: string;
  initial?: any;
  defaultChannel?: string;
}

const CAMPAIGN_TYPES = [
  { v: 'promotional', l: 'Promotional' },
  { v: 'service_reminder', l: 'Service Reminder' },
  { v: 'birthday', l: 'Birthday' },
  { v: 'anniversary', l: 'Anniversary' },
  { v: 'feedback', l: 'Feedback' },
];

export default function CampaignDialog({ open, onOpenChange, clinicId, initial, defaultChannel = 'sms' }: Props) {
  const qc = useQueryClient();
  const [tplOpen, setTplOpen] = useState(false);
  const [form, setForm] = useState<any>({
    title: '', channel: defaultChannel, campaign_type: 'promotional',
    template_id: null, template_content: '', variables: {},
    audience_segment_id: '', start_date: '', end_date: '',
    repetition: 'once', priority: 'normal', execution_time: '',
    reminder_duration_minutes: null, consent_acknowledged: false, notes: '',
  });

  useEffect(() => {
    if (initial) {
      setForm({
        title: initial.title || initial.name || '',
        channel: initial.channel || defaultChannel,
        campaign_type: initial.campaign_type || 'promotional',
        template_id: initial.template_id || null,
        template_content: initial.notes || '',
        variables: initial.variables || {},
        audience_segment_id: initial.audience_segment_id || '',
        start_date: initial.start_date || '',
        end_date: initial.end_date || '',
        repetition: initial.repetition || 'once',
        priority: initial.priority || 'normal',
        execution_time: initial.execution_time || '',
        reminder_duration_minutes: initial.reminder_duration_minutes ?? null,
        consent_acknowledged: !!initial.consent_acknowledged,
        notes: initial.notes || '',
      });
    } else {
      setForm((f: any) => ({ ...f, channel: defaultChannel }));
    }
  }, [initial, defaultChannel, open]);

  const { data: segments = [] } = useQuery({
    queryKey: ['patient-segments-list', clinicId],
    enabled: open && !!clinicId,
    queryFn: async () => {
      const { data } = await supabase.from('patient_segments').select('id, name, filter_json').eq('clinic_id', clinicId);
      return data || [];
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!form.title) throw new Error('Title required');
      if (!form.template_content) throw new Error('Template required');
      if (!form.consent_acknowledged) throw new Error('Please acknowledge customer consent');

      let target_count = 0;
      const seg = segments.find((s: any) => s.id === form.audience_segment_id);
      if (seg) {
        try { target_count = await fetchSegmentCount(clinicId, (seg.filter_json as any) || {}); } catch {}
      }

      const payload: any = {
        clinic_id: clinicId,
        name: form.title,
        title: form.title,
        channel: form.channel,
        campaign_type: form.campaign_type,
        template_id: form.template_id,
        audience_segment_id: form.audience_segment_id || null,
        start_date: form.start_date || null,
        end_date: form.end_date || null,
        repetition: form.repetition,
        priority: form.priority,
        execution_time: form.execution_time || null,
        reminder_duration_minutes: form.reminder_duration_minutes,
        consent_acknowledged: form.consent_acknowledged,
        variables: form.variables,
        notes: form.template_content,
        target_count,
        status: form.start_date ? 'scheduled' : 'draft',
      };

      if (initial?.id) {
        const { error } = await supabase.from('marketing_campaigns').update(payload).eq('id', initial.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('marketing_campaigns').insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(initial?.id ? 'Campaign updated' : 'Campaign created');
      qc.invalidateQueries({ queryKey: ['marketing-campaigns'] });
      onOpenChange(false);
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{initial?.id ? 'Edit' : 'Add'} {form.channel.toUpperCase()} Campaign</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Title *</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div>
              <Label>Campaign Type</Label>
              <Select value={form.campaign_type} onValueChange={(v) => setForm({ ...form, campaign_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CAMPAIGN_TYPES.map((t) => <SelectItem key={t.v} value={t.v}>{t.l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Channel</Label>
              <Select value={form.channel} onValueChange={(v) => setForm({ ...form, channel: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="sms">SMS</SelectItem>
                  <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button variant="outline" className="w-full" onClick={() => setTplOpen(true)}>
                <FileText className="h-4 w-4 mr-2" />Select Template
              </Button>
            </div>
          </div>

          <div>
            <Label>Template Content *</Label>
            <Textarea
              rows={4}
              value={form.template_content}
              onChange={(e) => setForm({ ...form, template_content: e.target.value })}
              placeholder="Pick a template or type your message…"
            />
            <p className="text-xs text-muted-foreground mt-1">
              {form.template_content.length} chars · ~{Math.ceil((form.template_content.length || 1) / 160)} SMS credit(s)
            </p>
          </div>

          <VariableReplacer
            content={form.template_content}
            variables={form.variables}
            onChange={({ content, variables }) => setForm({ ...form, template_content: content, variables })}
          />

          <div>
            <Label>Target Segment</Label>
            <Select value={form.audience_segment_id || 'none'} onValueChange={(v) => setForm({ ...form, audience_segment_id: v === 'none' ? '' : v })}>
              <SelectTrigger><SelectValue placeholder="All patients" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">All patients</SelectItem>
                {segments.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div><Label>Start Date</Label><Input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></div>
            <div><Label>End Date</Label><Input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></div>
            <div><Label>Execution Time</Label><Input type="time" value={form.execution_time} onChange={(e) => setForm({ ...form, execution_time: e.target.value })} /></div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Repetition</Label>
              <Select value={form.repetition} onValueChange={(v) => setForm({ ...form, repetition: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="once">Once</SelectItem>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Priority</Label>
              <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {form.campaign_type === 'service_reminder' && (
            <div>
              <Label>Reminder Duration (minutes before)</Label>
              <Input type="number" value={form.reminder_duration_minutes ?? ''}
                onChange={(e) => setForm({ ...form, reminder_duration_minutes: e.target.value ? Number(e.target.value) : null })} />
            </div>
          )}

          <label className="flex items-start gap-2 p-3 border rounded-md bg-muted/30 cursor-pointer">
            <Checkbox checked={form.consent_acknowledged} onCheckedChange={(v) => setForm({ ...form, consent_acknowledged: !!v })} />
            <span className="text-xs text-muted-foreground">
              I confirm customers have given consent for marketing messages. My business accepts full NDNC responsibility;
              non-compliance may attract a penalty of ₹25,000 and account suspension.
            </span>
          </label>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending || !form.consent_acknowledged}>Save</Button>
        </DialogFooter>

        <TemplatePickerDialog
          open={tplOpen}
          onOpenChange={setTplOpen}
          clinicId={clinicId}
          channel={form.channel}
          onPick={(t) => setForm({ ...form, template_id: t.id, template_content: t.template_content })}
        />
      </DialogContent>
    </Dialog>
  );
}
