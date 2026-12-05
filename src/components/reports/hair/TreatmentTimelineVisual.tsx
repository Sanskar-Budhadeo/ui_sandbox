
import React from 'react';
import { TreatmentTimelineEvent } from '@/types/hair-analysis';
import { CheckCircle, Zap, TrendingUp, Droplets, Shield } from 'lucide-react';

interface TreatmentTimelineVisualProps {
  timeline?: TreatmentTimelineEvent[];
}

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <h2 className="text-2xl font-bold text-gray-800 border-b pb-4 mb-6">{children}</h2>
);

const FocusIcon = ({ focus }: { focus: string }) => {
    // All icons are now neutral gray
    switch (focus) {
        case 'hydration': return <Droplets className="h-5 w-5 text-gray-500" />;
        case 'strength': return <Shield className="h-5 w-5 text-gray-500" />;
        case 'growth': return <TrendingUp className="h-5 w-5 text-gray-500" />;
        case 'scalp_health': return <Zap className="h-5 w-5 text-gray-500" />;
        default: return <CheckCircle className="h-5 w-5 text-gray-500" />;
    }
};

export const TreatmentTimelineVisual: React.FC<TreatmentTimelineVisualProps> = ({ timeline }) => {
  if (!timeline || timeline.length === 0) {
    return null;
  }

  return (
    <section className="break-inside-avoid">
        <SectionTitle>Personalized Treatment Plan</SectionTitle>
        <div className="relative border-l-2 border-gray-200 ml-3 pl-8 py-4 space-y-8">
            {timeline.map((event, index) => (
                <div key={event.week} className="relative">
                    <div className="absolute -left-[43px] top-1 h-6 w-6 rounded-full bg-gray-800 border-4 border-white flex items-center justify-center">
                        <span className="text-white text-xs font-bold">{index + 1}</span>
                    </div>
                    <div className="flex items-start gap-4">
                        <div className="flex-1 bg-white p-4 rounded-lg border border-gray-200 shadow-sm">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-2">
                                <h4 className="font-bold text-gray-800 text-lg">Week {event.week}: {event.action}</h4>
                                <div className="flex items-center gap-2 text-sm text-gray-600 capitalize mt-2 sm:mt-0">
                                    <FocusIcon focus={event.focus} />
                                    <span>{event.focus.replace('_', ' ')}</span>
                                </div>
                            </div>
                            <p className="text-sm text-gray-600">
                                <span className="font-semibold">Expected Outcome:</span> {event.expected_outcome}
                            </p>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    </section>
  );
};
