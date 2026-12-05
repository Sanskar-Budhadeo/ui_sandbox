
import React from 'react';
import { ScalpZoneMap } from '@/types/hair-analysis';

interface ScalpZoneMapVisualProps {
  scalpZoneMap?: ScalpZoneMap;
  imageUrl: string | null;
}

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <h2 className="text-2xl font-bold text-gray-800 border-b pb-4 mb-6">{children}</h2>
);

export const ScalpZoneMapVisual: React.FC<ScalpZoneMapVisualProps> = ({ scalpZoneMap, imageUrl }) => {
  if (!scalpZoneMap) {
    return null;
  }
  
  const zones = Object.entries(scalpZoneMap).filter(([key]) => key !== 'priority_zones' && (scalpZoneMap as any)[key] && Object.keys((scalpZoneMap as any)[key]).length > 0);
  const priorityZones = scalpZoneMap.priority_zones || [];

  return (
    <section className="break-inside-avoid">
      <SectionTitle>Scalp Zone Analysis</SectionTitle>
      <div className="grid md:grid-cols-2 gap-8 print:block">
        <div className="space-y-4">
          <h3 className="font-bold text-lg text-gray-800">Visual Reference</h3>
          {imageUrl ? (
            <div className="relative">
                <img src={imageUrl} alt="Hair analysis scan" className="rounded-lg border border-gray-200 shadow-sm" />
                <div className="absolute inset-0 bg-black/5 rounded-lg pointer-events-none"></div>
            </div>
          ) : (
            <div className="aspect-square bg-gray-100 rounded-lg flex items-center justify-center text-gray-500">
              No image available
            </div>
          )}
        </div>
        <div className="space-y-4">
            <h3 className="font-bold text-lg text-gray-800">Zone Breakdown</h3>
            {zones.length > 0 ? zones.map(([zone, data]) => (
                <div key={zone} className="p-3 border border-gray-200 rounded-lg bg-white shadow-sm">
                    <h4 className="font-semibold capitalize text-gray-800">{zone.replace(/_/g, ' ')} (Severity: {Math.round((data.severity || 0) / 10)}/10)</h4>
                    {data.concerns && data.concerns.length > 0 && (
                        <p className="text-sm text-gray-600 mt-1">
                            <span className="font-medium">Concerns:</span> {data.concerns.join(', ')}
                        </p>
                    )}
                </div>
            )) : <p className="text-gray-600">No specific zone issues identified.</p>}
            {priorityZones.length > 0 && (
              <div className="p-4 bg-gray-100 border border-gray-300 rounded-lg mt-4">
                  <h4 className="font-bold text-gray-800">Priority Areas for Treatment</h4>
                  <p className="text-sm text-gray-700 mt-1">
                      Based on severity, focus initial care on: <strong>{priorityZones.map(z => z.replace(/_/g, ' ')).join(', ')}</strong>.
                  </p>
              </div>
            )}
        </div>
      </div>
    </section>
  );
};
