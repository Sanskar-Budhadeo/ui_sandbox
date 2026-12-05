
import React from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, Brain, Target, Calendar, Activity, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useTheme } from './MobileThemeProvider';
import { EnhancedMobileCard } from './EnhancedMobileCard';
import { Progress } from '@/components/ui/progress';

interface HealthScore {
  category: string;
  score: number;
  trend: 'up' | 'down' | 'stable';
  change: number;
}

interface HealthInsight {
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  category: string;
}

export const AdvancedHealthDashboard = () => {
  const { colorScheme, isDark } = useTheme();

  const healthScores: HealthScore[] = [
    { category: 'Skin Health', score: 85, trend: 'up', change: 5 },
    { category: 'Hair Health', score: 78, trend: 'stable', change: 0 },
    { category: 'Medicine Safety', score: 92, trend: 'up', change: 3 },
    { category: 'Product Safety', score: 88, trend: 'down', change: -2 }
  ];

  const insights: HealthInsight[] = [
    {
      title: 'Skin Improvement Detected',
      description: 'Your skin hydration has improved by 15% this month',
      priority: 'high',
      category: 'skin'
    },
    {
      title: 'Hair Care Routine Optimization',
      description: 'Consider adjusting your shampoo frequency based on scalp analysis',
      priority: 'medium',
      category: 'hair'
    },
    {
      title: 'Medicine Interaction Alert',
      description: 'New medication may interact with your current supplements',
      priority: 'high',
      category: 'medicine'
    }
  ];

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'up': return <TrendingUp className="h-4 w-4 text-green-500 flex-shrink-0" />;
      case 'down': return <TrendingUp className="h-4 w-4 text-red-500 rotate-180 flex-shrink-0" />;
      default: return <Activity className="h-4 w-4 text-gray-500 flex-shrink-0" />;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'border-l-red-500 bg-red-50';
      case 'medium': return 'border-l-yellow-500 bg-yellow-50';
      default: return 'border-l-blue-500 bg-blue-50';
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 p-3 sm:p-4 w-full max-w-full overflow-hidden">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center px-2"
      >
        <h2 className="text-xl sm:text-2xl font-bold mb-2">Health Analytics</h2>
        <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 line-clamp-2">
          AI-powered insights into your health journey
        </p>
      </motion.div>

      {/* Overall Health Score */}
      <EnhancedMobileCard variant="glass" animated>
        <div className="text-center p-4">
          <div className="mb-4">
            <div className="text-3xl sm:text-4xl font-bold text-skin-primary mb-2">86</div>
            <div className="text-sm text-gray-600">Overall Health Score</div>
          </div>
          <Progress value={86} className="h-3 mb-2 w-full" />
          <div className="flex items-center justify-center gap-2 text-sm text-green-600">
            <TrendingUp className="h-4 w-4 flex-shrink-0" />
            <span className="whitespace-nowrap">+4 points this month</span>
          </div>
        </div>
      </EnhancedMobileCard>

      {/* Category Scores */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 w-full">
        {healthScores.map((score, index) => (
          <motion.div
            key={score.category}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            className="w-full"
          >
            <EnhancedMobileCard variant="outlined" animated>
              <div className="text-center p-3">
                <div className="text-xl sm:text-2xl font-bold mb-1">{score.score}</div>
                <div className="text-xs text-gray-600 mb-2 line-clamp-1">{score.category}</div>
                <div className="flex items-center justify-center gap-1">
                  {getTrendIcon(score.trend)}
                  <span className="text-xs">{score.change > 0 ? '+' : ''}{score.change}</span>
                </div>
              </div>
            </EnhancedMobileCard>
          </motion.div>
        ))}
      </div>

      {/* AI Insights */}
      <EnhancedMobileCard variant="glass" animated>
        <CardHeader className="pb-3 px-4">
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
            <Brain className="h-5 w-5 flex-shrink-0" />
            <span className="truncate">AI Health Insights</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <div className="space-y-3">
            {insights.map((insight, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className={`p-3 rounded-lg border-l-4 ${getPriorityColor(insight.priority)} w-full overflow-hidden`}
              >
                <div className="font-medium text-sm line-clamp-1">{insight.title}</div>
                <div className="text-xs text-gray-600 mt-1 line-clamp-2">{insight.description}</div>
              </motion.div>
            ))}
          </div>
        </CardContent>
      </EnhancedMobileCard>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3 w-full">
        {[
          { icon: Target, label: 'Goals', color: 'bg-medicine-light text-medicine-primary' },
          { icon: Calendar, label: 'Schedule', color: 'bg-cosmetic-light text-cosmetic-primary' },
          { icon: Users, label: 'Share', color: 'bg-skin-light text-skin-primary' }
        ].map((action, index) => (
          <motion.button
            key={action.label}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.1 }}
            className={`p-3 sm:p-4 rounded-xl ${action.color} transition-all hover:scale-105 w-full overflow-hidden text-center`}
          >
            <action.icon className="h-5 w-5 sm:h-6 sm:w-6 mx-auto mb-2 flex-shrink-0" />
            <div className="text-xs font-medium truncate">{action.label}</div>
          </motion.button>
        ))}
      </div>
    </div>
  );
};
