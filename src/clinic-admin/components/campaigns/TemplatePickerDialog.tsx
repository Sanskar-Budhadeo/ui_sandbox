import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Copy, Search } from 'lucide-react';

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  clinicId: string;
  channel: string;
  onPick: (tpl: { id: string; template_name: string; template_content: string; subject?: string | null }) => void;
}

export default function TemplatePickerDialog({ open, onOpenChange, clinicId, channel, onPick }: Props) {
  const [q, setQ] = useState('');
  const { data: templates = [] } = useQuery({
    queryKey: ['message-templates', clinicId, channel],
    enabled: open && !!clinicId,
    queryFn: async () => {
      const { data } = await supabase
        .from('message_templates')
        .select('id, template_name, template_content, subject, channel, template_type, is_active')
        .eq('clinic_id', clinicId)
        .eq('channel', channel)
        .eq('is_active', true)
        .order('template_name');
      return data || [];
    },
  });

  const filtered = templates.filter((t: any) =>
    !q || t.template_name.toLowerCase().includes(q.toLowerCase()) ||
    t.template_content.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>Marketing Templates ({channel.toUpperCase()})</DialogTitle></DialogHeader>
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search templates…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="max-h-96 overflow-y-auto space-y-2 mt-2">
          {filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No templates found.</p>
          ) : filtered.map((t: any) => (
            <div key={t.id} className="border rounded-md p-3 hover:bg-muted/50">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-medium text-sm truncate">{t.template_name}</p>
                    <Badge variant="outline" className="text-[10px]">{t.template_type}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground whitespace-pre-wrap line-clamp-3">{t.template_content}</p>
                </div>
                <Button size="sm" onClick={() => { onPick(t); onOpenChange(false); }}>
                  <Copy className="h-3.5 w-3.5 mr-1" />Copy
                </Button>
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
