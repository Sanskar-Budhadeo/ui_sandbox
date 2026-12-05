import React from 'react';
import { format } from 'date-fns';
import { Calendar, Clock, User, MapPin, Stethoscope } from 'lucide-react';
import { Patient, Therapist, Room, NewPatientData, AppointmentType } from './appointmentSchema';

interface BookingSummaryProps {
  date?: Date;
  time?: string;
  patient?: Patient | null;
  newPatient?: NewPatientData | null;
  therapist?: Therapist | null;
  room?: Room | null;
  appointmentType?: AppointmentType;
  duration?: number;
  className?: string;
}

const TYPE_LABELS: Record<AppointmentType, string> = {
  consultation: 'Consultation',
  follow_up: 'Follow-up',
  procedure: 'Procedure',
  emergency: 'Emergency',
  treatment: 'Treatment',
};

export const BookingSummary: React.FC<BookingSummaryProps> = ({
  date,
  time,
  patient,
  newPatient,
  therapist,
  room,
  appointmentType = 'consultation',
  duration = 30,
  className = '',
}) => {
  const patientName = patient?.full_name || newPatient?.full_name;
  const patientPhone = patient?.phone || newPatient?.phone;

  return (
    <div className={`p-4 bg-muted/50 rounded-lg space-y-3 ${className}`}>
      <h4 className="font-medium text-sm">Booking Summary</h4>
      
      {date && time && (
        <div className="flex items-center gap-2 text-sm">
          <Calendar className="w-4 h-4 text-primary" />
          <span>{format(date, 'EEEE, MMMM d, yyyy')}</span>
          <Clock className="w-4 h-4 text-primary ml-2" />
          <span>{time}</span>
          <span className="text-muted-foreground">({duration} min)</span>
        </div>
      )}
      
      {patientName && (
        <div className="flex items-center gap-2 text-sm">
          <User className="w-4 h-4 text-primary" />
          <span>{patientName}</span>
          {patientPhone && (
            <span className="text-muted-foreground">({patientPhone})</span>
          )}
        </div>
      )}
      
      {therapist && (
        <div className="flex items-center gap-2 text-sm">
          <Stethoscope className="w-4 h-4 text-primary" />
          <span>{therapist.full_name}</span>
        </div>
      )}
      
      {room && (
        <div className="flex items-center gap-2 text-sm">
          <MapPin className="w-4 h-4 text-primary" />
          <span>{room.resource_name}</span>
        </div>
      )}
      
      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted-foreground">Type:</span>
        <span className="capitalize">{TYPE_LABELS[appointmentType]}</span>
      </div>
    </div>
  );
};
