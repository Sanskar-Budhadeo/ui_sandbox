import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { Building2, Plus, Pencil, Trash2, Stethoscope, Users, Calendar, ExternalLink, Star, LayoutTemplate, ClipboardList, Zap } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import ScheduleTemplatesTab, { ScheduleTemplate } from '../components/workforce/ScheduleTemplatesTab';
import BulkAssignDialog from '../components/workforce/BulkAssignDialog';
import StaffRosterTab from '../components/workforce/StaffRosterTab';
import { MasterBulkImportButton } from '@/components/bulk-upload';
import { DoctorBranchOverlapControl } from '@/shared/components/branch/DoctorBranchOverlapControl';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function WorkforceHub() {
  const { clinicId } = useClinicAdminAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [branchId, setBranchId] = useState<string>(params.get('branch') || '');

  // Branches
  const { data: branches = [] } = useQuery({
    queryKey: ['workforce-branches', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('id, branch_name, branch_code, is_active')
        .eq('clinic_id', clinicId!)
        .eq('is_active', true)
        .order('branch_name');
      if (error) throw error;
      return data || [];
    },
  });

  useEffect(() => {
    if (!branchId && branches[0]) setBranchId(branches[0].id);
  }, [branches, branchId]);

  useEffect(() => {
    if (branchId) setParams({ branch: branchId }, { replace: true });
  }, [branchId]); // eslint-disable-line

  // All clinic doctors (fetch profiles separately to avoid embed-join RLS hiding rows)
  const { data: allDoctors = [] } = useQuery({
    queryKey: ['workforce-doctors', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data: docs, error } = await supabase
        .from('doctor_profiles')
        .select('id, user_id, specialization, medical_license_number, default_branch_id, is_verified')
        .eq('clinic_id', clinicId!);
      if (error) throw error;
      const userIds = (docs || []).map((d: any) => d.user_id).filter(Boolean);
      let profileMap = new Map<string, any>();
      if (userIds.length) {
        const { data: profs } = await supabase
          .from('profiles')
          .select('id, full_name, email, phone')
          .in('id', userIds);
        profileMap = new Map((profs || []).map((p: any) => [p.id, p]));
      }
      return (docs || []).map((d: any) => ({ ...d, profiles: profileMap.get(d.user_id) || null }));
    },
  });

  // Doctor schedules for selected branch
  const { data: schedules = [] } = useQuery({
    queryKey: ['workforce-schedules', branchId],
    enabled: !!branchId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('doctor_branch_schedules')
        .select('id, doctor_id, day_of_week, start_time, end_time, is_active')
        .eq('branch_id', branchId)
        .eq('is_active', true);
      if (error) throw error;
      return data || [];
    },
  });

  // Branch staff
  const { data: branchStaff = [] } = useQuery({
    queryKey: ['workforce-branch-staff', branchId],
    enabled: !!branchId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('branch_staff')
        .select('id, full_name, email, phone, staff_role, is_active, branch_id')
        .eq('branch_id', branchId)
        .order('full_name');
      if (error) throw error;
      return data || [];
    },
  });

  // Group schedules by doctor
  const doctorScheduleMap = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const s of schedules) {
      const arr = map.get(s.doctor_id) || [];
      arr.push(s);
      map.set(s.doctor_id, arr);
    }
    return map;
  }, [schedules]);

  // Doctors assigned to this branch (default OR schedule rows)
  const assignedDoctors = useMemo(() => {
    return allDoctors.filter((d: any) =>
      d.default_branch_id === branchId || doctorScheduleMap.has(d.id)
    );
  }, [allDoctors, doctorScheduleMap, branchId]);

  const unassignedDoctors = useMemo(() => {
    const assignedIds = new Set(assignedDoctors.map((d: any) => d.id));
    return allDoctors.filter((d: any) => !assignedIds.has(d.id));
  }, [allDoctors, assignedDoctors]);

  // Dialogs & selection
  const [assignOpen, setAssignOpen] = useState(false);
  const [editHoursDoctor, setEditHoursDoctor] = useState<any>(null);
  const [selectedDoctorIds, setSelectedDoctorIds] = useState<Set<string>>(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);

  // Applicable templates for per-doctor quick-apply
  const { data: doctorTemplates = [] } = useQuery({
    queryKey: ['schedule-templates-applicable', clinicId, 'doctor'],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('schedule_templates')
        .select('*')
        .eq('clinic_id', clinicId!)
        .in('target_type', ['doctor', 'both'])
        .order('is_system', { ascending: false })
        .order('name');
      if (error) throw error;
      return (data || []) as ScheduleTemplate[];
    },
  });

  const toggleDoctor = (id: string) => {
    setSelectedDoctorIds(prev => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  };
  const toggleAllAssigned = (checked: boolean) => {
    if (checked) setSelectedDoctorIds(new Set(assignedDoctors.map((d: any) => d.id)));
    else setSelectedDoctorIds(new Set());
  };

  const applyTemplateToDoctor = async (doctorId: string, tplId: string) => {
    const tpl = doctorTemplates.find(t => t.id === tplId);
    if (!tpl || !clinicId || !branchId) return;
    try {
      await (supabase as any)
        .from('doctor_branch_schedules')
        .delete()
        .eq('doctor_id', doctorId)
        .eq('branch_id', branchId);
      const days = (tpl.days || []).filter(d => d.is_active);
      for (const d of days) {
        const { error } = await (supabase as any).from('doctor_branch_schedules').insert({
          clinic_id: clinicId,
          doctor_id: doctorId,
          branch_id: branchId,
          day_of_week: d.day_of_week,
          start_time: d.start_time.slice(0, 5),
          end_time: d.end_time.slice(0, 5),
          is_active: true,
        });
        if (error) throw error;
      }
      toast.success(`Applied "${tpl.name}"`);
      qc.invalidateQueries({ queryKey: ['workforce-schedules', branchId] });
    } catch (e: any) {
      toast.error(e.message || 'Failed to apply template');
    }
  };

  const handleAssign = async (doctorId: string) => {
    if (!branchId || !clinicId) return;
    try {
      const { data: bHours } = await supabase
        .from('branch_business_hours')
        .select('weekday, open_time, close_time, is_closed')
        .eq('branch_id', branchId);
      const bHoursMap = new Map((bHours || []).map((h: any) => [Number(h.weekday), h]));

      const rows = [0, 1, 2, 3, 4, 5, 6].map(dow => {
        const bh = bHoursMap.get(dow);
        return {
          clinic_id: clinicId,
          doctor_id: doctorId,
          branch_id: branchId,
          day_of_week: dow,
          start_time: (bh?.open_time?.slice(0, 5)) || '09:00',
          end_time: (bh?.close_time?.slice(0, 5)) || '23:00',
          is_active: bh ? !bh.is_closed : true,
        };
      });
      const { error } = await (supabase as any).from('doctor_branch_schedules').insert(rows);
      if (error) throw error;
      toast.success('Doctor assigned to branch');
      qc.invalidateQueries({ queryKey: ['workforce-schedules', branchId] });
      setAssignOpen(false);
    } catch (e: any) {
      toast.error(e.message || 'Failed to assign');
    }
  };

  const handleRemove = async (doctorId: string) => {
    if (!confirm('Remove this doctor from the branch? Their schedule rows will be deactivated.')) return;
    try {
      const { error } = await (supabase as any)
        .from('doctor_branch_schedules')
        .update({ is_active: false })
        .eq('branch_id', branchId)
        .eq('doctor_id', doctorId);
      if (error) throw error;

      // Also clear default branch if it pointed here
      const doctor = allDoctors.find((d: any) => d.id === doctorId);
      if (doctor?.default_branch_id === branchId) {
        await (supabase as any).from('doctor_profiles').update({ default_branch_id: null }).eq('id', doctorId);
      }
      toast.success('Doctor removed from branch');
      qc.invalidateQueries({ queryKey: ['workforce-schedules', branchId] });
      qc.invalidateQueries({ queryKey: ['workforce-doctors', clinicId] });
    } catch (e: any) {
      toast.error(e.message || 'Failed to remove');
    }
  };

  const handleSetDefault = async (doctorId: string) => {
    try {
      const { error } = await (supabase as any)
        .from('doctor_profiles')
        .update({ default_branch_id: branchId })
        .eq('id', doctorId);
      if (error) throw error;
      toast.success('Default branch updated');
      qc.invalidateQueries({ queryKey: ['workforce-doctors', clinicId] });
    } catch (e: any) {
      toast.error(e.message || 'Failed');
    }
  };

  // Empty state — no branches
  if (clinicId && branches.length === 0) {
    return (
      <div className="w-full">
        <div className="flex items-center gap-3 mb-6">
          <Building2 className="h-7 w-7 text-primary" />
          <div>
            <h1 className="sr-only">Workforce Hub</h1>
            <p className="text-sm text-muted-foreground">Manage doctors, staff and schedules per branch</p>
          </div>
        </div>
        <Card>
          <CardContent className="py-16 text-center">
            <Building2 className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-40" />
            <h3 className="font-semibold mb-2">No branches yet</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Create your first branch to start assigning doctors and staff.
            </p>
            <Button onClick={() => navigate('/clinic-admin/branches')}>
              <Plus className="h-4 w-4 mr-1" /> Create Branch
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {clinicId && <DoctorBranchOverlapControl clinicId={clinicId} />}
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <Building2 className="h-7 w-7 text-primary" />
          <div>
            <h1 className="sr-only">Workforce Hub</h1>
            <p className="text-sm text-muted-foreground">Doctors, staff and timings — all by branch</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Select value={branchId} onValueChange={setBranchId}>
            <SelectTrigger className="w-[240px]">
              <SelectValue placeholder="Select branch" />
            </SelectTrigger>
            <SelectContent>
              {branches.map((b: any) => (
                <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" asChild>
            <Link to="/clinic-admin/branches"><Building2 className="h-4 w-4 mr-1" />Branches</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/clinic-admin/staff-rosters"><Calendar className="h-4 w-4 mr-1" />Roster Calendar</Link>
          </Button>
          <MasterBulkImportButton
            entity="doctor_branch_schedule"
            clinicId={clinicId}
            branchId={branchId || null}
            variant="outline"
            size="default"
            onComplete={() => qc.invalidateQueries({ queryKey: ['workforce-schedules'] })}
            label="Import Schedules"
          />
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="p-2 rounded-lg bg-primary/10"><Stethoscope className="h-5 w-5 text-primary" /></div>
            <div>
              <p className="text-2xl font-bold">{assignedDoctors.length}</p>
              <p className="text-xs text-muted-foreground">Doctors at this branch</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="p-2 rounded-lg bg-scoring-good/10"><Users className="h-5 w-5 text-scoring-good" /></div>
            <div>
              <p className="text-2xl font-bold">{branchStaff.filter((s: any) => s.is_active).length}</p>
              <p className="text-xs text-muted-foreground">Active staff</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="p-2 rounded-lg bg-scoring-excellent/10"><Calendar className="h-5 w-5 text-scoring-excellent" /></div>
            <div>
              <p className="text-2xl font-bold">{schedules.length}</p>
              <p className="text-xs text-muted-foreground">Doctor shift slots / week</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="doctors">
        <TabsList>
          <TabsTrigger value="doctors"><Stethoscope className="h-4 w-4 mr-1" />Doctors</TabsTrigger>
          <TabsTrigger value="staff"><Users className="h-4 w-4 mr-1" />Staff</TabsTrigger>
          <TabsTrigger value="schedule"><Calendar className="h-4 w-4 mr-1" />Weekly Schedule</TabsTrigger>
          <TabsTrigger value="roster"><ClipboardList className="h-4 w-4 mr-1" />Staff Roster</TabsTrigger>
          <TabsTrigger value="templates"><LayoutTemplate className="h-4 w-4 mr-1" />Templates</TabsTrigger>
        </TabsList>

        <TabsContent value="doctors" className="space-y-4">
          <div className="flex justify-between items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              {selectedDoctorIds.size > 0 && (
                <>
                  <Badge variant="secondary">{selectedDoctorIds.size} selected</Badge>
                  <Button size="sm" onClick={() => setBulkOpen(true)}>
                    <Zap className="h-3.5 w-3.5 mr-1" />Bulk apply schedule
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setSelectedDoctorIds(new Set())}>Clear</Button>
                </>
              )}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => navigate('/clinic-admin/doctor-onboarding')}>
                <Plus className="h-4 w-4 mr-1" />Onboard New Doctor
              </Button>
              <Button onClick={() => setAssignOpen(true)} disabled={unassignedDoctors.length === 0}>
                <Plus className="h-4 w-4 mr-1" />Assign Existing Doctor
              </Button>
            </div>
          </div>
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <Checkbox
                        checked={assignedDoctors.length > 0 && selectedDoctorIds.size === assignedDoctors.length}
                        onCheckedChange={(v) => toggleAllAssigned(!!v)}
                      />
                    </TableHead>
                    <TableHead>Doctor</TableHead>
                    <TableHead>Specialty</TableHead>
                    <TableHead>Default?</TableHead>
                    <TableHead>Working Days</TableHead>
                    <TableHead>Apply Template</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {assignedDoctors.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                        No doctors at this branch yet. Click "Assign Existing Doctor" above.
                      </TableCell>
                    </TableRow>
                  ) : assignedDoctors.map((d: any) => {
                    const docSched = doctorScheduleMap.get(d.id) || [];
                    const days = new Set(docSched.map((s: any) => s.day_of_week));
                    return (
                      <TableRow key={d.id}>
                        <TableCell>
                          <Checkbox
                            checked={selectedDoctorIds.has(d.id)}
                            onCheckedChange={() => toggleDoctor(d.id)}
                          />
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{d.profiles?.full_name || 'Unknown'}</div>
                          <div className="text-xs text-muted-foreground">{d.medical_license_number || '—'}</div>
                        </TableCell>
                        <TableCell className="text-sm">{(d.specialization || []).join(', ') || '—'}</TableCell>
                        <TableCell>
                          {d.default_branch_id === branchId ? (
                            <Badge className="bg-scoring-excellent/15 text-scoring-excellent border-0">
                              <Star className="h-3 w-3 mr-1" />Default
                            </Badge>
                          ) : (
                            <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => handleSetDefault(d.id)}>
                              Set as default
                            </Button>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            {DAYS.map((label, i) => (
                              <span
                                key={i}
                                className={
                                  'text-[10px] px-1.5 py-0.5 rounded ' +
                                  (days.has(i) ? 'bg-primary/10 text-primary font-semibold' : 'bg-muted text-muted-foreground')
                                }
                              >
                                {label}
                              </span>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Select onValueChange={(v) => applyTemplateToDoctor(d.id, v)}>
                            <SelectTrigger className="h-7 w-[160px] text-xs">
                              <SelectValue placeholder="Pick template…" />
                            </SelectTrigger>
                            <SelectContent>
                              {doctorTemplates.length === 0 ? (
                                <div className="px-2 py-1 text-xs text-muted-foreground">No templates</div>
                              ) : doctorTemplates.map(t => (
                                <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" variant="ghost" onClick={() => setEditHoursDoctor(d)}>
                            <Pencil className="h-3.5 w-3.5 mr-1" />Hours
                          </Button>
                          <Button size="sm" variant="ghost" className="text-scoring-poor" onClick={() => handleRemove(d.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>


        {/* STAFF TAB */}
        <TabsContent value="staff" className="space-y-4">
          <div className="flex justify-end gap-2">
            <Button variant="outline" asChild>
              <Link to="/clinic-admin/staff-onboarding"><Plus className="h-4 w-4 mr-1" />Onboard Staff</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/clinic-admin/users"><ExternalLink className="h-4 w-4 mr-1" />Manage All Staff</Link>
            </Button>
          </div>
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {branchStaff.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">No staff at this branch.</TableCell></TableRow>
                  ) : branchStaff.map((s: any) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.full_name}</TableCell>
                      <TableCell><Badge variant="outline">{s.staff_role}</Badge></TableCell>
                      <TableCell className="text-sm text-muted-foreground">{s.email || '—'}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{s.phone || '—'}</TableCell>
                      <TableCell>
                        <Badge variant={s.is_active ? 'default' : 'secondary'}>{s.is_active ? 'Active' : 'Inactive'}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* WEEKLY SCHEDULE TAB */}
        <TabsContent value="schedule" className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Doctor Weekly Coverage</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Doctor</TableHead>
                    {DAYS.map(d => <TableHead key={d} className="text-center">{d}</TableHead>)}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {assignedDoctors.length === 0 ? (
                    <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">No coverage configured.</TableCell></TableRow>
                  ) : assignedDoctors.map((d: any) => {
                    const docSched = doctorScheduleMap.get(d.id) || [];
                    return (
                      <TableRow key={d.id}>
                        <TableCell className="font-medium">{d.profiles?.full_name}</TableCell>
                        {DAYS.map((_, i) => {
                          const slot = docSched.find((s: any) => s.day_of_week === i);
                          return (
                            <TableCell key={i} className="text-center text-xs">
                              {slot ? (
                                <span className="inline-block px-2 py-1 rounded bg-primary/10 text-primary">
                                  {slot.start_time?.slice(0, 5)}–{slot.end_time?.slice(0, 5)}
                                </span>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="roster" className="space-y-4">
          <StaffRosterTab clinicId={clinicId} branchId={branchId} />
        </TabsContent>

        <TabsContent value="templates" className="space-y-4">
          <ScheduleTemplatesTab clinicId={clinicId} />
        </TabsContent>
      </Tabs>

      {bulkOpen && (
        <BulkAssignDialog
          open={bulkOpen}
          onClose={() => setBulkOpen(false)}
          clinicId={clinicId}
          branchId={branchId}
          branches={branches}
          selectedDoctors={assignedDoctors
            .filter((d: any) => selectedDoctorIds.has(d.id))
            .map((d: any) => ({ id: d.id, name: d.profiles?.full_name || 'Doctor' }))}
          onApplied={() => qc.invalidateQueries({ queryKey: ['workforce-schedules', branchId] })}
        />
      )}

      {/* Assign Doctor Dialog */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Doctor to Branch</DialogTitle>
            <DialogDescription>Adds a default Mon–Sat 09:00–18:00 schedule. Edit hours after.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {unassignedDoctors.map((d: any) => (
              <div key={d.id} className="flex items-center justify-between p-2 rounded border">
                <div>
                  <div className="font-medium text-sm">{d.profiles?.full_name}</div>
                  <div className="text-xs text-muted-foreground">{(d.specialization || []).join(', ')}</div>
                </div>
                <Button size="sm" onClick={() => handleAssign(d.id)}>Assign</Button>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Hours Dialog */}
      {editHoursDoctor && (
        <EditDoctorHoursDialog
          open={!!editHoursDoctor}
          onOpenChange={(o) => !o && setEditHoursDoctor(null)}
          doctor={editHoursDoctor}
          branchId={branchId}
          clinicId={clinicId}
          existing={doctorScheduleMap.get(editHoursDoctor.id) || []}
          onSaved={() => {
            qc.invalidateQueries({ queryKey: ['workforce-schedules', branchId] });
            setEditHoursDoctor(null);
          }}
        />
      )}
    </div>
  );
}

function EditDoctorHoursDialog({ open, onOpenChange, doctor, branchId, clinicId, existing, onSaved }: any) {
  const [rows, setRows] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const init = DAYS.map((_, i) => {
      const ex = existing.find((s: any) => s.day_of_week === i);
      return {
        day_of_week: i,
        enabled: !!ex,
        start_time: ex?.start_time?.slice(0, 5) || '09:00',
        end_time: ex?.end_time?.slice(0, 5) || '18:00',
        id: ex?.id,
      };
    });
    setRows(init);
  }, [existing]);

  const save = async () => {
    setSaving(true);
    try {
      // Delete existing for this doctor+branch, then insert enabled rows
      await (supabase as any)
        .from('doctor_branch_schedules')
        .delete()
        .eq('doctor_id', doctor.id)
        .eq('branch_id', branchId);

      const inserts = rows
        .filter(r => r.enabled)
        .map(r => ({
          clinic_id: clinicId,
          doctor_id: doctor.id,
          branch_id: branchId,
          day_of_week: r.day_of_week,
          start_time: r.start_time,
          end_time: r.end_time,
          is_active: true,
        }));

      if (inserts.length > 0) {
        const { error } = await (supabase as any).from('doctor_branch_schedules').insert(inserts);
        if (error) throw error;
      }
      toast.success('Hours updated');
      onSaved();
    } catch (e: any) {
      toast.error(e.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit Weekly Hours</DialogTitle>
          <DialogDescription>{doctor.profiles?.full_name} — toggle days and set timings</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {rows.map((r, idx) => (
            <div key={r.day_of_week} className="flex items-center gap-3 p-2 rounded border">
              <Switch
                checked={r.enabled}
                onCheckedChange={(v) => setRows(prev => prev.map((x, i) => i === idx ? { ...x, enabled: v } : x))}
              />
              <Label className="w-12 text-sm">{DAYS[r.day_of_week]}</Label>
              <Input
                type="time"
                value={r.start_time}
                disabled={!r.enabled}
                onChange={(e) => setRows(prev => prev.map((x, i) => i === idx ? { ...x, start_time: e.target.value } : x))}
                className="w-28"
              />
              <span className="text-muted-foreground">to</span>
              <Input
                type="time"
                value={r.end_time}
                disabled={!r.enabled}
                onChange={(e) => setRows(prev => prev.map((x, i) => i === idx ? { ...x, end_time: e.target.value } : x))}
                className="w-28"
              />
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save Hours'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
