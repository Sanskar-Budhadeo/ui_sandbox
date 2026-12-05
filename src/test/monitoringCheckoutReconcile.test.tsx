import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const state = vi.hoisted(() => ({
  invoice: { id: 'bill', invoice_number: 'INV-1', invoice_type: 'service', status: 'pending', total_amount: 1180, paid_amount: 0, tax_amount: 180, taxable_amount: 1000, discount_amount: 0,
    invoice_items: [{id:'line',item_type:'service',item_name:'Treatment',unit_price:800,quantity:1}, {id:'cream',item_type:'medicine',item_name:'Cream',unit_price:200,quantity:1}] },
  collector: {} as any, payment: vi.fn(), rpc: vi.fn(),
}));
vi.mock('@/integrations/supabase/client', () => {
  const client = {
    rest: { rpc: state.rpc },
    rpc(this: { rest: {rpc: typeof state.rpc} }, ...args: unknown[]) { return this.rest.rpc(...args); },
    from(table: string) {
      const data = table === 'invoices' ? state.invoice : table === 'appointments' ? {clinic_id:'clinic'} : [];
      const q: any = new Proxy({}, { get: (_, method) => method === 'then'
        ? (resolve: any) => Promise.resolve({data,error:null}).then(resolve)
        : () => q });
      return q;
    },
  };
  return {supabase:client};
});
vi.mock('@/clinic-admin/hooks/useClinicAdminAuth', () => ({useClinicAdminAuth:()=>({clinicId:'clinic',loading:false})}));
vi.mock('@/hooks/useClinic', () => ({useClinic:()=>({clinic:{id:'clinic'}})}));
vi.mock('@/components/billing/nonGst/useBillingSettings', () => ({useBillingSettings:()=>({settings:{},taxPercent:18,getTaxRate:()=>18,formatTaxLabel:()=> 'GST',isNoGst:false})}));
vi.mock('@/components/billing/PriceEditPopover', () => ({PriceEditPopover:()=>null,useBillPriceEditor:()=>({canEdit:false})}));
vi.mock('@/hooks/useClinicBranding', () => ({useClinicBranding:()=>({branding:{name:'Clinic'}})}));
vi.mock('@/hooks/useActivePatientMembership', () => ({useActivePatientMembership:()=>({data:null})}));
vi.mock('@/hooks/useAppointmentIntegration', () => ({useAppointmentIntegration:()=>({getAppointmentPlanInfo:async()=>null,linkInvoiceToPlanSession:vi.fn()})}));
vi.mock('@/components/billing/core/useCatalogSearch', () => ({useCatalogSearch:()=>({getItemOptions:()=>[],packages:[]})}));
vi.mock('@/components/billing/invoice/resolveServicePrice', () => ({backfillServicePrices:async(items:unknown)=>items,backfillConsumablePrices:async(items:unknown)=>items}));
vi.mock('@/components/billing/reconcileInvoice', () => ({needsReconcile:()=>false}));
vi.mock('@/components/billing/invoice/useInvoiceDocument', () => ({useInvoiceDocument:()=>({model:{},reconcileNow:vi.fn()})}));
vi.mock('@/components/calendar/InvoiceViewDialog', () => ({InvoiceViewDialog:()=>null}));
vi.mock('@/components/billing/TipBlock', () => ({TipBlock:()=>null}));
vi.mock('@/components/billing/CheckoutOptionsBlock', () => ({CheckoutOptionsBlock:()=>null}));
vi.mock('@/components/billing/FinalAmountField', () => ({FinalAmountField:()=>null}));
vi.mock('@/components/shared/DocLanguageSelect', () => ({DocLanguageSelect:()=>null}));
vi.mock('@/components/billing/core', () => ({
  UnifiedItemPicker:()=>null,
  PaymentCollector:(props:any) => { state.collector=props; return <><button onClick={()=>props.onDiscountTypeChange('percentage')}>Percentage</button><button onClick={()=>props.onDiscountTypeChange('flat')}>Flat</button><button onClick={()=>props.onDiscountValueChange(10)}>Ten</button><button onClick={()=>props.onDiscountValueChange(100)}>Hundred</button><button onClick={()=>props.onDiscountTypeChange('none')}>Remove discount</button></>; },
  usePaymentProcessor:()=>{
    const [amount,setAmount]=React.useState(0);
    return {payments:[{method:'card',amount}],paidAmount:amount,promoDiscount:0,processing:false,allowPartialPayment:false,
      setInitialAmount:setAmount,setAllowPartialPayment:vi.fn(),clearPromoCode:vi.fn(),recordSupplementaryPayment:state.payment};
  },
}));
import { POSModal } from '@/components/calendar/POSModal';
import HistoricalReconcileTab from '@/clinic-admin/pages/HistoricalReconcileTab';
import { preserveCheckoutBill } from '@/lib/billing/invoiceSettlement';

beforeEach(()=>{
  cleanup(); state.collector={}; Object.assign(state.invoice,{total_amount:1180,discount_amount:0,paid_amount:0,tax_amount:180,taxable_amount:1000,invoice_type:'service'});
  state.payment.mockReset().mockImplementation(async ({totals})=>({status:'paid',newTotalPaid:totals.total,balance:0}));
  state.rpc.mockReset().mockImplementation(async (name:string)=>({error:null,data:name === 'get_historical_reconcile_summary'
    ? {undated_notes:1,historical_notes:1,archived_restorable:1,archived_total:1,deleted_appointments_restorable:1}
    : name === 'list_historical_undated_notes' ? [{note_id:'note',patient_name:'Patient',visit_date:'2026-11-23',attachment_url:'private.pdf'}] : 1}));
});

