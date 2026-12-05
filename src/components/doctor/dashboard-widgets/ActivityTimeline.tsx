import React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle, UserPlus, FileText, Clock } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { cn } from '@/lib/utils';

interface Activity {
  id: string;
  type: 'session_completed' | 'patient_added' | 'report_generated';
  description: string;
  timestamp: string;
  patient_name?: string;
}

interface ActivityTimelineProps {
  activities: Activity[];
  loading?: boolean;
}

export const ActivityTimeline: React.FC<ActivityTimelineProps> = ({ activities, loading }) => {
  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'session_completed':
        return { icon: CheckCircle, color: 'bg-green-500', ring: 'ring-green-100' };
      case 'patient_added':
        return { icon: UserPlus, color: 'bg-blue-500', ring: 'ring-blue-100' };
      case 'report_generated':
        return { icon: FileText, color: 'bg-purple-500', ring: 'ring-purple-100' };
      default:
        return { icon: Clock, color: 'bg-gray-500', ring: 'ring-gray-100' };
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-gray-200 p-6 print:border-gray-300">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-gray-200 rounded w-1/3" />
          {[1, 2, 3].map(i => (
            <div key={i} className="flex gap-3">
              <div className="w-10 h-10 bg-gray-200 rounded-full" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-gray-200 rounded w-3/4" />
                <div className="h-3 bg-gray-100 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-6 print:border-gray-300">
      <h2 className="text-xl font-bold text-gray-900 mb-4">Recent Activity</h2>

      <div className="space-y-4">
        {activities.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <Clock className="w-12 h-12 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No recent activity</p>
          </div>
        ) : (
          activities.map((activity, index) => {
            const { icon: Icon, color, ring } = getActivityIcon(activity.type);

            return (
              <motion.div
                key={activity.id}
                className="relative flex gap-3 pb-4 last:pb-0"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                {/* Timeline line */}
                {index < activities.length - 1 && (
                  <div className="absolute left-5 top-10 bottom-0 w-0.5 bg-gray-100 print:bg-gray-300" />
                )}

                {/* Icon */}
                <div className={cn(
                  'w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ring-4',
                  color,
                  ring,
                  'print:bg-gray-300 print:ring-gray-100'
                )}>
                  <Icon className="w-5 h-5 text-white print:text-gray-700" />
                </div>

                {/* Content */}
                <div className="flex-1 pt-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-gray-900 text-sm">
                        {activity.patient_name && (
                          <span className="text-indigo-600 print:text-gray-900">{activity.patient_name}</span>
                        )}
                        {activity.patient_name && ' - '}
                        {activity.description}
                      </p>
                      <p className="text-xs text-gray-500 mt-1 print:text-gray-600">
                        {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
                      </p>
                    </div>
                    <span className="text-xs text-gray-400 whitespace-nowrap print:text-gray-600">
                      {format(new Date(activity.timestamp), 'HH:mm')}
                    </span>
                  </div>
                </div>
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
};
