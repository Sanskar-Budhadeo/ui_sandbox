import React from 'react';
import { motion } from 'framer-motion';
import { Lightbulb, ArrowRight, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useDailyTip } from '@/hooks/useDailyTip';
import { cn } from '@/lib/utils';

interface DailyHealthTipProps {
  skinType?: string;
  skinScore?: number;
  hairScore?: number;
  className?: string;
  onDismiss?: () => void;
}

const categoryColors: Record<string, string> = {
  skin: 'bg-category-skin/10 text-category-skin border-category-skin/30',
  hair: 'bg-category-hair/10 text-category-hair border-category-hair/30',
  medicine: 'bg-category-medicine/10 text-category-medicine border-category-medicine/30',
  wellness: 'bg-primary/10 text-primary border-primary/30',
  routine: 'bg-muted text-muted-foreground border-border',
};

export const DailyHealthTip: React.FC<DailyHealthTipProps> = ({
  skinType,
  skinScore,
  hairScore,
  className,
  onDismiss
}) => {
  const navigate = useNavigate();
  const tip = useDailyTip({ skinType, skinScore, hairScore });

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card className={cn("relative overflow-hidden border border-border bg-card", className)}>
        {onDismiss && (
          <Button aria-label="Close"
            variant="ghost"
            size="icon"
            className="absolute top-2 right-2 h-6 w-6 text-muted-foreground hover:text-foreground"
            onClick={onDismiss}
          >
            <X className="h-4 w-4" />
          </Button>
        )}
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-lg">
              {tip.icon}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                  <Lightbulb className="h-3.5 w-3.5 text-primary" />
                  Today's Tip
                </div>
                <Badge 
                  variant="outline" 
                  className={cn("text-xs capitalize", categoryColors[tip.category])}
                >
                  {tip.category}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {tip.tip}
              </p>
              {tip.learnMorePath && (
                <Button
                  variant="link"
                  className="p-0 h-auto mt-2 text-primary text-sm font-medium"
                  onClick={() => navigate(tip.learnMorePath!)}
                >
                  Learn more
                  <ArrowRight className="ml-1 h-3 w-3" />
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};

export default DailyHealthTip;
