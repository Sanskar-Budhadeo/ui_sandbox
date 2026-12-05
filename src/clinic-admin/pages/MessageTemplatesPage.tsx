import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { FileText } from 'lucide-react';
import { TemplateManager } from '@/components/communications/TemplateManager';
import { useClinic } from '@/hooks/useClinic';
import { useAuth } from '@/contexts/AuthContext';

const MessageTemplatesPage = () => {
  const { clinic } = useClinic();
  const { user } = useAuth();
  const clinicId = clinic?.id || '';

  if (!clinicId) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">Loading clinic information...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Template Variables Info */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Available Variables</CardTitle>
          <CardDescription>
            Use these placeholders in your templates - they will be replaced with actual values when sending
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            <code className="bg-muted px-2 py-1 rounded text-sm">{'{patient_name}'}</code>
            <code className="bg-muted px-2 py-1 rounded text-sm">{'{appointment_date}'}</code>
            <code className="bg-muted px-2 py-1 rounded text-sm">{'{appointment_time}'}</code>
            <code className="bg-muted px-2 py-1 rounded text-sm">{'{clinic_name}'}</code>
            <code className="bg-muted px-2 py-1 rounded text-sm">{'{doctor_name}'}</code>
            <code className="bg-muted px-2 py-1 rounded text-sm">{'{service_name}'}</code>
            <code className="bg-muted px-2 py-1 rounded text-sm">{'{clinic_phone}'}</code>
          </div>
        </CardContent>
      </Card>

      {/* Template Manager */}
      <TemplateManager clinicId={clinicId} createdBy={user?.id || ''} />
    </div>
  );
};

export default MessageTemplatesPage;
