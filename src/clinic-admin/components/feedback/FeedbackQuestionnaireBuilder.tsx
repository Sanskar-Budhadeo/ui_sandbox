import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, ArrowUp, ArrowDown, Loader2, GripVertical, Star } from 'lucide-react';
import { MasterBulkImportButton } from '@/components/bulk-upload';

export type FeedbackQuestionType = 'rating' | 'nps' | 'yes_no' | 'single_choice' | 'multi_choice' | 'text';

export interface FeedbackQuestion {
  id: string;
  clinic_id: string;
  question_text: string;
  question_type: FeedbackQuestionType;
  options: string[];
  is_required: boolean;
  sequence: number;
  is_active: boolean;
}

const TYPE_LABEL: Record<FeedbackQuestionType, string> = {
  rating: 'Star Rating (1-5)',
  nps: 'NPS (0-10)',
  yes_no: 'Yes / No',
  single_choice: 'Single Choice',
  multi_choice: 'Multi Choice',
  text: 'Text Answer',
};

interface Props {
  clinicId: string;
}

export function FeedbackQuestionnaireBuilder({ clinicId }: Props) {
  const [items, setItems] = useState<FeedbackQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<FeedbackQuestion | null>(null);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('feedback_questions' as any)
      .select('*')
      .eq('clinic_id', clinicId)
      .order('sequence', { ascending: true });
    if (error) {
      toast.error('Failed to load questions');
      setLoading(false);
      return;
    }
    setItems(((data as any[]) || []).map((r) => ({
      ...r,
      options: Array.isArray(r.options) ? r.options : [],
    })));
    setLoading(false);
  };

  useEffect(() => {
    if (clinicId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clinicId]);

  const openAdd = () => {
    setEditing({
      id: '',
      clinic_id: clinicId,
      question_text: '',
      question_type: 'rating',
      options: [],
      is_required: true,
      sequence: (items[items.length - 1]?.sequence ?? -1) + 1,
      is_active: true,
    });
    setDialogOpen(true);
  };

  const openEdit = (q: FeedbackQuestion) => {
    setEditing({ ...q });
    setDialogOpen(true);
  };

  const remove = async (q: FeedbackQuestion) => {
    if (!confirm(`Delete question "${q.question_text}"?`)) return;
    const { error } = await supabase.from('feedback_questions' as any).delete().eq('id', q.id);
    if (error) return toast.error('Delete failed');
    toast.success('Question deleted');
    load();
  };

  const move = async (q: FeedbackQuestion, dir: -1 | 1) => {
    const idx = items.findIndex((i) => i.id === q.id);
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= items.length) return;
    const other = items[swapIdx];
    const a = supabase.from('feedback_questions' as any).update({ sequence: other.sequence }).eq('id', q.id);
    const b = supabase.from('feedback_questions' as any).update({ sequence: q.sequence }).eq('id', other.id);
    await Promise.all([a, b]);
    load();
  };

  const save = async () => {
    if (!editing) return;
    if (!editing.question_text.trim()) return toast.error('Question text is required');
    if (['single_choice', 'multi_choice'].includes(editing.question_type) && editing.options.filter(Boolean).length < 2) {
      return toast.error('Add at least 2 options');
    }
    const payload = {
      clinic_id: clinicId,
      question_text: editing.question_text.trim(),
      question_type: editing.question_type,
      options: editing.options.filter(Boolean),
      is_required: editing.is_required,
      sequence: editing.sequence,
      is_active: editing.is_active,
    };
    if (editing.id) {
      const { error } = await supabase.from('feedback_questions' as any).update(payload).eq('id', editing.id);
      if (error) return toast.error('Save failed: ' + error.message);
    } else {
      const { error } = await supabase.from('feedback_questions' as any).insert(payload);
      if (error) return toast.error('Save failed: ' + error.message);
    }
    toast.success('Saved');
    setDialogOpen(false);
    setEditing(null);
    load();
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle className="text-base">Feedback Questionnaire</CardTitle>
            <CardDescription>Define the questions patients see on the feedback form</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <MasterBulkImportButton entity="feedback_question" clinicId={clinicId} onComplete={load} />
            <Button onClick={openAdd} size="sm">
              <Plus className="h-4 w-4 mr-1" /> Add Question
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No questions yet. Click "Add Question" to build your form.
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {items.map((q, idx) => (
                <li key={q.id} className="flex items-center gap-3 p-3">
                  <GripVertical className="h-4 w-4 text-muted-foreground/40 shrink-0" />
                  <div className="flex flex-col gap-1 shrink-0">
                    <Button variant="ghost" size="icon" className="h-6 w-6" disabled={idx === 0} onClick={() => move(q, -1)}>
                      <ArrowUp className="h-3 w-3" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-6 w-6" disabled={idx === items.length - 1} onClick={() => move(q, 1)}>
                      <ArrowDown className="h-3 w-3" />
                    </Button>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium">{idx + 1}. {q.question_text}</span>
                      <Badge variant="outline" className="text-xs">{TYPE_LABEL[q.question_type]}</Badge>
                      {q.is_required && <Badge variant="secondary" className="text-xs">Required</Badge>}
                      {!q.is_active && <Badge className="text-xs bg-muted text-muted-foreground">Inactive</Badge>}
                    </div>
                    {q.options.length > 0 && (
                      <p className="text-xs text-muted-foreground mt-1 truncate">{q.options.join(' • ')}</p>
                    )}
                  </div>
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(q)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-scoring-poor" onClick={() => remove(q)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Live preview */}
      {items.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Form Preview</CardTitle>
            <CardDescription>How patients will see this questionnaire</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {items.filter((i) => i.is_active).map((q, idx) => (
              <div key={q.id} className="space-y-2">
                <Label className="text-sm">
                  {idx + 1}. {q.question_text}
                  {q.is_required && <span className="text-scoring-poor"> *</span>}
                </Label>
                {q.question_type === 'rating' && (
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} className="h-6 w-6 text-muted-foreground/30" />
                    ))}
                  </div>
                )}
                {q.question_type === 'nps' && (
                  <div className="flex gap-1 flex-wrap">
                    {Array.from({ length: 11 }, (_, i) => (
                      <div key={i} className="h-7 w-7 border border-border rounded text-xs flex items-center justify-center text-muted-foreground">{i}</div>
                    ))}
                  </div>
                )}
                {q.question_type === 'yes_no' && (
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" disabled>Yes</Button>
                    <Button variant="outline" size="sm" disabled>No</Button>
                  </div>
                )}
                {(q.question_type === 'single_choice' || q.question_type === 'multi_choice') && (
                  <div className="flex flex-wrap gap-2">
                    {q.options.map((o, i) => (
                      <Badge key={i} variant="outline">{o}</Badge>
                    ))}
                  </div>
                )}
                {q.question_type === 'text' && <Textarea disabled placeholder="Patient answer..." rows={2} />}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Add/Edit dialog */}
      <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) setEditing(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing?.id ? 'Edit Question' : 'Add Question'}</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>Question</Label>
                <Textarea
                  value={editing.question_text}
                  onChange={(e) => setEditing({ ...editing, question_text: e.target.value })}
                  placeholder="e.g., How would you rate the doctor's consultation?"
                  rows={2}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Type</Label>
                  <Select
                    value={editing.question_type}
                    onValueChange={(v) => setEditing({ ...editing, question_type: v as FeedbackQuestionType })}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(TYPE_LABEL).map(([v, l]) => (
                        <SelectItem key={v} value={v}>{l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Sequence</Label>
                  <Input
                    type="number"
                    value={editing.sequence}
                    onChange={(e) => setEditing({ ...editing, sequence: Number(e.target.value) })}
                  />
                </div>
              </div>

              {(editing.question_type === 'single_choice' || editing.question_type === 'multi_choice') && (
                <div className="space-y-1.5">
                  <Label>Options (one per line)</Label>
                  <Textarea
                    rows={4}
                    value={editing.options.join('\n')}
                    onChange={(e) => setEditing({ ...editing, options: e.target.value.split('\n') })}
                    placeholder={'Option 1\nOption 2\nOption 3'}
                  />
                </div>
              )}

              <div className="flex items-center justify-between">
                <Label className="text-sm">Required</Label>
                <Switch checked={editing.is_required} onCheckedChange={(v) => setEditing({ ...editing, is_required: v })} />
              </div>
              <div className="flex items-center justify-between">
                <Label className="text-sm">Active</Label>
                <Switch checked={editing.is_active} onCheckedChange={(v) => setEditing({ ...editing, is_active: v })} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={save}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
