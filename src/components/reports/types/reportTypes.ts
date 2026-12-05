
export type ResourceType = 'article' | 'video' | 'guide' | 'tool';

export interface Resource {
  id?: string;
  title: string;
  description: string;
  url: string;
  type: ResourceType;
}

export interface TimelineEvent {
  time: string;
  event: string;
  note?: string;
}

export interface Warning {
  id: string;
  type: 'critical' | 'moderate' | 'mild';
  message: string;
  source: 'allergy' | 'condition' | 'medication' | 'other';
}

// Add type for dosage schedule events from database
export interface DosageSchedule {
  id: string;
  report_id: string;
  frequency: string;
  events: DosageScheduleEvent[];
  created_at: string;
  updated_at: string;
}

export interface DosageScheduleEvent {
  time: string;
  event: string;
  note?: string;
}
