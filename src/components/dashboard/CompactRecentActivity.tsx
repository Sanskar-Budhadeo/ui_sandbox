
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { motion } from 'framer-motion';
import { formatDistanceToNow } from 'date-fns';
import { Eye, Pill, Droplets, Zap } from 'lucide-react';

interface CompactRecentActivityProps {
  recentAnalyses: {
    medicine: any[];
    cosmetic: any[];
    skin: any[];
    hair: any[];
  };
}

export const CompactRecentActivity: React.FC<CompactRecentActivityProps> = ({ recentAnalyses }) => {
  const allAnalyses = [
    ...recentAnalyses.skin?.map(item => ({ ...item, type: 'skin', icon: Eye, color: 'bg-green-500' })) || [],
    ...recentAnalyses.hair?.map(item => ({ ...item, type: 'hair', icon: Zap, color: 'bg-amber-500' })) || [],
    ...recentAnalyses.medicine?.map(item => ({ ...item, type: 'medicine', icon: Pill, color: 'bg-purple-500' })) || [],
    ...recentAnalyses.cosmetic?.map(item => ({ ...item, type: 'cosmetic', icon: Droplets, color: 'bg-blue-500' })) || [],
  ]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 8);

  if (allAnalyses.length === 0) {
    return (
      <Card className="h-64">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Recent Activity</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-center h-40">
          <p className="text-sm text-gray-500">No recent analyses</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-64">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">Recent Activity</CardTitle>
      </CardHeader>
      <CardContent className="p-3 pt-0">
        <div className="space-y-2 max-h-48 overflow-y-auto">
          {allAnalyses.map((analysis, index) => {
            const Icon = analysis.icon;
            return (
              <motion.div
                key={`${analysis.type}-${analysis.id}-${index}`}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
              >
                <div className={`p-1.5 rounded-full ${analysis.color}`}>
                  <Icon className="h-3 w-3 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-gray-900 truncate">
                    {analysis.type.charAt(0).toUpperCase() + analysis.type.slice(1)} Analysis
                  </p>
                  <p className="text-xs text-gray-500">
                    {formatDistanceToNow(new Date(analysis.created_at), { addSuffix: true })}
                  </p>
                </div>
                <Badge variant="outline" className="text-xs px-2 py-0">
                  {analysis.overall_health_score || analysis.safety_score || 'N/A'}
                </Badge>
              </motion.div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};
