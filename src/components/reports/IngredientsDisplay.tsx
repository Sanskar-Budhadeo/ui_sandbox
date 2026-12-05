
import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { 
  Search, 
  Filter, 
  Info, 
  AlertTriangle, 
  CheckCircle,
  Beaker,
  Leaf,
  Sparkles,
  Shield,
  ChevronDown,
  X
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

interface IngredientsDisplayProps {
  ingredients: string[];
  category?: "medicine" | "cosmetic" | "skin" | "hair" | "neutral";
}

interface IngredientInfo {
  name: string;
  type: "active" | "inactive" | "preservative" | "natural" | "synthetic";
  safety: "safe" | "caution" | "avoid";
  description?: string;
}

export const IngredientsDisplay: React.FC<IngredientsDisplayProps> = ({ 
  ingredients, 
  category = "neutral" 
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedFilter, setSelectedFilter] = useState<string>("all");
  const [expandedIngredient, setExpandedIngredient] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  // Categorize ingredients based on common patterns
  const categorizeIngredient = (ingredient: string): IngredientInfo => {
    const name = ingredient.toLowerCase();
    
    // Active ingredients patterns
    if (name.includes('acid') || name.includes('retinol') || name.includes('vitamin') || 
        name.includes('salicylic') || name.includes('glycolic') || name.includes('niacin')) {
      return {
        name: ingredient,
        type: "active",
        safety: "safe",
        description: "Active ingredient that provides primary benefits"
      };
    }
    
    // Preservatives
    if (name.includes('paraben') || name.includes('phenoxyethanol') || 
        name.includes('benzoate') || name.includes('sorbate')) {
      return {
        name: ingredient,
        type: "preservative",
        safety: name.includes('paraben') ? "caution" : "safe",
        description: "Preservative that maintains product stability"
      };
    }
    
    // Natural ingredients
    if (name.includes('extract') || name.includes('oil') || name.includes('butter') ||
        name.includes('aloe') || name.includes('chamomile') || name.includes('green tea')) {
      return {
        name: ingredient,
        type: "natural",
        safety: "safe",
        description: "Natural ingredient with beneficial properties"
      };
    }
    
    // Default to inactive/synthetic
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
      case "active": return <Sparkles className="h-4 w-4 flex-shrink-0" />;
      case "natural": return <Leaf className="h-4 w-4 flex-shrink-0" />;
      case "preservative": return <Shield className="h-4 w-4 flex-shrink-0" />;
      default: return <Beaker className="h-4 w-4 flex-shrink-0" />;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case "active": return "bg-purple-100 text-purple-800 border-purple-200";
      case "natural": return "bg-green-100 text-green-800 border-green-200";
      case "preservative": return "bg-blue-100 text-blue-800 border-blue-200";
      default: return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  const getSafetyIcon = (safety: string) => {
    switch (safety) {
      case "safe": return <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />;
      case "caution": return <AlertTriangle className="h-4 w-4 text-yellow-500 flex-shrink-0" />;
      case "avoid": return <AlertTriangle className="h-4 w-4 text-red-500 flex-shrink-0" />;
      default: return <Info className="h-4 w-4 text-gray-500 flex-shrink-0" />;
    }
  };

  const getCategoryClasses = () => {
    switch (category) {
      case "medicine":
        return "border-medicine-primary/20 bg-medicine-light/30";
      case "cosmetic":
        return "border-cosmetic-primary/20 bg-cosmetic-light/30";
      case "skin":
        return "border-skin-primary/20 bg-skin-light/30";
      case "hair":
        return "border-hair-primary/20 bg-hair-light/30";
      default:
        return "border-gray-200 bg-gray-50/30";
    }
  };

  const filterOptions = [
    { value: "all", label: "All", count: categorizedIngredients.length },
    { value: "active", label: "Active", count: categorizedIngredients.filter(i => i.type === "active").length },
    { value: "natural", label: "Natural", count: categorizedIngredients.filter(i => i.type === "natural").length },
    { value: "preservative", label: "Preservative", count: categorizedIngredients.filter(i => i.type === "preservative").length },
    { value: "inactive", label: "Other", count: categorizedIngredients.filter(i => i.type === "inactive").length }
  ].filter(option => option.count > 0);

  const clearSearch = () => {
    setSearchTerm("");
    setSelectedFilter("all");
  };

  return (
    <Card className={cn("shadow-lg w-full max-w-full overflow-hidden", getCategoryClasses())}>
      <CardHeader className="pb-3 px-4 sm:px-6">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Beaker className="h-5 w-5 flex-shrink-0" />
            <span className="truncate">Ingredients Analysis</span>
          </CardTitle>
          <Badge variant="secondary" className="text-sm flex-shrink-0">
            {ingredients.length}
          </Badge>
        </div>
        
        {/* Enhanced Mobile Search */}
        <div className="space-y-3 mt-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search ingredients..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-10 h-11 text-base"
            />
            {(searchTerm || selectedFilter !== "all") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearSearch}
                className="absolute right-2 top-1/2 transform -translate-y-1/2 h-7 w-7 p-0"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
          
          {/* Mobile Filter Toggle */}
          <div className="flex items-center justify-between">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowFilters(!showFilters)}
              className="flex items-center gap-2"
            >
              <Filter className="h-4 w-4" />
              <span>Filters</span>
              <ChevronDown className={cn("h-4 w-4 transition-transform", showFilters && "rotate-180")} />
            </Button>
            
            {filteredIngredients.length !== categorizedIngredients.length && (
              <span className="text-sm text-gray-500">
                {filteredIngredients.length} of {categorizedIngredients.length}
              </span>
            )}
          </div>
          
          {/* Collapsible Filter Chips */}
          <AnimatePresence>
            {showFilters && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="flex flex-wrap gap-2 pt-2">
                  {filterOptions.map((option) => (
                    <Button
                      key={option.value}
                      variant={selectedFilter === option.value ? "default" : "outline"}
                      size="sm"
                      onClick={() => setSelectedFilter(option.value)}
                      className="h-8 px-3 text-sm flex items-center gap-1"
                    >
                      <span>{option.label}</span>
                      <Badge variant="secondary" className="ml-1 text-xs h-5 px-1.5">
                        {option.count}
                      </Badge>
                    </Button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </CardHeader>
      
      <CardContent className="px-4 sm:px-6">
        <ScrollArea className="h-80 sm:h-96">
          <div className="space-y-3 pr-2">
            <AnimatePresence>
              {filteredIngredients.map((ingredient, index) => (
                <motion.div
                  key={ingredient.name}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ delay: index * 0.05 }}
                  className="group"
                >
                  <div
                    className="p-4 bg-white rounded-xl border border-gray-100 hover:border-gray-200 transition-all cursor-pointer hover:shadow-md"
                    onClick={() => setExpandedIngredient(
                      expandedIngredient === ingredient.name ? null : ingredient.name
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex items-center gap-2 flex-shrink-0 mt-1">
                        {getSafetyIcon(ingredient.safety)}
                        {getTypeIcon(ingredient.type)}
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <h4 className="font-semibold text-gray-900 group-hover:text-gray-700 text-base leading-tight break-words">
                            {ingredient.name}
                          </h4>
                          
                          <Badge 
                            variant="outline" 
                            className={cn("text-xs flex-shrink-0 whitespace-nowrap", getTypeColor(ingredient.type))}
                          >
                            {ingredient.type}
                          </Badge>
                        </div>
                        
                        <p className="text-sm text-gray-500 line-clamp-2 break-words">
                          {ingredient.description}
                        </p>
                      </div>
                      
                      <ChevronDown className={cn(
                        "h-5 w-5 text-gray-400 transition-transform flex-shrink-0",
                        expandedIngredient === ingredient.name && "rotate-180"
                      )} />
                    </div>
                    
                    <AnimatePresence>
                      {expandedIngredient === ingredient.name && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="mt-4 pt-4 border-t border-gray-100 overflow-hidden"
                        >
                          <div className="space-y-3">
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-gray-600 font-medium">Safety Level:</span>
                              <div className="flex items-center gap-2">
                                {getSafetyIcon(ingredient.safety)}
                                <span className={cn(
                                  "font-medium capitalize",
                                  ingredient.safety === "safe" ? "text-green-600" :
                                  ingredient.safety === "caution" ? "text-yellow-600" : "text-red-600"
                                )}>
                                  {ingredient.safety}
                                </span>
                              </div>
                            </div>
                            
                            {ingredient.safety === "caution" && (
                              <div className="flex items-start gap-2 p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                                <AlertTriangle className="h-4 w-4 text-yellow-600 flex-shrink-0 mt-0.5" />
                                <p className="text-sm text-yellow-800 leading-relaxed">
                                  Use with caution - may cause sensitivity in some individuals
                                </p>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            
            {filteredIngredients.length === 0 && (
              <div className="text-center py-12 text-gray-500">
                <Beaker className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-medium mb-2">No ingredients found</h3>
                <p className="text-sm">Try adjusting your search or filter criteria</p>
                {(searchTerm || selectedFilter !== "all") && (
                  <Button variant="outline" size="sm" onClick={clearSearch} className="mt-4">
                    Clear filters
                  </Button>
                )}
              </div>
            )}
          </div>
        </ScrollArea>
        
        {/* Enhanced Summary Stats */}
        <div className="mt-6 p-4 bg-gradient-to-r from-gray-50 to-white rounded-xl border">
          <h4 className="font-semibold text-gray-900 mb-4 text-center">Ingredient Breakdown</h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="text-center p-3 bg-purple-50 rounded-lg border border-purple-100">
              <div className="font-bold text-lg text-purple-600">
                {categorizedIngredients.filter(i => i.type === "active").length}
              </div>
              <div className="text-xs text-purple-700 font-medium">Active</div>
            </div>
            <div className="text-center p-3 bg-green-50 rounded-lg border border-green-100">
              <div className="font-bold text-lg text-green-600">
                {categorizedIngredients.filter(i => i.type === "natural").length}
              </div>
              <div className="text-xs text-green-700 font-medium">Natural</div>
            </div>
            <div className="text-center p-3 bg-blue-50 rounded-lg border border-blue-100">
              <div className="font-bold text-lg text-blue-600">
                {categorizedIngredients.filter(i => i.type === "preservative").length}
              </div>
              <div className="text-xs text-blue-700 font-medium">Preservative</div>
            </div>
            <div className="text-center p-3 bg-emerald-50 rounded-lg border border-emerald-100">
              <div className="font-bold text-lg text-emerald-600">
                {categorizedIngredients.filter(i => i.safety === "safe").length}
              </div>
              <div className="text-xs text-emerald-700 font-medium">Safe</div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
