import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { ReportImageViewer } from "@/components/reports/ReportImageViewer";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { HairAnalysis } from "@/types/hair-analysis";

interface HairImageSectionProps {
  analysis: HairAnalysis;
  imageUrl?: string | null;
}

export const HairImageSection = ({ analysis, imageUrl }: HairImageSectionProps) => {
  const [enlarged, setEnlarged] = useState(false);
  const formattedDate = analysis?.created_at
    ? format(new Date(analysis.created_at), "MMMM d, yyyy")
    : format(new Date(), "MMMM d, yyyy");

  const healthScore = typeof analysis.overall_health_score === 'number' 
    ? analysis.overall_health_score 
    : parseInt(String(analysis.overall_health_score), 10) || 0;

  if (!imageUrl) {
    return (
      <section className="mb-8 break-inside-avoid">
        <div className="w-full max-w-2xl mx-auto">
          <div className="bg-gray-100 rounded-lg p-8 text-center">
            <p className="text-gray-500">No hair analysis image available</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mb-8 break-inside-avoid">
      <div className="w-full max-w-2xl mx-auto">
        <div className="relative bg-white rounded-lg shadow-lg overflow-hidden border border-gray-200">
          <Button variant="ghost" aria-label="Enlarge hair analysis scan" onClick={() => setEnlarged(true)} className="aspect-video h-auto w-full p-0">
            <img
              src={imageUrl}
              alt="Hair analysis scan"
              className="w-full h-full object-cover"
            />
          </Button>
          
          {/* Overlay Information */}
          <div className="pointer-events-none absolute top-4 left-4 flex flex-col gap-2">
            <Badge variant="secondary" className="bg-white/90 text-gray-800 text-xs">
              Analysis Date: {formattedDate}
            </Badge>
            <Badge variant="default" className="bg-amber-600/90 text-white text-xs">
              Health Score: {healthScore}%
            </Badge>
          </div>
          
          <div className="pointer-events-none absolute top-4 right-4">
            <Badge variant="outline" className="bg-white/90 text-gray-800 text-xs">
              {analysis.hair_type || 'Hair Type Unknown'}
            </Badge>
          </div>
          
          {/* Bottom overlay with additional info */}
          <div className="pointer-events-none absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-4">
            <div className="flex justify-between items-end text-white text-sm">
              <div>
                <p className="font-semibold">Hair Analysis Scan</p>
                <p className="text-xs opacity-90">AI-powered comprehensive assessment</p>
              </div>
              <div className="text-right">
                <p className="text-xs opacity-90">Density: {analysis.follicle_density || 'N/A'}</p>
                <p className="text-xs opacity-90">Condition: {analysis.scalp_condition || 'N/A'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
      <ReportImageViewer image={enlarged ? { src: imageUrl, label: "Hair analysis scan" } : null} onClose={() => setEnlarged(false)} />
    </section>
  );
};