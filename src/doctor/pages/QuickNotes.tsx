import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { 
  StickyNote, 
  Plus, 
  Save, 
  Trash2, 
  Search,
  Clock,
  Tag,
  Loader2
} from 'lucide-react';
import { format } from 'date-fns';
import { useParams } from 'react-router-dom';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';

interface QuickNote {
  id: string;
  content: string;
  tags: string[];
  created_at: string;
  updated_at: string;
}

const noteTags = [
  'Follow-up', 'Urgent', 'Lab', 'Prescription', 'Procedure', 'Insurance', 'Other'
];

export const QuickNotes = () => {
  const { toast } = useToast();
  const { user, doctorProfile } = useDoctorAuth();
  const clinicId = doctorProfile?.clinic_id;
  const { patientId } = useParams();
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const scopeKey = `${user?.id}:${clinicId}:${patientId ?? ''}`;
  const scopeRef = useRef(scopeKey);
  scopeRef.current = scopeKey;

  const [notes, setNotes] = useState<QuickNote[]>([]);
  const [currentNote, setCurrentNote] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const autoSaveRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setNotes([]);
    resetForm();
    void loadNotes();
  }, [scopeKey]);

  // Auto-save functionality
  useEffect(() => {
    if (currentNote && editingId && !isSaving && !loadError) {
      if (autoSaveRef.current) {
        clearTimeout(autoSaveRef.current);
      }
      autoSaveRef.current = setTimeout(() => {
        saveNote(true);
      }, 2000);
    }
    return () => {
      if (autoSaveRef.current) {
        clearTimeout(autoSaveRef.current);
      }
    };
  }, [currentNote, selectedTags, editingId, loadError, scopeKey]);

  const loadNotes = async () => {
    if (!user?.id || !clinicId) { setLoading(false); return; }
    const requestScope = scopeKey;
    setLoading(true);
    setLoadError(false);
    let query = supabase.from('doctor_quick_notes').select('*').eq('user_id', user.id).eq('clinic_id', clinicId).order('updated_at', { ascending: false }).limit(1000);
    query = patientId ? query.eq('patient_id', patientId) : query.is('patient_id', null);
    const { data, error } = await query;
    if (scopeRef.current !== requestScope) return;
    setLoadError(!!error);
    setNotes(data ?? []);
    setLoading(false);
  };

  const saveNote = async (isAutoSave = false) => {
    if (!currentNote.trim() || !user?.id || !clinicId || isSaving || loading || loadError) return;
    const requestScope = scopeKey;
    setIsSaving(true);
    try {
      const values = { content: currentNote, tags: selectedTags };
      const result = editingId
        ? await supabase.from('doctor_quick_notes').update(values).eq('id', editingId).eq('user_id', user.id).eq('clinic_id', clinicId).select().single()
        : await supabase.from('doctor_quick_notes').insert({ ...values, user_id: user.id, clinic_id: clinicId, patient_id: patientId ?? null }).select().single();
      if (result.error) throw result.error;
      if (scopeRef.current !== requestScope) return;
      const note = result.data;
      setNotes(previous => [note, ...previous.filter(row => row.id !== note.id)]);
      setEditingId(note.id);
      if (!isAutoSave) { toast({ title: 'Note Saved' }); resetForm(); }
    } catch {
      toast({ title: 'Note could not be saved', description: 'Your text is still in the editor. Please retry.', variant: 'destructive' });
    } finally { setIsSaving(false); }
  };

  const deleteNote = async (id: string) => {
    if (!user?.id || !clinicId || isSaving) return;
    setIsSaving(true);
    const { data, error } = await supabase.from('doctor_quick_notes').delete().eq('id', id).eq('user_id', user.id).eq('clinic_id', clinicId).select('id');
    setIsSaving(false);
    if (error || !data?.length) { toast({ title: 'Could not delete note', variant: 'destructive' }); return; }
    setNotes(previous => previous.filter(note => note.id !== id));
    if (editingId === id) resetForm();
    toast({ title: 'Note Deleted' });
  };

  const editNote = (note: QuickNote) => {
    setCurrentNote(note.content);
    setSelectedTags(note.tags);
    setEditingId(note.id);
  };

  const resetForm = () => {
    setCurrentNote('');
    setSelectedTags([]);
    setEditingId(null);
  };

  const toggleTag = (tag: string) => {
    setSelectedTags(prev =>
      prev.includes(tag)
        ? prev.filter(t => t !== tag)
        : [...prev, tag]
    );
  };

  const filteredNotes = notes.filter(note => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      note.content.toLowerCase().includes(query) ||
      note.tags.some(tag => tag.toLowerCase().includes(query))
    );
  });

  return (
    <div className="space-y-6">
      {(!clinicId || !user) && <p role="alert">Sign in with a clinic account to access notes.</p>}
      {loadError && <div role="alert">Notes could not be loaded. <Button variant="outline" onClick={() => loadNotes()}>Retry</Button></div>}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">
            <StickyNote className="h-6 w-6" />
            Quick Notes
          </h1>
          <p className="text-muted-foreground">Rapid note-taking during consultations</p>
        </div>
        <Button onClick={resetForm} variant="outline">
          <Plus className="h-4 w-4 mr-2" />
          New Note
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Editor */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>{editingId ? 'Edit Note' : 'New Note'}</span>
              {isSaving && (
                <Badge variant="secondary" className="flex items-center gap-1">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Saving...
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              placeholder="Start typing your note...&#10;&#10;Tips:&#10;- Use tags to categorize notes&#10;- Notes auto-save after 2 seconds&#10;- Search notes by content or tag"
              value={currentNote}
              onChange={(e) => setCurrentNote(e.target.value)}
              rows={10}
              className="resize-none"
            />

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Tag className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Tags</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {noteTags.map(tag => (
                  <Badge
                    key={tag}
                    variant={selectedTags.includes(tag) ? 'default' : 'outline'}
                    className="cursor-pointer"
                    onClick={() => toggleTag(tag)}
                  >
                    {tag}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <Button onClick={() => saveNote()} className="flex-1" disabled={!currentNote.trim() || isSaving || loading || loadError || !clinicId || !user}>
                <Save className="h-4 w-4 mr-2" />
                Save Note
              </Button>
              {editingId && (
                <Button variant="outline" onClick={resetForm}>
                  Cancel
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Notes List */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Recent Notes</span>
              <Badge variant="secondary">{notes.length}</Badge>
            </CardTitle>
            <div className="relative mt-2">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search notes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </CardHeader>
          <CardContent>
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : filteredNotes.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <StickyNote className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>{searchQuery ? 'No matching notes' : 'No notes yet'}</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[500px] overflow-y-auto">
                {filteredNotes.map(note => (
                  <div
                    key={note.id}
                    className={`p-4 border rounded-lg hover:bg-muted/50 cursor-pointer transition-colors ${
                      editingId === note.id ? 'border-primary bg-primary/5' : ''
                    }`}
                    onClick={() => editNote(note)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm line-clamp-3 flex-1">{note.content}</p>
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={isSaving}
                        className="flex-shrink-0 h-8 w-8 text-destructive hover:text-destructive"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteNote(note.id);
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    {note.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {note.tags.map(tag => (
                          <Badge key={tag} variant="secondary" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    )}
                    <div className="flex items-center gap-1 mt-2 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {format(new Date(note.updated_at), 'MMM d, h:mm a')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
