
import React from "react";
import { Clock, Activity } from "lucide-react";
import { AntiAgingAnalysis as AntiAgingAnalysisType, AgingFactor } from "@/types/skin-analysis";
import { Progress } from "@/components/ui/progress";

interface AntiAgingAnalysisProps {
  antiAgingData?: AntiAgingAnalysisType;
}

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <h2 className="text-xl font-bold border-b-2 border-gray-800 pb-2 mb-6 uppercase tracking-wider flex items-center gap-2">
      {children}
    </h2>
);

export const AntiAgingAnalysis: React.FC<AntiAgingAnalysisProps> = ({ antiAgingData }) => {
  if (!antiAgingData) {
    return (
        <section className="mt-12 break-inside-avoid">
            <SectionTitle>
                <Clock className="h-5 w-5 text-purple-500" />
                Anti-Aging Analysis
            </SectionTitle>
            <p className="text-gray-500 italic">No anti-aging analysis data available.</p>
        </section>
    );
  }

  const getColorForScore = (score: number): string => {
    if (score >= 80) return "bg-green-500";
    if (score >= 60) return "bg-blue-500";
    if (score >= 40) return "bg-yellow-500";
    if (score >= 20) return "bg-orange-500";
    return "bg-red-500";
  };

  const getTextColorForScore = (score: number): string => {
    if (score >= 80) return "text-green-600";
    if (score >= 60) return "text-blue-600";
    if (score >= 40) return "text-yellow-600";
    if (score >= 20) return "text-orange-600";
    return "text-red-600";
  };

  const getScoreDescription = (score: number): string => {
    if (score >= 80) return "Excellent";
    if (score >= 60) return "Good";
    if (score >= 40) return "Moderate";
    if (score >= 20) return "Fair";
    return "Poor";
  };

  const isAgingFactorObject = (factor: any): factor is AgingFactor => {
    return typeof factor === 'object' && factor !== null && 'factor' in factor && 'impact' in factor;
  };

  return (
    <section className="mt-12 break-inside-avoid">
        <SectionTitle>
          <Clock className="h-5 w-5 text-purple-500" />
          Anti-Aging Analysis
        </SectionTitle>
      <div className="space-y-6">
        {/* Collagen Assessment */}
        {typeof antiAgingData.collagen_score === 'number' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-purple-500" />
                <span className="font-medium">Collagen Assessment</span>
              </div>
              <span className={`font-medium ${getTextColorForScore(antiAgingData.collagen_score)}`}>
                {getScoreDescription(antiAgingData.collagen_score)}
              </span>
            </div>
            <Progress
              value={antiAgingData.collagen_score}
              className="h-2"
              indicatorClassName={getColorForScore(antiAgingData.collagen_score)}
            />
            <p className="text-sm text-gray-500">
              {antiAgingData.collagen_score > 70
                ? "Excellent collagen density and structure."
                : antiAgingData.collagen_score > 40
                ? "Moderate collagen health with some signs of degradation."
                : "Significant collagen breakdown observed."}
            </p>
          </div>
        )}

        {/* Biological vs Chronological Age */}
        {typeof antiAgingData.biological_age === 'number' && (
          <div className="p-4 bg-gray-50 rounded-lg">
            <h4 className="font-medium mb-2 text-purple-700">Biological Skin Age</h4>
            <div className="flex items-center gap-3">
              <div className="text-3xl font-bold text-purple-600">
                {antiAgingData.biological_age}
              </div>
              <div className="text-sm text-gray-500">
                years
                <br />
                <span className="text-xs">
                  Estimated based on skin markers
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Wrinkle & Firmness Analysis by Zones */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6 print-block">
            {antiAgingData.wrinkle_map && typeof antiAgingData.wrinkle_map === 'object' && Object.keys(antiAgingData.wrinkle_map).length > 0 && (
              <div className="space-y-3">
                <h4 className="font-medium">Wrinkle Analysis by Zone</h4>
                <div className="grid grid-cols-2 gap-3">
                  {Object.entries(antiAgingData.wrinkle_map).map(([zone, value]) => (
                    <div key={zone} className="p-3 bg-gray-50 rounded-lg">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-sm capitalize">
                          {zone.replace(/_/g, " ")}
                        </span>
                        <span className={`text-sm font-medium ${getTextColorForScore(100 - (value as number))}`}>
                          {getScoreDescription(100 - (value as number))}
                        </span>
                      </div>
                      <Progress
                        value={value as number}
                        className="h-1.5"
                        indicatorClassName={getColorForScore(100 - (value as number))}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {antiAgingData.firmness_map && typeof antiAgingData.firmness_map === 'object' && Object.keys(antiAgingData.firmness_map).length > 0 && (
              <div className="space-y-3">
                <h4 className="font-medium">Firmness Analysis by Zone</h4>
                <div className="grid grid-cols-2 gap-3">
                  {Object.entries(antiAgingData.firmness_map).map(([zone, value]) => (
                    <div key={zone} className="p-3 bg-gray-50 rounded-lg">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-sm capitalize">{zone.replace(/_/g, " ")}</span>
                        <span className={`text-sm font-medium ${getTextColorForScore(value as number)}`}>
                          {getScoreDescription(value as number)}
                        </span>
                      </div>
                      <Progress
                        value={value as number}
                        className="h-1.5"
                        indicatorClassName={getColorForScore(value as number)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
        </div>

        {/* Aging Factors */}
        {antiAgingData.aging_factors && Array.isArray(antiAgingData.aging_factors) && antiAgingData.aging_factors.length > 0 && (
          <div className="space-y-3">
            <h4 className="font-medium">Key Aging Factors</h4>
            <div className="space-y-2">
              {antiAgingData.aging_factors.map((factor, index) => {
                // Handle object format (detailed aging factors)
                if (isAgingFactorObject(factor)) {
                  const agingFactor = factor as { factor: string; impact: number; type: string };
                  return (
                    <div key={index} className="p-3 bg-gray-50 rounded-lg flex justify-between items-center">
                      <div>
                        <span className="text-sm font-medium">{agingFactor.factor}</span>
                        <p className="text-xs text-gray-500">{agingFactor.type} factor</p>
                      </div>
                      <div className="w-20 flex items-center gap-2">
                        <Progress
                          value={agingFactor.impact}
                          className="h-1.5 w-full"
                          indicatorClassName={getColorForScore(100 - agingFactor.impact)}
                        />
                        <span className="text-xs font-medium">{agingFactor.impact}%</span>
                      </div>
                    </div>
                  );
                }
                
                // Handle string format (simple aging factors)
                return (
                  <div key={index} className="p-3 bg-gray-50 rounded-lg">
                    <span className="text-sm font-medium">{factor as string}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
