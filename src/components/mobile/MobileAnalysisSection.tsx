
import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';

interface MobileAnalysisSectionProps {
  title: string;
  icon: LucideIcon;
  children: React.ReactNode;
  color?: string;
  bgColor?: string;
  className?: string;
}

export const MobileAnalysisSection: React.FC<MobileAnalysisSectionProps> = ({
  title,
  icon: Icon,
  children,
  color = "text-blue-600",
  bgColor = "bg-blue-50",
  className
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden",
        className
      )}
    >
      {/* Header */}
      <div className={cn("px-4 py-3 border-b border-gray-100", bgColor)}>
        <div className="flex items-center space-x-3">
          <div className={cn("p-1.5 rounded-lg bg-white/80", color)}>
            <Icon className="w-4 h-4" />
          </div>
          <h3 className="text-base font-semibold text-gray-900">
            {title}
          </h3>
        </div>
      </div>
      
      {/* Content */}
      <div className="p-4">
        {children}
      </div>
    </motion.div>
  );
};

interface MobileDataGridProps {
  data: Array<{
    label: string;
    value: string | number;
    unit?: string;
    status?: 'good' | 'warning' | 'danger' | 'neutral';
  }>;
  columns?: 1 | 2;
}

export const MobileDataGrid: React.FC<MobileDataGridProps> = ({
  data,
  columns = 1
}) => {
  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'good': return 'text-green-600 bg-green-50';
      case 'warning': return 'text-yellow-600 bg-yellow-50';
      case 'danger': return 'text-red-600 bg-red-50';
      default: return 'text-gray-600 bg-gray-50';
    }
  };

  return (
    <div className={cn(
      "grid gap-3",
      columns === 2 ? "grid-cols-2" : "grid-cols-1"
    )}>
      {data.map((item, index) => (
        <motion.div
          key={index}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: index * 0.05 }}
          className="bg-gray-50 rounded-lg p-3"
        >
          <div className="text-xs text-gray-500 font-medium mb-1">
            {item.label}
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-gray-900">
              {item.value}
              {item.unit && (
                <span className="text-xs text-gray-500 ml-1">
                  {item.unit}
                </span>
              )}
            </span>
            {item.status && (
              <div className={cn(
                "w-2 h-2 rounded-full",
                getStatusColor(item.status)
              )} />
            )}
          </div>
        </motion.div>
      ))}
    </div>
  );
};

interface MobileListItemProps {
  title: string;
  description?: string;
  value?: string | number;
  icon?: React.ReactNode;
  status?: 'good' | 'warning' | 'danger' | 'neutral';
}

export const MobileList: React.FC<{ items: MobileListItemProps[] }> = ({
  items
}) => {
  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'good': return 'border-green-200 bg-green-50';
      case 'warning': return 'border-yellow-200 bg-yellow-50';
      case 'danger': return 'border-red-200 bg-red-50';
      default: return 'border-gray-200 bg-gray-50';
    }
  };

  return (
    <div className="space-y-2">
      {items.map((item, index) => (
        <motion.div
          key={index}
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: index * 0.05 }}
          className={cn(
            "flex items-start space-x-3 p-3 rounded-lg border",
            getStatusColor(item.status)
          )}
        >
          {item.icon && (
            <div className="flex-shrink-0 mt-0.5">
              {item.icon}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-gray-900">
                {item.title}
              </h4>
              {item.value && (
                <span className="text-sm font-medium text-gray-700">
                  {item.value}
                </span>
              )}
            </div>
            {item.description && (
              <p className="text-xs text-gray-600 mt-1">
                {item.description}
              </p>
            )}
          </div>
        </motion.div>
      ))}
    </div>
  );
};
