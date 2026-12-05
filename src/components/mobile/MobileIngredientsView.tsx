import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Search, 
  Filter, 
  AlertTriangle, 
  CheckCircle,
  Beaker,
  Leaf,
  Sparkles,
  Shield,
  ChevronRight,
  X,
  Info
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface MobileIngredientsViewProps {
  ingredients: string[];
  category?: "medicine" | "cosmetic" | "skin" | "hair" | "neutral";
}

interface IngredientInfo {
  name: string;
  type: "active" | "inactive" | "preservative" | "natural" | "synthetic";
  safety: "safe" | "caution" | "avoid";
  description?: string;
}

export const MobileIngredientsView: React.FC<MobileIngredientsViewProps> = ({ 
  ingredients, 
  category = "neutral" 
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedFilter, setSelectedFilter] = useState<string>("all");
  const [selectedIngredient, setSelectedIngredient] = useState<IngredientInfo | null>(null);

  // Categorize ingredients based on common patterns
  const categorizeIngredient = (ingredient: string): IngredientInfo => {
    const name = ingredient.toLowerCase();
    
    if (name.includes('acid') || name.includes('retinol') || name.includes('vitamin') || 
        name.includes('salicylic') || name.includes('glycolic') || name.includes('niacin')) {
      return {
        name: ingredient,
        type: "active",
        safety: "safe",
        description: "Active ingredient that provides primary therapeutic benefits"
      };
    }
    
    if (name.includes('paraben') || name.includes('phenoxyethanol') || 
        name.includes('benzoate') || name.includes('sorbate')) {
      return {
        name: ingredient,
        type: "preservative",
        safety: name.includes('paraben') ? "caution" : "safe",
        description: "Preservative that maintains product stability and prevents contamination"
      };
    }
    
    if (name.includes('extract') || name.includes('oil') || name.includes('butter') ||
        name.includes('aloe') || name.includes('chamomile') || name.includes('green tea')) {
      return {
        name: ingredient,
        type: "natural",
        safety: "safe",
        description: "Natural ingredient derived from plants with beneficial properties"
      };
    }
    
    return {
      name: ingredient,
      type: "inactive",
      safety: "safe",
      description: "Supporting ingredient for texture, stability, or delivery"
    };
  };

  const categorizedIngredients = ingredients.map(categorizeIngredient);
  const filteredIngredients = categorizedIngredients.filter(ingredient => {
    const matchesSearch = ingredient.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = selectedFilter === "all" || ingredient.type === selectedFilter;
    return matchesSearch && matchesFilter;
  });

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "active": return <Sparkles className="h-4 w-4" />;
      case "natural": return <Leaf className="h-4 w-4" />;
      case "preservative": return <Shield className="h-4 w-4" />;
      default: return <Beaker className="h-4 w-4" />;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case "active": return "bg-purple-500 text-white";
      case "natural": return "bg-green-500 text-white";
      case "preservative": return "bg-blue-500 text-white";
      default: return "bg-gray-500 text-white";
    }
  };

  const getSafetyIcon = (safety: string) => {
    switch (safety) {
      case "safe": return <CheckCircle className="h-4 w-4 text-green-500" />;
      case "caution": return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
      case "avoid": return <AlertTriangle className="h-4 w-4 text-red-500" />;
      default: return <Info className="h-4 w-4 text-gray-500" />;
    }
  };

  const filterOptions = [
    { value: "all", label: "All" },
    { value: "active", label: "Active" },
    { value: "natural", label: "Natural" },
    { value: "preservative", label: "Preservative" },
    { value: "inactive", label: "Other" }
  ];

  if (selectedIngredient) {
    return (
      <div className="h-full flex flex-col">
        {/* Header - Fixed */}
        <div className="flex items-center gap-3 p-4 border-b border-gray-100 bg-white flex-shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSelectedIngredient(null)}
            className="p-2"
          >
            <ChevronRight className="h-5 w-5 rotate-180" />
          </Button>
          <h2 className="font-semibold text-lg truncate">Ingredient Details</h2>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-4 space-y-6 pb-20">
            <div>
              <h3 className="text-xl font-bold text-gray-900 mb-2 break-words">
                {selectedIngredient.name}
              </h3>
              <div className="flex items-center gap-2 mb-4">
                <Badge className={cn("flex items-center gap-1", getTypeColor(selectedIngredient.type))}>
                  {getTypeIcon(selectedIngredient.type)}
                  <span className="capitalize">{selectedIngredient.type}</span>
                </Badge>
                <div className="flex items-center gap-1">
                  {getSafetyIcon(selectedIngredient.safety)}
                  <span className={cn(
                    "text-sm font-medium capitalize",
                    selectedIngredient.safety === "safe" ? "text-green-600" :
                    selectedIngredient.safety === "caution" ? "text-yellow-600" : "text-red-600"
                  )}>
                    {selectedIngredient.safety}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 rounded-lg p-4">
              <h4 className="font-semibold text-gray-900 mb-2">Description</h4>
              <p className="text-gray-700 leading-relaxed break-words">
                {selectedIngredient.description}
              </p>
            </div>

            {selectedIngredient.safety === "caution" && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-yellow-800 mb-1">Caution Advised</h4>
                    <p className="text-sm text-yellow-700 leading-relaxed">
                      This ingredient may cause sensitivity in some individuals. Consider patch testing before full use.
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="bg-blue-50 rounded-lg p-4">
              <h4 className="font-semibold text-blue-900 mb-2">Function</h4>
              <p className="text-sm text-blue-800">
                {selectedIngredient.type === "active" && "Provides primary therapeutic or cosmetic benefits"}
                {selectedIngredient.type === "natural" && "Natural ingredient with beneficial properties"}
                {selectedIngredient.type === "preservative" && "Maintains product stability and prevents contamination"}
                {selectedIngredient.type === "inactive" && "Supports product texture, stability, or delivery"}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header - Fixed */}
      <div className="p-4 border-b border-gray-100 bg-white flex-shrink-0">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Beaker className="h-5 w-5 text-gray-600" />
            <h2 className="font-semibold text-lg">Ingredients</h2>
          </div>
          <Badge variant="secondary" className="text-sm">
            {ingredients.length}
          </Badge>
        </div>

        {/* Search */}
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search ingredients..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-10 h-10"
          />
          {searchTerm && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSearchTerm("")}
              className="absolute right-2 top-1/2 transform -translate-y-1/2 h-6 w-6 p-0"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>

        {/* Filters */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {filterOptions.map((option) => (
            <Button
              key={option.value}
              variant={selectedFilter === option.value ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedFilter(option.value)}
              className="text-xs h-7 px-3 flex-shrink-0 whitespace-nowrap"
            >
              {option.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Scrollable Content Area with proper bottom padding */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-4 space-y-3 pb-32">
          <AnimatePresence>
            {filteredIngredients.map((ingredient, index) => (
              <motion.div
                key={ingredient.name}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ delay: index * 0.05 }}
                onClick={() => setSelectedIngredient(ingredient)}
                className="bg-white border border-gray-200 rounded-lg p-4 active:bg-gray-50 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      {getSafetyIcon(ingredient.safety)}
                      <h3 className="font-medium text-gray-900 truncate text-sm">
                        {ingredient.name}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge 
                        variant="outline" 
                        className={cn("text-xs flex items-center gap-1", getTypeColor(ingredient.type))}
                      >
                        {getTypeIcon(ingredient.type)}
                        <span className="capitalize">{ingredient.type}</span>
                      </Badge>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-gray-400 flex-shrink-0" />
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {filteredIngredients.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <Beaker className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <h3 className="text-lg font-medium mb-2">No ingredients found</h3>
              <p className="text-sm">Try adjusting your search criteria</p>
            </div>
          )}

          {/* Summary Section - Now with proper spacing */}
          <div className="mt-8 p-4 bg-gray-50 rounded-lg">
            <h4 className="font-semibold text-gray-900 mb-3 text-center">Summary</h4>
            <div className="grid grid-cols-2 gap-3">
              <div className="text-center p-3 bg-purple-50 rounded-lg">
                <div className="font-bold text-lg text-purple-600">
                  {categorizedIngredients.filter(i => i.type === "active").length}
                </div>
                <div className="text-xs text-purple-700">Active</div>
              </div>
              <div className="text-center p-3 bg-green-50 rounded-lg">
                <div className="font-bold text-lg text-green-600">
                  {categorizedIngredients.filter(i => i.type === "natural").length}
                </div>
                <div className="text-xs text-green-700">Natural</div>
              </div>
              <div className="text-center p-3 bg-blue-50 rounded-lg">
                <div className="font-bold text-lg text-blue-600">
                  {categorizedIngredients.filter(i => i.type === "preservative").length}
                </div>
                <div className="text-xs text-blue-700">Preservative</div>
              </div>
              <div className="text-center p-3 bg-emerald-50 rounded-lg">
                <div className="font-bold text-lg text-emerald-600">
                  {categorizedIngredients.filter(i => i.safety === "safe").length}
                </div>
                <div className="text-xs text-emerald-700">Safe</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
