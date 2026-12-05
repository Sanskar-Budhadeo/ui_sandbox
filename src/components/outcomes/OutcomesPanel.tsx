import React, { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { GAISScoreCard } from './GAISScoreCard';
import { ComplicationReporter } from './ComplicationReporter';
import { TrendingUp, AlertTriangle } from 'lucide-react';

interface OutcomesPanelProps {
  patientId: string;
  sessionId?: string;
  doctorId?: string;
  clinicId?: string;
  baselinePhotoUrl?: string;
  followupPhotoUrl?: string;
  readOnly?: boolean;
}

export const OutcomesPanel = ({
  patientId,
  sessionId,
  doctorId,
  clinicId,
  baselinePhotoUrl,
  followupPhotoUrl,
  readOnly = false,
}: OutcomesPanelProps) => {
  const [activeTab, setActiveTab] = useState<'gais' | 'complications'>('gais');

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-heading-5">Outcomes Tracking</CardTitle>
        <CardDescription>
          Record treatment outcomes and track any complications
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'gais' | 'complications')}>
          <TabsList className="grid w-full grid-cols-2 mb-4">
            <TabsTrigger value="gais" className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              GAIS Score
            </TabsTrigger>
            <TabsTrigger value="complications" className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              Complications
            </TabsTrigger>
          </TabsList>

          <TabsContent value="gais">
            <GAISScoreCard
              patientId={patientId}
              sessionId={sessionId}
              doctorId={doctorId}
              clinicId={clinicId}
              baselinePhotoUrl={baselinePhotoUrl}
              followupPhotoUrl={followupPhotoUrl}
              readOnly={readOnly}
            />
          </TabsContent>

          <TabsContent value="complications">
            <ComplicationReporter
              patientId={patientId}
              sessionId={sessionId}
              doctorId={doctorId}
              clinicId={clinicId}
              readOnly={readOnly}
            />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};
