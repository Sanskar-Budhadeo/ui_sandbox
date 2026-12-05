import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { UserCheck } from 'lucide-react';

interface Props {
  items: { uid: string; sold_by?: string }[];
  staffOptions: { id: string; name: string }[];
  onFieldChange: (uid: string, field: any, value: any) => void;
}

/** Bill-level "Sold By": applies one staff member to every line; each line can still be changed. */
export function SoldByAllSelect({ items, staffOptions, onFieldChange }: Props) {
  if (!items.length || !staffOptions.length) return null;
  const ids = new Set(items.map((i) => i.sold_by || ''));
  const current = ids.size === 1 ? [...ids][0] || 'none' : 'mixed';

  return (
    <div className="flex items-center justify-between gap-2 py-1.5 px-2 rounded-lg bg-muted/40 border border-border/60">
      <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
        <span className="p-1 rounded-md bg-primary/10 text-primary">
          <UserCheck className="h-3.5 w-3.5" />
        </span>
        <span>Attributed Staff (Sold By):</span>
        <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-normal text-muted-foreground">
          {items.length} {items.length === 1 ? 'item' : 'items'}
        </Badge>
      </div>
      <Select value={current} onValueChange={(v) => items.forEach((i) => onFieldChange(i.uid, 'sold_by', v === 'none' ? undefined : v))}>
        <SelectTrigger className="h-7 w-48 text-xs bg-background">
          <SelectValue placeholder="Select staff member" />
        </SelectTrigger>
        <SelectContent align="end">
          {current === 'mixed' && <SelectItem value="mixed" disabled>Different per item</SelectItem>}
          <SelectItem value="none">Not set (Unattributed)</SelectItem>
          {staffOptions.map((s) => (
            <SelectItem key={s.id} value={s.id} className="text-xs">
              {s.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
