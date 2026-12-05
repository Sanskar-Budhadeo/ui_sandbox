import { useState, useEffect } from 'react';

/**
 * Hook for debounced search input to prevent excessive API calls
 * @param delay - Debounce delay in milliseconds (default: 300ms)
 * @returns Object with searchInput, setSearchInput, and debouncedValue
 */
export function useDebouncedSearch(delay = 300) {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedValue, setDebouncedValue] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(searchInput);
    }, delay);

    return () => clearTimeout(timer);
  }, [searchInput, delay]);

  const reset = () => {
    setSearchInput('');
    setDebouncedValue('');
  };

  return { 
    searchInput, 
    setSearchInput, 
    debouncedValue,
    reset 
  };
}
