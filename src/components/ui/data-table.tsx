
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './card';
import { Badge } from './badge';
import { cn } from '@/lib/utils';
import { useTableSort } from '@/hooks/useTableSort';
import { SortableTableHead } from './sortable-table-head';

export interface TableColumn {
  key: string;
  label: string;
  align?: 'left' | 'center' | 'right';
  width?: string;
  sortable?: boolean;
}

export interface TableRow {
  [key: string]: React.ReactNode | string | number;
}

export interface DataTableProps {
  title?: string;
  description?: string;
  columns: TableColumn[];
  data: TableRow[];
  variant?: 'default' | 'compact' | 'zebra';
  showBorders?: boolean;
  className?: string;
}

export const DataTable: React.FC<DataTableProps> = ({
  title,
  description,
  columns,
  data,
  variant = 'default',
  showBorders = true,
  className
}) => {
  const { sortedData, sortColumn, sortDirection, handleSort } = useTableSort(data);

  const getAlignClass = (align?: string) => {
    switch (align) {
      case 'center': return 'text-center';
      case 'right': return 'text-right';
      default: return 'text-left';
    }
  };

  const getVariantClasses = () => {
    switch (variant) {
      case 'compact':
        return { table: 'text-sm', header: 'py-2 px-3', cell: 'py-2 px-3' };
      case 'zebra':
        return { table: '', header: 'py-3 px-4', cell: 'py-3 px-4', row: 'even:bg-muted/30' };
      default:
        return { table: '', header: 'py-3 px-4', cell: 'py-3 px-4' };
    }
  };

  const classes = getVariantClasses();

  return (
    <Card className={cn('overflow-hidden', className)}>
      {(title || description) && (
        <CardHeader>
          {title && <CardTitle>{title}</CardTitle>}
          {description && (
            <p className="text-body-sm text-muted-foreground">{description}</p>
          )}
        </CardHeader>
      )}
      
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className={cn('w-full', classes.table)}>
            <thead>
              <tr className={cn(
                'border-b border-border bg-muted/50',
                !showBorders && 'border-b-0'
              )}>
                {columns.map((column) =>
                  column.sortable ? (
                    <SortableTableHead
                      key={column.key}
                      column={column.key}
                      sortColumn={sortColumn}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                      className={cn(
                        'font-semibold text-foreground',
                        getAlignClass(column.align),
                        classes.header
                      )}
                      style={{ width: column.width }}
                    >
                      {column.label}
                    </SortableTableHead>
                  ) : (
                    <th
                      key={column.key}
                      className={cn(
                        'font-semibold text-foreground',
                        getAlignClass(column.align),
                        classes.header
                      )}
                      style={{ width: column.width }}
                    >
                      {column.label}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {sortedData.map((row, index) => (
                <tr
                  key={index}
                  className={cn(
                    'border-b border-border last:border-b-0 hover:bg-muted/20 transition-colors',
                    !showBorders && 'border-b-0',
                    classes.row
                  )}
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={cn(
                        'text-foreground',
                        getAlignClass(column.align),
                        classes.cell
                      )}
                    >
                      {row[column.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
};

// Helper component for table badges
export const TableBadge: React.FC<{
  value: string | number;
  variant?: 'default' | 'scoring';
  score?: number;
}> = ({ value, variant = 'default', score }) => {
  if (variant === 'scoring' && typeof score === 'number') {
    const getVariant = () => {
      if (score >= 85) return 'default';
      if (score >= 70) return 'secondary';
      if (score >= 50) return 'outline';
      return 'destructive';
    };
    
    return <Badge variant={getVariant()}>{value}</Badge>;
  }
  
  return <Badge variant="outline">{value}</Badge>;
};
