import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Calendar, Loader2, Clock, Check } from 'lucide-react';
import { toast } from 'sonner';
import { SectionInfoTooltip } from '@/components/ui/SectionInfoTooltip';
import { fetchOrCreatePrimaryBranch } from './ensurePrimaryBranch';


export interface ScheduleSetupStepProps {
  clinicId: string;
  onSaved?: () => void;
}

const DAYS_OF_WEEK = [
  { value: 0, label: 'Sunday', short: 'Sun' },
  { value: 1, label: 'Monday', short: 'Mon' },
  { value: 2, label: 'Tuesday', short: 'Tue' },
  { value: 3, label: 'Wednesday', short: 'Wed' },
  { value: 4, label: 'Thursday', short: 'Thu' },
  { value: 5, label: 'Friday', short: 'Fri' },
  { value: 6, label: 'Saturday', short: 'Sat' },
];

// Full day in half-hour steps, so late clinics (up to 11:30 PM) can be set.
const TIME_SLOTS = Array.from({ length: 48 }, (_, i) => {
  const h = String(Math.floor(i / 2)).padStart(2, '0');
  return `${h}:${i % 2 === 0 ? '00' : '30'}`;
});

export function ScheduleSetupStep({ clinicId, onSaved }: ScheduleSetupStepProps) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'staff' | 'doctors'>('staff');
  const [selectedPerson, setSelectedPerson] = useState<string>('');
  const [scheduleData, setScheduleData] = useState<Record<number, { branch_id: string; start_time: string; end_time: string }>>({});

  const { data: branches = [] } = useQuery({
    queryKey: ['wizard-branches-select', clinicId],
    queryFn: async () => {
      const list = await fetchOrCreatePrimaryBranch(clinicId);
      queryClient.invalidateQueries({ queryKey: ['admin-clinics'] });
      return list;
    },
  });


  const { data: staff = [] } = useQuery({
    queryKey: ['wizard-staff', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('branch_staff')
        .select('id, user_id, full_name, staff_role')
        .eq('clinic_id', clinicId)
        .eq('is_active', true);
      if (error) throw error;
      return data;
    },
  });

  const { data: doctors = [] } = useQuery({
    queryKey: ['wizard-doctors', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('doctor_profiles')
        .select(`
          id,
          user_id,
          profile:profiles!doctor_profiles_user_id_fkey(full_name)
        `)
        .eq('clinic_id', clinicId);
      if (error) throw error;
      return data;
    },
  });

  const { data: existingRosters = [], isLoading: rostersLoading } = useQuery({
    queryKey: ['wizard-rosters', clinicId, selectedPerson, activeTab],
    queryFn: async () => {
      if (!selectedPerson) return [];
      
      const { data, error } = await supabase
        .from('staff_rosters')
        .select('*')
        .eq('clinic_id', clinicId)
        .eq('staff_id', selectedPerson)
        .eq('staff_type', activeTab === 'staff' ? 'staff' : 'doctor')
        .eq('is_active', true);
      if (error) throw error;
      return data;
    },
    enabled: !!selectedPerson,
  });

  // Show the timings already saved for this person instead of blank rows, so
  // editing an existing schedule does not wipe it on save.
  useEffect(() => {
    if (!selectedPerson) return;
    const next: Record<number, { branch_id: string; start_time: string; end_time: string }> = {};
    (existingRosters as any[]).forEach((r) => {
      next[r.day_of_week] = {
        branch_id: r.branch_id || '',
        start_time: String(r.start_time || '09:00').slice(0, 5),
        end_time: String(r.end_time || '18:00').slice(0, 5),
      };
    });
    setScheduleData(next);
  }, [selectedPerson, existingRosters]);

  const { data: allClinicRosters = [] } = useQuery({
    queryKey: ['wizard-all-rosters', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('staff_rosters')
        .select(`
          id,
          staff_id,
          staff_type,
          day_of_week,
          start_time,
          end_time,
          branch_id,
          branch:clinic_branches(branch_name)
        `)
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('day_of_week');
      if (error) throw error;
      return data || [];
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!selectedPerson) throw new Error('No person selected');

      // Delete existing rosters for this person
      await supabase
        .from('staff_rosters')
        .delete()
        .eq('clinic_id', clinicId)
        .eq('staff_id', selectedPerson)
        .eq('staff_type', activeTab === 'staff' ? 'staff' : 'doctor');

      // Insert new rosters
      const rostersToInsert = Object.entries(scheduleData)
        .filter(([_, data]) => data.branch_id)
        .map(([day, data]) => ({
          clinic_id: clinicId,
          branch_id: data.branch_id,
          staff_id: selectedPerson,
          staff_type: activeTab === 'staff' ? 'staff' : 'doctor',
          day_of_week: parseInt(day),
          start_time: data.start_time,
          end_time: data.end_time,
          is_active: true,
        }));

      if (rostersToInsert.length > 0) {
        const { error } = await supabase
          .from('staff_rosters')
          .insert(rostersToInsert);
        if (error) throw error;
      }

      if (activeTab === 'doctors') {
        await supabase
          .from('doctor_branch_schedules')
          .delete()
          .eq('doctor_id', selectedPerson);

        const doctorSchedules = Object.entries(scheduleData)
          .filter(([_, data]) => data.branch_id)
          .map(([day, data]) => ({
            clinic_id: clinicId,
            doctor_id: selectedPerson,
            branch_id: data.branch_id,
            day_of_week: parseInt(day),
            start_time: data.start_time,
            end_time: data.end_time,
            is_active: true,
          }));

        if (doctorSchedules.length > 0) {
          await supabase
            .from('doctor_branch_schedules')
            .insert(doctorSchedules);
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wizard-rosters'] });
      queryClient.invalidateQueries({ queryKey: ['wizard-all-rosters', clinicId] });
      toast.success('Schedule saved successfully');
      onSaved?.();
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to save schedule');
    },
  });

  const handleDayChange = (day: number, field: string, value: string) => {
    setScheduleData((prev) => ({
      ...prev,
      [day]: {
        branch_id: prev[day]?.branch_id || '',
        start_time: prev[day]?.start_time || '09:00',
        end_time: prev[day]?.end_time || '18:00',
        ...prev[day],
        [field]: value,
      },
    }));
  };

  const clearDay = (day: number) => {
    setScheduleData((prev) => {
      const newData = { ...prev };
      delete newData[day];
      return newData;
    });
  };

  const currentList = activeTab === 'staff' ? staff : doctors;
  const hasData = currentList.length > 0;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CardTitle className="text-lg">Weekly Schedules</CardTitle>
            <SectionInfoTooltip
              title="Weekly Rosters & Duty Timings"
              description="Configure duty shifts, working days, and consultation hours for doctors and staff."
              guidelines={[
                'Set start and end times for each day of the week',
                'Duty schedules govern appointment slot availability for online bookings and front-desk scheduling',
                'Different schedules can be assigned per branch location'
              ]}
              example="Dr. Jane: Mon-Fri 10:00 - 18:00 (Main Branch)"
            />
          </div>
          <CardDescription>
            Configure weekly working schedules for staff and doctors. This step is optional.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v as 'staff' | 'doctors'); setSelectedPerson(''); setScheduleData({}); }}>
            <TabsList className="mb-4">
              <TabsTrigger value="staff">Staff</TabsTrigger>
              <TabsTrigger value="doctors">Doctors</TabsTrigger>
            </TabsList>

            <TabsContent value={activeTab}>
              {!hasData ? (
                <div className="text-center py-8">
                  <Calendar className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-medium mb-2">
                    No {activeTab === 'staff' ? 'Staff Members' : 'Doctors'} Found
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Add {activeTab === 'staff' ? 'staff members' : 'doctors'} first to configure their schedules.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Person Selector */}
                  <div className="flex items-center gap-4">
                    <Select value={selectedPerson} onValueChange={(v) => {
                      setSelectedPerson(v);
                      if (branches.length === 1) {
                        const initDays: Record<number, any> = {};
                        DAYS_OF_WEEK.forEach(day => {
                          // Skip Sunday (0) — most clinics are closed; user can add manually
                          if (day.value === 0) return;
                          initDays[day.value] = {
                            branch_id: branches[0].id,
                            start_time: '09:00',
                            end_time: '18:00',
                            is_active: false,
                          };
                        });
                        setScheduleData(initDays);
                      } else {
                        setScheduleData({});
                      }
                    }}>
                      <SelectTrigger className="w-[280px]">
                        <SelectValue placeholder={`Select ${activeTab === 'staff' ? 'staff member' : 'doctor'}`} />
                      </SelectTrigger>
                      <SelectContent>
                        {activeTab === 'staff'
                          ? staff.map((s: any) => (
                              <SelectItem key={s.user_id} value={s.user_id}>
                                {s.full_name} ({s.staff_role})
                              </SelectItem>
                            ))
                          : doctors.map((d: any) => (
                              <SelectItem key={d.user_id} value={d.user_id}>
                                Dr. {d.profile?.full_name || 'Unknown'}
                              </SelectItem>
                            ))
                        }
                      </SelectContent>
                    </Select>

                    {selectedPerson && (
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const targetBranch = branches[0]?.id;
                            if (!targetBranch) return;
                            const bulk: Record<number, { branch_id: string; start_time: string; end_time: string }> = {};
                            DAYS_OF_WEEK.forEach((d) => {
                              // Monday to Saturday default working days
                              if (d.value !== 0) {
                                bulk[d.value] = {
                                  branch_id: targetBranch,
                                  start_time: '09:00',
                                  end_time: '18:00',
                                };
                              }
                            });
                            setScheduleData(bulk);
                            toast.info('Applied 09:00 AM - 06:00 PM to Mon-Sat');
                          }}
                        >
                          <Clock className="h-4 w-4 mr-1 text-primary" />
                          Apply 9 AM - 6 PM (Mon-Sat)
                        </Button>
                        <Button
                          onClick={() => saveMutation.mutate()}
                          disabled={saveMutation.isPending}
                        >
                          {saveMutation.isPending ? (
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          ) : (
                            <Check className="h-4 w-4 mr-2" />
                          )}
                          Save Schedule
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Schedule Grid */}
                  {selectedPerson && (
                    <div className="space-y-3">
                      {rostersLoading ? (
                        <div className="flex items-center justify-center py-8">
                          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        </div>
                      ) : (
                        DAYS_OF_WEEK.map((day) => (
                          <div
                            key={day.value}
                            className="flex flex-wrap items-center gap-3 p-3 rounded-lg border bg-card"
                          >
                            <div className="w-24 font-medium">{day.label}</div>
                            
                            <Select
                              value={scheduleData[day.value]?.branch_id || ''}
                              onValueChange={(v) => handleDayChange(day.value, 'branch_id', v)}
                            >
                              <SelectTrigger className="w-[180px]">
                                <SelectValue placeholder="Select branch" />
                              </SelectTrigger>
                              <SelectContent>
                                {branches.map((branch: any) => (
                                  <SelectItem key={branch.id} value={branch.id}>
                                    {branch.branch_name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>

                            {scheduleData[day.value]?.branch_id && (
                              <>
                                <div className="flex items-center gap-2">
                                  <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
                                  <Select
                                    value={scheduleData[day.value]?.start_time || '09:00'}
                                    onValueChange={(v) => handleDayChange(day.value, 'start_time', v)}
                                  >
                                    <SelectTrigger className="w-[110px] h-9">
                                      <SelectValue placeholder="Start" />
                                    </SelectTrigger>
                                    <SelectContent className="max-h-56 overflow-y-auto">
                                      {TIME_SLOTS.map((slot) => (
                                        <SelectItem key={`start-${day.value}-${slot}`} value={slot}>
                                          {slot}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                  <span className="text-xs text-muted-foreground">to</span>
                                  <Select
                                    value={scheduleData[day.value]?.end_time || '18:00'}
                                    onValueChange={(v) => handleDayChange(day.value, 'end_time', v)}
                                  >
                                    <SelectTrigger className="w-[110px] h-9">
                                      <SelectValue placeholder="End" />
                                    </SelectTrigger>
                                    <SelectContent className="max-h-56 overflow-y-auto">
                                      {TIME_SLOTS.map((slot) => (
                                        <SelectItem key={`end-${day.value}-${slot}`} value={slot}>
                                          {slot}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </div>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => clearDay(day.value)}
                                >
                                  Clear
                                </Button>
                              </>
                            )}

                            {!scheduleData[day.value]?.branch_id && (
                              <Badge variant="secondary">Off</Badge>
                            )}
                          </div>
                        ))
                      )}
                      {/* Save button at bottom of schedule grid for visibility */}
                      <div className="flex justify-end pt-2">
                        <Button
                          onClick={() => saveMutation.mutate()}
                          disabled={saveMutation.isPending}
                          className="gap-2"
                        >
                          {saveMutation.isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Check className="h-4 w-4" />
                          )}
                          Save Schedule
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Configured Rosters Overview for Staff & Doctors */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Calendar className="h-4 w-4 text-primary" />
                Configured Schedules Overview
              </CardTitle>
              <CardDescription>
                Saved weekly working schedules for doctors and staff in this clinic.
              </CardDescription>
            </div>
            <Badge variant="outline">
              {(allClinicRosters as any[]).length} Schedule Entries Active
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Doctors Section */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Doctors Schedules ({doctors.length})
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {doctors.map((d: any) => {
                const docRosters = (allClinicRosters as any[]).filter(r => r.staff_id === d.user_id);
                const hasRoster = docRosters.length > 0;
                const dayLabels = docRosters.map(r => DAYS_OF_WEEK.find(x => x.value === r.day_of_week)?.short).filter(Boolean).join(', ');
                const timing = hasRoster ? `${docRosters[0]?.start_time?.slice(0, 5)} - ${docRosters[0]?.end_time?.slice(0, 5)}` : '';
                const branchName = docRosters[0]?.branch?.branch_name || branches[0]?.branch_name || 'Primary Branch';

                return (
                  <div
                    key={d.user_id}
                    className={`p-3 rounded-lg border flex items-center justify-between transition-colors ${
                      selectedPerson === d.user_id && activeTab === 'doctors'
                        ? 'border-primary bg-primary/5'
                        : 'bg-card hover:bg-muted/40'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">Dr. {d.profile?.full_name || 'Doctor'}</span>
                        {hasRoster ? (
                          <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] h-5 px-1.5">
                            <Check className="h-3 w-3 mr-1" />
                            {docRosters.length} Days
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-muted-foreground text-[10px] h-5 px-1.5">
                            Not Set
                          </Badge>
                        )}
                      </div>
                      {hasRoster ? (
                        <p className="text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">{dayLabels}</span> • {timing} ({branchName})
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground">No weekly schedule configured yet</p>
                      )}
                    </div>
                    <Button
                      variant={selectedPerson === d.user_id && activeTab === 'doctors' ? 'secondary' : 'outline'}
                      size="sm"
                      className="h-8 text-xs ml-2 shrink-0"
                      onClick={() => {
                        setActiveTab('doctors');
                        setSelectedPerson(d.user_id);
                      }}
                    >
                      {hasRoster ? 'Edit' : 'Set Schedule'}
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Staff Section */}
          <div className="space-y-2 pt-2 border-t">
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Staff Schedules ({staff.length})
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {staff.map((s: any) => {
                const staffRosters = (allClinicRosters as any[]).filter(r => r.staff_id === s.user_id);
                const hasRoster = staffRosters.length > 0;
                const dayLabels = staffRosters.map(r => DAYS_OF_WEEK.find(x => x.value === r.day_of_week)?.short).filter(Boolean).join(', ');
                const timing = hasRoster ? `${staffRosters[0]?.start_time?.slice(0, 5)} - ${staffRosters[0]?.end_time?.slice(0, 5)}` : '';
                const branchName = staffRosters[0]?.branch?.branch_name || branches[0]?.branch_name || 'Primary Branch';

                return (
                  <div
                    key={s.user_id}
                    className={`p-3 rounded-lg border flex items-center justify-between transition-colors ${
                      selectedPerson === s.user_id && activeTab === 'staff'
                        ? 'border-primary bg-primary/5'
                        : 'bg-card hover:bg-muted/40'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{s.full_name}</span>
                        <span className="text-xs text-muted-foreground capitalize">({s.staff_role})</span>
                        {hasRoster ? (
                          <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] h-5 px-1.5">
                            <Check className="h-3 w-3 mr-1" />
                            {staffRosters.length} Days
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-muted-foreground text-[10px] h-5 px-1.5">
                            Not Set
                          </Badge>
                        )}
                      </div>
                      {hasRoster ? (
                        <p className="text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">{dayLabels}</span> • {timing} ({branchName})
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground">No weekly schedule configured yet</p>
                      )}
                    </div>
                    <Button
                      variant={selectedPerson === s.user_id && activeTab === 'staff' ? 'secondary' : 'outline'}
                      size="sm"
                      className="h-8 text-xs ml-2 shrink-0"
                      onClick={() => {
                        setActiveTab('staff');
                        setSelectedPerson(s.user_id);
                      }}
                    >
                      {hasRoster ? 'Edit' : 'Set Schedule'}
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
