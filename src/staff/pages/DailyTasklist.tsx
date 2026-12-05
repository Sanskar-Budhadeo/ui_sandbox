import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { 
  ClipboardCheck, 
  Sun, 
  Moon, 
  Plus, 
  MessageSquare,
  Save,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { format } from 'date-fns';

interface ChecklistItem {
  id: string;
  label: string;
  checked: boolean;
  category: 'opening' | 'closing';
}

const defaultOpeningChecklist: Omit<ChecklistItem, 'id'>[] = [
  { label: 'Unlock clinic doors', checked: false, category: 'opening' },
  { label: 'Turn on lights and AC', checked: false, category: 'opening' },
  { label: 'Boot up computers and printers', checked: false, category: 'opening' },
  { label: 'Check appointment schedule', checked: false, category: 'opening' },
  { label: 'Verify cash register opening balance', checked: false, category: 'opening' },
  { label: 'Check inventory levels', checked: false, category: 'opening' },
  { label: 'Sanitize reception area', checked: false, category: 'opening' },
  { label: 'Prepare patient forms', checked: false, category: 'opening' },
];

const defaultClosingChecklist: Omit<ChecklistItem, 'id'>[] = [
  { label: 'Complete all pending billing', checked: false, category: 'closing' },
  { label: 'Reconcile cash register', checked: false, category: 'closing' },
  { label: 'File patient documents', checked: false, category: 'closing' },
  { label: 'Check tomorrow\'s appointments', checked: false, category: 'closing' },
  { label: 'Turn off equipment', checked: false, category: 'closing' },
  { label: 'Lock medicine cabinet', checked: false, category: 'closing' },
  { label: 'Secure all doors and windows', checked: false, category: 'closing' },
  { label: 'Set alarm system', checked: false, category: 'closing' },
];

export const DailyTasklist = () => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('opening');
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [handoverNotes, setHandoverNotes] = useState('');
  const [newTask, setNewTask] = useState('');

  useEffect(() => {
    // Load from localStorage or initialize defaults
    const savedData = localStorage.getItem(`daily-tasks-${format(new Date(), 'yyyy-MM-dd')}`);
    if (savedData) {
      const parsed = JSON.parse(savedData);
      setChecklist(parsed.checklist);
      setHandoverNotes(parsed.handoverNotes || '');
    } else {
      const initialChecklist = [
        ...defaultOpeningChecklist.map((item, i) => ({ ...item, id: `opening-${i}` })),
        ...defaultClosingChecklist.map((item, i) => ({ ...item, id: `closing-${i}` })),
      ];
      setChecklist(initialChecklist);
    }
  }, []);

  useEffect(() => {
    // Auto-save to localStorage
    if (checklist.length > 0) {
      localStorage.setItem(
        `daily-tasks-${format(new Date(), 'yyyy-MM-dd')}`,
        JSON.stringify({ checklist, handoverNotes })
      );
    }
  }, [checklist, handoverNotes]);

  const toggleItem = (id: string) => {
    setChecklist(prev =>
      prev.map(item =>
        item.id === id ? { ...item, checked: !item.checked } : item
      )
    );
  };

  const addTask = () => {
    if (!newTask.trim()) return;
    const newItem: ChecklistItem = {
      id: `custom-${Date.now()}`,
      label: newTask,
      checked: false,
      category: activeTab as 'opening' | 'closing',
    };
    setChecklist(prev => [...prev, newItem]);
    setNewTask('');
    toast({ title: 'Task Added', description: newTask });
  };

  const saveHandover = () => {
    toast({
      title: 'Handover Notes Saved',
      description: 'Notes have been saved for the next shift',
    });
  };

  const filteredItems = checklist.filter(item => item.category === activeTab);
  const completedCount = filteredItems.filter(item => item.checked).length;
  const totalCount = filteredItems.length;
  const progress = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="sr-only">Daily Task Checklist</h1>
            <p className="text-muted-foreground">{format(new Date(), 'EEEE, MMMM d, yyyy')}</p>
          </div>
          <Badge variant={progress === 100 ? 'default' : 'secondary'} className="text-lg px-4 py-2">
            {completedCount}/{totalCount} Complete
          </Badge>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-3">
            <TabsTrigger value="opening" className="flex items-center gap-2">
              <Sun className="h-4 w-4" />
              Opening
            </TabsTrigger>
            <TabsTrigger value="closing" className="flex items-center gap-2">
              <Moon className="h-4 w-4" />
              Closing
            </TabsTrigger>
            <TabsTrigger value="handover" className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              Handover
            </TabsTrigger>
          </TabsList>

          <TabsContent value="opening" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Sun className="h-5 w-5 text-amber-500" />
                    Opening Checklist
                  </span>
                  <div className="w-32 h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-scoring-excellent transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {filteredItems.map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${
                      item.checked ? 'bg-muted/50 border-scoring-excellent/30' : 'hover:bg-muted/30'
                    }`}
                  >
                    <Checkbox
                      id={item.id}
                      checked={item.checked}
                      onCheckedChange={() => toggleItem(item.id)}
                    />
                    <label
                      htmlFor={item.id}
                      className={`flex-1 cursor-pointer ${item.checked ? 'line-through text-muted-foreground' : ''}`}
                    >
                      {item.label}
                    </label>
                    {item.checked && <CheckCircle2 className="h-5 w-5 text-scoring-excellent" />}
                  </div>
                ))}

                <div className="flex gap-2 pt-4 border-t">
                  <Input
                    placeholder="Add custom task..."
                    value={newTask}
                    onChange={(e) => setNewTask(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && addTask()}
                  />
                  <Button onClick={addTask}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="closing" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Moon className="h-5 w-5 text-indigo-500" />
                    Closing Checklist
                  </span>
                  <div className="w-32 h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-scoring-excellent transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {filteredItems.map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${
                      item.checked ? 'bg-muted/50 border-scoring-excellent/30' : 'hover:bg-muted/30'
                    }`}
                  >
                    <Checkbox
                      id={item.id}
                      checked={item.checked}
                      onCheckedChange={() => toggleItem(item.id)}
                    />
                    <label
                      htmlFor={item.id}
                      className={`flex-1 cursor-pointer ${item.checked ? 'line-through text-muted-foreground' : ''}`}
                    >
                      {item.label}
                    </label>
                    {item.checked && <CheckCircle2 className="h-5 w-5 text-scoring-excellent" />}
                  </div>
                ))}

                <div className="flex gap-2 pt-4 border-t">
                  <Input
                    placeholder="Add custom task..."
                    value={newTask}
                    onChange={(e) => setNewTask(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && addTask()}
                  />
                  <Button onClick={addTask}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="handover" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5" />
                  Shift Handover Notes
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-lg flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 text-amber-500 mt-0.5" />
                  <div>
                    <p className="font-medium text-amber-500">Important</p>
                    <p className="text-sm text-muted-foreground">
                      Use this section to communicate important information to the next shift.
                    </p>
                  </div>
                </div>

                <Textarea
                  placeholder="Enter handover notes for the next shift...&#10;&#10;Example:&#10;- Patient Mr. Sharma waiting for lab results&#10;- Dr. Patel will be 30 mins late tomorrow&#10;- Low stock on bandages"
                  value={handoverNotes}
                  onChange={(e) => setHandoverNotes(e.target.value)}
                  rows={10}
                />

                <Button onClick={saveHandover} className="w-full">
                  <Save className="h-4 w-4 mr-2" />
                  Save Handover Notes
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};
