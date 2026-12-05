import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Plus, Trash2, GripVertical, Star, Hash, Type, List } from 'lucide-react';
import { SurveyQuestion, SurveyTemplate } from '@/hooks/useSurveyTemplates';
import { v4 as uuidv4 } from 'uuid';

interface SurveyBuilderProps {
  template?: SurveyTemplate;
  clinicId: string;
  createdBy: string;
  onSave: (template: Omit<SurveyTemplate, 'id' | 'created_at' | 'updated_at'>) => Promise<void>;
  onCancel: () => void;
}

export const SurveyBuilder = ({ template, clinicId, createdBy, onSave, onCancel }: SurveyBuilderProps) => {
  const [templateName, setTemplateName] = useState(template?.template_name || '');
  const [description, setDescription] = useState(template?.description || '');
  const [triggerType, setTriggerType] = useState<SurveyTemplate['trigger_type']>(template?.trigger_type || 'post_appointment');
  const [delayHours, setDelayHours] = useState(template?.delay_hours || 24);
  const [rewardPoints, setRewardPoints] = useState(template?.reward_points || 0);
  const [questions, setQuestions] = useState<SurveyQuestion[]>(template?.questions || []);
  const [saving, setSaving] = useState(false);

  const addQuestion = (type: SurveyQuestion['type']) => {
    const newQuestion: SurveyQuestion = {
      id: uuidv4(),
      type,
      question: '',
      required: true,
      options: type === 'multiple_choice' ? ['Option 1', 'Option 2'] : undefined,
      min: type === 'rating' ? 1 : type === 'nps' ? 0 : undefined,
      max: type === 'rating' ? 5 : type === 'nps' ? 10 : undefined,
    };
    setQuestions([...questions, newQuestion]);
  };

  const updateQuestion = (id: string, updates: Partial<SurveyQuestion>) => {
    setQuestions(questions.map(q => q.id === id ? { ...q, ...updates } : q));
  };

  const removeQuestion = (id: string) => {
    setQuestions(questions.filter(q => q.id !== id));
  };

  const addOption = (questionId: string) => {
    const question = questions.find(q => q.id === questionId);
    if (question?.options) {
      updateQuestion(questionId, {
        options: [...question.options, `Option ${question.options.length + 1}`],
      });
    }
  };

  const updateOption = (questionId: string, optionIndex: number, value: string) => {
    const question = questions.find(q => q.id === questionId);
    if (question?.options) {
      const newOptions = [...question.options];
      newOptions[optionIndex] = value;
      updateQuestion(questionId, { options: newOptions });
    }
  };

  const removeOption = (questionId: string, optionIndex: number) => {
    const question = questions.find(q => q.id === questionId);
    if (question?.options && question.options.length > 2) {
      const newOptions = question.options.filter((_, i) => i !== optionIndex);
      updateQuestion(questionId, { options: newOptions });
    }
  };

  const getQuestionIcon = (type: SurveyQuestion['type']) => {
    switch (type) {
      case 'rating': return <Star className="h-4 w-4" />;
      case 'nps': return <Hash className="h-4 w-4" />;
      case 'text': return <Type className="h-4 w-4" />;
      case 'multiple_choice': return <List className="h-4 w-4" />;
    }
  };

  const handleSave = async () => {
    if (!templateName.trim() || questions.length === 0) return;
    
    setSaving(true);
    try {
      await onSave({
        clinic_id: clinicId,
        template_name: templateName.trim(),
        description: description.trim() || null,
        trigger_type: triggerType,
        delay_hours: delayHours,
        reward_points: rewardPoints,
        questions,
        is_active: true,
        created_by: createdBy,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{template ? 'Edit Survey' : 'Create Survey'}</CardTitle>
          <CardDescription>Design a satisfaction survey for your patients</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Survey Name *</Label>
              <Input
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="e.g., Post-Treatment Feedback"
              />
            </div>
            <div className="space-y-2">
              <Label>Trigger</Label>
              <Select value={triggerType || ''} onValueChange={(v) => setTriggerType(v as any)}>
                <SelectTrigger>
                  <SelectValue placeholder="When to send" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="post_appointment">After Appointment</SelectItem>
                  <SelectItem value="post_procedure">After Procedure</SelectItem>
                  <SelectItem value="manual">Manual Send</SelectItem>
                  <SelectItem value="scheduled">Scheduled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief description of this survey..."
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Delay (hours after trigger)</Label>
              <Input
                type="number"
                value={delayHours}
                onChange={(e) => setDelayHours(parseInt(e.target.value) || 0)}
                min={0}
              />
            </div>
            <div className="space-y-2">
              <Label>Reward Points (on completion)</Label>
              <Input
                type="number"
                value={rewardPoints}
                onChange={(e) => setRewardPoints(parseInt(e.target.value) || 0)}
                min={0}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">Questions</CardTitle>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => addQuestion('rating')}>
                <Star className="h-4 w-4 mr-1" /> Rating
              </Button>
              <Button variant="outline" size="sm" onClick={() => addQuestion('nps')}>
                <Hash className="h-4 w-4 mr-1" /> NPS
              </Button>
              <Button variant="outline" size="sm" onClick={() => addQuestion('text')}>
                <Type className="h-4 w-4 mr-1" /> Text
              </Button>
              <Button variant="outline" size="sm" onClick={() => addQuestion('multiple_choice')}>
                <List className="h-4 w-4 mr-1" /> Choice
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {questions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>No questions yet. Click the buttons above to add questions.</p>
            </div>
          ) : (
            questions.map((question, idx) => (
              <Card key={question.id} className="bg-muted/30">
                <CardContent className="pt-4">
                  <div className="flex items-start gap-3">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <GripVertical className="h-5 w-5 cursor-move" />
                      <span className="text-sm font-medium">{idx + 1}</span>
                    </div>
                    
                    <div className="flex-1 space-y-3">
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="gap-1">
                          {getQuestionIcon(question.type)}
                          {question.type.replace('_', ' ')}
                        </Badge>
                        <div className="flex items-center gap-2 ml-auto">
                          <Label className="text-sm">Required</Label>
                          <Switch
                            checked={question.required}
                            onCheckedChange={(checked) => updateQuestion(question.id, { required: checked })}
                          />
                        </div>
                      </div>
                      
                      <Input
                        value={question.question}
                        onChange={(e) => updateQuestion(question.id, { question: e.target.value })}
                        placeholder="Enter your question..."
                      />

                      {question.type === 'multiple_choice' && question.options && (
                        <div className="space-y-2 pl-4">
                          {question.options.map((option, optIdx) => (
                            <div key={optIdx} className="flex items-center gap-2">
                              <Input
                                value={option}
                                onChange={(e) => updateOption(question.id, optIdx, e.target.value)}
                                placeholder={`Option ${optIdx + 1}`}
                                className="flex-1"
                              />
                              {question.options!.length > 2 && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => removeOption(question.id, optIdx)}
                                >
                                  <Trash2 className="h-4 w-4 text-muted-foreground" />
                                </Button>
                              )}
                            </div>
                          ))}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => addOption(question.id)}
                          >
                            <Plus className="h-4 w-4 mr-1" /> Add Option
                          </Button>
                        </div>
                      )}
                    </div>

                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeQuestion(question.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={onCancel}>Cancel</Button>
        <Button
          onClick={handleSave}
          disabled={!templateName.trim() || questions.length === 0 || saving}
        >
          {saving ? 'Saving...' : template ? 'Update Survey' : 'Create Survey'}
        </Button>
      </div>
    </div>
  );
};
