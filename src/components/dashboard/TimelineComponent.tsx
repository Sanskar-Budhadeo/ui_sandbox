
import React from 'react';
import { AnalysisTimeline } from './AnalysisTimeline';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface TimelineComponentProps {
  events: any[];
}

export const TimelineComponent: React.FC<TimelineComponentProps> = ({ events }) => {
  return (
    <Card className="mb-4 lg:mb-6 w-full overflow-hidden">
      <CardHeader className="pb-3 px-4 lg:px-6">
        <CardTitle className="text-base lg:text-lg truncate">Recent Analysis Timeline</CardTitle>
      </CardHeader>
      <CardContent className="px-4 lg:px-6 pb-4 lg:pb-6">
        <div className="w-full overflow-hidden">
          <AnalysisTimeline events={events} />
        </div>
      </CardContent>
    </Card>
  );
};
