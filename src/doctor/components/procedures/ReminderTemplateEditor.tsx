import React, { useState } from 'react';
import { Loader2, Sparkles, Plus, X, Link as LinkIcon, Image as ImageIcon, Eye } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { ReminderTemplate, ReminderType, substituteVariables } from '@/types/reminderTemplates';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface ReminderTemplateEditorProps {
  template: ReminderTemplate | null;
  onChange: (template: ReminderTemplate) => void;
  reminderType: ReminderType;
  procedureName: string;
  procedureCategory: string;
  clinicName?: string;
}

export function ReminderTemplateEditor({
  template,
  onChange,
  reminderType,
  procedureName,
  procedureCategory,
  clinicName
}: ReminderTemplateEditorProps) {
  const { toast } = useToast();
  const [isGenerating, setIsGenerating] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [newLink, setNewLink] = useState({ url: '', title: '' });
  const [showAddLink, setShowAddLink] = useState(false);

  const currentTemplate = template || { subject: '', message: '', attachments: [] };

  const handleGenerateTemplate = async () => {
    if (!procedureName) {
      toast({
        title: 'Missing Information',
        description: 'Please enter a procedure name first',
        variant: 'destructive',
      });
      return;
    }

    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-reminder-template', {
        body: {
          procedure_name: procedureName,
          procedure_category: procedureCategory,
          reminder_type: reminderType,
          clinic_name: clinicName
        }
      });

      if (error) throw error;

      if (data?.success && data?.template) {
        onChange({
          subject: data.template.subject,
          message: data.template.message,
          attachments: []
        });
        toast({
          title: 'Template Generated',
          description: 'AI has created a reminder template. You can customize it further.',
        });
      }
    } catch (error) {
      console.error('Failed to generate template:', error);
      toast({
        title: 'Generation Failed',
        description: error instanceof Error ? error.message : 'Failed to generate template',
        variant: 'destructive',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const addAttachment = (type: 'link' | 'image', url: string, title?: string) => {
    onChange({
      ...currentTemplate,
      attachments: [
        ...(currentTemplate.attachments || []),
        { type, url, title }
      ]
    });
    setNewLink({ url: '', title: '' });
    setShowAddLink(false);
  };

  const removeAttachment = (index: number) => {
    onChange({
      ...currentTemplate,
      attachments: currentTemplate.attachments?.filter((_, i) => i !== index)
    });
  };

  const previewTemplate = substituteVariables(currentTemplate, {
    patient_name: 'John Doe',
    procedure_name: procedureName || 'PRP Hair Treatment',
    clinic_name: clinicName || 'Medikno Clinic',
    procedure_date: 'Jan 15, 2024',
    session_number: 1,
    day_number: 1
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Label>Template for {reminderType.replace('_', ' ')}</Label>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowPreview(true)}
            disabled={!currentTemplate.message}
          >
            <Eye className="h-4 w-4 mr-1" />
            Preview
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleGenerateTemplate}
            disabled={isGenerating || !procedureName}
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 mr-1" />
                Generate with AI
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <Label className="text-xs">Subject Line</Label>
          <Input
            placeholder="e.g., Reminder: Your {{procedure_name}} Tomorrow"
            value={currentTemplate.subject}
            onChange={(e) => onChange({ ...currentTemplate, subject: e.target.value })}
          />
          <p className="text-xs text-muted-foreground mt-1">
            Use variables: {'{{patient_name}}'}, {'{{procedure_name}}'}, {'{{clinic_name}}'}, {'{{session_number}}'}
          </p>
        </div>

        <div>
          <Label className="text-xs">Message</Label>
          <Textarea
            placeholder="Hi {{patient_name}}! 👋&#10;&#10;This is a reminder about your {{procedure_name}}...&#10;&#10;See you soon at {{clinic_name}}!"
            value={currentTemplate.message}
            onChange={(e) => onChange({ ...currentTemplate, message: e.target.value })}
            rows={6}
          />
        </div>

        <div>
          <Label className="text-xs">Attachments</Label>
          {currentTemplate.attachments && currentTemplate.attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-2">
              {currentTemplate.attachments.map((attachment, index) => (
                <Badge key={index} variant="secondary" className="gap-1">
                  {attachment.type === 'link' ? (
                    <LinkIcon className="h-3 w-3" />
                  ) : (
                    <ImageIcon className="h-3 w-3" />
                  )}
                  {attachment.title || attachment.url}
                  <X
                    className="h-3 w-3 cursor-pointer"
                    onClick={() => removeAttachment(index)}
                  />
                </Badge>
              ))}
            </div>
          )}

          {showAddLink ? (
            <div className="space-y-2 p-2 border rounded-md">
              <Input
                placeholder="Link URL"
                value={newLink.url}
                onChange={(e) => setNewLink({ ...newLink, url: e.target.value })}
              />
              <Input
                placeholder="Link Title (optional)"
                value={newLink.title}
                onChange={(e) => setNewLink({ ...newLink, title: e.target.value })}
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => addAttachment('link', newLink.url, newLink.title)}
                  disabled={!newLink.url}
                >
                  Add Link
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setShowAddLink(false);
                    setNewLink({ url: '', title: '' });
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowAddLink(true)}
            >
              <Plus className="h-4 w-4 mr-1" />
              Add Link
            </Button>
          )}
        </div>
      </div>

      {/* Preview Dialog */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>WhatsApp Preview</DialogTitle>
            <DialogDescription>How this message will look to patients</DialogDescription>
          </DialogHeader>
          <Card className="p-4 bg-accent/10">
            <div className="space-y-2">
              <p className="font-semibold text-sm">{previewTemplate.subject}</p>
              <p className="text-sm whitespace-pre-wrap">{previewTemplate.message}</p>
              {previewTemplate.attachments && previewTemplate.attachments.length > 0 && (
                <div className="space-y-1 mt-3 pt-3 border-t">
                  {previewTemplate.attachments.map((attachment, index) => (
                    <div key={index} className="flex items-center gap-2 text-xs text-primary">
                      {attachment.type === 'link' ? (
                        <LinkIcon className="h-3 w-3" />
                      ) : (
                        <ImageIcon className="h-3 w-3" />
                      )}
                      <span>{attachment.title || attachment.url}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </DialogContent>
      </Dialog>
    </div>
  );
}
