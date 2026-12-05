
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SurfaceAnalysis as SurfaceAnalysisType } from "../types";
import { Fingerprint } from "lucide-react";

interface SurfaceAnalysisProps {
  analysis: SurfaceAnalysisType;
}

export const SurfaceAnalysis = ({ analysis }: SurfaceAnalysisProps) => {
  return (
    <Card className="border-skin-primary/20 shadow-sm overflow-hidden">
      <CardHeader className="bg-skin-light pb-3">
        <CardTitle className="text-base flex items-center gap-2 text-skin-primary">
          <Fingerprint className="h-4 w-4" />
          Surface Analysis
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {Object.entries(analysis).map(([key, value]) => (
            <div key={key} className="flex items-center justify-between border-b border-gray-100 pb-2">
              <span className="text-sm capitalize text-gray-700">{key.replace('_', ' ')}</span>
              <Badge variant="secondary" className="bg-skin-light/70 text-skin-primary">
                {String(value)}
              </Badge>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
