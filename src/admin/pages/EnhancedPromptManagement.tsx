import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/hooks/use-toast';
import { Edit, Plus, History, Play, Save, X, FileText, ChevronLeft, ChevronRight } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDistanceToNow } from 'date-fns';
import { useAdminHeaderActions } from '@/admin/hooks/useAdminHeaderActions';

interface AIPrompt {
  id: string;
  prompt_key: string;
  prompt_type: string;
  category: string;
  prompt_title: string;
  prompt_description: string;
  prompt_content: string;
  user_prompt_template?: string | null;
  schema_definition: any;
  version: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  updated_by?: string;
}

interface PromptVersion {
  id: string;
  version_number: number;
  prompt_content: string;
  schema_definition: any;
  user_prompt_template?: string | null;
  changed_by: string;
  change_notes: string;
  created_at: string;
}

const ITEMS_PER_PAGE = 10;

export default function EnhancedPromptManagement() {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingPrompt, setEditingPrompt] = useState<AIPrompt | null>(null);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [versionHistoryPrompt, setVersionHistoryPrompt] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const queryClient = useQueryClient();
  const { setActions, clearActions } = useAdminHeaderActions();

  const { data: prompts, isLoading } = useQuery({
    queryKey: ['ai-prompts', selectedCategory],
    queryFn: async () => {
      let query = supabase.from('ai_prompts').select('*').order('updated_at', { ascending: false });
      
      if (selectedCategory !== 'all') {
        query = query.eq('category', selectedCategory);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as AIPrompt[];
    },
  });

  const { data: versions, isLoading: versionsLoading } = useQuery({
    queryKey: ['prompt-versions', versionHistoryPrompt],
    queryFn: async () => {
      if (!versionHistoryPrompt) return [];
      
      const { data, error } = await supabase
        .from('ai_prompt_versions')
        .select('*')
        .eq('prompt_id', versionHistoryPrompt)
        .order('version_number', { ascending: false });

      if (error) throw error;
      return data as PromptVersion[];
    },
    enabled: !!versionHistoryPrompt,
  });

  const updatePromptMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<AIPrompt> }) => {
      const { data: identity } = await supabase.auth.getUser();
      if (!identity.user) throw new Error('Sign in before updating prompts.');
      const { data: currentPrompt, error: loadError } = await supabase
        .from('ai_prompts')
        .select('version, prompt_content, schema_definition, user_prompt_template')
        .eq('id', id)
        .single();
      if (loadError || !currentPrompt) throw loadError || new Error('Prompt could not be loaded.');
      updates.updated_by = identity.user.id;

      // Create version history if content or schema changed
      const contentChanged = updates.prompt_content && updates.prompt_content !== currentPrompt?.prompt_content;
      const schemaChanged = updates.schema_definition !== undefined && 
        JSON.stringify(updates.schema_definition) !== JSON.stringify(currentPrompt?.schema_definition);
      
      const templateChanged = updates.user_prompt_template !== undefined && updates.user_prompt_template !== currentPrompt?.user_prompt_template;
      if (currentPrompt && (contentChanged || schemaChanged || templateChanged)) {
        const { error: historyError } = await supabase.from('ai_prompt_versions').insert({
          prompt_id: id,
          changed_by: identity.user.id,
          version_number: currentPrompt.version,
          prompt_content: currentPrompt.prompt_content,
          schema_definition: currentPrompt.schema_definition,
          user_prompt_template: currentPrompt.user_prompt_template,
          change_notes: 'Updated via admin panel',
        });
        if (historyError) throw historyError;

        updates.version = (currentPrompt.version || 1) + 1;
      }

      const { data, error } = await supabase
        .from('ai_prompts')
        .update(updates)
        .eq('id', id)
        .eq('version', currentPrompt.version)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai-prompts'] });
      toast({ title: 'Success', description: 'Prompt updated successfully' });
      setEditingPrompt(null);
    },
    onError: (error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const createPromptMutation = useMutation({
    mutationFn: async (newPrompt: any) => {
      const { data, error } = await supabase
        .from('ai_prompts')
        .insert([newPrompt])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai-prompts'] });
      toast({ title: 'Success', description: 'Prompt created successfully' });
      setIsCreateDialogOpen(false);
    },
    onError: (error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase
        .from('ai_prompts')
        .update({ is_active })
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai-prompts'] });
      toast({ title: 'Success', description: 'Prompt status updated' });
    },
  });

  const restoreVersionMutation = useMutation({
    mutationFn: async ({ promptId, versionContent, versionSchema, versionTemplate }: { promptId: string; versionContent: string; versionSchema: any; versionTemplate?: string | null }) => {
      const { data: identity } = await supabase.auth.getUser();
      if (!identity.user) throw new Error('Sign in before restoring prompts.');
      const { data: currentPrompt } = await supabase
        .from('ai_prompts')
        .select('version, prompt_content, schema_definition, user_prompt_template')
        .eq('id', promptId)
        .single();

      if (currentPrompt) {
        // Backup current version before restore
        const { error: historyError } = await supabase.from('ai_prompt_versions').insert({
          prompt_id: promptId,
          changed_by: identity.user.id,
          version_number: currentPrompt.version,
          prompt_content: currentPrompt.prompt_content,
          schema_definition: currentPrompt.schema_definition,
          user_prompt_template: currentPrompt.user_prompt_template,
          change_notes: 'Backup before restore',
        });
        if (historyError) throw historyError;

        const { error } = await supabase
          .from('ai_prompts')
          .update({ 
            prompt_content: versionContent,
            schema_definition: versionSchema,
            user_prompt_template: versionTemplate,
            updated_by: identity.user.id,
            version: (currentPrompt.version || 1) + 1 
          })
          .eq('id', promptId);

        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai-prompts'] });
      queryClient.invalidateQueries({ queryKey: ['prompt-versions'] });
      toast({ title: 'Success', description: 'Version restored successfully' });
    },
  });

  const filteredPrompts = prompts?.filter(p => 
    p.prompt_title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.prompt_key.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Reset to page 1 when filters change
  const totalPages = Math.ceil((filteredPrompts?.length || 0) / ITEMS_PER_PAGE);
  const paginatedPrompts = filteredPrompts?.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  // Reset page when category or search changes
  const handleCategoryChange = (value: string) => {
    setSelectedCategory(value);
    setCurrentPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setCurrentPage(1);
  };

  useEffect(() => {
    setActions(
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogTrigger asChild>
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            New Prompt
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create New Prompt</DialogTitle>
            <DialogDescription>Add a new AI prompt to the system</DialogDescription>
          </DialogHeader>
          <CreatePromptForm onSubmit={(data) => createPromptMutation.mutate(data)} />
        </DialogContent>
      </Dialog>
    );
    return () => clearActions();
  }, [setActions, clearActions, isCreateDialogOpen]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex gap-4">
        <div className="flex-1">
          <Input
            placeholder="Search prompts..."
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="max-w-sm"
          />
        </div>
        <Select value={selectedCategory} onValueChange={handleCategoryChange}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Filter by category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            <SelectItem value="facial">Facial</SelectItem>
            <SelectItem value="hair">Hair</SelectItem>
            <SelectItem value="cosmetic">Cosmetic</SelectItem>
            <SelectItem value="medicine">Medicine</SelectItem>
            <SelectItem value="prescription">Prescription</SelectItem>
            <SelectItem value="general">General</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-4">
        {paginatedPrompts?.map((prompt) => (
          <Card key={prompt.id}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-heading-sm">{prompt.prompt_title}</CardTitle>
                    <Badge variant={prompt.is_active ? 'default' : 'secondary'}>
                      {prompt.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                    <Badge variant="outline">{prompt.category}</Badge>
                    <Badge variant="outline">v{prompt.version}</Badge>
                  </div>
                  <CardDescription className="mt-1">
                    {prompt.prompt_description || prompt.prompt_key}
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setVersionHistoryPrompt(prompt.id)}
                  >
                    <History className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setEditingPrompt(prompt)}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Switch
                    checked={prompt.is_active}
                    onCheckedChange={(checked) => toggleActiveMutation.mutate({ id: prompt.id, is_active: checked })}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-label-sm text-muted-foreground">
                Last updated {formatDistanceToNow(new Date(prompt.updated_at), { addSuffix: true })}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t pt-4">
          <div className="text-sm text-muted-foreground">
            Showing {((currentPage - 1) * ITEMS_PER_PAGE) + 1} to {Math.min(currentPage * ITEMS_PER_PAGE, filteredPrompts?.length || 0)} of {filteredPrompts?.length || 0} prompts
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                <Button
                  key={page}
                  variant={page === currentPage ? 'default' : 'outline'}
                  size="sm"
                  className="w-8 h-8 p-0"
                  onClick={() => setCurrentPage(page)}
                >
                  {page}
                </Button>
              ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Edit Dialog */}
      {editingPrompt && (
        <Dialog open={!!editingPrompt} onOpenChange={() => setEditingPrompt(null)}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Prompt: {editingPrompt.prompt_title}</DialogTitle>
              <DialogDescription>
                Modify the prompt content and settings
              </DialogDescription>
            </DialogHeader>
            <EditPromptForm
              prompt={editingPrompt}
              onSave={(updates) => updatePromptMutation.mutate({ id: editingPrompt.id, updates })}
              onCancel={() => setEditingPrompt(null)}
            />
          </DialogContent>
        </Dialog>
      )}

      {/* Version History Dialog */}
      {versionHistoryPrompt && (
        <Dialog open={!!versionHistoryPrompt} onOpenChange={() => setVersionHistoryPrompt(null)}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Version History</DialogTitle>
              <DialogDescription>View and restore previous versions</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              {versionsLoading ? (
                <Skeleton className="h-32" />
              ) : (
                versions?.map((version) => (
                  <Card key={version.id}>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle className="text-label-lg">Version {version.version_number}</CardTitle>
                          <CardDescription>
                            {formatDistanceToNow(new Date(version.created_at), { addSuffix: true })}
                          </CardDescription>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => restoreVersionMutation.mutate({
                            promptId: versionHistoryPrompt,
                            versionContent: version.prompt_content,
                            versionSchema: version.schema_definition,
                            versionTemplate: version.user_prompt_template,
                          })}
                        >
                          Restore
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-label-sm text-muted-foreground">{version.change_notes}</p>
                      <div>
                        <Label className="text-label-sm font-medium">Prompt Content</Label>
                        <div className="bg-muted p-3 rounded-lg max-h-40 overflow-y-auto mt-1">
                          <pre className="text-label-sm whitespace-pre-wrap">{version.prompt_content}</pre>
                        </div>
                      </div>
                      {version.schema_definition && (
                        <div>
                          <Label className="text-label-sm font-medium">Schema Definition</Label>
                          <div className="bg-muted p-3 rounded-lg max-h-32 overflow-y-auto mt-1">
                            <pre className="text-label-sm whitespace-pre-wrap">
                              {JSON.stringify(version.schema_definition, null, 2)}
                            </pre>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function EditPromptForm({ prompt, onSave, onCancel }: {
  prompt: AIPrompt;
  onSave: (updates: Partial<AIPrompt>) => void;
  onCancel: () => void;
}) {
  const [formData, setFormData] = useState({
    prompt_title: prompt.prompt_title,
    prompt_description: prompt.prompt_description,
    prompt_content: prompt.prompt_content,
    user_prompt_template: prompt.user_prompt_template || '',
    is_active: prompt.is_active,
  });

  const [schemaText, setSchemaText] = useState(JSON.stringify(prompt.schema_definition || {}, null, 2));
  const runtime = prompt.schema_definition?.['x-runtime'];
  const [model, setModel] = useState(runtime?.model || 'gemini-flash-latest');
  const [temperature, setTemperature] = useState(runtime?.temperature ?? 0.2);
  const [testCondition, setTestCondition] = useState('');
  const [testMedicines, setTestMedicines] = useState('');
  const [testResult, setTestResult] = useState('');
  const [testing, setTesting] = useState(false);
  const canTest = ['suggest_prescription_from_condition', 'generate_prescription'].includes(prompt.prompt_key);
  const testPrompt = async () => {
    setTesting(true); setTestResult('');
    try {
      const { data, error } = await supabase.functions.invoke('test-prescription-prompt', { body: {
        promptKey: prompt.prompt_key, condition: testCondition,
        medicines: testMedicines.split('\n').map(name => name.trim()).filter(Boolean),
      } });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Prompt test failed.');
      setTestResult(JSON.stringify(data, null, 2));
    } catch (error) {
      setTestResult(error instanceof Error ? error.message : 'Prompt test failed.');
    } finally { setTesting(false); }
  };
  const save = () => {
    try {
      const schema_definition = JSON.parse(schemaText);
      if (!schema_definition || typeof schema_definition !== 'object' || Array.isArray(schema_definition)) throw new Error('Schema must be a JSON object.');
      if (runtime) schema_definition['x-runtime'] = { ...schema_definition['x-runtime'], model, temperature };
      onSave({ ...formData, schema_definition });
    } catch (error) {
      toast({ title: 'Invalid schema', description: error instanceof Error ? error.message : 'Enter valid JSON.', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Title</Label>
        <Input
          value={formData.prompt_title}
          onChange={(e) => setFormData({ ...formData, prompt_title: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label>Description</Label>
        <Input
          value={formData.prompt_description}
          onChange={(e) => setFormData({ ...formData, prompt_description: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label>Prompt Content</Label>
        <Textarea
          value={formData.prompt_content}
          onChange={(e) => setFormData({ ...formData, prompt_content: e.target.value })}
          className="font-mono min-h-[400px]"
        />
      </div>
      <div className="flex items-center gap-2">
        <Switch
          checked={formData.is_active}
          onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
        />
        <Label>Active</Label>
      </div>
      <div className="space-y-2">
        <Label>User prompt template</Label>
        <Textarea value={formData.user_prompt_template} onChange={e => setFormData({ ...formData, user_prompt_template: e.target.value })} className="font-mono min-h-[180px]" />
      </div>
      <div className="space-y-2">
        <Label>Output schema &amp; model settings</Label>
        <Textarea value={schemaText} onChange={e => setSchemaText(e.target.value)} className="font-mono min-h-[240px]" />
      </div>
      {runtime && <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2"><Label>Gemini model</Label><Input value={model} onChange={e => setModel(e.target.value)} /></div>
        <div className="space-y-2"><Label>Temperature</Label><Input type="number" min={0} max={1} step={0.1} value={temperature} onChange={e => setTemperature(Number(e.target.value))} /></div>
      </div>}
      {canTest && <div className="space-y-3 border-t border-border pt-4">
        <Label>Test condition</Label><Input value={testCondition} onChange={e => setTestCondition(e.target.value)} />
        <Label>Sample clinic medicines</Label><Textarea value={testMedicines} onChange={e => setTestMedicines(e.target.value)} />
        <Button variant="outline" disabled={testing || !testCondition.trim()} onClick={() => void testPrompt()}><Play className="h-4 w-4 mr-2" />{testing ? 'Testing…' : 'Test saved prompt'}</Button>
        {testResult && <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words bg-muted p-3 rounded-md text-sm">{testResult}</pre>}
      </div>}
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel}>
          <X className="h-4 w-4 mr-2" />
          Cancel
        </Button>
        <Button onClick={save}>
          <Save className="h-4 w-4 mr-2" />
          Save Changes
        </Button>
      </div>
    </div>
  );
}

function CreatePromptForm({ onSubmit }: { onSubmit: (data: Partial<AIPrompt>) => void }) {
  const [formData, setFormData] = useState({
    prompt_key: '',
    prompt_type: 'system',
    category: 'general',
    prompt_title: '',
    prompt_description: '',
    prompt_content: '',
    is_active: true,
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Prompt Key*</Label>
          <Input
            value={formData.prompt_key}
            onChange={(e) => setFormData({ ...formData, prompt_key: e.target.value })}
            placeholder="e.g., comprehensive_facial_system"
          />
        </div>
        <div className="space-y-2">
          <Label>Type</Label>
          <Select value={formData.prompt_type} onValueChange={(v) => setFormData({ ...formData, prompt_type: v })}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="system">System</SelectItem>
              <SelectItem value="user">User</SelectItem>
              <SelectItem value="function">Function</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label>Category</Label>
        <Select value={formData.category} onValueChange={(v) => setFormData({ ...formData, category: v })}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="facial">Facial</SelectItem>
            <SelectItem value="hair">Hair</SelectItem>
            <SelectItem value="cosmetic">Cosmetic</SelectItem>
            <SelectItem value="medicine">Medicine</SelectItem>
            <SelectItem value="prescription">Prescription</SelectItem>
            <SelectItem value="general">General</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label>Title*</Label>
        <Input
          value={formData.prompt_title}
          onChange={(e) => setFormData({ ...formData, prompt_title: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label>Description</Label>
        <Input
          value={formData.prompt_description}
          onChange={(e) => setFormData({ ...formData, prompt_description: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label>Content*</Label>
        <Textarea
          value={formData.prompt_content}
          onChange={(e) => setFormData({ ...formData, prompt_content: e.target.value })}
          className="font-mono min-h-[300px]"
        />
      </div>
      <div className="flex justify-end">
        <Button onClick={() => onSubmit(formData)}>
          <Plus className="h-4 w-4 mr-2" />
          Create Prompt
        </Button>
      </div>
    </div>
  );
}
