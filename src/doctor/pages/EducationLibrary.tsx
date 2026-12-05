import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Plus, Search, BookOpen, Edit, Trash2, Eye, Send } from 'lucide-react';
import { EducationContentForm, EducationFormData } from '@/doctor/components/education/EducationContentForm';
import { SafeMarkdown } from '@/components/ui/SafeMarkdown';

interface EducationItem {
  id: string;
  title: string;
  category: string;
  content_type: string;
  body: string;
  summary: string | null;
  trigger_conditions: string[];
  language: string;
  translations: Record<string, any>;
  media_urls: string[];
  is_active: boolean;
  created_at: string;
}

const CATEGORIES = [
  'All', 'Acne', 'Hair Loss', 'Pigmentation', 'Eczema', 'Psoriasis',
  'Contact Dermatitis', 'Anti-Aging', 'Post-Procedure', 'General Skin Care',
  'Fungal Infections', 'Vitiligo', 'Rosacea', 'Warts', 'Other'
];

const EducationLibrary: React.FC = () => {
  const { clinic } = useClinic();
  const { doctorProfile } = useDoctorAuth();
  const clinicId = clinic?.id;
  const doctorId = doctorProfile?.user_id;
  const [items, setItems] = useState<EducationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState<EducationItem | null>(null);
  const [previewItem, setPreviewItem] = useState<EducationItem | null>(null);
  const [saving, setSaving] = useState(false);

  const fetchItems = async () => {
    if (!clinicId) return;
    setLoading(true);
    const { data } = await supabase
      .from('education_content')
      .select('*')
      .eq('clinic_id', clinicId)
      .order('created_at', { ascending: false });
    setItems((data as EducationItem[]) || []);
    setLoading(false);
  };

  useEffect(() => { fetchItems(); }, [clinicId]);

  const filtered = items.filter(i => {
    if (categoryFilter !== 'All' && i.category !== categoryFilter) return false;
    if (search && !i.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const handleSave = async (formData: EducationFormData) => {
    if (!clinicId) return;
    setSaving(true);
    try {
      const payload = {
        clinic_id: clinicId,
        title: formData.title,
        category: formData.category,
        content_type: formData.content_type,
        body: formData.body,
        summary: formData.summary || null,
        trigger_conditions: formData.trigger_conditions,
        language: formData.language,
        translations: formData.translations as any,
        media_urls: formData.media_urls,
        is_active: formData.is_active,
        created_by: doctorId,
      };

      if (editItem) {
        const { error } = await supabase.from('education_content').update(payload).eq('id', editItem.id);
        if (error) throw error;
        toast.success('Content updated');
      } else {
        const { error } = await supabase.from('education_content').insert(payload);
        if (error) throw error;
        toast.success('Content created');
      }

      setShowForm(false);
      setEditItem(null);
      fetchItems();
    } catch (err: any) {
      toast.error(err.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this education content?')) return;
    const { error } = await supabase.from('education_content').delete().eq('id', id);
    if (error) toast.error('Failed to delete');
    else { toast.success('Deleted'); fetchItems(); }
  };

  return (
    <div className="space-y-6 w-full">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">
            <BookOpen className="h-6 w-6 text-primary" />
            Education Library
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Create and manage patient education content with auto-triggers and WhatsApp delivery.</p>
        </div>
        <Button onClick={() => { setEditItem(null); setShowForm(true); }}>
          <Plus className="h-4 w-4 mr-1" /> New Content
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search content..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Content List */}
      {loading ? (
        <p className="text-muted-foreground text-center py-12">Loading...</p>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 space-y-2">
          <BookOpen className="h-10 w-10 mx-auto text-muted-foreground/50" />
          <p className="text-muted-foreground">No education content yet. Create your first article.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map(item => (
            <Card key={item.id} variant="default">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <CardTitle className="text-base line-clamp-1">{item.title}</CardTitle>
                    <div className="flex gap-1.5">
                      <Badge variant="outline" className="text-xs">{item.category}</Badge>
                      <Badge variant="secondary" className="text-xs capitalize">{item.content_type}</Badge>
                    </div>
                  </div>
                  {!item.is_active && <Badge variant="destructive" className="text-xs">Inactive</Badge>}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {item.summary && <p className="text-xs text-muted-foreground line-clamp-2">{item.summary}</p>}
                {item.trigger_conditions.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {item.trigger_conditions.map(t => (
                      <Badge key={t} variant="outline" className="text-[10px] bg-primary/5">{t}</Badge>
                    ))}
                  </div>
                )}
                <div className="flex gap-1.5 pt-1">
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setPreviewItem(item)}><Eye className="h-3.5 w-3.5" /></Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditItem(item); setShowForm(true); }}><Edit className="h-3.5 w-3.5" /></Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDelete(item.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={showForm} onOpenChange={v => { if (!v) { setShowForm(false); setEditItem(null); } }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editItem ? 'Edit Content' : 'Create Education Content'}</DialogTitle>
          </DialogHeader>
          <EducationContentForm
            initialData={editItem ? {
              title: editItem.title,
              category: editItem.category,
              content_type: editItem.content_type,
              body: editItem.body,
              summary: editItem.summary || '',
              trigger_conditions: editItem.trigger_conditions,
              language: editItem.language,
              translations: editItem.translations as any,
              media_urls: editItem.media_urls,
              is_active: editItem.is_active,
            } : undefined}
            onSubmit={handleSave}
            onCancel={() => { setShowForm(false); setEditItem(null); }}
            saving={saving}
          />
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={!!previewItem} onOpenChange={() => setPreviewItem(null)}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{previewItem?.title}</DialogTitle>
          </DialogHeader>
          {previewItem && (
            <div className="space-y-4">
              <div className="flex gap-2">
                <Badge variant="outline">{previewItem.category}</Badge>
                <Badge variant="secondary" className="capitalize">{previewItem.content_type}</Badge>
              </div>
              <SafeMarkdown content={previewItem.body} className="prose prose-sm max-w-none" />
              {previewItem.summary && (
                <div className="bg-muted/50 rounded-md p-3">
                  <p className="text-xs font-medium mb-1">WhatsApp Summary:</p>
                  <p className="text-sm">{previewItem.summary}</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default EducationLibrary;
