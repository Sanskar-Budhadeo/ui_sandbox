
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Beaker, AlertTriangle, ChevronRight } from "lucide-react";

interface ProductDetailsProps {
  ingredients: string[];
  warnings: string[];
  usageGuidelines: string;
  storageRequirements: string;
}

export const ProductDetails = ({
  ingredients,
  warnings,
  usageGuidelines,
  storageRequirements,
}: ProductDetailsProps) => {
  // Mock scores for demonstration - in real app these would come from API
  const ingredientScores = ingredients.map((ingredient) => ({
    name: ingredient,
    score: Math.floor(Math.random() * 10) + 1,
    rating: Math.random() > 0.5 ? 'GOOD' : 'FAIR'
  }));

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Beaker className="w-5 h-5 text-medikno-teal" />
            Ingredients Analysis
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[400px] pr-4">
            <div className="space-y-4">
              {ingredientScores.map((ingredient, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium
                      ${ingredient.score >= 7 ? 'bg-green-100 text-green-700' : 
                        ingredient.score >= 4 ? 'bg-orange-100 text-orange-700' : 
                        'bg-red-100 text-red-700'}`}
                    >
                      {ingredient.score}
                    </div>
                    <div>
                      <p className="font-medium">{ingredient.name}</p>
                      <p className={`text-xs ${
                        ingredient.rating === 'GOOD' ? 'text-green-600' : 'text-orange-600'
                      }`}>
                        {ingredient.rating}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-400" />
                </div>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>

      {warnings.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              Warnings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {warnings.map((warning, index) => (
                <div
                  key={index}
                  className="p-3 bg-amber-50 rounded-lg text-amber-800 text-sm"
                >
                  {warning}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Usage Guidelines</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600">{usageGuidelines}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Storage Requirements</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600">{storageRequirements}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
