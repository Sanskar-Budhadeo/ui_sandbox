import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { DataPagination } from '@/components/ui/data-pagination';
import { Plus, Pencil, Trash2, Search, MessageSquare, Mail, Phone } from 'lucide-react';
import { toast } from 'sonner';
import { WhatsAppTemplatesEditor } from '@/components/whatsapp/WhatsAppTemplatesEditor';

const CHANNELS = [
  { value: 'sms', label: 'SMS', icon: Phone },
  { value: 'email', label: 'Email', icon: Mail },
  { value: 'whatsapp', label: 'WhatsApp', icon: MessageSquare },
];

const MessageTemplateManagement = () => {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [channelFilter, setChannelFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  
  const [formData, setFormData] = useState({
    template_name: '',
    template_type: 'appointment_reminder',
    channel: 'sms',
    subject: '',
    template_content: '',
    is_active: true,
  });

  const { data: templates = [], isLoading } = useQuery({
    queryKey: ['message-templates-admin'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('message_templates')
        .select('*')
        .is('clinic_id', null)
        .order('template_name');
      if (error) throw error;
      return data || [];
    },
  });

  const filteredTemplates = templates.filter(t => {
    const matchesSearch = t.template_name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesChannel = channelFilter === 'all' || t.channel === channelFilter;
    return matchesSearch && matchesChannel;
  });

  const paginatedTemplates = filteredTemplates.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData & { id?: string }) => {
      const payload: any = {
        template_name: data.template_name,
        template_type: data.template_type,
        channel: data.channel,
        subject: data.subject || null,
        template_content: data.template_content,
        is_active: data.is_active,
        clinic_id: null,
      };
      if (data.id) {
        const { error } = await supabase.from('message_templates').update(payload).eq('id', data.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('message_templates').insert([payload]);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['message-templates-admin'] });
      toast.success(editingTemplate ? 'Template updated' : 'Template created');
      setIsDialogOpen(false);
    },
    onError: (error) => toast.error('Failed to save: ' + error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('message_templates').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['message-templates-admin'] });
      toast.success('Template deleted');
    },
  });

  const handleOpenDialog = (template?: any) => {
    if (template) {
      setEditingTemplate(template);
      setFormData({
        template_name: template.template_name,
        template_type: template.template_type || 'appointment_reminder',
        channel: template.channel,
        subject: template.subject || '',
        template_content: template.template_content,
        is_active: template.is_active,
      });
    } else {
      setEditingTemplate(null);
      setFormData({ template_name: '', template_type: 'appointment_reminder', channel: 'sms', subject: '', template_content: '', is_active: true });
    }
    setIsDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      <WhatsAppTemplatesEditor clinicId={null} />
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Message Templates</h1>
          <p className="text-muted-foreground">Manage SMS, Email, and WhatsApp templates</p>
        </div>
        <Button onClick={() => handleOpenDialog()}><Plus className="h-4 w-4 mr-2" />Add Template</Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <CardTitle className="flex items-center gap-2"><MessageSquare className="h-5 w-5" />Templates ({filteredTemplates.length})</CardTitle>
            <div className="flex items-center gap-3">
              <Select value={channelFilter} onValueChange={setChannelFilter}>
                <SelectTrigger className="w-36"><SelectValue placeholder="Channel" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Channels</SelectItem>
                  {CHANNELS.map(ch => <SelectItem key={ch.value} value={ch.value}>{ch.label}</SelectItem>)}
                </SelectContent>
              </Select>
              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9" />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? <div className="text-center py-8">Loading...</div> : paginatedTemplates.length === 0 ? <div className="text-center py-8 text-muted-foreground">No templates found</div> : (
            <>
              <ScrollArea className="w-full"><div className="min-w-[700px]">
                <Table>
                  <TableHeader><TableRow>
                    <TableHead>Name</TableHead><TableHead>Channel</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {paginatedTemplates.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell className="font-medium">{t.template_name}</TableCell>
                        <TableCell><Badge variant="outline" className="capitalize">{t.channel}</Badge></TableCell>
                        <TableCell><Badge variant={t.is_active ? 'default' : 'secondary'}>{t.is_active ? 'Active' : 'Inactive'}</Badge></TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" onClick={() => handleOpenDialog(t)}><Pencil className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => confirm('Delete?') && deleteMutation.mutate(t.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div><ScrollBar orientation="horizontal" /></ScrollArea>
              <DataPagination currentPage={currentPage} totalItems={filteredTemplates.length} pageSize={pageSize} onPageChange={setCurrentPage} onPageSizeChange={(s) => { setPageSize(s); setCurrentPage(1); }} />
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editingTemplate ? 'Edit' : 'Create'} Template</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2"><Label>Template Name *</Label><Input value={formData.template_name} onChange={(e) => setFormData({ ...formData, template_name: e.target.value })} /></div>
            <div className="space-y-2"><Label>Channel</Label>
              <Select value={formData.channel} onValueChange={(v) => setFormData({ ...formData, channel: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CHANNELS.map(ch => <SelectItem key={ch.value} value={ch.value}>{ch.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {formData.channel === 'email' && <div className="space-y-2"><Label>Subject</Label><Input value={formData.subject} onChange={(e) => setFormData({ ...formData, subject: e.target.value })} /></div>}
            <div className="space-y-2"><Label>Message *</Label><Textarea value={formData.template_content} onChange={(e) => setFormData({ ...formData, template_content: e.target.value })} rows={5} /></div>
            <div className="flex items-center justify-between"><Label>Active</Label><Switch checked={formData.is_active} onCheckedChange={(c) => setFormData({ ...formData, is_active: c })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
            <Button onClick={() => saveMutation.mutate(editingTemplate ? { ...formData, id: editingTemplate.id } : formData)} disabled={saveMutation.isPending}>{saveMutation.isPending ? 'Saving...' : 'Save'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default MessageTemplateManagement;
