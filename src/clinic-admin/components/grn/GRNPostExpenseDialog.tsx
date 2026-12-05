import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';

export type GRNExpensePayment = {
  payment_method: 'cash' | 'card' | 'online' | 'custom' | 'petty_cash' | 'due';
  payment_reference: string;
  given_to: string;
  expense_date: string;
  amount: number;
  skip_expense: boolean;
};

interface Props {
  open: boolean;
  defaultAmount: number;
  defaultGivenTo?: string;
  onCancel: () => void;
  onConfirm: (payload: GRNExpensePayment) => void;
}

const METHODS: { value: GRNExpensePayment['payment_method']; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'online', label: 'Online / Custom' },
  { value: 'petty_cash', label: 'Petty Cash' },
  { value: 'due', label: 'Due' },
];

export default function GRNPostExpenseDialog({ open, defaultAmount, defaultGivenTo, onCancel, onConfirm }: Props) {
  const [method, setMethod] = useState<GRNExpensePayment['payment_method']>('cash');
  const [reference, setReference] = useState('');
  const [givenTo, setGivenTo] = useState(defaultGivenTo || '');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState(defaultAmount);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Post GRN & Record Expense</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1">
            <Label>Payment Method *</Label>
            <Select value={method} onValueChange={(v) => setMethod(v as any)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {METHODS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Amount</Label>
            <Input type="number" value={amount} onChange={e => setAmount(parseFloat(e.target.value) || 0)} />
          </div>
          <div className="space-y-1">
            <Label>Given To</Label>
            <Input value={givenTo} onChange={e => setGivenTo(e.target.value)} placeholder="Representative / Contact" />
          </div>
          <div className="space-y-1">
            <Label>Payment Reference</Label>
            <Input value={reference} onChange={e => setReference(e.target.value)} placeholder="Txn ID / cheque #" />
          </div>
          <div className="space-y-1">
            <Label>Expense Date</Label>
            <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>
        </div>
        <DialogFooter className="flex justify-between">
          <Button
            variant="ghost"
            onClick={() => onConfirm({ payment_method: method, payment_reference: reference, given_to: givenTo, expense_date: date, amount, skip_expense: true })}
          >
            Post without expense
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onCancel}>Cancel</Button>
            <Button onClick={() => onConfirm({ payment_method: method, payment_reference: reference, given_to: givenTo, expense_date: date, amount, skip_expense: false })}>
              Post & Record Expense
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
