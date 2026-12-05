
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { motion } from "framer-motion";
import { ArrowDown, ArrowUp, Minus, Info, Sparkles, Heart } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Badge } from "@/components/ui/badge";

export interface HealthMetric {
  category: string;
  score: number;
  label: string;
  recentChange: number; // positive is improvement, negative is decline, 0 is no change
}

interface HolisticHealthProfileProps {
  metrics: HealthMetric[];
  username?: string;
}

export const HolisticHealthProfile = ({ metrics, username }: HolisticHealthProfileProps) => {
  // Ensure metrics is always an array
  const safeMetrics = Array.isArray(metrics) ? metrics : [];
  
  // Only proceed with display if we have metrics
  const hasMetrics = safeMetrics.length > 0;
  
  // Get category specific styling
  const getCategoryStyle = (category: string) => {
    switch (category.toLowerCase()) {
      case 'medicine': return {
        barColor: "bg-medicine-primary",
        textColor: "text-medicine-primary",
        bgGradient: "from-medicine-primary/10 to-medicine-primary/5",
        borderColor: "border-medicine-primary/20"
      };
      case 'cosmetic': return {
        barColor: "bg-cosmetic-primary",
        textColor: "text-cosmetic-primary",
        bgGradient: "from-cosmetic-primary/10 to-cosmetic-primary/5",
        borderColor: "border-cosmetic-primary/20"
      };
      case 'skin': return {
        barColor: "bg-skin-primary",
        textColor: "text-skin-primary",
        bgGradient: "from-skin-primary/10 to-skin-primary/5",
        borderColor: "border-skin-primary/20"
      };
      case 'hair': return {
        barColor: "bg-hair-primary",
        textColor: "text-hair-primary",
        bgGradient: "from-hair-primary/10 to-hair-primary/5",
        borderColor: "border-hair-primary/20"
      };
      default: return {
        barColor: "bg-gray-500",
        textColor: "text-gray-700",
        bgGradient: "from-gray-100 to-gray-50",
        borderColor: "border-gray-200"
      };
    }
  };
  
  // Get change indicator styling and icon
  const getChangeIndicator = (change: number) => {
    if (change > 0) {
      return {
        icon: <ArrowUp className="h-3 w-3 text-emerald-500" />,
        text: "text-emerald-600",
        bgColor: "bg-emerald-50",
        label: `+${change}%`,
        tooltip: "Improved since last analysis"
      };
    } else if (change < 0) {
      return {
        icon: <ArrowDown className="h-3 w-3 text-red-500" />,
        text: "text-red-600",
        bgColor: "bg-red-50",
        label: `${change}%`,
        tooltip: "Declined since last analysis"
      };
    } else {
      return {
        icon: <Minus className="h-3 w-3 text-gray-400" />,
        text: "text-gray-500",
        bgColor: "bg-gray-50",
        label: "No change",
        tooltip: "No change since last analysis"
      };
    }
  };

  // Calculate average health score
  const averageScore = hasMetrics
    ? Math.round(safeMetrics.reduce((sum, metric) => sum + metric.score, 0) / safeMetrics.length) 
    : 0;

  // Get health status based on average score
  const getHealthStatus = (score: number) => {
    if (score >= 90) return { label: "Excellent", color: "text-emerald-600", bgColor: "bg-emerald-50" };
    if (score >= 75) return { label: "Good", color: "text-green-500", bgColor: "bg-green-50" };
    if (score >= 60) return { label: "Fair", color: "text-amber-500", bgColor: "bg-amber-50" };
    if (score >= 40) return { label: "Needs Attention", color: "text-orange-500", bgColor: "bg-orange-50" };
    return { label: "Poor", color: "text-red-600", bgColor: "bg-red-50" };
  };
  
  const healthStatus = getHealthStatus(averageScore);

  return (
    <Card className="overflow-hidden border-0 shadow-xl bg-gradient-to-br from-white to-gray-50/50 mb-8">
      <CardHeader className="bg-gradient-to-r from-indigo-50 via-purple-50 to-pink-50 border-b border-indigo-200">
        <div className="flex justify-between items-start">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-lg">
              <Heart className="h-6 w-6" />
            </div>
            <div>
              <CardTitle className="text-xl font-semibold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                {username ? `${username}'s Health Profile` : 'Your Health Profile'}
              </CardTitle>
              <CardDescription className="text-indigo-700 mt-1">
                Comprehensive analysis of your health and wellness data
              </CardDescription>
            </div>
          </div>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge variant="outline" className="bg-white/60 border-indigo-300 text-indigo-700">
                  <Sparkles className="h-3 w-3 mr-1" />
                  AI Powered
                </Badge>
              </TooltipTrigger>
              <TooltipContent>
                <p className="text-xs max-w-[220px]">
                  This health profile combines data from all your analyses to provide a comprehensive view of your health
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </CardHeader>
      <CardContent className="p-8">
        {hasMetrics ? (
          <>
            {/* Overall Health Score Section */}
            <div className="mb-8 p-6 bg-gradient-to-r from-gray-50 to-white rounded-2xl border border-gray-200">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h3 className="text-xl font-semibold text-gray-900">Overall Health Score</h3>
                  <div className="flex items-center gap-2 mt-2">
                    <Badge className={`${healthStatus.bgColor} ${healthStatus.color} border-0`}>
                      {healthStatus.label}
                    </Badge>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-4xl font-bold bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 bg-clip-text text-transparent">
                    {averageScore}%
                  </div>
                  <p className="text-sm text-gray-600 mt-1">Health Index</p>
                </div>
              </div>
              <Progress 
                value={averageScore} 
                className="h-3 bg-gray-200" 
              />
            </div>

            {/* Individual Metrics Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {safeMetrics.map((metric, index) => {
                const style = getCategoryStyle(metric.category);
                const change = getChangeIndicator(metric.recentChange);
                
                return (
                  <motion.div 
                    key={metric.category}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 * index }}
                    className="relative group"
                  >
                    <Card className={`h-full bg-gradient-to-br ${style.bgGradient} ${style.borderColor} border-2 hover:shadow-lg transition-all duration-300 overflow-hidden`}>
                      <CardContent className="p-6">
                        <div className="flex justify-between items-start mb-4">
                          <div>
                            <h4 className={`font-semibold text-lg ${style.textColor}`}>{metric.label}</h4>
                            <p className="text-sm text-gray-600 capitalize">{metric.category} Health</p>
                          </div>
                          <div className="text-right">
                            <span className={`text-2xl font-bold ${style.textColor}`}>{metric.score}%</span>
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <div className={`flex items-center justify-center gap-1 mt-1 px-2 py-1 rounded-full ${change.bgColor}`}>
                                    {change.icon}
                                    <span className={`text-xs font-medium ${change.text}`}>{change.label}</span>
                                  </div>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p className="text-xs">{change.tooltip}</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </div>
                        </div>
                        
                        <Progress 
                          value={metric.score} 
                          className="h-2.5 bg-white/50" 
                        />
                        
                        <div className="mt-3 text-xs text-gray-600">
                          {metric.category === 'skin' && "Based on hydration, elasticity, and texture analysis"}
                          {metric.category === 'hair' && "Based on strength, moisture, and density measurements"}
                          {metric.category === 'medicine' && "Based on safety profile and proper usage guidelines"}
                          {metric.category === 'cosmetic' && "Based on ingredient safety and skin compatibility"}
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="p-4 rounded-full bg-gray-100 mb-4">
              <Info className="h-12 w-12 text-gray-400" />
            </div>
            <h3 className="text-xl font-semibold text-gray-700 mb-2">No Health Profile Data Available</h3>
            <p className="text-gray-500 text-center max-w-md">
              Complete your first analysis to see your comprehensive health profile with personalized insights and recommendations.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
