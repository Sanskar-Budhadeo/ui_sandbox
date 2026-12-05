import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
import { 
  MessageSquare, Save, RotateCcw, TestTube, Loader2, Plus, 
  RefreshCw, Search, Edit, Check, X, History 
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

interface AIPrompt {
  id: string;
  prompt_key: string;
  prompt_title: string;
  prompt_description: string | null;
  prompt_content: string;
  prompt_type: string;
  category: string;
  version: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface PromptVersion {
  id: string;
  version_number: number;
  prompt_content: string;
  change_notes: string | null;
  created_at: string;
}

const CATEGORIES = [
  { value: 'medicine', label: 'Medicine' },
  { value: 'cosmetic', label: 'Cosmetic' },
  { value: 'facial', label: 'Facial' },
  { value: 'hair', label: 'Hair' },
  { value: 'general', label: 'General' },
];

const PromptManagement = () => {
  const [prompts, setPrompts] = useState<AIPrompt[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingPrompt, setEditingPrompt] = useState<AIPrompt | null>(null);
  const [editedContent, setEditedContent] = useState('');
  const [changeNotes, setChangeNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [versions, setVersions] = useState<PromptVersion[]>([]);
  const [showVersions, setShowVersions] = useState(false);

  const fetchPrompts = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('ai_prompts')
        .select('*')
        .order('category')
        .order('prompt_title');

      if (error) throw error;
      setPrompts(data || []);
    } catch (error) {
      console.error('Error fetching prompts:', error);
      toast.error('Failed to fetch prompts');
    } finally {
      setLoading(false);
    }
  };

  const fetchVersions = async (promptId: string) => {
    try {
      const { data, error } = await supabase
        .from('ai_prompt_versions')
        .select('*')
        .eq('prompt_id', promptId)
        .order('version_number', { ascending: false });

      if (error) throw error;
      setVersions(data || []);
    } catch (error) {
      console.error('Error fetching versions:', error);
    }
  };

  useEffect(() => {
    fetchPrompts();
  }, []);

  const handleEdit = (prompt: AIPrompt) => {
    setEditingPrompt(prompt);
    setEditedContent(prompt.prompt_content);
    setChangeNotes('');
    fetchVersions(prompt.id);
  };

  const handleSave = async () => {
    if (!editingPrompt) return;
    
    setSaving(true);
    try {
      const newVersion = editingPrompt.version + 1;

      // Update the prompt
      const { error: updateError } = await supabase
        .from('ai_prompts')
        .update({
          prompt_content: editedContent,
          version: newVersion,
          updated_at: new Date().toISOString()
        })
        .eq('id', editingPrompt.id);

      if (updateError) throw updateError;

      // Create version history
      const { error: versionError } = await supabase
        .from('ai_prompt_versions')
        .insert({
          prompt_id: editingPrompt.id,
          version_number: newVersion,
          prompt_content: editedContent,
          change_notes: changeNotes || `Updated to version ${newVersion}`
        });

      if (versionError) throw versionError;

      toast.success(`Prompt updated to v${newVersion}`);
      setEditingPrompt(null);
      fetchPrompts();
    } catch (error) {
      console.error('Error saving prompt:', error);
      toast.error('Failed to save prompt');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (prompt: AIPrompt) => {
    try {
      const { error } = await supabase
        .from('ai_prompts')
        .update({ is_active: !prompt.is_active })
        .eq('id', prompt.id);

      if (error) throw error;
      
      toast.success(`Prompt ${!prompt.is_active ? 'activated' : 'deactivated'}`);
      fetchPrompts();
    } catch (error) {
      console.error('Error toggling prompt:', error);
      toast.error('Failed to update prompt status');
    }
  };

  const handleCancel = () => {
    setEditingPrompt(null);
    setEditedContent('');
    setChangeNotes('');
  };

  const restoreVersion = (version: PromptVersion) => {
    setEditedContent(version.prompt_content);
    setChangeNotes(`Restored from v${version.version_number}`);
    toast.info(`Content restored from v${version.version_number}`);
  };

  const filteredPrompts = prompts.filter(p => {
    const matchesCategory = activeCategory === 'all' || p.category === activeCategory;
    const matchesSearch = !searchQuery || 
      p.prompt_title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.prompt_key.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      medicine: 'bg-purple-100 text-purple-800',
      cosmetic: 'bg-blue-100 text-blue-800',
      facial: 'bg-green-100 text-green-800',
      hair: 'bg-amber-100 text-amber-800',
      general: 'bg-gray-100 text-gray-800',
      utility: 'bg-cyan-100 text-cyan-800',
    };
    return colors[category] || colors.general;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end items-center">
        <Button variant="outline" size="sm" onClick={fetchPrompts}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Refresh
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center text-lg">
            <MessageSquare className="mr-2 h-5 w-5" />
            System Prompts ({prompts.length})
          </CardTitle>
          <CardDescription>
            Manage AI prompts for analysis, clinical reports, and utilities.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filters */}
          <div className="flex gap-4 flex-wrap">
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search prompts..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            <Tabs value={activeCategory} onValueChange={setActiveCategory}>
              <TabsList>
                <TabsTrigger value="all">All</TabsTrigger>
                {CATEGORIES.map(cat => (
                  <TabsTrigger key={cat.value} value={cat.value}>
                    {cat.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>

          {/* Prompts List */}
          <ScrollArea className="h-[500px]">
            <div className="space-y-3">
              {filteredPrompts.map((prompt) => (
                <Card key={prompt.id} className={`${!prompt.is_active ? 'opacity-50' : ''}`}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-medium truncate">{prompt.prompt_title}</h3>
                          <Badge className={getCategoryColor(prompt.category)} variant="secondary">
                            {prompt.category}
                          </Badge>
                          <Badge variant="outline">v{prompt.version}</Badge>
                          {!prompt.is_active && (
                            <Badge variant="destructive">Inactive</Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground font-mono">{prompt.prompt_key}</p>
                        {prompt.prompt_description && (
                          <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                            {prompt.prompt_description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={prompt.is_active}
                          onCheckedChange={() => handleToggleActive(prompt)}
                        />
                        <Button variant="outline" size="sm" onClick={() => handleEdit(prompt)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {filteredPrompts.length === 0 && (
                <p className="text-center text-muted-foreground py-8">
                  No prompts found matching your criteria.
                </p>
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={!!editingPrompt} onOpenChange={(open) => !open && handleCancel()}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Edit: {editingPrompt?.prompt_title}
              <Badge variant="outline">v{editingPrompt?.version}</Badge>
            </DialogTitle>
          </DialogHeader>
          
          <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-4">
            <div className="flex gap-4">
              <div className="flex-1 flex flex-col gap-2">
                <Label>Change Notes</Label>
                <Input
                  placeholder="Describe what you changed..."
                  value={changeNotes}
                  onChange={(e) => setChangeNotes(e.target.value)}
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowVersions(!showVersions)}
              >
                <History className="mr-2 h-4 w-4" />
                History ({versions.length})
              </Button>
            </div>

            {showVersions && versions.length > 0 && (
              <ScrollArea className="h-32 border rounded-md p-2">
                <div className="space-y-2">
                  {versions.map((v) => (
                    <div key={v.id} className="flex items-center justify-between text-sm">
                      <div>
                        <span className="font-mono">v{v.version_number}</span>
                        <span className="text-muted-foreground ml-2">
                          {new Date(v.created_at).toLocaleDateString()}
                        </span>
                        {v.change_notes && (
                          <span className="text-muted-foreground ml-2">- {v.change_notes}</span>
                        )}
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => restoreVersion(v)}>
                        Restore
                      </Button>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}

            <div className="flex-1 min-h-0 flex flex-col">
              <Label>Prompt Content</Label>
              <Textarea
                value={editedContent}
                onChange={(e) => setEditedContent(e.target.value)}
                className="flex-1 min-h-[300px] font-mono text-sm resize-none"
                placeholder="Enter prompt content..."
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button variant="outline" onClick={handleCancel} disabled={saving}>
                <X className="mr-2 h-4 w-4" />
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-2 h-4 w-4" />
                )}
                Save as v{(editingPrompt?.version || 0) + 1}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Guidelines Card */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Prompt Writing Guidelines</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <h4 className="font-medium mb-1">Best Practices</h4>
            <ul className="text-muted-foreground space-y-0.5">
              <li>• Be specific about the analysis scope</li>
              <li>• Include clear output format (JSON schema)</li>
              <li>• Request evidence-based responses</li>
              <li>• Specify when professional consultation is needed</li>
            </ul>
          </div>
          <div>
            <h4 className="font-medium mb-1">Avoid</h4>
            <ul className="text-muted-foreground space-y-0.5">
              <li>• Medical diagnosis claims</li>
              <li>• Overly technical jargon</li>
              <li>• Absolute statements without evidence</li>
              <li>• Recommending specific brand products</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default PromptManagement;
