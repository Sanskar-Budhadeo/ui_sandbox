
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Step } from './dashboardUtils';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle, Target } from "lucide-react";
import { motion } from "framer-motion";

interface WhatsNextSectionProps {
  steps: Step[];
}

export const WhatsNextSection = ({ steps }: WhatsNextSectionProps) => {
  return (
    <div className="mb-6">
      {/* Responsive Grid - Always 2 columns on mobile and up */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {steps.map((step, index) => (
          <motion.div
            key={step.id || index}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: index * 0.1 }}
            className="h-full"
          >
            <Card className="h-full hover:shadow-lg transition-all duration-200 border-l-4 border-l-blue-500 group">
              <CardContent className="p-3 sm:p-4 h-full flex flex-col">
                {/* Header with Progress Badge */}
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm sm:text-base font-semibold text-gray-900 line-clamp-2 leading-tight">
                      {step.title}
                    </h3>
                  </div>
                  <div className="ml-2 flex-shrink-0">
                    {step.progress === 100 ? (
                      <CheckCircle className="h-4 w-4 text-green-600" />
                    ) : (
                      <div className={`text-xs font-bold px-2 py-1 rounded-full ${
                        step.progress >= 70 ? 'bg-green-100 text-green-700' : 
                        step.progress >= 40 ? 'bg-blue-100 text-blue-700' : 
                        'bg-gray-100 text-gray-600'
                      }`}>
                        {step.progress}%
                      </div>
                    )}
                  </div>
                </div>

                {/* Description - Hidden on very small screens */}
                <p className="text-xs text-gray-600 mb-3 line-clamp-2 hidden sm:block">
                  {step.description}
                </p>

                {/* Progress Bar */}
                <div className="mb-3 flex-1">
                  <Progress 
                    value={step.progress} 
                    className="h-1.5 sm:h-2" 
                    indicatorClassName={`${
                      step.progress >= 70 ? "bg-green-500" : 
                      step.progress >= 40 ? "bg-blue-500" : 
                      "bg-gray-400"
                    }`}
                  />
                </div>
                
                {/* Action Button */}
                <div className="mt-auto">
                  <Link to={step.route || step.action} className="block">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="w-full text-xs hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 transition-colors group-hover:scale-[1.02]"
                    >
                      <span className="truncate">{step.actionLabel}</span>
                      <ArrowRight className="ml-1 h-3 w-3 flex-shrink-0" />
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
      
      {/* Simplified Empty State */}
      {steps.length === 0 && (
        <Card className="border-dashed border-2 border-gray-200">
          <CardContent className="flex flex-col items-center justify-center py-8 sm:py-12 text-center">
            <div className="w-12 h-12 sm:w-16 sm:h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
              <Target className="h-6 w-6 sm:h-8 sm:w-8 text-gray-400" />
            </div>
            <h3 className="text-base sm:text-lg font-medium text-gray-900 mb-2">All caught up!</h3>
            <p className="text-sm text-gray-600 max-w-xs sm:max-w-sm">
              Great job! You've completed all recommended actions.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
