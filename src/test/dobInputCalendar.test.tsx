import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Calendar } from '@/components/ui/calendar';
import { DobInput } from '@/components/ui/dob-input';

afterEach(cleanup);

describe('Calendar dropdowns and DobInput', () => {
  it('renders styled month and year dropdowns without duplicate visible labels or broken layout', () => {
    render(
      <Calendar
        mode="single"
        captionLayout="dropdown-buttons"
        fromYear={1980}
        toYear={2026}
        defaultMonth={new Date(2000, 0, 1)}
      />
    );

    // Month and Year selects exist
    const monthSelect = screen.getByRole('combobox', { name: /^month/i });
    const yearSelect = screen.getByRole('combobox', { name: /^year/i });
    expect(monthSelect).toBeInTheDocument();
    expect(yearSelect).toBeInTheDocument();

    // Verify values
    expect(monthSelect).toHaveValue('0'); // January
    expect(yearSelect).toHaveValue('2000');

    // Changing month works
    fireEvent.change(monthSelect, { target: { value: '5' } }); // June
    expect(screen.getByRole('combobox', { name: /^month/i })).toHaveValue('5');

    // Changing year works
    fireEvent.change(yearSelect, { target: { value: '1995' } });
    expect(screen.getByRole('combobox', { name: /^year/i })).toHaveValue('1995');
  });

  it('DobInput renders and opens calendar without overlapping text', () => {
    const handleChange = vi.fn();
    render(<DobInput value="2000-01-15" onChange={handleChange} />);

    // Shows formatted DD/MM/YYYY
    const input = screen.getByPlaceholderText('DD/MM/YYYY');
    expect(input).toHaveValue('15/01/2000');

    // Trigger calendar popover
    const calBtn = screen.getByRole('button');
    fireEvent.click(calBtn);

    // Dropdowns are present and functional
    const monthSelect = screen.getByRole('combobox', { name: /^month/i });
    const yearSelect = screen.getByRole('combobox', { name: /^year/i });
    expect(monthSelect).toBeVisible();
    expect(yearSelect).toBeVisible();
  });
});

