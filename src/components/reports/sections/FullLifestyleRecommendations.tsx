
import React from 'react';
import { LifestyleRecommendations } from '@/types/skin-analysis';
import { Utensils, HeartPulse, BrainCircuit, Bed, GlassWater } from 'lucide-react';

interface FullLifestyleRecommendationsProps {
  recommendations?: LifestyleRecommendations;
}

const RecommendationCategory: React.FC<{ title: string; recommendations: string[] | undefined; icon: React.ReactNode }> = ({ title, recommendations, icon }) => {
  if (!recommendations || recommendations.length === 0) return null;

  return (
    <div>
      <h4 className="font-semibold text-md mb-2 flex items-center gap-2">
        {icon}
        {title}
      </h4>
      <ul className="list-disc list-inside space-y-1 text-gray-700 pl-4">
        {recommendations.map((rec, index) => <li key={index}>{rec}</li>)}
      </ul>
    </div>
  );
};

export const FullLifestyleRecommendations: React.FC<FullLifestyleRecommendationsProps> = ({ recommendations }) => {
  if (!recommendations) {
    return null;
  }

  const hasRecs = Object.values(recommendations).some(arr => arr && arr.length > 0);
  if (!hasRecs) {
    return null;
  }

  return (
    <section className="mt-12 break-inside-avoid">
        <h2 className="text-xl font-bold border-b-2 border-gray-800 pb-2 mb-6 uppercase tracking-wider">
            Lifestyle & Wellness Plan
        </h2>
        <div className="p-6 border border-gray-200 rounded-lg bg-gray-50/50 space-y-6">
            <RecommendationCategory title="Dietary Suggestions" recommendations={recommendations.diet} icon={<Utensils className="h-5 w-5 text-green-600" />} />
            <RecommendationCategory title="Hydration Tips" recommendations={recommendations.hydration} icon={<GlassWater className="h-5 w-5 text-blue-600" />} />
            <RecommendationCategory title="Exercise Recommendations" recommendations={recommendations.exercise} icon={<HeartPulse className="h-5 w-5 text-red-600" />} />
            <RecommendationCategory title="Stress Management" recommendations={recommendations.stress_management} icon={<BrainCircuit className="h-5 w-5 text-purple-600" />} />
            <RecommendationCategory title="Sleep Hygiene" recommendations={recommendations.sleep} icon={<Bed className="h-5 w-5 text-indigo-600" />} />
        </div>
    </section>
  );
};
