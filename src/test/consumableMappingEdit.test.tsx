import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { AddConsumableMappingDialog } from '@/clinic-admin/components/AddConsumableMappingDialog';

const mocks = vi.hoisted(() => ({ update: vi.fn(), success: vi.fn(), toast: vi.fn() }));
vi.mock('@/hooks/useClinic', () => ({ useClinic: () => ({ clinic: { id: 'clinic-a' } }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => {
  const query: any = {
    select: () => query, eq: () => query, order: async () => ({ data: [], error: null }),
    update: (values: unknown) => { mocks.update(values); return query; },
    single: async () => ({ data: { id: 'mapping' }, error: null }),
  };
  return query;
} } }));
describe('consumable mapping edits', () => {
  it('saves the edited quantity, required flag and notes on the existing mapping', async () => {
    render(<AddConsumableMappingDialog open onOpenChange={() => {}} procedure={{ id: 'procedure', procedure_name: 'Peel' }} mapping={{
      id: 'mapping', inventory_item_id: 'product', default_quantity: 2, is_required: true, notes: 'Old notes',
      inventory_items: { item_name: 'Gauze', unit_of_measure: 'pieces' },
    }} onSuccess={mocks.success} />);
    fireEvent.change(screen.getByLabelText('Default Quantity *'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: /optional/i }));
    fireEvent.change(screen.getByLabelText('Notes (optional)'), { target: { value: 'Use sterile gauze' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalled());
    expect(mocks.update).toHaveBeenCalledWith({ procedure_id: 'procedure', inventory_item_id: 'product', default_quantity: 3, is_required: false, notes: 'Use sterile gauze' });
  });
});