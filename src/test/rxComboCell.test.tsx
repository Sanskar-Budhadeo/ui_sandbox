import React, { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RxComboCell } from '@/shared/components/prescriptions/RxComboCell';
import { createPortal } from 'react-dom';

// Positioning/focus traps need a real browser; unit tests isolate cell interactions.
vi.mock('@/components/ui/popover', async () => {
  const React = await import('react');
  const Open = React.createContext(false);
  return {
    Popover: ({ open, children }: { open: boolean; children: React.ReactNode }) => <Open.Provider value={open}>{children}</Open.Provider>,
    PopoverAnchor: ({ children }: { children: React.ReactNode }) => children,
    PopoverContent: ({ container, children, id, role, 'aria-label': label }: {
      container?: HTMLElement; children: React.ReactNode; id?: string; role?: string; 'aria-label'?: string;
    }) => React.useContext(Open) ? createPortal(<div id={id} role={role} aria-label={label}>{children}</div>, container || document.body) : null,
  };
});

afterEach(cleanup);
const options = [{ value: '1 tablet', label: 'Once' }, { value: '2 tablets' }];
function Cell({ onChange = vi.fn(), onAddNew, onKeyDown }: {
  onChange?: ReturnType<typeof vi.fn>; onAddNew?: ReturnType<typeof vi.fn>;
  onKeyDown?: ReturnType<typeof vi.fn>;
}) {
  const [value, setValue] = useState('');
  return <RxComboCell placeholder="Dosage" value={value} options={options}
    onChange={(v, opt) => { setValue(v); onChange(v, opt); }}
    onAddNew={onAddNew} onKeyDown={onKeyDown} />;
}

describe('prescription dropdown interactions', () => {
  it('stays open when clicking the input inside a modal and selects an option', async () => {
    const change = vi.fn();
    render(<div role="dialog" aria-label="Prescription">
      <div className="overflow-x-auto"><Cell onChange={change} /></div>
    </div>);
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);
    fireEvent.pointerDown(input);
    fireEvent.click(input);
    const list = await screen.findByRole('listbox');
    expect(screen.getByRole('dialog')).toContainElement(list);
    fireEvent.click(screen.getByRole('option', { name: '1 tablet Once' }));
    expect(change).toHaveBeenLastCalledWith('1 tablet', options[0]);
    expect(input).toHaveValue('1 tablet');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });
  it('opens and toggles with the chevron', async () => {
    render(<Cell />);
    fireEvent.click(screen.getByRole('button', { name: 'Show options' }));
    expect(await screen.findByRole('listbox')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Show options' }));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });
  it('filters while typing and adds a custom value', async () => {
    const add = vi.fn();
    render(<Cell onAddNew={add} />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '3 drops' } });
    fireEvent.click(await screen.findByRole('option'));
    expect(add).toHaveBeenCalledWith('3 drops');
  });
  it('commits a highlighted option rather than triggering the parent Enter action', async () => {
    const change = vi.fn();
    const parentKey = vi.fn();
    render(<Cell onChange={change} onKeyDown={parentKey} />);
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);
    await screen.findByRole('listbox');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(change).toHaveBeenCalledWith('1 tablet', options[0]);
    expect(parentKey).not.toHaveBeenCalled();
  });
  it('keeps Shift-arrow stepping and passes unhandled Enter to the parent', () => {
    const parentKey = vi.fn();
    render(<Cell onKeyDown={parentKey} />);
    const input = screen.getByRole('combobox');
    fireEvent.keyDown(input, { key: 'ArrowUp', shiftKey: true });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(parentKey).toHaveBeenCalledTimes(2);
  });
  it('closes on Escape without closing the prescription modal', async () => {
    render(<div role="dialog" aria-label="Prescription"><Cell /></div>);
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);
    await screen.findByRole('listbox');
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeVisible();
  });
  it('lists all options when dropdown arrow is clicked even if input already has text', async () => {
    render(<RxComboCell placeholder="Dosage" value="1 tablet" options={options} onChange={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Show options' }));
    const list = await screen.findByRole('listbox');
    expect(list).toBeVisible();
    expect(screen.getByRole('option', { name: '1 tablet Once' })).toBeVisible();
    expect(screen.getByRole('option', { name: '2 tablets' })).toBeVisible();
  });
  it('lists all options when dropdown arrow is clicked even with unmatched text in the input', async () => {
    render(<RxComboCell placeholder="Dosage" value="Custom Unmatched Text" options={options} onChange={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Show options' }));
    const list = await screen.findByRole('listbox');
    expect(list).toBeVisible();
    expect(screen.getByRole('option', { name: '1 tablet Once' })).toBeVisible();
    expect(screen.getByRole('option', { name: '2 tablets' })).toBeVisible();
  });
});