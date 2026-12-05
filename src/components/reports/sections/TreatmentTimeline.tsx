
import React from 'react';
import { TreatmentTimeline as TreatmentTimelineType } from '@/types/skin-analysis';
import { Calendar, ChevronsRight, Target } from 'lucide-react';

interface TreatmentTimelineProps {
  timelineData?: TreatmentTimelineType;
}

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <h2 className="text-xl font-bold border-b-2 border-gray-800 pb-2 mb-6 uppercase tracking-wider flex items-center gap-2">
        {children}
    </h2>
);

export const TreatmentTimeline: React.FC<TreatmentTimelineProps> = ({ timelineData }) => {
  if (!timelineData) return null;

  return (
    <section className="mt-12 break-inside-avoid">
        <SectionTitle>
            <Calendar className="h-5 w-5 text-blue-500" />
            Treatment Timeline & Goals
        </SectionTitle>
      
      <div className="space-y-8">
        {timelineData.short_term && timelineData.short_term.length > 0 && (
        <div>
          <h3 className="font-bold text-lg mb-3 flex items-center gap-2"><ChevronsRight className="h-5 w-5 text-gray-400" />Short-Term Goals (1-4 Weeks)</h3>
          <ul className="list-none space-y-2 pl-5">
            {timelineData.short_term.map((goal, i) => (
              <li key={i} className="flex gap-3">
                <Target className="h-5 w-5 text-green-500 mt-1 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-gray-800">{goal.goal}</p>
                  <p className="text-sm text-gray-600">Focus: {goal.focus_area} | Expected Improvement: {goal.expected_improvement}%</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        )}
        
        {timelineData.medium_term && timelineData.medium_term.length > 0 && (
        <div>
          <h3 className="font-bold text-lg mb-3 flex items-center gap-2"><ChevronsRight className="h-5 w-5 text-gray-400" />Medium-Term Goals (1-3 Months)</h3>
          <ul className="list-none space-y-2 pl-5">
            {timelineData.medium_term.map((goal, i) => (
              <li key={i} className="flex gap-3">
                <Target className="h-5 w-5 text-yellow-500 mt-1 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-gray-800">{goal.goal}</p>
                  <p className="text-sm text-gray-600">Focus: {goal.focus_area} | Expected Improvement: {goal.expected_improvement}%</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        )}

        {timelineData.long_term && timelineData.long_term.length > 0 && (
        <div>
          <h3 className="font-bold text-lg mb-3 flex items-center gap-2"><ChevronsRight className="h-5 w-5 text-gray-400" />Long-Term Goals (3+ Months)</h3>
          <ul className="list-none space-y-2 pl-5">
            {timelineData.long_term.map((goal, i) => (
              <li key={i} className="flex gap-3">
                <Target className="h-5 w-5 text-red-500 mt-1 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-gray-800">{goal.goal}</p>
                  <p className="text-sm text-gray-600">Focus: {goal.focus_area} | Expected Improvement: {goal.expected_improvement}%</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        )}

        {timelineData.maintenance && timelineData.maintenance.length > 0 && (
             <div>
                <h3 className="font-bold text-lg mb-3 flex items-center gap-2"><ChevronsRight className="h-5 w-5 text-gray-400" />Maintenance Plan</h3>
                <ul className="list-disc list-inside ml-4 space-y-1 text-gray-700">
                    {timelineData.maintenance.map((item, i) => <li key={i}>{item}</li>)}
                </ul>
            </div>
        )}
      </div>
    </section>
  );
};
