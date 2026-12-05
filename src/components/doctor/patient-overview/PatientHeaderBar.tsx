import React from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { CallPatientButton } from '@/doctor/components/calling/CallPatientButton';
import { 
  ArrowLeft, 
  Pencil, 
  Trash2, 
  Heart, 
  FileText,
  AlertTriangle,
  CheckCircle,
  MessageCircle
} from 'lucide-react';

interface PatientHeaderBarProps {
  patient: {
    id: string;
    full_name: string;
    email: string;
    phone?: string;
    gender?: string;
    birth_date?: string;
    avatar_url?: string;
    allergies?: string[];
  };
  consentGiven: boolean;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onTreatmentPlans: () => void;
  onDermaSheet: () => void;
}

export const PatientHeaderBar: React.FC<PatientHeaderBarProps> = ({
  patient,
  consentGiven,
  onBack,
  onEdit,
  onDelete,
  onTreatmentPlans,
  onDermaSheet,
}) => {
  const calculateAge = (birthDate: string) => {
    const today = new Date();
    const birth = new Date(birthDate);
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return age;
  };

  const initials = patient.full_name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const hasAllergies = patient.allergies && patient.allergies.length > 0;

  return (
    <div className="bg-card border-b border-border">
      <div className="w-full px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          {/* Back Button + Avatar + Name */}
          <div className="flex items-center gap-4 flex-1">
            <Button aria-label="Go back" variant="ghost" size="icon" onClick={onBack} className="shrink-0">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            
            <Avatar className="h-12 w-12 shrink-0">
              <AvatarImage src={patient.avatar_url} alt={patient.full_name} />
              <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                {initials}
              </AvatarFallback>
            </Avatar>
            
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-semibold text-foreground truncate">
                  {patient.full_name}
                </h1>
                {hasAllergies && (
                  <Badge variant="destructive" className="gap-1 text-xs">
                    <AlertTriangle className="w-3 h-3" />
                    Allergies
                  </Badge>
                )}
                {consentGiven ? (
                  <Badge variant="outline" className="gap-1 text-xs text-success border-success/30">
                    <CheckCircle className="w-3 h-3" />
                    Consent
                  </Badge>
                ) : (
                  <Badge variant="outline" className="gap-1 text-xs text-warning border-warning/30">
                    Pending Consent
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-3 text-sm text-muted-foreground mt-0.5 flex-wrap">
                {patient.birth_date && (
                  <span>{calculateAge(patient.birth_date)}y</span>
                )}
                {patient.gender && (
                  <span className="capitalize">{patient.gender}</span>
                )}
                {patient.phone && (
                  <span className="flex items-center gap-1">
                    {patient.phone}
                    <CallPatientButton
                      phone={patient.phone}
                      patientName={patient.full_name}
                      patientId={patient.id}
                      variant="icon"
                    />
                    <a
                      href={`https://wa.me/91${patient.phone.replace(/[^0-9]/g, '').slice(-10)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center h-6 w-6 rounded-full hover:bg-scoring-excellent/10 transition-colors"
                      title="Open WhatsApp chat"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-scoring-excellent" />
                    </a>
                  </span>
                )}
                <span className="truncate max-w-[200px]">{patient.email}</span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <Button variant="outline" size="sm" onClick={onEdit}>
              <Pencil className="w-4 h-4 mr-1.5" />
              Edit
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={onDelete}
              className="border-destructive/50 text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="w-4 h-4 mr-1.5" />
              Delete
            </Button>
            <Button variant="outline" size="sm" onClick={onTreatmentPlans}>
              <Heart className="w-4 h-4 mr-1.5" />
              Plans
            </Button>
            <Button size="sm" onClick={onDermaSheet}>
              <FileText className="w-4 h-4 mr-1.5" />
              DermaSheet
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
