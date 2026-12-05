import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CalendarHeaderActions } from './CalendarHeaderActions';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mock LanguageSelector
vi.mock('@/components/translation/LanguageSelector', () => ({
  LanguageSelector: () => <div data-testid="mock-language-selector" />,
}));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
  },
});

const renderWithRouter = (ui: React.ReactElement) => {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
};

describe('CalendarHeaderActions - Issue 32 Date-Range Calendar Popover', () => {
  it('renders the interactive date trigger with current date', () => {
    const selectedDate = new Date('2026-09-10T10:00:00Z');
    renderWithRouter(
      <CalendarHeaderActions
        viewMode="by_provider"
        onViewModeChange={vi.fn()}
        selectedDate={selectedDate}
        onPrevDay={vi.fn()}
        onNextDay={vi.fn()}
        filtersOpen={false}
        onFiltersToggle={vi.fn()}
        legendsOpen={false}
        onLegendsToggle={vi.fn()}
        onQuickBook={vi.fn()}
      />
    );

    // The date trigger should be a clickable button
    const dateBtn = screen.getByTitle('Click to select date or date range');
    expect(dateBtn).toBeInTheDocument();
    expect(dateBtn.tagName).toBe('BUTTON');
    expect(dateBtn).toHaveTextContent(/Thu, 10 Sep/i);
  });

  it('opens date-range calendar popover on click and provides Day and Date Range modes', () => {
    const selectedDate = new Date('2026-09-10T10:00:00Z');
    const onDateSelect = vi.fn();
    const onDateChange = vi.fn();

    renderWithRouter(
      <CalendarHeaderActions
        viewMode="by_provider"
        onViewModeChange={vi.fn()}
        selectedDate={selectedDate}
        onPrevDay={vi.fn()}
        onNextDay={vi.fn()}
        onDateSelect={onDateSelect}
        onDateChange={onDateChange}
        filtersOpen={false}
        onFiltersToggle={vi.fn()}
        legendsOpen={false}
        onLegendsToggle={vi.fn()}
        onQuickBook={vi.fn()}
      />
    );

    const dateBtn = screen.getByTitle('Click to select date or date range');
    fireEvent.click(dateBtn);

    // Check that popover content with mode buttons is visible
    expect(screen.getByRole('button', { name: /^Day$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Date Range$/i })).toBeInTheDocument();

    // Clicking Today preset executes date change
    const todayChips = screen.getAllByRole('button', { name: /^Today$/i });
    expect(todayChips.length).toBeGreaterThan(0);
    fireEvent.click(todayChips[0]);

    expect(onDateSelect).toHaveBeenCalled();
    expect(onDateChange).toHaveBeenCalled();
  });

  it('displays active date-range when dateRange prop is provided', () => {
    const from = new Date('2026-09-10T10:00:00Z');
    const to = new Date('2026-09-17T10:00:00Z');
    renderWithRouter(
      <CalendarHeaderActions
        viewMode="by_provider"
        onViewModeChange={vi.fn()}
        selectedDate={from}
        dateRange={{ from, to }}
        onPrevDay={vi.fn()}
        onNextDay={vi.fn()}
        filtersOpen={false}
        onFiltersToggle={vi.fn()}
        legendsOpen={false}
        onLegendsToggle={vi.fn()}
        onQuickBook={vi.fn()}
      />
    );

    const dateBtn = screen.getByTitle('Click to select date or date range');
    expect(dateBtn).toHaveTextContent(/10 Sep – 17 Sep/i);
  });
});
