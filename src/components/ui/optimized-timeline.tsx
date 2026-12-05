import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Clock, Activity, CheckCircle, AlertTriangle } from 'lucide-react';
import { ProgressiveLoading, Skeleton } from '@/components/ui/progressive-loading';

interface TimelineItem {
  id: string;
  date: string;
  type: 'session' | 'analysis' | 'treatment';
  title: string;
  status: 'completed' | 'active' | 'pending' | 'failed';
  metadata?: {
    scanCount?: number;
    analysisType?: string;
    imageCount?: number;
  };
}

interface OptimizedTimelineProps {
  items: TimelineItem[];
  loading?: boolean;
  onItemClick?: (item: TimelineItem) => void;
  maxItems?: number;
}

const getStatusColor = (status: string) => {
  switch (status) {
    case 'completed': return 'bg-green-100 text-green-800';
    case 'active': return 'bg-blue-100 text-blue-800';
    case 'pending': return 'bg-yellow-100 text-yellow-800';
    case 'failed': return 'bg-red-100 text-red-800';
    default: return 'bg-gray-100 text-gray-800';
  }
};

const getStatusIcon = (status: string) => {
  switch (status) {
    case 'completed': return CheckCircle;
    case 'active': return Activity;
    case 'pending': return Clock;
    case 'failed': return AlertTriangle;
    default: return Clock;
  }
};

export const OptimizedTimeline: React.FC<OptimizedTimelineProps> = ({
  items = [],
  loading = false,
  onItemClick,
  maxItems = 10
}) => {
  // Memoize sorted and limited items for performance
  const displayItems = useMemo(() => {
    return items
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, maxItems);
  }, [items, maxItems]);

  if (loading) {
    return (
      <div className="space-y-3 animate-pulse">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center space-x-3 p-3 border rounded-lg">
            <Skeleton className="h-8 w-8 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3 w-2/3" />
            </div>
            <Skeleton className="h-6 w-16" />
          </div>
        ))}
      </div>
    );
  }

  if (displayItems.length === 0) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <div className="text-gray-500">
            <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-medium mb-2">No Timeline Data</h3>
            <p className="text-sm">Timeline items will appear here once available.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {displayItems.map((item, index) => {
        const StatusIcon = getStatusIcon(item.status);
        
        return (
          <Card 
            key={item.id}
            className={`transition-all duration-200 hover:shadow-md ${
              onItemClick ? 'cursor-pointer' : ''
            }`}
            onClick={() => onItemClick?.(item)}
          >
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="flex-shrink-0">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                    item.status === 'completed' ? 'bg-green-100' :
                    item.status === 'active' ? 'bg-blue-100' :
                    item.status === 'pending' ? 'bg-yellow-100' :
                    'bg-gray-100'
                  }`}>
                    <StatusIcon className={`h-4 w-4 ${
                      item.status === 'completed' ? 'text-green-600' :
                      item.status === 'active' ? 'text-blue-600' :
                      item.status === 'pending' ? 'text-yellow-600' :
                      'text-gray-600'
                    }`} />
                  </div>
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-medium text-gray-900 truncate">
                      {item.title}
                    </h4>
                    <Badge className={`text-xs ${getStatusColor(item.status)}`}>
                      {item.status}
                    </Badge>
                  </div>
                  
                  <div className="flex items-center space-x-2 mt-1">
                    <span className="text-xs text-gray-500">
                      {new Date(item.date).toLocaleDateString()}
                    </span>
                    
                    {item.metadata && (
                      <>
                        {item.metadata.scanCount && (
                          <span className="text-xs text-gray-400">
                            • {item.metadata.scanCount} scans
                          </span>
                        )}
                        {item.metadata.imageCount && (
                          <span className="text-xs text-gray-400">
                            • {item.metadata.imageCount} images
                          </span>
                        )}
                        {item.metadata.analysisType && (
                          <span className="text-xs text-gray-400 capitalize">
                            • {item.metadata.analysisType}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
      
      {items.length > maxItems && (
        <Card className="border-dashed">
          <CardContent className="p-4 text-center">
            <p className="text-sm text-gray-500">
              Showing {maxItems} of {items.length} items
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};