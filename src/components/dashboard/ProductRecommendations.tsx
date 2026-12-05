
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Star } from "lucide-react";
import { ProductRecommendation } from "@/types/recommendation";

interface ProductRecommendationsProps {
  recommendations: ProductRecommendation[];
  category?: string;
}

export const ProductRecommendations = ({ recommendations, category }: ProductRecommendationsProps) => {
  // Get category-specific styling
  const getCategoryStyle = (itemCategory: string) => {
    const targetCategory = category || itemCategory; // Use passed category if available, otherwise use the item's category
    
    switch (targetCategory.toLowerCase()) {
      case 'medicine': return {
        bgClass: "bg-medicine-light",
        borderClass: "border-medicine-primary/30",
        textClass: "text-medicine-primary"
      };
      case 'cosmetic': return {
        bgClass: "bg-cosmetic-light",
        borderClass: "border-cosmetic-primary/30",
        textClass: "text-cosmetic-primary"
      };
      case 'skin': return {
        bgClass: "bg-skin-light",
        borderClass: "border-skin-primary/30",
        textClass: "text-skin-primary"
      };
      case 'hair': return {
        bgClass: "bg-hair-light",
        borderClass: "border-hair-primary/30",
        textClass: "text-hair-primary"
      };
      default: return {
        bgClass: "bg-gray-100",
        borderClass: "border-gray-300",
        textClass: "text-gray-700"
      };
    }
  };
  
  // Filter recommendations if a specific category is provided
  const filteredRecommendations = category 
    ? recommendations.filter(rec => rec.category.toLowerCase() === category.toLowerCase())
    : recommendations;

  return (
    <Card className="glass-card">
      <CardHeader>
        <CardTitle className="text-xl font-semibold">
          {category ? `${category.charAt(0).toUpperCase() + category.slice(1)} Recommendations` : 'Personalized Recommendations'}
        </CardTitle>
        <CardDescription>
          Products that match your unique profile
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {filteredRecommendations.length > 0 ? (
          filteredRecommendations.map((product, index) => {
            const style = getCategoryStyle(product.category);
            
            return (
              <div 
                key={index}
                className={`p-4 rounded-lg border ${style.borderClass} ${style.bgClass} transition-all hover:shadow-md`}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className={`font-medium ${style.textClass}`}>{product.name}</h3>
                    <Badge className="mt-1">{product.category}</Badge>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className={`text-sm font-bold ${style.textClass}`}>{product.matchScore}%</span>
                    <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                  </div>
                </div>
                
                {product.keyIngredients.length > 0 && (
                  <div className="mt-3">
                    <span className="text-xs text-gray-500">Key Ingredients:</span>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {product.keyIngredients.map((ingredient, i) => (
                        <Badge key={i} variant="outline" className="text-xs">
                          {ingredient}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
                
                {product.benefits.length > 0 && (
                  <div className="mt-3">
                    <span className="text-xs text-gray-500">Benefits:</span>
                    <ul className="mt-1 text-sm text-gray-700 list-disc list-inside">
                      {product.benefits.slice(0, 2).map((benefit, i) => (
                        <li key={i}>{benefit}</li>
                      ))}
                      {product.benefits.length > 2 && (
                        <li className="text-gray-500">+{product.benefits.length - 2} more</li>
                      )}
                    </ul>
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="text-center py-8">
            <p className="text-gray-500">No recommendations available yet</p>
            <p className="text-sm text-gray-400 mt-1">Complete more analyses to receive personalized recommendations</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
