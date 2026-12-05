import { useState, useEffect, useMemo } from 'react';

/**
 * Reusable hook for client-side table pagination.
 * Pass in already-filtered data (after search/filters); it slices for the current page.
 * Automatically resets to page 1 when the filtered data length changes.
 */
export function useTablePagination<T>(filteredData: T[], defaultPageSize = 10) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  // Reset to page 1 when filtered data changes (e.g., new search term)
  useEffect(() => {
    setCurrentPage(1);
  }, [filteredData.length]);

  const totalItems = filteredData.length;

  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, currentPage, pageSize]);

  const handlePageSizeChange = (newPageSize: number) => {
    setPageSize(newPageSize);
    setCurrentPage(1);
  };

  return {
    paginatedData,
    currentPage,
    pageSize,
    totalItems,
    setCurrentPage,
    setPageSize: handlePageSizeChange,
  };
}
