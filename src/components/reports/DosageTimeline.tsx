import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CalendarClock, Loader2 } from "lucide-react";
import { TimelineEvent } from './types/reportTypes';

interface DosageTimelineProps {
  timelineEvents: TimelineEvent[];
  frequency: string;
  isLoading?: boolean;
}

export const DosageTimeline: React.FC<DosageTimelineProps> = ({ 
  timelineEvents,
  frequency,
  isLoading = false
}) => {
  if (!timelineEvents || timelineEvents.length === 0) {
    return null;
  }

  return (
    <Card className="mt-8 overflow-hidden border-medicine-dark/10">
      <CardHeader className="bg-medicine-light pb-2">
        <CardTitle className="text-base flex items-center">
          <CalendarClock className="mr-2 h-4 w-4" /> Dosage Schedule
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4">
        {isLoading ? (
          <div className="flex justify-center items-center py-8">
            <Loader2 className="h-8 w-8 text-medicine-primary animate-spin" />
          </div>
        ) : (
          <>
            <p className="text-sm text-gray-600 mb-4">
              Recommended dosage schedule: <span className="font-medium">{frequency}</span>
            </p>
            
            <div className="relative border-l-2 border-medicine-primary/50 pl-4 ml-2 space-y-6">
              {timelineEvents.map((event, index) => (
                <div key={index} className="relative">
                  {/* Timeline dot */}
                  <div className="absolute -left-[25px] bg-medicine-primary h-4 w-4 rounded-full border-2 border-white"></div>
                  
                  {/* Event content */}
                  <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
                    <p className="text-sm font-medium text-gray-900">{event.time}</p>
                    <p className="text-sm text-gray-700">{event.event}</p>
                    {event.note && <p className="text-xs text-gray-500 mt-1">{event.note}</p>}
                  </div>
                </div>
              ))}
            </div>
            
            <div className="mt-6 bg-yellow-50 p-3 rounded-lg border border-yellow-100">
              <p className="text-xs text-yellow-700">
                <span className="font-medium">Important:</span> Always follow your healthcare provider's specific instructions, which may differ from these general guidelines.
              </p>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};
