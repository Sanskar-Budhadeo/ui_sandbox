
import React from 'react';
import { motion } from 'framer-motion';
import { Calendar, TrendingUp, AlertCircle, CheckCircle, Clock } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EnhancedMobileCard } from './EnhancedMobileCard';
import { Badge } from '@/components/ui/badge';

interface TimelineEvent {
  id: string;
  date: string;
  type: 'analysis' | 'improvement' | 'alert' | 'goal';
  title: string;
  description: string;
  category: 'skin' | 'hair' | 'medicine' | 'cosmetic';
  impact: 'positive' | 'negative' | 'neutral';
}

export const SmartHealthTimeline = () => {
  const timelineEvents: TimelineEvent[] = [
    {
      id: '1',
      date: '2024-05-26',
      type: 'improvement',
      title: 'Skin Hydration Improved',
      description: 'Moisture levels increased by 12% after new skincare routine',
      category: 'skin',
      impact: 'positive'
    },
    {
      id: '2',
      date: '2024-05-25',
      type: 'analysis',
      title: 'Hair Analysis Completed',
      description: 'Comprehensive hair health assessment showing good progress',
      category: 'hair',
      impact: 'neutral'
    },
    {
      id: '3',
      date: '2024-05-24',
      type: 'alert',
      title: 'Medicine Interaction Warning',
      description: 'Potential interaction detected between two medications',
      category: 'medicine',
      impact: 'negative'
    },
    {
      id: '4',
      date: '2024-05-23',
      type: 'goal',
      title: 'Weekly Health Goal Achieved',
      description: 'Completed 3 health analyses this week as planned',
      category: 'skin',
      impact: 'positive'
    }
  ];

  const getEventIcon = (type: string, impact: string) => {
    switch (type) {
      case 'improvement':
        return <TrendingUp className="h-4 w-4 text-green-500" />;
      case 'alert':
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      case 'goal':
        return <CheckCircle className="h-4 w-4 text-blue-500" />;
      default:
        return <Clock className="h-4 w-4 text-gray-500" />;
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'skin': return 'bg-skin-light text-skin-primary border-skin-primary/20';
      case 'hair': return 'bg-hair-light text-hair-primary border-hair-primary/20';
      case 'medicine': return 'bg-medicine-light text-medicine-primary border-medicine-primary/20';
      case 'cosmetic': return 'bg-cosmetic-light text-cosmetic-primary border-cosmetic-primary/20';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const diffTime = today.getTime() - date.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="space-y-6 p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center"
      >
        <h2 className="text-2xl font-bold mb-2">Health Timeline</h2>
        <p className="text-gray-600 dark:text-gray-400">
          Your health journey over time
        </p>
      </motion.div>

      <div className="relative">
        {/* Timeline line */}
        <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-gradient-to-b from-skin-primary via-cosmetic-primary to-medicine-primary opacity-30" />

        <div className="space-y-4">
          {timelineEvents.map((event, index) => (
            <motion.div
              key={event.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              className="relative"
            >
              {/* Timeline dot */}
              <div className="absolute left-6 top-6 w-4 h-4 rounded-full bg-white border-2 border-skin-primary z-10 flex items-center justify-center">
                <div className="w-2 h-2 rounded-full bg-skin-primary" />
              </div>

              <div className="ml-16">
                <EnhancedMobileCard variant="outlined" animated>
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex items-center gap-2">
                      {getEventIcon(event.type, event.impact)}
                      <div className="text-sm text-gray-500">
                        {formatDate(event.date)}
                      </div>
                    </div>
                    <Badge className={getCategoryColor(event.category)}>
                      {event.category}
                    </Badge>
                  </div>
                  
                  <h3 className="font-semibold text-sm mb-2">{event.title}</h3>
                  <p className="text-xs text-gray-600">{event.description}</p>
                </EnhancedMobileCard>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Timeline Stats */}
      <EnhancedMobileCard variant="glass" animated>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            This Week Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-center">
            <div>
              <div className="text-2xl font-bold text-green-600">3</div>
              <div className="text-xs text-gray-600">Improvements</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-blue-600">5</div>
              <div className="text-xs text-gray-600">Analyses</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-orange-600">1</div>
              <div className="text-xs text-gray-600">Alerts</div>
            </div>
          </div>
        </CardContent>
      </EnhancedMobileCard>
    </div>
  );
};
