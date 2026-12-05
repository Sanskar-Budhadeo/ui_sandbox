import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  AlertCircle, 
  AlertTriangle,
  CheckCircle,
  FileText
} from 'lucide-react';

interface PatientMedicalRecordProps {
  medicalConditions?: string[];
  allergies?: string[];
  doctorNotes?: string;
  consentGiven: boolean;
  consentDate?: string;
}

export const PatientMedicalRecord: React.FC<PatientMedicalRecordProps> = ({
  medicalConditions,
  allergies,
  doctorNotes,
  consentGiven,
  consentDate,
}) => {
  const hasConditions = medicalConditions && medicalConditions.length > 0;
  const hasAllergies = allergies && allergies.length > 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Medical Conditions + Notes */}
      <Card className="border-border/50">
        <CardHeader className="pb-2 pt-4 px-4">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-info" />
            Medical Record
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4 space-y-4">
          {/* Conditions */}
          <div>
            <p className="text-xs text-muted-foreground mb-2">Conditions</p>
            {hasConditions ? (
              <div className="flex flex-wrap gap-1.5">
                {medicalConditions.map((condition, index) => (
                  <Badge 
                    key={index} 
                    variant="secondary" 
                    className="text-xs bg-secondary/70"
                  >
                    {condition}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No conditions reported</p>
            )}
          </div>

          {/* Doctor Notes */}
          {doctorNotes && (
            <div>
              <p className="text-xs text-muted-foreground mb-1.5 flex items-center gap-1">
                <FileText className="w-3 h-3" />
                Notes
              </p>
              <p className="text-sm text-foreground bg-muted/50 p-2 rounded-md">
                {doctorNotes}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Allergies + Consent */}
      <Card className="border-border/50">
        <CardHeader className="pb-2 pt-4 px-4">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-destructive" />
            Alerts & Consent
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4 space-y-4">
          {/* Allergies */}
          <div>
            <p className="text-xs text-muted-foreground mb-2">Allergies</p>
            {hasAllergies ? (
              <div className="flex flex-wrap gap-1.5">
                {allergies.map((allergy, index) => (
                  <Badge 
                    key={index} 
                    variant="destructive" 
                    className="text-xs"
                  >
                    {allergy}
                  </Badge>
                ))}
              </div>
            ) : (
              <Badge variant="outline" className="text-xs text-success border-success/30">
                <CheckCircle className="w-3 h-3 mr-1" />
                No known allergies
              </Badge>
            )}
          </div>

          {/* Consent Status */}
          <div>
            <p className="text-xs text-muted-foreground mb-2">Consent Status</p>
            {consentGiven ? (
              <div className="flex items-center gap-2 p-2 rounded-md bg-success/10">
                <CheckCircle className="w-4 h-4 text-success" />
                <div>
                  <p className="text-sm font-medium text-success">Consent Given</p>
                  {consentDate && (
                    <p className="text-xs text-muted-foreground">
                      {new Date(consentDate).toLocaleDateString()}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 p-2 rounded-md bg-warning/10">
                <AlertCircle className="w-4 h-4 text-warning" />
                <div>
                  <p className="text-sm font-medium text-warning">Pending Consent</p>
                  <p className="text-xs text-muted-foreground">
                    Patient has not provided consent
                  </p>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
