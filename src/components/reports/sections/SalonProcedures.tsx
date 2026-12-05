
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Scissors, Sparkles, Palette, Zap, Clock, DollarSign } from "lucide-react";

interface SalonProceduresProps {
  procedures: string[];
}

export const SalonProcedures = ({ procedures }: SalonProceduresProps) => {
  // Default procedures if none provided
  const defaultProcedures = [
    "Deep Conditioning Treatment",
    "Scalp Massage Therapy", 
    "Protein Reconstruction",
    "Keratin Smoothing Treatment"
  ];

  const finalProcedures = procedures.length > 0 ? procedures : defaultProcedures;

  // Map procedures to icons and details
  const procedureDetails = {
    "Deep Conditioning Treatment": {
      icon: <Sparkles className="h-5 w-5 text-blue-500" />,
      duration: "45 min",
      cost: "$80-120",
      benefit: "Intense hydration"
    },
    "Scalp Massage Therapy": {
      icon: <Scissors className="h-5 w-5 text-green-500" />,
      duration: "30 min", 
      cost: "$40-60",
      benefit: "Improved circulation"
    },
    "Protein Reconstruction": {
      icon: <Zap className="h-5 w-5 text-purple-500" />,
      duration: "60 min",
      cost: "$100-150", 
      benefit: "Strength restoration"
    },
    "Keratin Smoothing Treatment": {
      icon: <Palette className="h-5 w-5 text-amber-500" />,
      duration: "120 min",
      cost: "$200-400",
      benefit: "Frizz reduction"
    }
  };

  return (
    <Card className="border-hair-primary/30 shadow-md">
      <CardHeader className="bg-hair-light border-b border-hair-primary/20">
        <CardTitle className="text-lg text-hair-primary flex items-center gap-2">
          <Scissors className="h-5 w-5" />
          Recommended Salon Procedures
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {finalProcedures.slice(0, 4).map((procedure, index) => {
            const details = procedureDetails[procedure as keyof typeof procedureDetails] || {
              icon: <Sparkles className="h-5 w-5 text-hair-primary" />,
              duration: "30-60 min",
              cost: "$50-150",
              benefit: "Hair improvement"
            };

            return (
              <div key={index} className="p-4 bg-hair-light rounded-lg border border-hair-primary/10 hover:shadow-md transition-shadow">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 mt-1">
                    {details.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-semibold text-gray-900 mb-2">{procedure}</h4>
                    <div className="flex flex-wrap gap-2 mb-2">
                      <Badge variant="outline" className="text-xs">
                        <Clock className="h-3 w-3 mr-1" />
                        {details.duration}
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        <DollarSign className="h-3 w-3 mr-1" />
                        {details.cost}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-600">{details.benefit}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};
