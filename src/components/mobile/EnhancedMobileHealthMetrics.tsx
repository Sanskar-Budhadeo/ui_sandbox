
import React from 'react';
import { motion } from 'framer-motion';
import { Activity, Heart, Shield, TrendingUp, Zap, AlertTriangle, CheckCircle, Target } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';

interface HealthMetric {
  title: string;
  value: number | null;
  status: string;
  category: string;
  lastAnalyzed: string;
  onClick: () => void;
  icon: any;
  trend?: string;
}

interface EnhancedMobileHealthMetricsProps {
  healthMetrics: HealthMetric[];
}

export const EnhancedMobileHealthMetrics = ({ healthMetrics }: EnhancedMobileHealthMetricsProps) => {
  const getStatusColor = (value: number | null) => {
    if (value === null) return "text-gray-500";
    if (value >= 80) return "text-emerald-600";
    if (value >= 60) return "text-blue-600";
    if (value >= 40) return "text-amber-600";
    return "text-red-500";
  };

  const getProgressColor = (value: number | null) => {
    if (value === null) return "bg-gray-300";
    if (value >= 80) return "bg-emerald-500";
    if (value >= 60) return "bg-blue-500";
    if (value >= 40) return "bg-amber-500";
    return "bg-red-500";
  };

  const getGradientBackground = (category: string) => {
    const gradients = {
      skin: "from-emerald-400/20 via-green-300/10 to-emerald-200/5",
      hair: "from-amber-400/20 via-orange-300/10 to-amber-200/5",
      medicine: "from-purple-400/20 via-violet-300/10 to-purple-200/5",
      cosmetic: "from-blue-400/20 via-indigo-300/10 to-blue-200/5"
    };
    return gradients[category as keyof typeof gradients] || "from-gray-200 to-gray-100";
  };

  const getStatusIcon = (value: number | null) => {
    if (value === null) return AlertTriangle;
    if (value >= 80) return CheckCircle;
    if (value >= 60) return Target;
    if (value >= 40) return Zap;
    return AlertTriangle;
  };

  // Calculate overall health score
  const validMetrics = healthMetrics.filter(m => m.value !== null);
  const overallScore = validMetrics.length > 0 
    ? Math.round(validMetrics.reduce((acc, m) => acc + (m.value || 0), 0) / validMetrics.length)
    : 0;

  return (
    <div className="space-y-6">
      {/* Overall Health Score Card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <Card className="bg-gradient-to-br from-blue-50 via-purple-50 to-indigo-50 border-2 border-blue-200 shadow-xl overflow-hidden">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold text-gray-800">Overall Health Score</h3>
                <p className="text-sm text-gray-600">Your comprehensive wellness rating</p>
              </div>
              <div className="relative">
                <div className="w-16 h-16 rounded-full bg-gradient-to-r from-blue-500 to-purple-600 flex items-center justify-center">
                  <Heart className="h-8 w-8 text-white" />
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <div className="text-3xl font-black text-gray-900 mb-2">{overallScore}%</div>
                <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
                  <motion.div
                    className={`h-full ${getProgressColor(overallScore)} rounded-full`}
                    initial={{ width: 0 }}
                    animate={{ width: `${overallScore}%` }}
                    transition={{ duration: 1.5, delay: 0.3 }}
                  />
                </div>
              </div>
              <Badge 
                variant="secondary" 
                className={`${getStatusColor(overallScore)} bg-white/80 shadow-sm px-3 py-1`}
              >
                {overallScore >= 80 ? 'Excellent' : 
                 overallScore >= 60 ? 'Good' : 
                 overallScore >= 40 ? 'Fair' : 'Needs Attention'}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Individual Health Metrics - Balanced Two Cards Per Row */}
      <div className="grid grid-cols-2 gap-4">
        {healthMetrics.map((metric, index) => {
          const Icon = metric.icon;
          const StatusIcon = getStatusIcon(metric.value);
          const hasRealData = metric.value !== null;

          return (
            <motion.div
              key={metric.title}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              whileTap={{ scale: 0.98 }}
              onClick={metric.onClick}
              className="cursor-pointer"
            >
              <Card className={`h-full bg-gradient-to-r ${getGradientBackground(metric.category)} border-l-4 ${
                hasRealData ? 
                  (metric.value! >= 80 ? 'border-emerald-500' :
                   metric.value! >= 60 ? 'border-blue-500' :
                   metric.value! >= 40 ? 'border-amber-500' : 'border-red-500')
                  : 'border-gray-400'
              } shadow-lg hover:shadow-xl transition-all duration-300`}>
                <CardContent className="p-4 h-full flex flex-col justify-between">
                  {/* Header Section */}
                  <div className="flex items-center justify-between mb-3">
                    <div className={`p-2.5 rounded-xl bg-white/80 shadow-sm ${getStatusColor(metric.value)}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <StatusIcon className={`h-4 w-4 ${getStatusColor(metric.value)}`} />
                  </div>

                  {/* Content Section */}
                  <div className="space-y-3 flex-1">
                    <h4 className="font-semibold text-gray-800 text-sm leading-tight min-h-[2.5rem] flex items-center">
                      {metric.title}
                    </h4>
                    
                    <div className="space-y-2">
                      <div className="flex items-center justify-center">
                        <span className={`text-xl font-bold ${getStatusColor(metric.value)}`}>
                          {hasRealData ? `${metric.value}%` : 'No data'}
                        </span>
                      </div>
                      
                      {hasRealData && (
                        <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                          <motion.div
                            className={`h-full ${getProgressColor(metric.value)} rounded-full`}
                            initial={{ width: 0 }}
                            animate={{ width: `${metric.value}%` }}
                            transition={{ duration: 1.2, delay: index * 0.2 }}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Footer Section */}
                  <div className="space-y-2 mt-3">
                    <div className="flex items-center justify-center">
                      <span className={`text-xs font-medium px-2 py-1 rounded-full ${getStatusColor(metric.value)} bg-white/60`}>
                        {metric.status}
                      </span>
                    </div>
                    
                    {hasRealData && metric.trend && metric.trend !== "No trend data" && (
                      <div className="flex justify-center">
                        <Badge variant="outline" className="text-xs">
                          {metric.trend}
                        </Badge>
                      </div>
                    )}

                    <p className="text-xs text-gray-500 text-center">{metric.lastAnalyzed}</p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          );
        })}
      </div>

      {/* Quick Action Insights */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.5 }}
      >
        <Card className="bg-gradient-to-r from-gray-50 to-white border border-gray-200">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <TrendingUp className="h-5 w-5 text-blue-600" />
              </div>
              <div className="flex-1">
                <h4 className="font-semibold text-gray-800 mb-1">Health Insights</h4>
                <p className="text-sm text-gray-600">
                  {validMetrics.length === 0 ? 
                    "Start your health journey by performing your first analysis." :
                    `You have ${validMetrics.length} active health metrics being tracked.`
                  }
                </p>
                {validMetrics.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1 justify-center">
                    {validMetrics.slice(0, 2).map((metric, idx) => (
                      <Badge key={idx} variant="outline" className="text-xs">
                        {metric.title}: {metric.value}%
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
};
