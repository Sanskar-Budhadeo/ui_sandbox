
import React from 'react';
import { EnvironmentalImpact } from '@/types/skin-analysis';
import { Sun } from 'lucide-react';

interface EnvironmentalImpactAnalysisProps {
  environmentalData?: EnvironmentalImpact;
}

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <h2 className="text-xl font-bold border-b-2 border-gray-800 pb-2 mb-6 uppercase tracking-wider flex items-center gap-2">
        {children}
    </h2>
);

export const EnvironmentalImpactAnalysis: React.FC<EnvironmentalImpactAnalysisProps> = ({ environmentalData }) => {
  if (!environmentalData) {
    return null;
  }

  return (
    <section className="mt-12 break-inside-avoid">
        <SectionTitle>
            <Sun className="h-5 w-5 text-orange-500" />
            Environmental Impact
        </SectionTitle>
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 print-block">
            <div className="p-4 bg-gray-50 rounded-lg">
                <h4 className="font-semibold text-gray-700">UV Sensitivity</h4>
                <p className="text-2xl font-bold text-orange-600">{environmentalData.uv_sensitivity}/100</p>
            </div>
            <div className="p-4 bg-gray-50 rounded-lg">
                <h4 className="font-semibold text-gray-700">Pollution Sensitivity</h4>
                <p className="text-2xl font-bold text-gray-600">{environmentalData.pollution_sensitivity}/100</p>
            </div>
            <div className="p-4 bg-gray-50 rounded-lg">
                <h4 className="font-semibold text-gray-700">Barrier Function</h4>
                <p className="text-2xl font-bold text-blue-600">{environmentalData.barrier_function}/100</p>
            </div>
        </div>

        {environmentalData.damage_markers && environmentalData.damage_markers.length > 0 && (
            <div>
                <h4 className="font-semibold mt-4 mb-2 text-gray-800">Identified Damage Markers</h4>
                <div className="flex flex-wrap gap-2">
                    {environmentalData.damage_markers.map((marker, i) => <span key={i} className="bg-red-100 text-red-800 text-xs font-medium mr-2 px-2.5 py-0.5 rounded-full">{marker}</span>)}
                </div>
            </div>
        )}

        {environmentalData.climate_recommendations && environmentalData.climate_recommendations.length > 0 && (
            <div>
                <h4 className="font-semibold mt-4 mb-2 text-gray-800">Climate Recommendations</h4>
                <ul className="list-disc list-inside ml-4 space-y-1 text-gray-700">
                    {environmentalData.climate_recommendations.map((rec, i) => <li key={i}>{rec}</li>)}
                </ul>
            </div>
        )}
      </div>
    </section>
  );
};
