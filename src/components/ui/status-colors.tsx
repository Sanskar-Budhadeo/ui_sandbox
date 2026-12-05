/**
 * Status Colors Utility
 * Centralized color helpers for boolean and status values across reports
 */

// ============= Compatibility Colors =============
export const getCompatibilityColors = (isCompatible: boolean) => {
  if (isCompatible) {
    return {
      bg: 'bg-scoring-excellent/10',
      text: 'text-scoring-excellent',
      border: 'border-scoring-excellent/30',
      icon: '✓'
    };
  }
  return {
    bg: 'bg-scoring-poor/10',
    text: 'text-scoring-poor',
    border: 'border-scoring-poor/30',
    icon: '✗'
  };
};

// ============= Availability Status Colors =============
export type AvailabilityStatus = 'available' | 'limited' | 'prescription' | 'unavailable';

export const getAvailabilityColors = (status: AvailabilityStatus) => {
  switch (status) {
    case 'available':
      return {
        bg: 'bg-scoring-excellent/10',
        text: 'text-scoring-excellent',
        border: 'border-scoring-excellent/30',
        label: 'Available',
        icon: '✓'
      };
    case 'limited':
      return {
        bg: 'bg-scoring-average/10',
        text: 'text-scoring-average',
        border: 'border-scoring-average/30',
        label: 'Limited',
        icon: '⏳'
      };
    case 'prescription':
      return {
        bg: 'bg-category-medicine/10',
        text: 'text-category-medicine',
        border: 'border-category-medicine/30',
        label: 'Rx Required',
        icon: '℞'
      };
    case 'unavailable':
      return {
        bg: 'bg-scoring-poor/10',
        text: 'text-scoring-poor',
        border: 'border-scoring-poor/30',
        label: 'Unavailable',
        icon: '✗'
      };
  }
};

// ============= Risk Level Colors =============
export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export const getRiskLevelColors = (level: RiskLevel) => {
  switch (level) {
    case 'low':
      return {
        bg: 'bg-scoring-excellent/10',
        text: 'text-scoring-excellent',
        border: 'border-scoring-excellent/30',
        label: 'Low Risk'
      };
    case 'medium':
      return {
        bg: 'bg-scoring-average/10',
        text: 'text-scoring-average',
        border: 'border-scoring-average/30',
        label: 'Medium Risk'
      };
    case 'high':
      return {
        bg: 'bg-scoring-poor/10',
        text: 'text-scoring-poor',
        border: 'border-scoring-poor/30',
        label: 'High Risk'
      };
    case 'critical':
      return {
        bg: 'bg-scoring-critical/10',
        text: 'text-scoring-critical',
        border: 'border-scoring-critical/30',
        label: 'Critical Risk'
      };
  }
};

// ============= Safety Status Colors =============
export type SafetyStatus = 'safe' | 'caution' | 'avoid';

export const getSafetyStatusColors = (status: SafetyStatus) => {
  switch (status) {
    case 'safe':
      return {
        bg: 'bg-scoring-excellent/10',
        text: 'text-scoring-excellent',
        border: 'border-scoring-excellent/30',
        label: 'Safe',
        icon: '✓'
      };
    case 'caution':
      return {
        bg: 'bg-scoring-average/10',
        text: 'text-scoring-average',
        border: 'border-scoring-average/30',
        label: 'Caution',
        icon: '⚠'
      };
    case 'avoid':
      return {
        bg: 'bg-scoring-poor/10',
        text: 'text-scoring-poor',
        border: 'border-scoring-poor/30',
        label: 'Avoid',
        icon: '✗'
      };
  }
};

// ============= Priority Colors =============
export type PriorityLevel = 'high' | 'medium' | 'low';

export const getPriorityColors = (priority: PriorityLevel) => {
  switch (priority) {
    case 'high':
      return {
        bg: 'bg-scoring-excellent/10',
        text: 'text-scoring-excellent',
        border: 'border-scoring-excellent/30',
        indicator: 'bg-scoring-excellent'
      };
    case 'medium':
      return {
        bg: 'bg-scoring-average/10',
        text: 'text-scoring-average',
        border: 'border-scoring-average/30',
        indicator: 'bg-scoring-average'
      };
    case 'low':
      return {
        bg: 'bg-muted/50',
        text: 'text-muted-foreground',
        border: 'border-border',
        indicator: 'bg-muted-foreground'
      };
  }
};

