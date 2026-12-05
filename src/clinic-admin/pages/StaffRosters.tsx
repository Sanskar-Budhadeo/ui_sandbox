import React, { useState, useEffect } from 'react';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { useClinic } from '@/hooks/useClinic';
import { useStaffRoster, StaffMember, StaffRoster } from '@/hooks/useStaffRoster';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarPicker } from '@/components/ui/calendar';
import { Calendar, Plus, X, Clock, CalendarOff, Building2, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format, addDays, startOfWeek, subWeeks, addWeeks } from 'date-fns';

const DAYS_OF_WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_ABBREVIATIONS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const BRANCH_COLORS: Record<string, { bg: string; text: string; border: string }> = {};
const COLOR_PALETTE = [
  { bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-300' },
  { bg: 'bg-purple-100', text: 'text-purple-700', border: 'border-purple-300' },
  { bg: 'bg-green-100', text: 'text-green-700', border: 'border-green-300' },
  { bg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-300' },
  { bg: 'bg-pink-100', text: 'text-pink-700', border: 'border-pink-300' },
  { bg: 'bg-cyan-100', text: 'text-cyan-700', border: 'border-cyan-300' },
];

function getBranchColor(branchId: string, index: number) {
  if (!BRANCH_COLORS[branchId]) {
    BRANCH_COLORS[branchId] = COLOR_PALETTE[index % COLOR_PALETTE.length];
  }
  return BRANCH_COLORS[branchId];
}

interface ShiftRow {
  id?: string;
  branch_id: string;
  start_time: string;
  end_time: string;
}

export default function StaffRosters() {
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const { clinic: selectedClinic } = useClinic();
  const {
    rosters, exceptions, staff, isLoading,
    bulkSaveCellShifts, deleteCellShifts, addException, deleteException,
  } = useStaffRoster(selectedClinic?.id);

  const [selectedStaffType, setSelectedStaffType] = useState<'all' | 'staff' | 'doctor'>('all');
  const [weekStart, setWeekStart] = useState<Date>(startOfWeek(new Date(), { weekStartsOn: 0 }));

  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [markAbsent, setMarkAbsent] = useState(false);
  const [exceptionDialogOpen, setExceptionDialogOpen] = useState(false);

  const [selectedCell, setSelectedCell] = useState<{
    staffId: string; staffType: 'staff' | 'doctor'; dayOfWeek: number; cellDate: Date; staffName: string;
  } | null>(null);

  // Dialog form state
  const [shifts, setShifts] = useState<ShiftRow[]>([]);
  const [effectiveFrom, setEffectiveFrom] = useState<string>('');
  const [effectiveUntil, setEffectiveUntil] = useState<string>('');
  const [repeats, setRepeats] = useState<boolean[]>([false, false, false, false, false, false, false]);
  const [notes, setNotes] = useState('');

  const [selectedStaffForException, setSelectedStaffForException] = useState<StaffMember | null>(null);
  const [exceptionForm, setExceptionForm] = useState({
    exception_date: format(new Date(), 'yyyy-MM-dd'),
    exception_type: 'leave' as 'leave' | 'holiday' | 'override' | 'extra_shift',
    override_branch_id: '',
    override_start_time: '09:00',
    override_end_time: '18:00',
    reason: '',
  });

  const { data: branches = [] } = useQuery({
    queryKey: ['clinic-branches', selectedClinic?.id],
    queryFn: async () => {
      if (!selectedClinic?.id) return [];
      const { data } = await supabase
        .from('clinic_branches')
        .select('id, branch_name, branch_code')
        .eq('clinic_id', selectedClinic.id)
        .eq('is_active', true);
      return data || [];
    },
    enabled: !!selectedClinic?.id,
  });

  useEffect(() => {
    setActions(
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => setExceptionDialogOpen(true)}>
          <CalendarOff className="h-4 w-4 mr-2" />
          Add Leave/Exception
        </Button>
      </div>
    );
    return () => clearActions();
  }, [setActions, clearActions]);

  const filteredStaff = staff.filter(s => selectedStaffType === 'all' || s.type === selectedStaffType);

  const getRostersForCell = (staffId: string, staffType: 'staff' | 'doctor', dayOfWeek: number): StaffRoster[] => {
    return rosters
      .filter(r => r.staff_id === staffId && r.staff_type === staffType && r.day_of_week === dayOfWeek)
      .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''));
  };

  const handleCellClick = (member: StaffMember, dayOfWeek: number) => {
    const cellDate = addDays(weekStart, dayOfWeek);
    const existing = getRostersForCell(member.id, member.type, dayOfWeek);
    setSelectedCell({
      staffId: member.id,
      staffType: member.type,
      dayOfWeek,
      cellDate,
      staffName: member.name,
    });

    if (existing.length > 0) {
      setShifts(existing.map(r => ({
        id: r.id,
        branch_id: r.branch_id,
        start_time: (r.start_time || '09:00').slice(0, 5),
        end_time: (r.end_time || '18:00').slice(0, 5),
      })));
      setEffectiveFrom(existing[0].effective_from || format(cellDate, 'yyyy-MM-dd'));
      setEffectiveUntil(existing[0].effective_until || '');
      setNotes(existing[0].notes || '');
    } else {
      setShifts([{ branch_id: branches[0]?.id || '', start_time: '09:00', end_time: '18:00' }]);
      setEffectiveFrom(format(cellDate, 'yyyy-MM-dd'));
      setEffectiveUntil('');
      setNotes('');
    }
    const repeatsInit = [false, false, false, false, false, false, false];
    repeatsInit[dayOfWeek] = true;
    setRepeats(repeatsInit);
    setEditDialogOpen(true);
  };

  const addShift = () => {
    setShifts([...shifts, { branch_id: branches[0]?.id || '', start_time: '09:00', end_time: '18:00' }]);
  };
  const removeShift = (idx: number) => {
    setShifts(shifts.filter((_, i) => i !== idx));
  };
  const updateShift = (idx: number, patch: Partial<ShiftRow>) => {
    setShifts(shifts.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const handleSave = async () => {
    if (!selectedCell || !selectedClinic?.id) return;
    if (shifts.length === 0) return;
    if (shifts.some(s => !s.branch_id || !s.start_time || !s.end_time)) return;
    if (shifts.some(s => s.start_time >= s.end_time)) return;

    const selectedDays = repeats
      .map((checked, idx) => (checked ? idx : -1))
      .filter(d => d >= 0);
    const dayList = selectedDays.length > 0 ? selectedDays : [selectedCell.dayOfWeek];

    await bulkSaveCellShifts.mutateAsync({
      clinic_id: selectedClinic.id,
      staff_id: selectedCell.staffId,
      staff_type: selectedCell.staffType,
      day_of_weeks: dayList,
      shifts: shifts.map(s => ({
        branch_id: s.branch_id,
        start_time: s.start_time,
        end_time: s.end_time,
      })),
      effective_from: effectiveFrom || null,
      effective_until: effectiveUntil || null,
      notes: notes || null,
    });

    setEditDialogOpen(false);
    setSelectedCell(null);
  };

  const handleDeleteClick = () => {
    setMarkAbsent(false);
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedCell || !selectedClinic?.id) return;
    await deleteCellShifts.mutateAsync({
      clinic_id: selectedClinic.id,
      staff_id: selectedCell.staffId,
      staff_type: selectedCell.staffType,
      day_of_week: selectedCell.dayOfWeek,
      markAbsentDate: markAbsent ? format(selectedCell.cellDate, 'yyyy-MM-dd') : undefined,
    });
    setDeleteConfirmOpen(false);
    setEditDialogOpen(false);
    setSelectedCell(null);
  };

  const handleSaveException = async () => {
    if (!selectedStaffForException || !selectedClinic?.id) return;
    const isOverride = exceptionForm.exception_type === 'override' || exceptionForm.exception_type === 'extra_shift';
    await addException.mutateAsync({
      clinic_id: selectedClinic.id,
      staff_id: selectedStaffForException.id,
      staff_type: selectedStaffForException.type,
      exception_date: exceptionForm.exception_date,
      exception_type: exceptionForm.exception_type,
      override_branch_id: isOverride ? exceptionForm.override_branch_id || undefined : undefined,
      override_start_time: isOverride ? exceptionForm.override_start_time : undefined,
      override_end_time: isOverride ? exceptionForm.override_end_time : undefined,
      reason: exceptionForm.reason || undefined,
    });
    setExceptionDialogOpen(false);
    setSelectedStaffForException(null);
  };

  const weekDates = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  if (isLoading) return <div className="p-6">Loading...</div>;

  return (
    <div className="space-y-6">
      {/* Filters + week navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Select value={selectedStaffType} onValueChange={(v) => setSelectedStaffType(v as any)}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Staff</SelectItem>
              <SelectItem value="doctor">Doctors Only</SelectItem>
              <SelectItem value="staff">Staff Only</SelectItem>
            </SelectContent>
          </Select>
          <div className="text-sm text-muted-foreground">{filteredStaff.length} members</div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => setWeekStart(subWeeks(weekStart, 1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="min-w-[220px] justify-start">
                <Calendar className="h-4 w-4 mr-2" />
                {format(weekStart, 'MMM d')} – {format(addDays(weekStart, 6), 'MMM d, yyyy')}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <CalendarPicker
                mode="single"
                selected={weekStart}
                onSelect={(d) => d && setWeekStart(startOfWeek(d, { weekStartsOn: 0 }))}
                initialFocus
              />
            </PopoverContent>
          </Popover>
          <Button variant="outline" size="icon" onClick={() => setWeekStart(addWeeks(weekStart, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setWeekStart(startOfWeek(new Date(), { weekStartsOn: 0 }))}>
            Today
          </Button>
        </div>
      </div>

      {/* Branch Legend */}
      <div className="flex flex-wrap items-center gap-2">
        {branches.map((branch, idx) => {
          const colors = getBranchColor(branch.id, idx);
          return (
            <Badge key={branch.id} variant="outline" className={`${colors.bg} ${colors.text} ${colors.border}`}>
              <Building2 className="h-3 w-3 mr-1" />
              {branch.branch_name}
            </Badge>
          );
        })}
      </div>

      {/* Weekly Roster Grid */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Staff Working Hours
          </CardTitle>
          <CardDescription>
            Click any cell to add or edit shifts. Multiple shifts per day are supported.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="p-3 text-left font-medium w-48 sticky left-0 bg-muted/50">Staff Member</th>
                  {DAYS_OF_WEEK.map((day, idx) => (
                    <th key={day} className="p-3 text-center font-medium min-w-36">
                      <div>{DAY_ABBREVIATIONS[idx]}</div>
                      <div className="text-xs text-muted-foreground font-normal">
                        {format(weekDates[idx], 'MMM d')}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredStaff.length === 0 ? (
                  <tr><td colSpan={8} className="p-8 text-center text-muted-foreground">
                    No staff members found. Add staff in Staff Management first.
                  </td></tr>
                ) : (
                  filteredStaff.map((member) => (
                    <tr key={`${member.type}-${member.id}`} className="border-b hover:bg-muted/30">
                      <td className="p-3 sticky left-0 bg-background">
                        <div className="flex items-center gap-2">
                          <Badge variant={member.type === 'doctor' ? 'default' : 'secondary'} className="text-xs">
                            {member.type === 'doctor' ? 'Dr' : member.role?.substring(0, 3).toUpperCase() || 'STF'}
                          </Badge>
                          <div>
                            <div className="font-medium text-sm">{member.name}</div>
                            <div className="text-xs text-muted-foreground">{member.role}</div>
                          </div>
                        </div>
                      </td>
                      {DAYS_OF_WEEK.map((_, dayIdx) => {
                        const cellRosters = getRostersForCell(member.id, member.type, dayIdx);
                        return (
                          <td
                            key={dayIdx}
                            className="p-1 align-top cursor-pointer hover:bg-muted/50 transition-colors"
                            onClick={() => handleCellClick(member, dayIdx)}
                          >
                            {cellRosters.length > 0 ? (
                              <div className="space-y-1">
                                {cellRosters.map((roster) => {
                                  const branchIdx = branches.findIndex(b => b.id === roster.branch_id);
                                  const colors = getBranchColor(roster.branch_id, branchIdx);
                                  return (
                                    <div
                                      key={roster.id}
                                      className={`rounded-md p-1.5 ${colors.bg} ${colors.text} ${colors.border} border`}
                                    >
                                      <div className="font-medium text-xs truncate">
                                        {roster.branch?.branch_name || 'Branch'}
                                      </div>
                                      <div className="text-[10px] opacity-80 flex items-center justify-center gap-1">
                                        <Clock className="h-3 w-3" />
                                        {roster.start_time?.slice(0, 5)} - {roster.end_time?.slice(0, 5)}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="rounded-md p-2 border border-dashed border-muted-foreground/30 text-muted-foreground/50 hover:border-primary/50 hover:text-primary/50 transition-colors">
                                <Plus className="h-4 w-4 mx-auto" />
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Upcoming Exceptions */}
      {exceptions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarOff className="h-4 w-4" />
              Upcoming Exceptions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {exceptions.slice(0, 5).map((exception) => {
                const member = staff.find(s => s.id === exception.staff_id && s.type === exception.staff_type);
                return (
                  <div key={exception.id} className="flex items-center justify-between p-2 bg-muted/50 rounded-md">
                    <div className="flex items-center gap-3">
                      <Badge variant={exception.exception_type === 'leave' ? 'destructive' : exception.exception_type === 'holiday' ? 'secondary' : 'outline'}>
                        {exception.exception_type}
                      </Badge>
                      <span className="font-medium">{member?.name || 'Unknown'}</span>
                      <span className="text-muted-foreground">{format(new Date(exception.exception_date), 'MMM d, yyyy')}</span>
                      {exception.reason && <span className="text-sm text-muted-foreground">- {exception.reason}</span>}
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => deleteException.mutate(exception.id)}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Edit Shifts Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {selectedCell ? `Edit Shifts — ${selectedCell.staffName} · ${format(selectedCell.cellDate, 'EEE, MMM d')}` : 'Edit Shifts'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Shifts list */}
            <div className="space-y-3">
              <Label>Shifts</Label>
              {shifts.map((shift, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_auto_auto_auto] gap-2 items-end p-2 border rounded-md bg-muted/30">
                  <div>
                    <Label className="text-xs">Branch</Label>
                    <Select value={shift.branch_id} onValueChange={(v) => updateShift(idx, { branch_id: v })}>
                      <SelectTrigger><SelectValue placeholder="Select branch" /></SelectTrigger>
                      <SelectContent>
                        {branches.map((b) => (
                          <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs">Start</Label>
                    <Input type="time" className="w-28" defaultValue={shift.start_time} onBlur={(e) => updateShift(idx, { start_time: e.target.value })} />
                  </div>
                  <div>
                    <Label className="text-xs">End</Label>
                    <Input type="time" className="w-28" defaultValue={shift.end_time} onBlur={(e) => updateShift(idx, { end_time: e.target.value })} />
                  </div>
                  <Button
                    variant="ghost" size="icon"
                    onClick={() => removeShift(idx)}
                    disabled={shifts.length === 1}
                    title="Remove shift"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Button variant="outline" size="sm" onClick={addShift}>
                <Plus className="h-4 w-4 mr-2" />Add Another Shift
              </Button>
            </div>

            {/* Effective range */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Start Date</Label>
                <Input type="date" value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} />
              </div>
              <div>
                <Label>End Date <span className="text-xs text-muted-foreground">(optional)</span></Label>
                <Input type="date" value={effectiveUntil} onChange={(e) => setEffectiveUntil(e.target.value)} />
              </div>
            </div>

            {/* Repeats */}
            <div>
              <Label>Repeats</Label>
              <div className="flex flex-wrap gap-3 mt-2">
                {DAY_ABBREVIATIONS.map((d, idx) => (
                  <label key={d} className="flex items-center gap-1.5 text-sm cursor-pointer">
                    <Checkbox
                      checked={repeats[idx]}
                      onCheckedChange={(c) => {
                        const next = [...repeats];
                        next[idx] = !!c;
                        setRepeats(next);
                      }}
                    />
                    {d}
                  </label>
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Shifts will apply to every selected weekday within the date range.
              </p>
            </div>

            <div>
              <Label>Notes (optional)</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Any special instructions..." />
            </div>
          </div>

          <DialogFooter className="flex justify-between sm:justify-between">
            <Button variant="destructive" onClick={handleDeleteClick}>
              <Trash2 className="h-4 w-4 mr-2" />Delete
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setEditDialogOpen(false)}>Cancel</Button>
              <Button
                onClick={handleSave}
                disabled={shifts.length === 0 || shifts.some(s => !s.branch_id || s.start_time >= s.end_time)}
              >
                Save
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete schedule?</AlertDialogTitle>
            <AlertDialogDescription>
              {selectedCell && (
                <>This will remove all shifts on <strong>{DAYS_OF_WEEK[selectedCell.dayOfWeek]}</strong> for <strong>{selectedCell.staffName}</strong>.</>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex items-center gap-2 py-2">
            <Checkbox id="mark-absent" checked={markAbsent} onCheckedChange={(c) => setMarkAbsent(!!c)} />
            <label htmlFor="mark-absent" className="text-sm cursor-pointer">
              Mark absent for {selectedCell ? format(selectedCell.cellDate, 'MMM d, yyyy') : 'this date'}
            </label>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDelete}>Continue</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Exception Dialog */}
      <Dialog open={exceptionDialogOpen} onOpenChange={setExceptionDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Leave / Exception</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Staff Member</Label>
              <Select
                value={selectedStaffForException ? `${selectedStaffForException.type}-${selectedStaffForException.id}` : ''}
                onValueChange={(v) => {
                  const [type, id] = v.split('-');
                  const member = staff.find(s => s.id === id && s.type === type);
                  setSelectedStaffForException(member || null);
                }}
              >
                <SelectTrigger><SelectValue placeholder="Select staff member" /></SelectTrigger>
                <SelectContent>
                  {staff.map((m) => (
                    <SelectItem key={`${m.type}-${m.id}`} value={`${m.type}-${m.id}`}>
                      {m.name} ({m.type === 'doctor' ? 'Doctor' : m.role})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Date</Label>
              <Input type="date" value={exceptionForm.exception_date} onChange={(e) => setExceptionForm({ ...exceptionForm, exception_date: e.target.value })} />
            </div>
            <div>
              <Label>Type</Label>
              <Select value={exceptionForm.exception_type} onValueChange={(v) => setExceptionForm({ ...exceptionForm, exception_type: v as any })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="leave">Leave</SelectItem>
                  <SelectItem value="holiday">Holiday</SelectItem>
                  <SelectItem value="override">Branch Override</SelectItem>
                  <SelectItem value="extra_shift">Extra Shift</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {(exceptionForm.exception_type === 'override' || exceptionForm.exception_type === 'extra_shift') && (
              <>
                <div>
                  <Label>Override Branch</Label>
                  <Select value={exceptionForm.override_branch_id} onValueChange={(v) => setExceptionForm({ ...exceptionForm, override_branch_id: v })}>
                    <SelectTrigger><SelectValue placeholder="Select branch" /></SelectTrigger>
                    <SelectContent>
                      {branches.map((b) => (
                        <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Start Time</Label>
                    <Input type="time" value={exceptionForm.override_start_time} onChange={(e) => setExceptionForm({ ...exceptionForm, override_start_time: e.target.value })} />
                  </div>
                  <div>
                    <Label>End Time</Label>
                    <Input type="time" value={exceptionForm.override_end_time} onChange={(e) => setExceptionForm({ ...exceptionForm, override_end_time: e.target.value })} />
                  </div>
                </div>
              </>
            )}
            <div>
              <Label>Reason</Label>
              <Textarea value={exceptionForm.reason} onChange={(e) => setExceptionForm({ ...exceptionForm, reason: e.target.value })} placeholder="Reason for leave/exception..." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExceptionDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveException} disabled={!selectedStaffForException}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
