import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X, Plus, Languages } from 'lucide-react';

const CATEGORIES = [
  'Acne', 'Hair Loss', 'Pigmentation', 'Eczema', 'Psoriasis',
  'Contact Dermatitis', 'Anti-Aging', 'Post-Procedure', 'General Skin Care',
  'Fungal Infections', 'Vitiligo', 'Rosacea', 'Warts', 'Other'
];

const CONTENT_TYPES = [
  { value: 'article', label: 'Article' },
  { value: 'guide', label: 'Guide' },
  { value: 'faq', label: 'FAQ' },
  { value: 'instruction', label: 'Post-Procedure Instruction' },
];

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi' },
  { code: 'ta', label: 'Tamil' },
  { code: 'te', label: 'Telugu' },
  { code: 'kn', label: 'Kannada' },
  { code: 'ml', label: 'Malayalam' },
  { code: 'mr', label: 'Marathi' },
  { code: 'bn', label: 'Bengali' },
  { code: 'gu', label: 'Gujarati' },
];

export interface EducationFormData {
  title: string;
  category: string;
  content_type: string;
  body: string;
  summary: string;
  trigger_conditions: string[];
  language: string;
  translations: Record<string, { title: string; body: string; summary: string }>;
  media_urls: string[];
  is_active: boolean;
}

interface EducationContentFormProps {
  initialData?: Partial<EducationFormData>;
  onSubmit: (data: EducationFormData) => void;
  onCancel: () => void;
  saving?: boolean;
}

export const EducationContentForm: React.FC<EducationContentFormProps> = ({
  initialData,
  onSubmit,
  onCancel,
  saving,
}) => {
  const [form, setForm] = useState<EducationFormData>({
    title: initialData?.title || '',
    category: initialData?.category || 'General Skin Care',
    content_type: initialData?.content_type || 'article',
    body: initialData?.body || '',
    summary: initialData?.summary || '',
    trigger_conditions: initialData?.trigger_conditions || [],
    language: initialData?.language || 'en',
    translations: initialData?.translations || {},
    media_urls: initialData?.media_urls || [],
    is_active: initialData?.is_active ?? true,
  });

  const [newTrigger, setNewTrigger] = useState('');
  const [activeTransLang, setActiveTransLang] = useState('');

  const update = (k: keyof EducationFormData, v: any) => setForm(p => ({ ...p, [k]: v }));

  const addTrigger = () => {
    const t = newTrigger.trim();
    if (t && !form.trigger_conditions.includes(t)) {
      update('trigger_conditions', [...form.trigger_conditions, t]);
      setNewTrigger('');
    }
  };

  const removeTrigger = (t: string) => {
    update('trigger_conditions', form.trigger_conditions.filter(x => x !== t));
  };

  const updateTranslation = (lang: string, field: string, value: string) => {
    setForm(p => ({
      ...p,
      translations: {
        ...p.translations,
        [lang]: { ...p.translations[lang], [field]: value },
      },
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label>Title</Label>
          <Input value={form.title} onChange={e => update('title', e.target.value)} required placeholder="e.g., Acne Care Guide" />
        </div>
        <div className="space-y-1.5">
          <Label>Category</Label>
          <Select value={form.category} onValueChange={v => update('category', v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Content Type</Label>
          <Select value={form.content_type} onValueChange={v => update('content_type', v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {CONTENT_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Primary Language</Label>
          <Select value={form.language} onValueChange={v => update('language', v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {LANGUAGES.map(l => <SelectItem key={l.code} value={l.code}>{l.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Body (Markdown supported)</Label>
        <Textarea disableVoice value={form.body} onChange={e => update('body', e.target.value)} className="min-h-[160px]" placeholder="Write patient education content..." />
      </div>

      <div className="space-y-1.5">
        <Label>WhatsApp Summary (short version)</Label>
        <Textarea disableVoice value={form.summary} onChange={e => update('summary', e.target.value)} className="min-h-[80px]" placeholder="Brief version for WhatsApp delivery..." />
      </div>

      {/* Trigger Conditions */}
      <div className="space-y-1.5">
        <Label>Auto-Trigger Conditions</Label>
        <p className="text-xs text-muted-foreground">Add diagnosis or procedure names that should auto-trigger sending this content.</p>
        <div className="flex gap-2">
          <Input value={newTrigger} onChange={e => setNewTrigger(e.target.value)} placeholder="e.g., Acne Vulgaris" onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addTrigger())} />
          <Button type="button" variant="outline" size="sm" onClick={addTrigger}><Plus className="h-4 w-4" /></Button>
        </div>
        <div className="flex flex-wrap gap-1.5 mt-2">
          {form.trigger_conditions.map(t => (
            <Badge key={t} variant="secondary" className="gap-1">
              {t}
              <X className="h-3 w-3 cursor-pointer" onClick={() => removeTrigger(t)} />
            </Badge>
          ))}
        </div>
      </div>

      {/* Translations */}
      <div className="space-y-1.5">
        <Label className="flex items-center gap-1.5"><Languages className="h-4 w-4" /> Translations</Label>
        <div className="flex gap-2 flex-wrap">
          {LANGUAGES.filter(l => l.code !== form.language).map(l => (
            <Button
              key={l.code}
              type="button"
              variant={activeTransLang === l.code ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveTransLang(activeTransLang === l.code ? '' : l.code)}
            >
              {l.label}
              {form.translations[l.code]?.title && <Check className="ml-1 h-3 w-3" />}
            </Button>
          ))}
        </div>
        {activeTransLang && (
          <div className="border rounded-md p-3 space-y-3 mt-2 bg-muted/30">
            <p className="text-sm font-medium">{LANGUAGES.find(l => l.code === activeTransLang)?.label} Translation</p>
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input value={form.translations[activeTransLang]?.title || ''} onChange={e => updateTranslation(activeTransLang, 'title', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Body</Label>
              <Textarea disableVoice value={form.translations[activeTransLang]?.body || ''} onChange={e => updateTranslation(activeTransLang, 'body', e.target.value)} className="min-h-[100px]" />
            </div>
            <div className="space-y-1.5">
              <Label>WhatsApp Summary</Label>
              <Textarea disableVoice value={form.translations[activeTransLang]?.summary || ''} onChange={e => updateTranslation(activeTransLang, 'summary', e.target.value)} />
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={saving || !form.title}>{saving ? 'Saving...' : 'Save Content'}</Button>
      </div>
    </form>
  );
};

// small helper – imported above but need to declare for the check icon
import { Check } from 'lucide-react';
