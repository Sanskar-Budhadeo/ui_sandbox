import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAcademyAuth } from '../hooks/useAcademyAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Plus, BookOpen, Pencil, Trash2, Eye } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const CourseManagement = () => {
  const { clinicId, instructorProfile } = useAcademyAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<any>(null);
  const [form, setForm] = useState({ title: '', description: '', difficulty: 'beginner', duration_hours: '' });

  const { data: courses = [], isLoading } = useQuery({
    queryKey: ['academy-courses', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('academy_courses' as any)
        .select('*')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  const createMutation = useMutation({
    mutationFn: async (values: any) => {
      const payload = {
        clinic_id: clinicId,
        instructor_id: instructorProfile?.id,
        title: values.title,
        description: values.description,
        difficulty: values.difficulty,
        duration_hours: values.duration_hours ? parseInt(values.duration_hours) : null,
      };
      if (editingCourse) {
        const { error } = await supabase.from('academy_courses' as any).update(payload).eq('id', editingCourse.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('academy_courses' as any).insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['academy-courses'] });
      setDialogOpen(false);
      setEditingCourse(null);
      setForm({ title: '', description: '', difficulty: 'beginner', duration_hours: '' });
      toast({ title: editingCourse ? 'Course updated' : 'Course created' });
    },
    onError: (err: any) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('academy_courses' as any).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['academy-courses'] });
      toast({ title: 'Course deleted' });
    },
  });

  const togglePublish = useMutation({
    mutationFn: async ({ id, published }: { id: string; published: boolean }) => {
      const { error } = await supabase.from('academy_courses' as any).update({
        is_published: published,
        status: published ? 'published' : 'draft',
      }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['academy-courses'] }),
  });

  const openEdit = (course: any) => {
    setEditingCourse(course);
    setForm({
      title: course.title,
      description: course.description || '',
      difficulty: course.difficulty || 'beginner',
      duration_hours: course.duration_hours?.toString() || '',
    });
    setDialogOpen(true);
  };

  const openCreate = () => {
    setEditingCourse(null);
    setForm({ title: '', description: '', difficulty: 'beginner', duration_hours: '' });
    setDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Courses</h1>
          <p className="text-muted-foreground">Create and manage training courses</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={openCreate}><Plus className="h-4 w-4 mr-2" /> New Course</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingCourse ? 'Edit Course' : 'Create Course'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <Input placeholder="Course title" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
              <Textarea placeholder="Description" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              <div className="grid grid-cols-2 gap-4">
                <Select value={form.difficulty} onValueChange={v => setForm(f => ({ ...f, difficulty: v }))}>
                  <SelectTrigger><SelectValue placeholder="Difficulty" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="beginner">Beginner</SelectItem>
                    <SelectItem value="intermediate">Intermediate</SelectItem>
                    <SelectItem value="advanced">Advanced</SelectItem>
                  </SelectContent>
                </Select>
                <Input type="number" placeholder="Duration (hours)" value={form.duration_hours} onChange={e => setForm(f => ({ ...f, duration_hours: e.target.value }))} />
              </div>
              <Button className="w-full" onClick={() => createMutation.mutate(form)} disabled={!form.title || createMutation.isPending}>
                {editingCourse ? 'Update Course' : 'Create Course'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Loading courses...</p>
      ) : courses.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <BookOpen className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold">No courses yet</h3>
            <p className="text-muted-foreground mb-4">Create your first course to get started</p>
            <Button onClick={openCreate}><Plus className="h-4 w-4 mr-2" /> Create Course</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(courses as any[]).map((course: any) => (
            <Card key={course.id} className="flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <CardTitle className="text-base line-clamp-2">{course.title}</CardTitle>
                  <Badge variant={course.is_published ? 'default' : 'secondary'}>
                    {course.is_published ? 'Published' : 'Draft'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="flex-1 space-y-3">
                <p className="text-sm text-muted-foreground line-clamp-2">{course.description || 'No description'}</p>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="outline" className="text-xs">{course.difficulty}</Badge>
                  {course.duration_hours && <span>{course.duration_hours}h</span>}
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <Button size="sm" variant="outline" onClick={() => navigate(`/academy/instructor/courses/${course.id}/modules`)}>
                    <Eye className="h-3 w-3 mr-1" /> Modules
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => openEdit(course)}>
                    <Pencil className="h-3 w-3" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => togglePublish.mutate({ id: course.id, published: !course.is_published })}>
                    {course.is_published ? 'Unpublish' : 'Publish'}
                  </Button>
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => deleteMutation.mutate(course.id)}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default CourseManagement;
