import React from 'react';
import { formatPhoneDisplay } from '@/lib/phone';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  User, 
  Calendar, 
  Clock, 
  CheckCircle, 
  AlertCircle, 
  Activity, 
  Phone,
  Mail,
  Scan,
  FileText,
  TrendingUp
} from 'lucide-react';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';

interface Patient {
  id: string;
  patient: {
    id: string;
    full_name: string;
    email: string;
    phone?: string;
  };
  consent_given: boolean;
  created_at: string;
  hasActiveBaseline?: boolean;
  lastSessionDate?: string;
  lastSessionType?: string;
  sessionsCount?: number;
  riskLevel?: 'low' | 'medium' | 'high';
}

interface EnhancedPatientCardProps {
  patient: Patient;
  onSessionStart?: (patientId: string, sessionType: 'baseline' | 'follow_up') => void;
}

export const EnhancedPatientCard = ({ patient, onSessionStart }: EnhancedPatientCardProps) => {
  const navigate = useNavigate();

  const getRiskBadge = (level?: string) => {
    if (!level) return null;
    
    const configs = {
      low: { color: 'bg-scoring-good/10 text-scoring-good border-scoring-good/20', label: 'Low Risk' },
      medium: { color: 'bg-scoring-average/10 text-scoring-average border-scoring-average/20', label: 'Medium Risk' },
      high: { color: 'bg-scoring-critical/10 text-scoring-critical border-scoring-critical/20', label: 'High Risk' }
    };
    
    const config = configs[level as keyof typeof configs];
    return (
      <Badge className={config.color}>
        {config.label}
      </Badge>
    );
  };

  const getStatusIndicator = () => {
    if (patient.hasActiveBaseline) {
      return {
        icon: <CheckCircle className="w-4 h-4 text-scoring-good" />,
        text: 'Ready for Follow-up',
        color: 'bg-scoring-good/5 border-scoring-good/20 text-scoring-good'
      };
    }
    return {
      icon: <AlertCircle className="w-4 h-4 text-scoring-average" />,
      text: 'Baseline Required',
      color: 'bg-scoring-average/5 border-scoring-average/20 text-scoring-average'
    };
  };

  const status = getStatusIndicator();

  return (
    <Card className="group hover:shadow-lg transition-all duration-300 border-border/60 hover:border-primary/30">
      <CardContent className="p-6">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-gradient-to-br from-primary to-primary/80 rounded-full flex items-center justify-center shadow-sm">
              <User className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-foreground group-hover:text-primary transition-colors">
                {patient.patient.full_name}
              </h3>
              <p className="text-sm text-muted-foreground">{patientContactEmail(patient.patient.email)}</p>
            </div>
          </div>
          
          <div className="flex flex-col items-end gap-2">
            {patient.consent_given && (
              <CheckCircle className="w-5 h-5 text-scoring-good" />
            )}
            {getRiskBadge(patient.riskLevel)}
          </div>
        </div>

        {/* Patient Info */}
        <div className="space-y-2 mb-4">
          {patient.patient.phone && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Phone className="w-4 h-4" />
              <span>{formatPhoneDisplay(patient.patient.phone)}</span>
            </div>
          )}
          
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Calendar className="w-4 h-4" />
            <span>Registered: {new Date(patient.created_at).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric'
            })}</span>
          </div>

          {patient.lastSessionDate && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Clock className="w-4 h-4" />
              <span>Last {patient.lastSessionType}: {new Date(patient.lastSessionDate).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric'
              })}</span>
            </div>
          )}

          {patient.sessionsCount && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <TrendingUp className="w-4 h-4" />
              <span>{patient.sessionsCount} sessions completed</span>
            </div>
          )}
        </div>

        {/* Status Indicator */}
        <div className={`p-3 rounded-lg border ${status.color} mb-4`}>
          <div className="flex items-center justify-center gap-2">
            {status.icon}
            <span className="text-sm font-medium">{status.text}</span>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mb-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/doctor/patient/${patient.patient.id}`)}
            className="w-full flex items-center gap-2"
          >
            <FileText className="w-4 h-4" />
            View Patient Details
          </Button>
        </div>

        {/* Contact Actions */}
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => window.open(`mailto:${patient.patient.email}`)}
            className="flex items-center gap-2 text-xs"
          >
            <Mail className="w-3 h-3" />
            Email
          </Button>
          
          {patient.patient.phone && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => window.open(`tel:${patient.patient.phone}`)}
              className="flex items-center gap-2 text-xs"
            >
              <Phone className="w-3 h-3" />
              Call
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};