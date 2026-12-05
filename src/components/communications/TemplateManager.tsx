import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { 
  Plus, Pencil, Trash2, MessageSquare, Mail, 
  Phone, Bell, Copy, Eye, Variable
} from 'lucide-react';
import { MessageTemplate, useMessageTemplates } from '@/hooks/useMessageTemplates';
import { useToast } from '@/hooks/use-toast';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';

interface TemplateManagerProps {
  clinicId: string;
  createdBy: string;
}

const VARIABLE_OPTIONS = [
  { key: 'patient_name', label: 'Patient Name' },
  { key: 'doctor_name', label: 'Doctor Name' },
  { key: 'clinic_name', label: 'Clinic Name' },
  { key: 'appointment_date', label: 'Appointment Date' },
  { key: 'appointment_time', label: 'Appointment Time' },
  { key: 'procedure_name', label: 'Procedure Name' },
  { key: 'survey_link', label: 'Survey Link' },
];

export const TemplateManager = ({ clinicId, createdBy }: TemplateManagerProps) => {
  const { templates, loading, createTemplate, updateTemplate, deleteTemplate, extractVariables } = useMessageTemplates(clinicId);
  const { toast } = useToast();
  
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<MessageTemplate | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewContent, setPreviewContent] = useState('');
  
  // Form state
  const [formData, setFormData] = useState({
    template_name: '',
    template_type: 'custom' as MessageTemplate['template_type'],
    channel: 'sms' as MessageTemplate['channel'],
    template_content: '',
    subject: '',
    is_active: true,
  });

  const resetForm = () => {
    setFormData({
      template_name: '',
      template_type: 'custom',
      channel: 'sms',
      template_content: '',
      subject: '',
      is_active: true,
    });
    setEditingTemplate(null);
  };

  const openCreateDialog = () => {
    resetForm();
    setDialogOpen(true);
  };

  const openEditDialog = (template: MessageTemplate) => {
    setEditingTemplate(template);
    setFormData({
      template_name: template.template_name,
      template_type: template.template_type,
      channel: template.channel,
      template_content: template.template_content,
      subject: template.subject || '',
      is_active: template.is_active,
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formData.template_name.trim() || !formData.template_content.trim()) {
      toast({ title: 'Please fill in required fields', variant: 'destructive' });
      return;
    }

    const variables = extractVariables(formData.template_content);
    
    const data = {
      ...formData,
      clinic_id: clinicId,
      variables,
      created_by: createdBy,
      subject: formData.channel === 'email' ? formData.subject : null,
    };

    if (editingTemplate) {
      await updateTemplate(editingTemplate.id, data);
    } else {
      await createTemplate(data);
    }
    
    setDialogOpen(false);
    resetForm();
  };

  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to delete this template?')) {
      await deleteTemplate(id);
    }
  };

  const insertVariable = (variable: string) => {
    setFormData(prev => ({
      ...prev,
      template_content: prev.template_content + `{{${variable}}}`,
    }));
  };

  const showPreview = (content: string) => {
    // Substitute variables with example values
    let preview = content;
    VARIABLE_OPTIONS.forEach(({ key, label }) => {
      preview = preview.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), `[${label}]`);
    });
    setPreviewContent(preview);
    setPreviewOpen(true);
  };

  const getChannelIcon = (channel: string) => {
    switch (channel) {
      case 'sms': return <Phone className="h-4 w-4" />;
      case 'whatsapp': return <MessageSquare className="h-4 w-4" />;
      case 'email': return <Mail className="h-4 w-4" />;
      case 'in_app': return <Bell className="h-4 w-4" />;
      default: return <MessageSquare className="h-4 w-4" />;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'appointment_reminder': return 'bg-primary/10 text-primary';
      case 'follow_up': return 'bg-scoring-good/10 text-scoring-good';
      case 'survey_request': return 'bg-scoring-average/10 text-scoring-average';
      case 'broadcast': return 'bg-category-cosmetic/10 text-category-cosmetic';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Message Templates</h2>
          <p className="text-sm text-muted-foreground">Create reusable templates for SMS, WhatsApp, and Email</p>
        </div>
        <Button onClick={openCreateDialog}>
          <Plus className="h-4 w-4 mr-2" /> New Template
        </Button>
      </div>

      {templates.length === 0 ? (
        <Card>
          <CardContent className="pt-8 pb-8 text-center">
            <MessageSquare className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No templates yet</p>
            <Button variant="outline" className="mt-4" onClick={openCreateDialog}>
              Create your first template
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {templates.map(template => (
            <Card key={template.id} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <CardTitle className="text-base flex items-center gap-2">
                      {getChannelIcon(template.channel)}
                      {template.template_name}
                    </CardTitle>
                    <div className="flex gap-2">
                      <Badge variant="secondary" className={getTypeColor(template.template_type)}>
                        {template.template_type.replace('_', ' ')}
                      </Badge>
                      {!template.is_active && (
                        <Badge variant="outline">Inactive</Badge>
                      )}
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground line-clamp-3 mb-4">
                  {template.template_content}
                </p>
                {template.variables.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-4">
                    {template.variables.slice(0, 3).map(v => (
                      <Badge key={v} variant="outline" className="text-xs">
                        {`{{${v}}}`}
                      </Badge>
                    ))}
                    {template.variables.length > 3 && (
                      <Badge variant="outline" className="text-xs">
                        +{template.variables.length - 3} more
                      </Badge>
                    )}
                  </div>
                )}
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => showPreview(template.template_content)}>
                    <Eye className="h-4 w-4 mr-1" /> Preview
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => openEditDialog(template)}>
                    <Pencil className="h-4 w-4 mr-1" /> Edit
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => handleDelete(template.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingTemplate ? 'Edit Template' : 'Create Template'}</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <AiGenerateButton
              masterType="message_template"
              placeholder="e.g., Appointment reminder for skin treatments"
              onGenerated={(data) => setFormData(prev => ({
                ...prev,
                template_name: data.template_name || prev.template_name,
                template_type: data.template_type || prev.template_type,
                channel: data.channel || prev.channel,
                template_content: data.template_content || prev.template_content,
                subject: data.subject || prev.subject,
                is_active: data.is_active ?? prev.is_active,
              }))}
            />
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Template Name *</Label>
                <Input
                  value={formData.template_name}
                  onChange={(e) => setFormData({ ...formData, template_name: e.target.value })}
                  placeholder="e.g., Appointment Reminder"
                />
              </div>
              <div className="space-y-2">
                <Label>Type</Label>
                <Select
                  value={formData.template_type}
                  onValueChange={(v) => setFormData({ ...formData, template_type: v as any })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="appointment_reminder">Appointment Reminder</SelectItem>
                    <SelectItem value="follow_up">Follow Up</SelectItem>
                    <SelectItem value="survey_request">Survey Request</SelectItem>
                    <SelectItem value="broadcast">Broadcast</SelectItem>
                    <SelectItem value="custom">Custom</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Channel</Label>
              <Select
                value={formData.channel}
                onValueChange={(v) => setFormData({ ...formData, channel: v as any })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sms">SMS</SelectItem>
                  <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="in_app">In-App</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {formData.channel === 'email' && (
              <div className="space-y-2">
                <Label>Subject Line</Label>
                <Input
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  placeholder="Email subject..."
                />
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Message Content *</Label>
                <div className="flex gap-1">
                  {VARIABLE_OPTIONS.slice(0, 4).map(({ key, label }) => (
                    <Button
                      key={key}
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => insertVariable(key)}
                    >
                      <Variable className="h-3 w-3 mr-1" />
                      {label}
                    </Button>
                  ))}
                </div>
              </div>
              <Textarea
                value={formData.template_content}
                onChange={(e) => setFormData({ ...formData, template_content: e.target.value })}
                placeholder="Hi {{patient_name}}, your appointment is scheduled for {{appointment_date}}..."
                className="min-h-[150px]"
              />
              <p className="text-xs text-muted-foreground">
                Use {'{{variable}}'} syntax for dynamic content. Available: patient_name, doctor_name, clinic_name, appointment_date, appointment_time, procedure_name, survey_link
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Switch
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
              />
              <Label>Active</Label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave}>
              {editingTemplate ? 'Update' : 'Create'} Template
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Template Preview</DialogTitle>
          </DialogHeader>
          <div className="bg-muted rounded-lg p-4">
            <p className="whitespace-pre-wrap">{previewContent}</p>
          </div>
          <DialogFooter>
            <Button onClick={() => setPreviewOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
