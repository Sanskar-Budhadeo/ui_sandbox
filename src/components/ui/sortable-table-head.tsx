import * as React from "react";
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { TableHead } from "./table";
import { cn } from "@/lib/utils";
import type { SortDirection } from "@/hooks/useTableSort";

interface SortableTableHeadProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
  column: string;
  sortColumn: string | null;
  sortDirection: SortDirection;
  onSort: (column: string) => void;
  children: React.ReactNode;
}

export const SortableTableHead = React.forwardRef<HTMLTableCellElement, SortableTableHeadProps>(
  ({ column, sortColumn, sortDirection, onSort, children, className, ...props }, ref) => {
    const isActive = sortColumn === column;

    const Icon = isActive
      ? sortDirection === 'asc' ? ArrowUp : ArrowDown
      : ArrowUpDown;

    return (
      <TableHead
        ref={ref}
        className={cn("cursor-pointer select-none hover:bg-muted/50 transition-colors", className)}
        onClick={() => onSort(column)}
        {...props}
      >
        <div className="flex items-center gap-1">
          <span>{children}</span>
          <Icon className={cn("h-3.5 w-3.5 shrink-0", isActive ? "text-foreground" : "text-muted-foreground/50")} />
        </div>
      </TableHead>
    );
  }
);

SortableTableHead.displayName = "SortableTableHead";
