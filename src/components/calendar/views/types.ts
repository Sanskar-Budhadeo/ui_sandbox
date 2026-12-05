export type LayoutMode =
  | 'vertical_day'
  | 'horizontal_day'
  | 'list'
  | 'vertical_week'
  | 'horizontal_week';

export const LAYOUT_LABELS: Record<LayoutMode, string> = {
  vertical_day: 'Vertical',
  horizontal_day: 'Horizontal',
  list: 'List',
  vertical_week: 'Week (V)',
  horizontal_week: 'Week (H)',
};

export const LAYOUT_STORAGE_KEY = 'calendar.layoutMode';
