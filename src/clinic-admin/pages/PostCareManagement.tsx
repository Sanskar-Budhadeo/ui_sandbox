import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { Plus, Heart, AlertTriangle, CheckCircle, Clock, Camera, Loader2, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';

const PostCareManagement = () => {
  const { clinicId } = useClinicAdminAuth();
  const queryClient = useQueryClient();
  const [showDialog, setShowDialog] = useState(false);
  const [formData, setFormData] = useState({
    schedule_name: '',
    follow_up_days: '1,3,7',
    require_photo: true,
    questions: '',
  });

  const { data: schedules = [], isLoading: schedulesLoading } = useQuery({
    queryKey: ['post-care-schedules', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('post_care_schedules')
        .select('*')
        .eq('clinic_id', clinicId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!clinicId,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  const { data: responses = [], isLoading: responsesLoading } = useQuery({
    queryKey: ['post-care-responses', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('post_care_responses')
        .select(`
          *,
          patient:profiles!post_care_responses_patient_id_fkey(full_name, phone),
          appointment:appointments(appointment_date, appointment_type)
        `)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
    enabled: !!clinicId,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  const createSchedule = useMutation({
    mutationFn: async () => {
      const days = formData.follow_up_days.split(',').map(d => parseInt(d.trim())).filter(d => !isNaN(d));
      const questions = formData.questions
        ? formData.questions.split('\n').filter(q => q.trim()).map(q => ({ question: q.trim(), type: 'text' }))
        : [];

      const { error } = await supabase.from('post_care_schedules').insert({
        clinic_id: clinicId,
        schedule_name: formData.schedule_name,
        follow_up_days: days,
        require_photo: formData.require_photo,
        questions,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['post-care-schedules'] });
      toast.success('Post-care schedule created');
      setShowDialog(false);
      setFormData({ schedule_name: '', follow_up_days: '1,3,7', require_photo: true, questions: '' });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const {
    paginatedData: paginatedResponses,
    currentPage,
    pageSize,
    totalItems,
    setCurrentPage,
    setPageSize,
  } = useTablePagination(responses);

  const getRiskBadge = (score: number) => {
    if (score >= 60) return <Badge variant="destructive">High Risk</Badge>;
    if (score >= 30) return <Badge className="bg-amber-100 text-amber-800">Moderate</Badge>;
    return <Badge className="bg-scoring-excellent/10 text-scoring-excellent">Normal</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Post-Care Follow-Up</h1>
          <p className="text-muted-foreground">AI-powered post-procedure recovery monitoring</p>
        </div>
        <Dialog open={showDialog} onOpenChange={setShowDialog}>
          <DialogTrigger asChild>
            <Button className="gap-2"><Plus className="h-4 w-4" /> New Schedule</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Follow-Up Schedule</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <div>
                <Label>Schedule Name</Label>
                <Input
                  value={formData.schedule_name}
                  onChange={e => setFormData(f => ({ ...f, schedule_name: e.target.value }))}
                  placeholder="e.g., Laser Treatment Follow-Up"
                />
              </div>
              <div>
                <Label>Follow-Up Days (comma-separated)</Label>
                <Input
                  value={formData.follow_up_days}
                  onChange={e => setFormData(f => ({ ...f, follow_up_days: e.target.value }))}
                  placeholder="1,3,7,14"
                />
                <p className="text-xs text-muted-foreground mt-1">Days after procedure to send check-in</p>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={formData.require_photo}
                  onCheckedChange={v => setFormData(f => ({ ...f, require_photo: v }))}
                />
                <Label>Require recovery photo</Label>
              </div>
              <div>
                <Label>Check-in Questions (one per line)</Label>
                <Textarea
                  value={formData.questions}
                  onChange={e => setFormData(f => ({ ...f, questions: e.target.value }))}
                  placeholder="How is your pain level? (1-10)&#10;Any swelling or redness?&#10;Are you following post-care instructions?"
                  rows={4}
                />
              </div>
              <Button onClick={() => createSchedule.mutate()} disabled={!formData.schedule_name || createSchedule.isPending} className="w-full">
                {createSchedule.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Create Schedule
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs defaultValue="schedules">
        <TabsList>
          <TabsTrigger value="schedules">Schedules</TabsTrigger>
          <TabsTrigger value="responses">Patient Responses</TabsTrigger>
          <TabsTrigger value="alerts">Escalations</TabsTrigger>
        </TabsList>

        <TabsContent value="schedules" className="space-y-4">
          {schedulesLoading ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : schedules.length === 0 ? (
            <Card><CardContent className="py-8 text-center text-muted-foreground">
              <Heart className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>No post-care schedules configured yet.</p>
              <p className="text-sm">Create a schedule to start monitoring patient recovery.</p>
            </CardContent></Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {schedules.map(schedule => (
                <Card key={schedule.id}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">{schedule.schedule_name}</CardTitle>
                      <Badge variant={schedule.is_active ? 'default' : 'secondary'}>
                        {schedule.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Clock className="h-4 w-4" />
                      Follow-ups on Day {(schedule.follow_up_days as number[]).join(', ')}
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Camera className="h-4 w-4" />
                      {schedule.require_photo ? 'Photo required' : 'Photo optional'}
                    </div>
                    {(schedule.questions as any[])?.length > 0 && (
                      <p className="text-xs text-muted-foreground">
                        {(schedule.questions as any[]).length} check-in questions
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="responses" className="space-y-4">
          {responsesLoading ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : (
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Patient</TableHead>
                    <TableHead>Day</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Risk Score</TableHead>
                    <TableHead>Submitted</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedResponses.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">No responses yet</TableCell></TableRow>
                  ) : paginatedResponses.map(resp => (
                    <TableRow key={resp.id}>
                      <TableCell className="font-medium">{(resp as any).patient?.full_name || 'Unknown'}</TableCell>
                      <TableCell>Day {resp.day_number}</TableCell>
                      <TableCell>
                        {resp.submitted_at ? (
                          <Badge variant="outline" className="gap-1"><CheckCircle className="h-3 w-3" /> Submitted</Badge>
                        ) : (
                          <Badge variant="secondary">Pending</Badge>
                        )}
                      </TableCell>
                      <TableCell>{resp.submitted_at ? getRiskBadge(Number(resp.risk_score) || 0) : '-'}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {resp.submitted_at ? format(new Date(resp.submitted_at), 'MMM d, h:mm a') : '-'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <DataPagination
                currentPage={currentPage}
                totalItems={totalItems}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
                onPageSizeChange={setPageSize}
              />
            </Card>
          )}
        </TabsContent>

        <TabsContent value="alerts" className="space-y-4">
          <Card>
            <CardContent className="py-8">
              {responses.filter(r => r.escalated).length === 0 ? (
                <div className="text-center text-muted-foreground">
                  <CheckCircle className="h-12 w-12 mx-auto mb-3 text-scoring-excellent opacity-50" />
                  <p>No escalations — all patients recovering normally</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {responses.filter(r => r.escalated).map(resp => (
                    <div key={resp.id} className="flex items-center justify-between p-3 border border-destructive/20 rounded-lg bg-destructive/5">
                      <div>
                        <p className="font-medium">{(resp as any).patient?.full_name}</p>
                        <p className="text-sm text-muted-foreground">{resp.ai_risk_assessment}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {getRiskBadge(Number(resp.risk_score) || 0)}
                        <AlertTriangle className="h-5 w-5 text-destructive" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default PostCareManagement;
