import { UnifiedItemPicker } from './UnifiedItemPicker';
import type { BillingItemType, CatalogOption } from './types';

interface Props {
  getItemOptions: (type: string) => CatalogOption[];
  onItemSelected: (id: string, type: BillingItemType) => void;
}

export function BillingQuickItemPicker(props: Props) {
  return <div className="grid grid-cols-2 gap-2">
    <UnifiedItemPicker {...props} allowedTypes={['consultation', 'procedure', 'service', 'lab_test']} triggerLabel="Add Services" />
    <UnifiedItemPicker {...props} allowedTypes={['medicine', 'product']} triggerLabel="Add Medicine" />
  </div>;
}