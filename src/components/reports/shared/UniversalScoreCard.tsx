import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, ChevronRight, Info } from 'lucide-react';
import { ProgressRing } from '@/components/ui/progress-ring';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { getSeverityColor, getSeverityBg, getSeverityLabel, fadeInUp } from '@/utils/reportUtils';

interface MetricDetail {
  label: string;
  value: string | number;
  color?: string;
}

interface UniversalScoreCardProps {
  title: string;
  score: number;
  description?: string;
  icon: React.ReactNode;
  details?: MetricDetail[];
  variant?: 'default' | 'compact' | 'detailed';
  showExpansion?: boolean;
}

export const UniversalScoreCard: React.FC<UniversalScoreCardProps> = ({
  title,
  score,
  description,
  icon,
  details = [],
  variant = 'default',
  showExpansion = true
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  
  const severityLabel = getSeverityLabel(score);
  const severityColor = getSeverityColor(score);
  const severityBg = getSeverityBg(score);

  if (variant === 'compact') {
    return (
      <motion.div 
        variants={fadeInUp}
        className={`p-4 rounded-lg border-2 ${severityBg} hover:shadow-md transition-all duration-200`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className={`p-2 rounded-lg ${severityColor} bg-white/80`}>
              {icon}
            </div>
            <div className="flex items-center gap-1.5">
              <div>
                <h4 className="font-semibold text-gray-800">{title}</h4>
                {description && <p className="text-xs text-gray-600">{description}</p>}
              </div>
              {description && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button className="print:hidden">
                        <Info className="w-3.5 h-3.5 text-muted-foreground hover:text-foreground transition-colors" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-xs">
                      <p className="text-xs">{description}</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            </div>
          </div>
          <div className="text-right">
            <div className={`text-2xl font-bold ${severityColor}`}>{score}</div>
            <Badge variant="outline" className="text-xs">
              {severityLabel}
            </Badge>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      variants={fadeInUp}
      whileHover={{ scale: 1.02 }}
      className={`p-6 rounded-xl border-2 ${severityBg} hover:shadow-lg transition-all duration-300`}
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-3">
          <div className={`p-2 rounded-lg ${severityColor} bg-white/80`}>
            {icon}
          </div>
          <div className="flex items-center gap-2">
            <div>
              <h3 className="font-semibold text-gray-800">{title}</h3>
              {description && <p className="text-sm text-gray-600">{description}</p>}
            </div>
            {description && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button className="print:hidden">
                      <Info className="w-4 h-4 text-muted-foreground hover:text-foreground transition-colors" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs">
                    <p className="text-xs">{description}</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </div>
        </div>
        {details.length > 0 && showExpansion && (
          <button 
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-gray-500 hover:text-gray-700 transition-colors"
          >
            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        )}
      </div>
      
      <div className="flex items-center justify-center mb-4">
        <ProgressRing 
          value={score} 
          size="lg" 
          variant="scoring" 
          showValue={true} 
          showLabel={true} 
        />
      </div>

      <div className="text-center mb-4">
        <Badge 
          variant="outline" 
          className={`${severityColor} border-current`}
        >
          {severityLabel} ({score}/100)
        </Badge>
      </div>

      {isExpanded && details.length > 0 && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="mt-4 pt-4 border-t border-gray-200"
        >
          <div className="grid grid-cols-1 gap-3">
            {details.map((detail, idx) => (
              <div key={idx} className="flex justify-between items-center text-sm">
                <span className="text-gray-600">{detail.label}:</span>
                <span 
                  className={`font-medium ${detail.color || 'text-gray-900'}`}
                >
                  {detail.value}
                </span>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </motion.div>
  );
};