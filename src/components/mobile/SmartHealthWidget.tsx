
import React from 'react';
import { motion } from 'framer-motion';
import { Activity, TrendingUp, AlertTriangle, Calendar } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';

interface HealthMetric {
  name: string;
  value: number;
  trend: 'up' | 'down' | 'stable';
  category: 'skin' | 'hair' | 'medicine' | 'cosmetic';
}

export const SmartHealthWidget = () => {
  const healthMetrics: HealthMetric[] = [
    { name: 'Skin Health', value: 85, trend: 'up', category: 'skin' },
    { name: 'Hair Health', value: 78, trend: 'stable', category: 'hair' },
    { name: 'Medicine Safety', value: 92, trend: 'up', category: 'medicine' },
    { name: 'Product Safety', value: 88, trend: 'down', category: 'cosmetic' }
  ];

  const todayStats = {
    analyses: 2,
    improvements: 1,
    alerts: 0,
    nextReminder: '2:30 PM'
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'up': return <TrendingUp className="h-3 w-3 text-green-500 flex-shrink-0" />;
      case 'down': return <TrendingUp className="h-3 w-3 text-red-500 rotate-180 flex-shrink-0" />;
      default: return <Activity className="h-3 w-3 text-gray-500 flex-shrink-0" />;
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'skin': return 'from-skin-primary to-skin-primary/60';
      case 'hair': return 'from-hair-primary to-hair-primary/60';
      case 'medicine': return 'from-medicine-primary to-medicine-primary/60';
      case 'cosmetic': return 'from-cosmetic-primary to-cosmetic-primary/60';
      default: return 'from-gray-500 to-gray-300';
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4 p-3 sm:p-4 w-full max-w-full overflow-hidden"
    >
      {/* Main Health Score Widget */}
      <Card className="bg-gradient-to-r from-skin-primary/10 to-cosmetic-primary/10 border-0 w-full overflow-hidden">
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-4 gap-3">
            <div className="flex-1 min-w-0">
              <h3 className="text-base sm:text-lg font-bold truncate">Health Score</h3>
              <p className="text-sm text-gray-600 truncate">Overall wellness</p>
            </div>
            <div className="text-right flex-shrink-0">
              <div className="text-2xl sm:text-3xl font-bold text-skin-primary">86</div>
              <div className="flex items-center gap-1 text-green-600 justify-end">
                <TrendingUp className="h-4 w-4 flex-shrink-0" />
                <span className="text-sm">+4</span>
              </div>
            </div>
          </div>
          <Progress value={86} className="h-2 w-full" />
        </CardContent>
      </Card>

      {/* Category Metrics */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3 w-full">
        {healthMetrics.map((metric, index) => (
          <motion.div
            key={metric.name}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.1 }}
            className="w-full"
          >
            <Card className="bg-white/50 backdrop-blur-sm h-full overflow-hidden">
              <CardContent className="p-3">
                <div className="flex items-center justify-between mb-2 gap-1">
                  <span className="text-xs font-medium line-clamp-1 flex-1 min-w-0">{metric.name}</span>
                  <div className="flex-shrink-0">
                    {getTrendIcon(metric.trend)}
                  </div>
                </div>
                <div className="text-lg sm:text-xl font-bold mb-2 truncate">{metric.value}%</div>
                <div className={`h-1 rounded-full bg-gradient-to-r ${getCategoryColor(metric.category)} w-full`} 
                     style={{ width: `${Math.min(metric.value, 100)}%` }} />
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Today's Summary */}
      <Card className="w-full overflow-hidden">
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <Calendar className="h-5 w-5 text-cosmetic-primary flex-shrink-0" />
            <h3 className="font-semibold truncate flex-1">Today's Summary</h3>
          </div>
          
          <div className="grid grid-cols-2 gap-4 mb-3">
            <div className="text-center">
              <div className="text-xl sm:text-2xl font-bold text-blue-600">{todayStats.analyses}</div>
              <div className="text-xs text-gray-600">Analyses</div>
            </div>
            <div className="text-center">
              <div className="text-xl sm:text-2xl font-bold text-green-600">{todayStats.improvements}</div>
              <div className="text-xs text-gray-600">Improvements</div>
            </div>
          </div>

          {todayStats.alerts > 0 && (
            <div className="mb-3 p-2 bg-red-50 rounded-lg flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-500 flex-shrink-0" />
              <span className="text-sm text-red-700 line-clamp-1 flex-1">{todayStats.alerts} alert(s) need attention</span>
            </div>
          )}

          <div className="text-center">
            <Badge variant="outline" className="text-xs whitespace-nowrap">
              Next reminder: {todayStats.nextReminder}
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 w-full">
        {[
          { label: 'Scan', color: 'bg-medicine-light text-medicine-primary' },
          { label: 'Reports', color: 'bg-cosmetic-light text-cosmetic-primary' },
          { label: 'Goals', color: 'bg-skin-light text-skin-primary' },
          { label: 'Share', color: 'bg-hair-light text-hair-primary' }
        ].map((action, index) => (
          <motion.button
            key={action.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            className={`p-2 sm:p-3 rounded-lg ${action.color} text-center transition-all hover:scale-105 w-full overflow-hidden`}
          >
            <div className="text-xs font-medium truncate">{action.label}</div>
          </motion.button>
        ))}
      </div>
    </motion.div>
  );
};
