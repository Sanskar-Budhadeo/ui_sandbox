import React from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { X, RotateCcw, Stethoscope, Syringe } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AppointmentStatus } from './types';
import { Resource } from './types';

export type AppointmentCategoryFilter = 'clinical' | 'procedure';

interface CalendarFiltersPanelProps {
  isOpen: boolean;
  onClose: () => void;
  statusFilters: AppointmentStatus[];
  onStatusFiltersChange: (filters: AppointmentStatus[]) => void;
  providerFilters: string[];
  onProviderFiltersChange: (filters: string[]) => void;
  categoryFilters?: AppointmentCategoryFilter[];
  onCategoryFiltersChange?: (filters: AppointmentCategoryFilter[]) => void;
  resources: Resource[];
  onApply: () => void;
  onReset: () => void;
}

const STATUS_OPTIONS: { value: AppointmentStatus; label: string; color: string }[] = [
  { value: 'booked', label: 'New', color: 'bg-amber-100 text-amber-800 border-amber-300' },
  { value: 'checked_in', label: 'Confirm', color: 'bg-yellow-100 text-yellow-800 border-yellow-300' },
  { value: 'in_progress', label: 'Checkin', color: 'bg-orange-100 text-orange-800 border-orange-300' },
  { value: 'completed', label: 'Closed', color: 'bg-gray-100 text-gray-800 border-gray-300' },
  { value: 'blocked', label: 'Break', color: 'bg-gray-200 text-gray-700 border-gray-400' },
  { value: 'cancelled', label: 'Waitlist', color: 'bg-red-100 text-red-800 border-red-300' },
];

const CATEGORY_OPTIONS: {
  value: AppointmentCategoryFilter;
  label: string;
  icon: React.ElementType;
  active: string;
}[] = [
  { value: 'clinical', label: 'Clinical', icon: Stethoscope, active: 'bg-category-medicine-light text-category-medicine border-category-medicine/40' },
  { value: 'procedure', label: 'Procedure', icon: Syringe, active: 'bg-category-cosmetic-light text-category-cosmetic border-category-cosmetic/40' },
];

export const CalendarFiltersPanel: React.FC<CalendarFiltersPanelProps> = ({
  isOpen,
  onClose,
  statusFilters,
  onStatusFiltersChange,
  providerFilters,
  onProviderFiltersChange,
  categoryFilters = [],
  onCategoryFiltersChange,
  resources,
  onApply,
  onReset
}) => {
  if (!isOpen) return null;

  const toggleStatus = (status: AppointmentStatus) => {
    if (statusFilters.includes(status)) {
      onStatusFiltersChange(statusFilters.filter(s => s !== status));
    } else {
      onStatusFiltersChange([...statusFilters, status]);
    }
  };

  const toggleProvider = (providerId: string) => {
    if (providerFilters.includes(providerId)) {
      onProviderFiltersChange(providerFilters.filter(p => p !== providerId));
    } else {
      onProviderFiltersChange([...providerFilters, providerId]);
    }
  };

  const toggleCategory = (cat: AppointmentCategoryFilter) => {
    if (!onCategoryFiltersChange) return;
    if (categoryFilters.includes(cat)) {
      onCategoryFiltersChange(categoryFilters.filter(c => c !== cat));
    } else {
      onCategoryFiltersChange([...categoryFilters, cat]);
    }
  };

  const handleReset = () => {
    onStatusFiltersChange([]);
    onProviderFiltersChange([]);
    onCategoryFiltersChange?.([]);
    onReset();
  };

  const activeCount = statusFilters.length + providerFilters.length + categoryFilters.length;

  return (
    <div className="border-b bg-white px-4 py-3">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        {/* Category Filters */}
        {onCategoryFiltersChange && (
          <div>
            <div className="text-xs text-muted-foreground mb-2 font-medium">Category</div>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = categoryFilters.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    onClick={() => toggleCategory(opt.value)}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full border transition-all',
                      active
                        ? opt.active
                        : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                    )}
                  >
                    <Icon className="h-3 w-3" />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Status Filters */}
        <div className="flex-1 min-w-[200px]">
          <div className="text-xs text-muted-foreground mb-2 font-medium">Status</div>
          <div className="flex flex-wrap gap-2">
            {STATUS_OPTIONS.map((status) => (
              <button
                key={status.value}
                onClick={() => toggleStatus(status.value)}
                className={cn(
                  'px-3 py-1.5 text-xs font-medium rounded-full border transition-all',
                  statusFilters.includes(status.value)
                    ? status.color
                    : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                )}
              >
                {status.label}
              </button>
            ))}
          </div>
        </div>

        {/* Provider Filters */}
        {resources.length > 0 && (
          <div className="flex-1 min-w-[200px]">
            <div className="text-xs text-muted-foreground mb-2 font-medium">Therapist</div>
            <div className="flex flex-wrap gap-2">
              {resources.slice(0, 6).map((resource) => (
                <button
                  key={resource.id}
                  onClick={() => toggleProvider(resource.id)}
                  className={cn(
                    'px-3 py-1.5 text-xs font-medium rounded-full border transition-all',
                    providerFilters.includes(resource.id)
                      ? 'bg-cyan-100 text-cyan-800 border-cyan-300'
                      : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                  )}
                >
                  {resource.name.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleReset}
            className="text-xs gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </Button>
          <Button
            size="sm"
            onClick={onApply}
            className="bg-cyan-500 hover:bg-cyan-600 text-white text-xs"
          >
            Apply
          </Button>
          <Button aria-label="Close"
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={onClose}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Active Filters Count */}
      {activeCount > 0 && (
        <div className="mt-2 flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Active filters:</span>
          <Badge variant="secondary" className="text-xs">
            {activeCount} selected
          </Badge>
        </div>
      )}
    </div>
  );
};
