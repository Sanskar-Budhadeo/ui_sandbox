import React from "react";
import { Button } from "@/components/ui/button";
import { QuerySuggestion } from "@/hooks/useBusinessQuery";
import { TrendingUp, Calendar, Package, Users, Globe, BarChart3, Stethoscope } from "lucide-react";

interface ChatSuggestionsProps {
  suggestions: QuerySuggestion[];
  onSelect: (text: string) => void;
}

const categoryColors: Record<string, string> = {
  revenue: "border-scoring-excellent/30 hover:border-scoring-excellent/60 hover:bg-scoring-excellent/5",
  appointments: "border-category-cosmetic/30 hover:border-category-cosmetic/60 hover:bg-category-cosmetic/5",
  inventory: "border-scoring-average/30 hover:border-scoring-average/60 hover:bg-scoring-average/5",
  staff: "border-category-medicine/30 hover:border-category-medicine/60 hover:bg-category-medicine/5",
  patients: "border-category-skin/30 hover:border-category-skin/60 hover:bg-category-skin/5",
  web_search: "border-category-hair/30 hover:border-category-hair/60 hover:bg-category-hair/5",
  clinical: "border-scoring-excellent/30 hover:border-scoring-excellent/60 hover:bg-scoring-excellent/5",
};

const categoryIcons: Record<string, React.ReactNode> = {
  revenue: <TrendingUp className="h-3.5 w-3.5 text-scoring-excellent" />,
  appointments: <Calendar className="h-3.5 w-3.5 text-category-cosmetic" />,
  inventory: <Package className="h-3.5 w-3.5 text-scoring-average" />,
  staff: <Users className="h-3.5 w-3.5 text-category-medicine" />,
  patients: <BarChart3 className="h-3.5 w-3.5 text-category-skin" />,
  web_search: <Globe className="h-3.5 w-3.5 text-category-hair" />,
  clinical: <Stethoscope className="h-3.5 w-3.5 text-scoring-excellent" />,
};

export const ChatSuggestions: React.FC<ChatSuggestionsProps> = ({ suggestions, onSelect }) => {
  const categories = [...new Set(suggestions.map((s) => s.category))];

  return (
    <div className="space-y-4 py-2">
      {categories.map((category) => (
        <div key={category} className="space-y-2">
          <div className="flex items-center gap-2 px-1">
            {categoryIcons[category]}
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider capitalize">
              {category.replace(/_/g, " ")}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {suggestions
              .filter((s) => s.category === category)
              .map((suggestion, idx) => (
                <Button
                  key={idx}
                  variant="outline"
                  size="sm"
                  className={`text-xs h-8 ${categoryColors[category] || ""} transition-all`}
                  onClick={() => onSelect(suggestion.text)}
                >
                  <span className="mr-1">{suggestion.icon}</span>
                  <span className="max-w-[220px] truncate">{suggestion.text}</span>
                </Button>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
};
