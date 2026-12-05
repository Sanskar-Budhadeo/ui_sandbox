import React from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SortableTableHead } from "@/components/ui/sortable-table-head";
import { DataPagination } from "@/components/ui/data-pagination";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { useTableSort } from "@/hooks/useTableSort";

export interface AdminDataTableColumn<T> {
  key: keyof T | string;
  header: string;
  width?: string;
  className?: string;
  sortable?: boolean;
  render?: (row: T, index: number) => React.ReactNode;
}

export interface AdminDataTableProps<T> {
  data: T[];
  totalItems: number;
  isLoading?: boolean;
  columns: AdminDataTableColumn<T>[];
  searchPlaceholder?: string;
  searchValue: string;
  onSearchChange: (value: string) => void;
  showSearch?: boolean;
  additionalFilters?: React.ReactNode;
  currentPage: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  emptyMessage?: string;
  noResultsMessage?: string;
  minTableWidth?: string;
  rowActions?: (row: T) => React.ReactNode;
  actionsHeader?: string;
  rowKey: keyof T;
  headerContent?: React.ReactNode;
}

export function AdminDataTable<T extends Record<string, unknown>>({
  data,
  totalItems,
  isLoading = false,
  columns,
  searchPlaceholder = "Search...",
  searchValue,
  onSearchChange,
  showSearch = true,
  additionalFilters,
  currentPage,
  pageSize,
  onPageChange,
  onPageSizeChange,
  emptyMessage = "No data found",
  noResultsMessage = "No results match your search",
  minTableWidth = "800px",
  rowActions,
  actionsHeader = "Actions",
  rowKey,
  headerContent,
}: AdminDataTableProps<T>) {
  const { sortedData, sortColumn, sortDirection, handleSort } = useTableSort(data);
  const hasData = sortedData.length > 0;
  const isSearchActive = searchValue.trim().length > 0;

  const getCellValue = (row: T, key: keyof T | string): React.ReactNode => {
    const value = row[key as keyof T];
    if (value === null || value === undefined) return "-";
    if (typeof value === "boolean") return value ? "Yes" : "No";
    return String(value);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {headerContent}
        {showSearch && (
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder={searchPlaceholder} disabled className="pl-10" />
            </div>
            {additionalFilters}
          </div>
        )}
        <LoadingSkeleton variant="table" count={5} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {headerContent}
      
      {(showSearch || additionalFilters) && (
        <div className="flex items-center gap-4 flex-wrap">
          {showSearch && (
            <div className="relative flex-1 max-w-sm min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={searchPlaceholder}
                value={searchValue}
                onChange={(e) => onSearchChange(e.target.value)}
                className="pl-10"
              />
            </div>
          )}
          {additionalFilters}
        </div>
      )}

      <ScrollArea className="w-full whitespace-nowrap rounded-md border">
        <div style={{ minWidth: minTableWidth }}>
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((column) =>
                  column.sortable ? (
                    <SortableTableHead
                      key={String(column.key)}
                      column={String(column.key)}
                      sortColumn={sortColumn}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                      className={column.className}
                      style={column.width ? { width: column.width } : undefined}
                    >
                      {column.header}
                    </SortableTableHead>
                  ) : (
                    <TableHead
                      key={String(column.key)}
                      className={column.className}
                      style={column.width ? { width: column.width } : undefined}
                    >
                      {column.header}
                    </TableHead>
                  )
                )}
                {rowActions && (
                  <TableHead className="text-right">{actionsHeader}</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {!hasData ? (
                <TableRow>
                  <TableCell
                    colSpan={columns.length + (rowActions ? 1 : 0)}
                    className="h-24 text-center text-muted-foreground"
                  >
                    {isSearchActive ? noResultsMessage : emptyMessage}
                  </TableCell>
                </TableRow>
              ) : (
                sortedData.map((row, index) => (
                  <TableRow key={String(row[rowKey])}>
                    {columns.map((column) => (
                      <TableCell key={String(column.key)} className={column.className}>
                        {column.render
                          ? column.render(row, index)
                          : getCellValue(row, column.key)}
                      </TableCell>
                    ))}
                    {rowActions && (
                      <TableCell className="text-right">
                        {rowActions(row)}
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>

      <DataPagination
        currentPage={currentPage}
        totalItems={totalItems}
        pageSize={pageSize}
        onPageChange={onPageChange}
        onPageSizeChange={(size) => {
          onPageSizeChange(size);
          onPageChange(1);
        }}
      />
    </div>
  );
}

export default AdminDataTable;
