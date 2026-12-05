import React from 'react';
import { Salad, Droplets, Shield, Heart, Moon, Dumbbell } from 'lucide-react';
import { ExpandableText } from '@/components/ui/expandable-text';

interface ConsumerLifestyleTipsProps {
  tips: string[];
  variant?: 'hair' | 'skin';
}

type TipCategory = {
  label: string;
  icon: React.ReactNode;
  pillCls: string;
};

const getTipCategory = (tip: string): TipCategory => {
  const t = tip.toLowerCase();
  if (t.includes('diet') || t.includes('eat') || t.includes('food') || t.includes('protein') || t.includes('vitamin') || t.includes('nutri')) {
    return {
      label: 'Diet',
      icon: <Salad className="w-3.5 h-3.5" />,
      pillCls: 'bg-scoring-good/10 text-scoring-good ring-scoring-good/20',
    };
  }
  if (t.includes('water') || t.includes('hydrat') || t.includes('drink')) {
    return {
      label: 'Hydration',
      icon: <Droplets className="w-3.5 h-3.5" />,
      pillCls: 'bg-primary/10 text-primary ring-primary/20',
    };
  }
  if (t.includes('protect') || t.includes('sun') || t.includes('heat') || t.includes('uv') || t.includes('spf')) {
    return {
      label: 'Sun care',
      icon: <Shield className="w-3.5 h-3.5" />,
      pillCls: 'bg-scoring-average/10 text-scoring-average ring-scoring-average/20',
    };
  }
  if (t.includes('sleep') || t.includes('rest') || t.includes('bed')) {
    return {
      label: 'Sleep',
      icon: <Moon className="w-3.5 h-3.5" />,
      pillCls: 'bg-category-cosmetic-light text-category-cosmetic ring-category-cosmetic/20',
    };
  }
  if (t.includes('exercise') || t.includes('workout') || t.includes('activity') || t.includes('walk') || t.includes('yoga')) {
    return {
      label: 'Exercise',
      icon: <Dumbbell className="w-3.5 h-3.5" />,
      pillCls: 'bg-category-medicine-light text-category-medicine ring-category-medicine/20',
    };
  }
  return {
    label: 'Wellness',
    icon: <Heart className="w-3.5 h-3.5" />,
    pillCls: 'bg-scoring-poor/10 text-scoring-poor ring-scoring-poor/20',
  };
};

export const ConsumerLifestyleTips: React.FC<ConsumerLifestyleTipsProps> = ({
  tips,
  variant = 'skin',
}) => {
  const displayTips = tips.slice(0, 5);

  if (displayTips.length === 0) {
    return null;
  }

  return (
    <div className="bg-card rounded-xl border border-border p-4 sm:p-5">
      <h3 className="text-base font-semibold text-foreground mb-4">
        🌿 Lifestyle Tips
      </h3>

      <div className="grid grid-cols-1 gap-2.5">
        {displayTips.map((tip, index) => {
          const cat = getTipCategory(tip);
          return (
            <div
              key={index}
              className="flex flex-col gap-2 p-3 bg-muted/50 rounded-lg"
            >
              <span
                className={`inline-flex items-center gap-1.5 self-start rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${cat.pillCls}`}
              >
                {cat.icon}
                {cat.label}
              </span>
              <ExpandableText
                text={tip}
                maxLines={2}
                textClassName="text-sm text-foreground leading-relaxed"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};
