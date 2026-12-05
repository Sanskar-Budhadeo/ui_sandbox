import React, { useState, useEffect } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import { Resource, SchedulerAppointment } from './types';
import { ZenotiStyleBookingForm } from '@/components/appointments/ZenotiStyleBookingForm';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { format, addMinutes } from 'date-fns';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { QuickBookTemplates } from './QuickBookTemplates';
import { useAppointmentTemplates, AppointmentTemplate } from './hooks/useAppointmentTemplates';

interface NewBookingDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDate: Date;
  selectedTime?: string;
  selectedResource?: Resource;
  selectedDuration?: number;
  staff: Resource[];
  rooms: Resource[];
  branchId?: string;
  doctorId?: string;
  clinicId?: string;
  onBookingComplete?: () => void;
  checkConflict?: (resourceId: string, startTime: Date, endTime: Date, excludeId?: string) => SchedulerAppointment | null;
}

export const NewBookingDrawer: React.FC<NewBookingDrawerProps> = ({
  isOpen,
  onClose,
  selectedDate: initialDate,
  selectedTime,
  selectedResource,
  selectedDuration,
  branchId,
  doctorId,
  clinicId,
  onBookingComplete,
  checkConflict
}) => {
  const { toast } = useToast();
  const [selectedDate, setSelectedDate] = useState<Date>(initialDate);
  useEffect(() => { if (isOpen) setSelectedDate(initialDate); }, [isOpen, initialDate]);
  const effectiveTime = selectedDate.toDateString() === initialDate.toDateString() ? selectedTime : '';
  const effectiveBranchId = branchId && branchId !== 'all' ? branchId : undefined;
  const [selectedTemplate, setSelectedTemplate] = useState<AppointmentTemplate | null>(null);
  
  // Fetch templates
  const { templates, loading: templatesLoading, incrementUsage } = useAppointmentTemplates({
    doctorId,
    clinicId,
    branchId: effectiveBranchId,
  });
  
  // Conflict detection
  const [conflictWarning, setConflictWarning] = useState<string | null>(null);
  

  useEffect(() => {
    if (isOpen) {
      setSelectedTemplate(null);
      setConflictWarning(null);
    }
  }, [isOpen]);

  // Check for conflicts when resource/time selected
  useEffect(() => {
    if (selectedResource && effectiveTime && checkConflict) {
      const [hours, minutes] = effectiveTime.split(':').map(Number);
      const startTime = new Date(selectedDate);
      startTime.setHours(hours, minutes, 0, 0);
      const endTime = addMinutes(startTime, selectedDuration || selectedTemplate?.duration_minutes || 30);
      
      const conflict = checkConflict(selectedResource.id, startTime, endTime);
      if (conflict) {
        setConflictWarning(
          `${selectedResource.name} has "${conflict.serviceName}" for ${conflict.patientName} at ${format(conflict.startTime, 'h:mm a')}`
        );
      } else {
        setConflictWarning(null);
      }
    } else {
      setConflictWarning(null);
    }
  }, [selectedResource, effectiveTime, selectedDate, selectedDuration, selectedTemplate?.duration_minutes, checkConflict]);

  // Pre-select based on resource type or template
  const preselectedDoctor = selectedTemplate?.default_doctor_id 
    || (selectedResource?.type === 'doctor' ? selectedResource.id : doctorId);
  const preselectedRoom = selectedTemplate?.room_id 
    || (selectedResource?.type === 'room' ? selectedResource.id : undefined);
  const preselectedDuration = selectedTemplate?.duration_minutes || undefined;
  const preselectedServiceIds = selectedTemplate?.service_ids?.length ? selectedTemplate.service_ids : selectedTemplate?.procedure_id ? [selectedTemplate.procedure_id] : undefined;

  const handleTemplateSelect = (template: AppointmentTemplate) => {
    setSelectedTemplate(template);
    incrementUsage(template.id);
    toast({ title: `Template "${template.template_name}" selected` });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-sheet flex justify-end">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-foreground/20 backdrop-blur-[1px]" 
        onClick={onClose} 
      />
      
      {/* Drawer - wider for two-column layout */}
      <div className="relative w-full max-w-4xl bg-background h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
        {/* Conflict Warning */}
        {conflictWarning && (
          <Alert variant="destructive" className="m-4 mb-0">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription className="text-xs">
              <strong>Conflict:</strong> {conflictWarning}
            </AlertDescription>
          </Alert>
        )}

            {/* Booking Header */}
            <div className="p-4 border-b">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="icon" aria-label="Close booking" onClick={onClose}>
                    <X size={20} />
                  </Button>
                  <div>
                    <h2 className="text-lg font-semibold">Book Appointment</h2>
                    <p className="text-sm text-muted-foreground flex flex-wrap items-center gap-1">
                      <input
                        type="date"
                        aria-label="Appointment date"
                        value={format(selectedDate, 'yyyy-MM-dd')}
                        onChange={(e) => { if (e.target.value) { const [y, m, d] = e.target.value.split('-').map(Number); setSelectedDate(new Date(y, m - 1, d)); } }}
                        className="h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground"
                      />
                      {format(selectedDate, 'EEE, MMM d')}{effectiveTime ? ` at ${effectiveTime}` : ' — pick a time slot'}
                      {selectedResource && ` • ${selectedResource.name}`}
                      {selectedTemplate && (
                        <span className="ml-1 text-primary">
                          • {selectedTemplate.template_name}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Book Templates */}
            {!selectedTemplate && templates.length > 0 && (
              <QuickBookTemplates
                templates={templates}
                loading={templatesLoading}
                onSelectTemplate={handleTemplateSelect}
              />
            )}

            {/* Zenoti-Style Booking Form */}
            <ZenotiStyleBookingForm
              mode="quick"
              selectedDate={selectedDate}
              selectedTime={effectiveTime ?? ''}
              preselectedDoctor={preselectedDoctor}
              preselectedRoom={preselectedRoom}
              preselectedDuration={selectedDuration || preselectedDuration}
              preselectedServiceIds={preselectedServiceIds}
              branchId={selectedResource?.branchId || effectiveBranchId}
              doctorId={doctorId}
              clinicId={clinicId}
              onSuccess={() => {
                onBookingComplete?.();
                onClose();
              }}
              onCancel={onClose}
            />
      </div>
    </div>
  );
};
