
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Sparkles } from "lucide-react";

interface RecommendedTreatmentsProps {
  treatments: string[];
}

export const RecommendedTreatments = ({ treatments }: RecommendedTreatmentsProps) => {
  return (
    <Card className="border-skin-primary/20 shadow-sm overflow-hidden">
      <CardHeader className="bg-skin-light pb-3">
        <CardTitle className="text-base flex items-center gap-2 text-skin-primary">
          <Sparkles className="h-4 w-4" />
          Recommended Treatments
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {treatments.map((treatment, index) => (
            <div 
              key={index} 
              className="p-3 rounded-lg bg-gradient-to-r from-skin-light/50 to-white border border-skin-primary/10 shadow-sm"
            >
              <div className="flex items-start gap-2">
                <div className="mt-1 h-2 w-2 rounded-full bg-skin-primary flex-shrink-0"></div>
                <p className="text-sm text-gray-700">{treatment}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
