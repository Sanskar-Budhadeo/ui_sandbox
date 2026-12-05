/**
 * Standardised expense heads (single source of truth for the UI).
 * The same 24 heads are seeded per clinic in `expense_categories`.
 * Staff may only pick from this list; only clinic/accounts admins may
 * add or deactivate heads.
 */
export const STANDARD_EXPENSE_HEADS = [
  'Clinic Rent',
  'Salaries and Wages',
  'Visiting Doctor/Consultant Fees',
  'Medicines/Pharmacy Purchases',
  'Medical and Procedure Consumables',
  'Equipment/Instrument Purchase',
  'Equipment Maintenance/AMC',
  'Laboratory/Outsourced Service Charges',
  'Electricity Charges',
  'Water Charges',
  'Internet and Telephone',
  'Software/IT Subscription',
  'Repairs and Maintenance',
  'Housekeeping and Cleaning',
  'Biomedical Waste Disposal',
  'Stationery and Printing',
  'Marketing and Advertising',
  'Travel, Conveyance and Fuel',
  'Courier and Delivery',
  'Staff Welfare and Refreshments',
  'Professional/Legal/Accounting Fees',
  'Government Fees, Licences and Taxes',
  'Insurance',
  'Other/Miscellaneous Expenses',
] as const;

export const OTHER_EXPENSE_HEAD = 'Other/Miscellaneous Expenses';

/** Heads that make the Description field mandatory. */
export const requiresExpenseDescription = (headName?: string | null) =>
  /other|miscellaneous/i.test(headName || '');
