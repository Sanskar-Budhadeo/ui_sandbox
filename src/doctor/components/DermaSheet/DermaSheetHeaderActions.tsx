import React from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { 
  Pill, 
  Save, 
  Check, 
  MicOff,
  ArrowLeft,
  Scissors
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { HeaderActionsContainer } from '../layout/header';

interface PatientInfo {
  full_name: string;
  gender?: string;
  phone?: string;
  allergies?: string[];
  medical_conditions?: string[];
  avatar_url?: string;
}

interface DermaSheetHeaderActionsProps {
  patientInfo: PatientInfo;
  patientId?: string;
  patientAge: number | null;
  caseSheetNumber?: string;
  caseSheetStatus: string;
  isRecording: boolean;
  recordingDuration: number;
  saving: boolean;
  procedureName?: string;
  createdByDoctorName?: string | null;
  onShowLabOrder: () => void;
  onShowQuickRx: () => void;
  onCancelRecording: () => void;
  onSave: () => void;
  onSign: () => void;
  onStartConsultationScribe?: () => void;
}

export const DermaSheetHeaderActions: React.FC<DermaSheetHeaderActionsProps> = ({
  patientInfo,
  patientId,
  patientAge,
  caseSheetNumber,
  caseSheetStatus,
  isRecording,
  recordingDuration,
  saving,
  procedureName,
  createdByDoctorName,
  onShowLabOrder,
  onShowQuickRx,
  onCancelRecording,
  onSave,
  onSign,
  onStartConsultationScribe,
}) => {
  const navigate = useNavigate();

  return (
    <HeaderActionsContainer className="gap-3">
      {/* Back button */}
      <Button 
        variant="ghost" 
        size="sm" 
        onClick={() => navigate(-1)}
        className="mr-2"
      >
        <ArrowLeft className="h-4 w-4" />
      </Button>

      {/* Patient Info */}
      <div className="flex items-center gap-3">
        <Avatar className="h-8 w-8">
          {patientInfo.avatar_url && (
            <AvatarImage src={patientInfo.avatar_url} alt={patientInfo.full_name} />
          )}
          <AvatarFallback className="bg-primary/10 text-primary text-xs font-medium">
            {patientInfo.full_name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="flex items-center gap-2">
          {patientId ? (
            <a
              href={`/doctor/patient/${patientId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-sm hover:underline hover:text-primary transition-colors"
              title="Open patient profile in new tab"
            >
              {patientInfo.full_name}
            </a>
          ) : (
            <span className="font-medium text-sm">{patientInfo.full_name}</span>
          )}
          {patientAge && <span className="text-xs text-muted-foreground">{patientAge}y</span>}
          {patientInfo.gender && <span className="text-xs text-muted-foreground">• {patientInfo.gender}</span>}
          {caseSheetNumber && (
            <Badge variant="outline" className="text-xs">{caseSheetNumber}</Badge>
          )}
          {procedureName && (
            <Badge variant="secondary" className="text-xs bg-primary/10 text-primary">
              <Scissors className="h-3 w-3 mr-1" />
              {procedureName}
            </Badge>
          )}
          {createdByDoctorName && (
            <Badge variant="outline" className="text-xs text-muted-foreground">
              Created by: Dr. {createdByDoctorName}
            </Badge>
          )}
        </div>
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Action Buttons (Voice Scribe, Lab Tests, WhatsApp now live inside the case sheet) */}
      <Button variant="outline" size="sm" onClick={onShowQuickRx} title="Quick Rx (Ctrl+R)">
        <Pill className="h-4 w-4 mr-1" />
        Quick Rx
        <kbd className="ml-2 text-[10px] text-muted-foreground hidden md:inline bg-muted px-1 rounded">
          ⌘R
        </kbd>
      </Button>
      {isRecording && (
        <Button variant="destructive" size="sm" onClick={onCancelRecording}>
          <MicOff className="h-4 w-4 mr-1" />
          Stop ({recordingDuration}s)
        </Button>
      )}
      <Button size="sm" onClick={onSave} disabled={saving} title="Save (Ctrl+S)">
        <Save className="h-4 w-4 mr-1" />
        {saving ? 'Saving...' : 'Save'}
        <kbd className="ml-2 text-[10px] text-muted-foreground hidden md:inline bg-muted px-1 rounded">
          ⌘S
        </kbd>
      </Button>
      {caseSheetStatus !== 'signed' && (
        <Button size="sm" variant="default" onClick={onSign} title="Sign (Ctrl+Shift+S)">
          <Check className="h-4 w-4 mr-1" />
          Sign
          <kbd className="ml-2 text-[10px] text-muted-foreground hidden md:inline bg-muted px-1 rounded">
            ⌘⇧S
          </kbd>
        </Button>
      )}
    </HeaderActionsContainer>
  );
};
