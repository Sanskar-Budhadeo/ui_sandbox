import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MasterSearchInput, MasterSearchItem } from '@/shared/components/prescriptions/MasterSearchInput';

describe('MasterSearchInput', () => {
  const sampleItems: MasterSearchItem[] = [
    { id: '1', name: 'Laser Hair Reduction', category: 'Aesthetic', sessions: 6 },
    { id: '2', name: 'Chemical Peel', category: 'Dermatology', sessions: 4 },
    { id: '3', name: 'Hydrafacial', category: 'Aesthetic', sessions: 3 },
    { id: '4', name: 'Lip Fillers', category: 'Injectables', sessions: 1 },
  ];

  it('renders input with placeholder', () => {
    render(
      <MasterSearchInput
        value=""
        placeholder="Pick clinic procedure"
        items={sampleItems}
        onChange={() => {}}
        onPick={() => {}}
      />
    );

    expect(screen.getByPlaceholderText('Pick clinic procedure')).toBeDefined();
  });

  it('filters items on single-letter input and shows matching suggestions', () => {
    const handleChange = vi.fn();
    const handlePick = vi.fn();

    const { rerender } = render(
      <MasterSearchInput
        value=""
        placeholder="Pick clinic procedure"
        items={sampleItems}
        onChange={handleChange}
        onPick={handlePick}
      />
    );

    const input = screen.getByPlaceholderText('Pick clinic procedure');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'l' } });

    expect(handleChange).toHaveBeenCalledWith('l');

    // Re-render with value="l" to simulate controlled input update
    rerender(
      <MasterSearchInput
        value="l"
        placeholder="Pick clinic procedure"
        items={sampleItems}
        onChange={handleChange}
        onPick={handlePick}
      />
    );

    // Items starting with 'l' or containing 'l': 'Laser Hair Reduction', 'Lip Fillers', 'Chemical Peel'
    expect(screen.getByText('Laser Hair Reduction')).toBeDefined();
    expect(screen.getByText('Lip Fillers')).toBeDefined();
    expect(screen.getByText('Chemical Peel')).toBeDefined();
    // 'Hydrafacial' does not start with or contain 'l' -> wait, hydrafaciaL has 'l'!
    expect(screen.getByText('Hydrafacial')).toBeDefined();
  });

  it('calls onPick when a suggestion is clicked', () => {
    const handlePick = vi.fn();

    render(
      <MasterSearchInput
        value="laser"
        placeholder="Pick clinic procedure"
        items={sampleItems}
        onChange={() => {}}
        onPick={handlePick}
      />
    );

    const input = screen.getByPlaceholderText('Pick clinic procedure');
    fireEvent.focus(input);

    const itemBtn = screen.getByText('Laser Hair Reduction');
    fireEvent.click(itemBtn);

    expect(handlePick).toHaveBeenCalledWith(
      expect.objectContaining({ id: '1', name: 'Laser Hair Reduction', sessions: 6 })
    );
  });

  it('shows "+ Add ..." option when onAddNew is provided and item is not in catalog', () => {
    const handleAddNew = vi.fn();

    render(
      <MasterSearchInput
        value="Custom Microneedling"
        placeholder="Pick clinic procedure"
        items={sampleItems}
        onChange={() => {}}
        onPick={() => {}}
        onAddNew={handleAddNew}
        addLabel="Add to clinic masters"
      />
    );

    const input = screen.getByPlaceholderText('Pick clinic procedure');
    fireEvent.focus(input);

    const addBtn = screen.getByText(/Add to clinic masters "Custom Microneedling"/);
    expect(addBtn).toBeDefined();

    fireEvent.click(addBtn);
    expect(handleAddNew).toHaveBeenCalledWith('Custom Microneedling');
  });

  it('supports keyboard navigation with arrow keys and Enter to select', () => {
    const handlePick = vi.fn();

    render(
      <MasterSearchInput
        value="hydra"
        placeholder="Pick clinic procedure"
        items={sampleItems}
        onChange={() => {}}
        onPick={handlePick}
      />
    );

    const input = screen.getByPlaceholderText('Pick clinic procedure');
    fireEvent.focus(input);

    // Press ArrowDown to highlight the first match
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    // Press Enter to pick
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(handlePick).toHaveBeenCalledWith(
      expect.objectContaining({ id: '3', name: 'Hydrafacial' })
    );
  });
});

