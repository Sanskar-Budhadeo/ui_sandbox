import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Users, User, Crown, Calendar, CalendarCheck, CalendarDays, UserX,
  TrendingUp, TrendingDown, Repeat, RefreshCw, Sparkles, Cake, Heart, Star,
} from 'lucide-react';

export const ICON_OPTIONS = {
  users: Users, user: User, crown: Crown, calendar: Calendar,
  'calendar-check': CalendarCheck, 'calendar-days': CalendarDays,
  'user-x': UserX, 'trending-up': TrendingUp, 'trending-down': TrendingDown,
  repeat: Repeat, 'refresh-cw': RefreshCw, sparkles: Sparkles,
  cake: Cake, heart: Heart, star: Star,
} as const;

export type IconKey = keyof typeof ICON_OPTIONS;

export function SegmentIcon({ name, className }: { name?: string | null; className?: string }) {
  const C = (name && ICON_OPTIONS[name as IconKey]) || Users;
  return <C className={className} />;
}

export function IconPicker({ value, onChange }: { value?: string | null; onChange: (v: string) => void }) {
  return (
    <Select value={value || 'users'} onValueChange={onChange}>
      <SelectTrigger className="w-[120px] h-8">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {(Object.keys(ICON_OPTIONS) as IconKey[]).map((k) => {
          const C = ICON_OPTIONS[k];
          return (
            <SelectItem key={k} value={k}>
              <div className="flex items-center gap-2"><C className="h-4 w-4" /> {k}</div>
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
