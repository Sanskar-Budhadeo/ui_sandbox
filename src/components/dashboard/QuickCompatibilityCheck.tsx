import React from 'react';
import { Scan, Sparkles, Heart } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const QuickCompatibilityCheck: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2">
      <div className="flex items-center gap-1.5 pr-2 border-r border-border">
        <Scan className="h-3.5 w-3.5 text-foreground" />
        <span className="text-xs font-medium text-foreground whitespace-nowrap">Check Product</span>
      </div>
      <button
        onClick={() => navigate('/scan?category=cosmetic&type=skin')}
        className="flex-1 flex items-center justify-center gap-1 rounded-lg bg-category-skin/10 hover:bg-category-skin/20 text-category-skin py-1.5 text-xs font-medium transition-colors"
      >
        <Sparkles className="h-3.5 w-3.5" />
        Skin
      </button>
      <button
        onClick={() => navigate('/scan?category=cosmetic&type=hair')}
        className="flex-1 flex items-center justify-center gap-1 rounded-lg bg-category-hair/10 hover:bg-category-hair/20 text-category-hair py-1.5 text-xs font-medium transition-colors"
      >
        <Heart className="h-3.5 w-3.5" />
        Hair
      </button>
    </div>
  );
};