describe('checkout discount monitoring regression',()=>{
  async function open(expectedDue = 1180) {
    render(<POSModal appointment={{id:'visit',invoiceId:'bill',patientId:'patient',patientName:'Patient',providerId:'doctor',startTime:new Date('2026-11-23T10:00:00Z'),services:[],status:'scheduled'} as any} onClose={vi.fn()} onComplete={vi.fn()}/>);
    await waitFor(()=>expect(state.collector.amountDueNow).toBe(expectedDue));
  }
  it('applies a 10% discount to an unpaid existing bill and passes ₹1062 to collection',async()=>{
    await open(); fireEvent.click(screen.getByText('Percentage')); fireEvent.click(screen.getByText('Ten'));
    await waitFor(()=>expect(state.collector.amountDueNow).toBe(1062));
    fireEvent.click(screen.getByRole('button',{name:/^Collect ₹1062/}));
    await waitFor(()=>expect(state.payment).toHaveBeenCalledWith(expect.objectContaining({existingInvoiceId:'bill',totals:expect.objectContaining({total:1062,totalDiscount:100,taxAmount:162})})));
  });
  it('applies a ₹100 flat discount and allows its removal',async()=>{
    await open(); fireEvent.click(screen.getByText('Flat')); fireEvent.click(screen.getByText('Hundred'));
    await waitFor(()=>expect(state.collector.amountDueNow).toBe(1062));
    expect(state.collector.paidAmount).toBe(1062);
    fireEvent.click(screen.getByText('Remove discount'));
    await waitFor(()=>expect(state.collector.amountDueNow).toBe(1180));
  });
  it('preserves an existing ₹100 discount when checkout opens untouched',async()=>{
    Object.assign(state.invoice,{total_amount:1062,discount_amount:100,tax_amount:162,taxable_amount:900});
    await open(1062);
    fireEvent.click(screen.getByRole('button',{name:/^Collect ₹1062/}));
    await waitFor(()=>expect(state.payment).toHaveBeenCalledWith(expect.objectContaining({totals:expect.objectContaining({total:1062,totalDiscount:100,taxAmount:162})})));
  });
  it('subtracts ₹200 already paid from the manually discounted ₹1062 total',async()=>{
    state.invoice.paid_amount=200;
    await open(980); fireEvent.click(screen.getByText('Percentage')); fireEvent.click(screen.getByText('Ten'));
    await waitFor(()=>expect(state.collector.amountDueNow).toBe(862));
  });
  it('keeps the package sale price fixed even when checkout discount controls change',async()=>{
    state.invoice.invoice_type='package';
    state.invoice.discount_amount=100;
    await open(); fireEvent.click(screen.getByText('Percentage')); fireEvent.click(screen.getByText('Ten'));
    expect(state.collector.amountDueNow).toBe(1180);
    fireEvent.click(screen.getByRole('button',{name:/^Collect ₹1180/}));
    await waitFor(()=>expect(state.payment).toHaveBeenCalledWith(expect.objectContaining({totals:expect.objectContaining({total:1180,totalDiscount:100})})));
  });
  it('keeps saved discounted totals when no checkout edit is made',()=>{
    expect(preserveCheckoutBill(true,false,false)).toBe(true);
    expect(preserveCheckoutBill(true,false,true)).toBe(false);
    expect(preserveCheckoutBill(true,true,false)).toBe(false);
    expect(preserveCheckoutBill(false,false,false)).toBe(false);
  });
});

describe('Historical Reconcile client context',()=>{
  it('loads, refreshes, saves dates and queues both restores with a bound client',async()=>{
    render(<HistoricalReconcileTab/>);
    await waitFor(()=>expect(state.rpc).toHaveBeenCalledWith('list_historical_undated_notes',{p_clinic_id:'clinic',p_limit:50,p_offset:0}));
    const initial=state.rpc.mock.calls.length;
    fireEvent.click(screen.getByRole('button',{name:'Refresh'}));
    await waitFor(()=>expect(state.rpc.mock.calls.length).toBeGreaterThan(initial));
    fireEvent.change(document.querySelector('input[type=date]') as HTMLInputElement,{target:{value:'2026-11-20'}});
    fireEvent.click(screen.getByRole('button',{name:'Save dates'}));
    await waitFor(()=>expect(state.rpc).toHaveBeenCalledWith('set_historical_note_dates',{p_clinic_id:'clinic',p_items:[{note_id:'note',visit_date:'2026-11-20'}]}));
    fireEvent.click(screen.getByRole('button',{name:'Restore 1 archived patients'}));
    await waitFor(()=>expect(state.rpc).toHaveBeenCalledWith('queue_historical_reconcile',{p_clinic_id:'clinic',p_kind:'restore_archived'}));
    await waitFor(()=>expect(screen.getByRole('button',{name:'Restore 1 deleted appointments'}).hasAttribute('disabled')).toBe(false));
    fireEvent.click(screen.getByRole('button',{name:'Restore 1 deleted appointments'}));
    await waitFor(()=>expect(state.rpc).toHaveBeenCalledWith('queue_historical_reconcile',{p_clinic_id:'clinic',p_kind:'restore_appointments'}));
  });
});