import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

interface PromptEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prompt?: any;
  onSuccess: () => void;
}

export const PromptEditor = ({ open, onOpenChange, prompt, onSuccess }: PromptEditorProps) => {
  const [formData, setFormData] = useState({
    prompt_key: prompt?.prompt_key || '',
    prompt_title: prompt?.prompt_title || '',
    prompt_description: prompt?.prompt_description || '',
    category: prompt?.category || 'analysis',
    prompt_type: prompt?.prompt_type || 'hair',
    prompt_content: prompt?.prompt_content || '',
    schema_definition: prompt?.schema_definition ? JSON.stringify(prompt.schema_definition, null, 2) : '',
    is_active: prompt?.is_active ?? true,
  });
  const [changeNotes, setChangeNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!formData.prompt_key || !formData.prompt_title || !formData.prompt_content) {
      toast.error('Please fill all required fields');
      return;
    }

    setSaving(true);
    try {
      let schemaJson = null;
      if (formData.schema_definition) {
        try {
          schemaJson = JSON.parse(formData.schema_definition);
        } catch {
          toast.error('Invalid JSON in schema definition');
          setSaving(false);
          return;
        }
      }

      if (prompt?.id) {
        // Update existing prompt
        const { error } = await supabase
          .from('ai_prompts')
          .update({
            prompt_key: formData.prompt_key,
            prompt_title: formData.prompt_title,
            prompt_description: formData.prompt_description,
            category: formData.category,
            prompt_type: formData.prompt_type,
            prompt_content: formData.prompt_content,
            schema_definition: schemaJson,
            is_active: formData.is_active,
            version: prompt.version + 1,
          })
          .eq('id', prompt.id);

        if (error) throw error;

        // Create version record
        if (changeNotes) {
          await supabase.from('ai_prompt_versions').insert({
            prompt_id: prompt.id,
            version_number: prompt.version + 1,
            prompt_content: formData.prompt_content,
            schema_definition: schemaJson,
            change_notes: changeNotes,
          });
        }

        toast.success('Prompt updated successfully');
      } else {
        // Create new prompt
        const { data, error } = await supabase
          .from('ai_prompts')
          .insert({
            prompt_key: formData.prompt_key,
            prompt_title: formData.prompt_title,
            prompt_description: formData.prompt_description,
            category: formData.category,
            prompt_type: formData.prompt_type,
            prompt_content: formData.prompt_content,
            schema_definition: schemaJson,
            is_active: formData.is_active,
          })
          .select()
          .single();

        if (error) throw error;

        // Create initial version
        await supabase.from('ai_prompt_versions').insert({
          prompt_id: data.id,
          version_number: 1,
          prompt_content: formData.prompt_content,
          schema_definition: schemaJson,
          change_notes: 'Initial version',
        });

        toast.success('Prompt created successfully');
      }

      onSuccess();
      onOpenChange(false);
    } catch (error) {
      console.error('Error saving prompt:', error);
      toast.error('Failed to save prompt');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{prompt ? 'Edit Prompt' : 'Create Prompt'}</DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="basic" className="w-full">
          <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-3">
            <TabsTrigger value="basic">Basic Info</TabsTrigger>
            <TabsTrigger value="content">Content</TabsTrigger>
            <TabsTrigger value="schema">Schema</TabsTrigger>
          </TabsList>

          <TabsContent value="basic" className="space-y-4">
            <div>
              <Label htmlFor="prompt_key">Prompt Key *</Label>
              <Input
                id="prompt_key"
                value={formData.prompt_key}
                onChange={(e) => setFormData({ ...formData, prompt_key: e.target.value })}
                placeholder="e.g., hair_analysis_comprehensive"
              />
            </div>

            <div>
              <Label htmlFor="prompt_title">Title *</Label>
              <Input
                id="prompt_title"
                value={formData.prompt_title}
                onChange={(e) => setFormData({ ...formData, prompt_title: e.target.value })}
                placeholder="Comprehensive Hair Analysis Prompt"
              />
            </div>

            <div>
              <Label htmlFor="prompt_description">Description</Label>
              <Textarea
                id="prompt_description"
                value={formData.prompt_description}
                onChange={(e) => setFormData({ ...formData, prompt_description: e.target.value })}
                placeholder="Describe the purpose of this prompt..."
                rows={3}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="category">Category</Label>
                <Select value={formData.category} onValueChange={(val) => setFormData({ ...formData, category: val })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="analysis">Analysis</SelectItem>
                    <SelectItem value="comparison">Comparison</SelectItem>
                    <SelectItem value="treatment">Treatment</SelectItem>
                    <SelectItem value="report">Report</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="prompt_type">Type</Label>
                <Select value={formData.prompt_type} onValueChange={(val) => setFormData({ ...formData, prompt_type: val })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hair">Hair</SelectItem>
                    <SelectItem value="skin_facial">Skin/Facial</SelectItem>
                    <SelectItem value="medicine">Medicine</SelectItem>
                    <SelectItem value="cosmetic">Cosmetic</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <Switch
                id="is_active"
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
              />
              <Label htmlFor="is_active">Active</Label>
            </div>
          </TabsContent>

          <TabsContent value="content" className="space-y-4">
            <div>
              <Label htmlFor="prompt_content">Prompt Content *</Label>
              <Textarea
                id="prompt_content"
                value={formData.prompt_content}
                onChange={(e) => setFormData({ ...formData, prompt_content: e.target.value })}
                placeholder="Enter the AI prompt content..."
                rows={15}
                className="font-mono text-sm"
              />
            </div>

            {prompt?.id && (
              <div>
                <Label htmlFor="change_notes">Change Notes</Label>
                <Textarea
                  id="change_notes"
                  value={changeNotes}
                  onChange={(e) => setChangeNotes(e.target.value)}
                  placeholder="Describe what changed in this version..."
                  rows={3}
                />
              </div>
            )}
          </TabsContent>

          <TabsContent value="schema" className="space-y-4">
            <div>
              <Label htmlFor="schema_definition">Schema Definition (JSON)</Label>
              <Textarea
                id="schema_definition"
                value={formData.schema_definition}
                onChange={(e) => setFormData({ ...formData, schema_definition: e.target.value })}
                placeholder='{"type": "object", "properties": {...}}'
                rows={15}
                className="font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Define the expected output schema for structured responses
              </p>
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex justify-end gap-2 mt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : prompt ? 'Update Prompt' : 'Create Prompt'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
