import React, { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { createPortal } from 'react-dom';
import { DialogSearchInput } from '@/shared/components/DialogSearchInput';
vi.mock('@/components/ui/popover', async () => {
  const React = await import('react'); const Open = React.createContext(false);
  return { Popover: ({ open, children }: any) => <Open.Provider value={open}>{children}</Open.Provider>,
    PopoverAnchor: ({ children }: any) => children,
    PopoverContent: ({ container, children }: any) => React.useContext(Open) ? createPortal(children, container || document.body) : null };
});
afterEach(cleanup);
const items = [{ id: 'p1', name: 'Clinic peel', detail: '₹500' }];
function Search({ pick = vi.fn(), error = false }: any) {
  const [value, setValue] = useState('');
  return <DialogSearchInput value={value} onChange={setValue} items={items} onPick={pick} placeholder="Search procedures" error={error} />;
}
it('selects results within the parent dialog without dismissing it', async () => {
  const pick = vi.fn(); render(<div role="dialog"><Search pick={pick} /></div>);
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'pe' } });
  expect(screen.getByRole('dialog')).toContainElement(await screen.findByRole('listbox'));
  fireEvent.click(screen.getByRole('option')); expect(pick).toHaveBeenCalledWith(items[0]);
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument(); expect(screen.getByRole('dialog')).toBeVisible();
});
it('supports keyboard selection and Escape without closing the parent', async () => {
  const pick = vi.fn(); render(<div role="dialog"><Search pick={pick} /></div>);
  const input = screen.getByRole('combobox'); fireEvent.change(input, { target: { value: 'pe' } });
  fireEvent.keyDown(input, { key: 'ArrowDown' }); fireEvent.keyDown(input, { key: 'Enter' });
  expect(pick).toHaveBeenCalledWith(items[0]);
  fireEvent.click(input); fireEvent.keyDown(input, { key: 'Escape' });
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument(); expect(screen.getByRole('dialog')).toBeVisible();
});
it('shows query failures instead of presenting an empty success', async () => {
  render(<Search error />); fireEvent.change(screen.getByRole('combobox'), { target: { value: 'pe' } });
  expect(await screen.findByRole('alert')).toBeVisible(); expect(screen.queryByRole('option')).not.toBeInTheDocument();
});