// ============= Frequency Colors =============
export type FrequencyType = 'daily' | 'frequent' | 'optimal' | 'weekly' | 'protective';

export const getFrequencyColors = (frequency: FrequencyType) => {
  switch (frequency) {
    case 'daily':
      return {
        bg: 'bg-scoring-average/10',
        text: 'text-scoring-average',
        border: 'border-scoring-average/30',
        label: 'Daily'
      };
    case 'frequent':
      return {
        bg: 'bg-scoring-good/10',
        text: 'text-scoring-good',
        border: 'border-scoring-good/30',
        label: 'Every 1-2 days'
      };
    case 'optimal':
      return {
        bg: 'bg-scoring-excellent/10',
        text: 'text-scoring-excellent',
        border: 'border-scoring-excellent/30',
        label: 'Every 2-3 days'
      };
    case 'weekly':
      return {
        bg: 'bg-primary/10',
        text: 'text-primary',
        border: 'border-primary/30',
        label: 'Weekly'
      };
    case 'protective':
      return {
        bg: 'bg-category-hair/10',
        text: 'text-category-hair',
        border: 'border-category-hair/30',
        label: '5-7 days'
      };
  }
};

// ============= Timeline Phase Colors =============
export type TimelinePhase = 'immediate' | 'shortTerm' | 'mediumTerm' | 'longTerm';

export const getTimelinePhaseColors = (phase: TimelinePhase) => {
  switch (phase) {
    case 'immediate':
      return {
        bg: 'bg-scoring-average/10',
        text: 'text-scoring-average',
        border: 'border-scoring-average/30',
        iconBg: 'bg-scoring-average/20'
      };
    case 'shortTerm':
      return {
        bg: 'bg-scoring-good/10',
        text: 'text-scoring-good',
        border: 'border-scoring-good/30',
        iconBg: 'bg-scoring-good/20'
      };
    case 'mediumTerm':
      return {
        bg: 'bg-scoring-excellent/10',
        text: 'text-scoring-excellent',
        border: 'border-scoring-excellent/30',
        iconBg: 'bg-scoring-excellent/20'
      };
    case 'longTerm':
      return {
        bg: 'bg-primary/10',
        text: 'text-primary',
        border: 'border-primary/30',
        iconBg: 'bg-primary/20'
      };
  }
};

// ============= Storage Requirement Colors =============
export const getStorageColors = (requirement: string) => {
  const lower = requirement.toLowerCase();
  
  // Critical storage (refrigerate, keep frozen)
  if (lower.includes('refrigerat') || lower.includes('frozen') || lower.includes('cold')) {
    return {
      bg: 'bg-category-cosmetic/10',
      text: 'text-category-cosmetic',
      border: 'border-category-cosmetic/30',
      icon: '❄️'
    };
  }
  
  // Sensitive storage (avoid light, heat)
  if (lower.includes('light') || lower.includes('heat') || lower.includes('dry place')) {
    return {
      bg: 'bg-scoring-average/10',
      text: 'text-scoring-average',
      border: 'border-scoring-average/30',
      icon: '⚠️'
    };
  }
  
  // Normal storage
  return {
    bg: 'bg-muted/50',
    text: 'text-muted-foreground',
    border: 'border-border',
    icon: '📦'
  };
};

// ============= Time of Day Colors =============
export type TimeOfDay = 'morning' | 'evening' | 'anytime' | 'both';

export const getTimeOfDayColors = (time: TimeOfDay) => {
  switch (time) {
    case 'morning':
      return {
        bg: 'bg-amber-500/10',
        text: 'text-amber-600',
        border: 'border-amber-500/30',
        icon: '☀️'
      };
    case 'evening':
      return {
        bg: 'bg-indigo-500/10',
        text: 'text-indigo-600',
        border: 'border-indigo-500/30',
        icon: '🌙'
      };
    case 'both':
      return {
        bg: 'bg-primary/10',
        text: 'text-primary',
        border: 'border-primary/30',
        icon: '🔄'
      };
    case 'anytime':
      return {
        bg: 'bg-muted/50',
        text: 'text-muted-foreground',
        border: 'border-border',
        icon: '⏰'
      };
  }
};
