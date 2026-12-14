import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  usePharmacyBillingConfig,
  validateIndianGstin,
  validatePharmacyBillingForm,
  type PharmacyBillingConfig,
} from '@/hooks/usePharmacyBillingConfig';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Building2,
  Receipt,
  FileCheck2,
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Phone,
  Mail,
  Info,
  Loader2,
  Store,
} from 'lucide-react';
import { toast } from 'sonner';

interface PharmacyBillingConfigCardProps {
  clinicId: string;
}

interface FinancialAccountOption {
  id: string;
  name: string;
  account_type: string;
}

interface BranchOption {
  id: string;
  branch_name: string;
}

export function PharmacyBillingConfigCard({ clinicId }: PharmacyBillingConfigCardProps) {
  const [selectedBranchId, setSelectedBranchId] = useState<string>('all');
  const branchIdParam = selectedBranchId === 'all' ? null : selectedBranchId;

  const {
    config,
    defaults,
    isLoading: isConfigLoading,
    saveConfig,
    isSaving,
    refetch,
  } = usePharmacyBillingConfig(clinicId, branchIdParam);

  // Form state
  const [isSeparateEntity, setIsSeparateEntity] = useState<boolean>(false);
  const [pharmacyBusinessName, setPharmacyBusinessName] = useState<string>('');
  const [pharmacyGstin, setPharmacyGstin] = useState<string>('');
  const [drugLicenseNumber, setDrugLicenseNumber] = useState<string>('');
  const [pharmacyRegisteredAddress, setPharmacyRegisteredAddress] = useState<string>('');
  const [separateBankSettlement, setSeparateBankSettlement] = useState<boolean>(false);
  const [financialAccountId, setFinancialAccountId] = useState<string>('');
  const [pharmacyUpiId, setPharmacyUpiId] = useState<string>('');
  const [invoicePrefix, setInvoicePrefix] = useState<string>('');
  const [pharmacyContactPhone, setPharmacyContactPhone] = useState<string>('');
  const [pharmacyContactEmail, setPharmacyContactEmail] = useState<string>('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Query branches
  const { data: branches = [] } = useQuery<BranchOption[]>({
    queryKey: ['clinic-branches-list', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('id, branch_name')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('branch_name');
      if (error) throw error;
      return (data as BranchOption[]) || [];
    },
  });

  // Query financial accounts for settlement dropdown
  const { data: accounts = [] } = useQuery<FinancialAccountOption[]>({
    queryKey: ['financial-accounts-pharmacy-select', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('financial_accounts' as any)
        .select('id, name, account_type')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('name');
      if (error) throw error;
      return (data as unknown as FinancialAccountOption[]) || [];
    },
  });

  // Sync form state when config changes
  useEffect(() => {
    if (config) {
      setIsSeparateEntity(config.is_separate_entity ?? false);
      setPharmacyBusinessName(config.pharmacy_business_name ?? '');
      setPharmacyGstin(config.pharmacy_gstin ?? '');
      setDrugLicenseNumber(config.drug_license_number ?? '');
      setPharmacyRegisteredAddress(config.pharmacy_registered_address ?? '');
      setSeparateBankSettlement(config.separate_bank_settlement ?? false);
      setFinancialAccountId(config.financial_account_id ?? '');
      setPharmacyUpiId(config.pharmacy_upi_id ?? '');
      setInvoicePrefix(config.invoice_prefix ?? '');
      setPharmacyContactPhone(config.pharmacy_contact_phone ?? '');
      setPharmacyContactEmail(config.pharmacy_contact_email ?? '');
    } else {
      setIsSeparateEntity(false);
      setPharmacyBusinessName('');
      setPharmacyGstin('');
      setDrugLicenseNumber('');
      setPharmacyRegisteredAddress('');
      setSeparateBankSettlement(false);
      setFinancialAccountId('');
      setPharmacyUpiId('');
      setInvoicePrefix('');
      setPharmacyContactPhone('');
      setPharmacyContactEmail('');
    }
    setFieldErrors({});
  }, [config, selectedBranchId]);

  // Real-time GSTIN validation
  const gstinStatus = pharmacyGstin.trim() ? validateIndianGstin(pharmacyGstin) : null;

  const handleSave = async () => {
    const payload: Partial<PharmacyBillingConfig> = {
      clinic_id: clinicId,
      branch_id: branchIdParam,
      is_separate_entity: isSeparateEntity,
      pharmacy_business_name: pharmacyBusinessName.trim(),
      pharmacy_gstin: pharmacyGstin.trim().toUpperCase(),
      drug_license_number: drugLicenseNumber.trim(),
      pharmacy_registered_address: pharmacyRegisteredAddress.trim(),
      separate_bank_settlement: separateBankSettlement,
      financial_account_id: separateBankSettlement && financialAccountId ? financialAccountId : null,
      pharmacy_upi_id: pharmacyUpiId.trim() || undefined,
      invoice_prefix: invoicePrefix.trim() || undefined,
      pharmacy_contact_phone: pharmacyContactPhone.trim() || undefined,
      pharmacy_contact_email: pharmacyContactEmail.trim() || undefined,
    };

    const validation = validatePharmacyBillingForm(payload);
    if (!validation.isValid) {
      setFieldErrors(validation.errors);
      toast.error('Please resolve the required fields before saving.');
      return;
    }

    setFieldErrors({});
    await saveConfig(payload);
  };

  const handleReset = () => {
    refetch();
  };

  return (
    <Card className="w-full border-border shadow-sm">
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <CardTitle className="text-xl flex items-center gap-2">
              <Store className="h-5 w-5 text-primary" />
              Pharmacy Billing & GSTIN Configuration
            </CardTitle>
            <CardDescription className="mt-1">
              Configure entity details, GSTIN, drug licence, and settlement bank accounts for pharmacy sales and invoices.
            </CardDescription>
          </div>

          {branches.length > 0 && (
            <div className="flex items-center gap-2">
              <Label htmlFor="branch-select" className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                Scope:
              </Label>
              <Select value={selectedBranchId} onValueChange={setSelectedBranchId}>
                <SelectTrigger id="branch-select" className="w-[200px] h-9 text-xs">
                  <SelectValue placeholder="Select scope" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Branches (Clinic Default)</SelectItem>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      Branch: {b.branch_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {isConfigLoading ? (
          <div className="flex items-center justify-center p-8 text-sm text-muted-foreground gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading pharmacy billing settings…
          </div>
        ) : (
          <>
            {/* Entity Mode Selection */}
            <div className="space-y-3">
              <Label className="text-sm font-semibold">Entity & Tax Registration Mode</Label>
              <RadioGroup
                value={isSeparateEntity ? 'separate' : 'same'}
                onValueChange={(val) => setIsSeparateEntity(val === 'separate')}
                className="grid grid-cols-1 md:grid-cols-2 gap-4"
              >
                {/* Option A */}
                <div
                  onClick={() => setIsSeparateEntity(false)}
                  className={`relative flex cursor-pointer flex-col rounded-xl border p-4 transition-all hover:bg-muted/40 ${
                    !isSeparateEntity ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <RadioGroupItem value="same" id="option-same" />
                      <div>
                        <Label htmlFor="option-same" className="font-medium cursor-pointer text-sm">
                          Option A: Same Entity / GSTIN (Default)
                        </Label>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Pharmacy bills under the clinic&apos;s legal entity, GSTIN, and primary bank account.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Option B */}
                <div
                  onClick={() => setIsSeparateEntity(true)}
                  className={`relative flex cursor-pointer flex-col rounded-xl border p-4 transition-all hover:bg-muted/40 ${
                    isSeparateEntity ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <RadioGroupItem value="separate" id="option-separate" />
                      <div>
                        <Label htmlFor="option-separate" className="font-medium cursor-pointer text-sm">
                          Option B: Different Entity / Separate Pharmacy GSTIN
                        </Label>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Pharmacy operates under a separate legal name, GSTIN, drug licence, and bank settlement.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </RadioGroup>
            </div>

            {/* Option A: Read-only preview of clinic/branch defaults */}
            {!isSeparateEntity && (
              <div className="rounded-xl border border-muted bg-muted/20 p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-primary" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Inherited Entity Details
                    </span>
                  </div>
                  <Badge variant="secondary" className="text-xs font-normal">
                    Reusing Clinic Entity
                  </Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-xs text-muted-foreground block">Legal Business Name</span>
                    <span className="font-medium">
                      {defaults?.branch_name || defaults?.clinic_name || 'Not set'}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground block">Primary GSTIN</span>
                    <span className="font-medium">
                      {defaults?.branch_gstin || defaults?.clinic_gstin || 'Unregistered / Not set'}
                    </span>
                  </div>
                  <div className="md:col-span-2">
                    <span className="text-xs text-muted-foreground block">Registered Address</span>
                    <span className="text-muted-foreground text-xs leading-relaxed">
                      {defaults?.branch_address || defaults?.clinic_address || 'No address specified'}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground block">Settlement Account</span>
                    <span className="font-medium">
                      {defaults?.primary_account_name
                        ? `${defaults.primary_account_name} (${defaults.primary_account_type})`
                        : 'Clinic Primary Account'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Option B: Separate Entity Fields */}
            {isSeparateEntity && (
              <div className="space-y-5 rounded-xl border border-border p-5 bg-card">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Pharmacy Business Name */}
                  <div className="space-y-1.5">
                    <Label htmlFor="pharmacy-name" className="text-xs font-medium">
                      Pharmacy Business Name <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="pharmacy-name"
                      placeholder="e.g. MediHealth Pharmacy LLP"
                      value={pharmacyBusinessName}
                      onChange={(e) => {
                        setPharmacyBusinessName(e.target.value);
                        if (fieldErrors.pharmacy_business_name) {
                          setFieldErrors((prev) => ({ ...prev, pharmacy_business_name: '' }));
                        }
                      }}
                      className={fieldErrors.pharmacy_business_name ? 'border-destructive' : ''}
                    />
                    {fieldErrors.pharmacy_business_name && (
                      <p className="text-xs text-destructive">{fieldErrors.pharmacy_business_name}</p>
                    )}
                  </div>

                  {/* Pharmacy GSTIN */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="pharmacy-gstin" className="text-xs font-medium">
                        Pharmacy GSTIN <span className="text-destructive">*</span>
                      </Label>
                      {gstinStatus && (
                        <span
                          className={`text-[11px] flex items-center gap-1 font-medium ${
                            gstinStatus.isValid ? 'text-green-600 dark:text-green-400' : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {gstinStatus.isValid ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" /> Valid Format
                            </>
                          ) : (
                            <>
                              <AlertCircle className="h-3.5 w-3.5" /> {gstinStatus.error}
                            </>
                          )}
                        </span>
                      )}
                    </div>
                    <Input
                      id="pharmacy-gstin"
                      placeholder="e.g. 27AAAAA0000A1Z5"
                      value={pharmacyGstin}
                      maxLength={15}
                      onChange={(e) => {
                        setPharmacyGstin(e.target.value.toUpperCase());
                        if (fieldErrors.pharmacy_gstin) {
                          setFieldErrors((prev) => ({ ...prev, pharmacy_gstin: '' }));
                        }
                      }}
                      className={`font-mono uppercase ${fieldErrors.pharmacy_gstin ? 'border-destructive' : ''}`}
                    />
                    {fieldErrors.pharmacy_gstin && (
                      <p className="text-xs text-destructive">{fieldErrors.pharmacy_gstin}</p>
                    )}
                  </div>

                  {/* Drug Licence Number */}
                  <div className="space-y-1.5">
                    <Label htmlFor="drug-licence" className="text-xs font-medium">
                      Drug Licence Number (Form 20/21) <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="drug-licence"
                      placeholder="e.g. DL-MH-123456 / 20B/21B"
                      value={drugLicenseNumber}
                      onChange={(e) => {
                        setDrugLicenseNumber(e.target.value);
                        if (fieldErrors.drug_license_number) {
                          setFieldErrors((prev) => ({ ...prev, drug_license_number: '' }));
                        }
                      }}
                      className={fieldErrors.drug_license_number ? 'border-destructive' : ''}
                    />
                    {fieldErrors.drug_license_number && (
                      <p className="text-xs text-destructive">{fieldErrors.drug_license_number}</p>
                    )}
                  </div>

                  {/* Invoice Prefix */}
                  <div className="space-y-1.5">
                    <Label htmlFor="invoice-prefix" className="text-xs font-medium">
                      Invoice Prefix (Optional)
                    </Label>
                    <Input
                      id="invoice-prefix"
                      placeholder="e.g. PHARM- or RX-"
                      value={invoicePrefix}
                      onChange={(e) => setInvoicePrefix(e.target.value)}
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Distinct prefix used when generating separate pharmacy invoices.
                    </p>
                  </div>

                  {/* Pharmacy Registered Address */}
                  <div className="md:col-span-2 space-y-1.5">
                    <Label htmlFor="pharmacy-address" className="text-xs font-medium">
                      Pharmacy Registered Address <span className="text-destructive">*</span>
                    </Label>
                    <Textarea
                      id="pharmacy-address"
                      placeholder="Complete physical address of the licensed pharmacy premise"
                      rows={2}
                      value={pharmacyRegisteredAddress}
                      onChange={(e) => {
                        setPharmacyRegisteredAddress(e.target.value);
                        if (fieldErrors.pharmacy_registered_address) {
                          setFieldErrors((prev) => ({ ...prev, pharmacy_registered_address: '' }));
                        }
                      }}
                      className={fieldErrors.pharmacy_registered_address ? 'border-destructive' : ''}
                    />
                    {fieldErrors.pharmacy_registered_address && (
                      <p className="text-xs text-destructive">{fieldErrors.pharmacy_registered_address}</p>
                    )}
                  </div>
                </div>

                {/* Bank Settlement Section */}
                <div className="pt-3 border-t border-border space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="separate-bank" className="text-xs font-medium flex items-center gap-1.5">
                        <CreditCard className="h-3.5 w-3.5 text-primary" />
                        Separate Bank Account Settlement
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Route pharmacy collections into a separate financial account rather than the clinic&apos;s primary bank.
                      </p>
                    </div>
                    <Switch
                      id="separate-bank"
                      checked={separateBankSettlement}
                      onCheckedChange={setSeparateBankSettlement}
                    />
                  </div>

                  {separateBankSettlement && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="financial-account" className="text-xs font-medium">
                          Pharmacy Bank Account <span className="text-destructive">*</span>
                        </Label>
                        <Select
                          value={financialAccountId}
                          onValueChange={(val) => {
                            setFinancialAccountId(val);
                            if (fieldErrors.financial_account_id) {
                              setFieldErrors((prev) => ({ ...prev, financial_account_id: '' }));
                            }
                          }}
                        >
                          <SelectTrigger
                            id="financial-account"
                            className={fieldErrors.financial_account_id ? 'border-destructive' : ''}
                          >
                            <SelectValue placeholder="Select settlement account" />
                          </SelectTrigger>
                          <SelectContent>
                            {accounts.map((acc) => (
                              <SelectItem key={acc.id} value={acc.id}>
                                {acc.name} ({acc.account_type})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {fieldErrors.financial_account_id && (
                          <p className="text-xs text-destructive">{fieldErrors.financial_account_id}</p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="pharmacy-upi" className="text-xs font-medium">
                          Pharmacy UPI ID (Optional)
                        </Label>
                        <Input
                          id="pharmacy-upi"
                          placeholder="e.g. pharmacy@upi"
                          value={pharmacyUpiId}
                          onChange={(e) => setPharmacyUpiId(e.target.value)}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Contact Details */}
                <div className="pt-3 border-t border-border space-y-3">
                  <span className="text-xs font-semibold text-muted-foreground block">
                    Pharmacy Contact Information (Optional)
                  </span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="contact-phone" className="text-xs font-medium flex items-center gap-1">
                        <Phone className="h-3 w-3 text-muted-foreground" /> Contact Phone
                      </Label>
                      <Input
                        id="contact-phone"
                        placeholder="+91 9876543210"
                        value={pharmacyContactPhone}
                        onChange={(e) => setPharmacyContactPhone(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="contact-email" className="text-xs font-medium flex items-center gap-1">
                        <Mail className="h-3 w-3 text-muted-foreground" /> Contact Email
                      </Label>
                      <Input
                        id="contact-email"
                        type="email"
                        placeholder="pharmacy@clinic.com"
                        value={pharmacyContactEmail}
                        onChange={(e) => setPharmacyContactEmail(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Verification Disclaimer Notice */}
            <Alert className="bg-muted/40 border-muted text-muted-foreground">
              <Info className="h-4 w-4 text-primary" />
              <AlertTitle className="text-xs font-semibold text-foreground">
                Statutory Compliance Notice
              </AlertTitle>
              <AlertDescription className="text-xs leading-relaxed mt-1">
                Notice: Format validation verifies structural syntax only and does not establish legal validity for either
                the GSTIN or the Drug Licence Number. Please ensure both registrations are active and compliant with relevant
                statutory authorities before issuing live tax invoices.
              </AlertDescription>
            </Alert>
          </>
        )}
      </CardContent>

      <CardFooter className="flex items-center justify-between border-t border-stone-200 bg-[#FEFEFD] px-6 py-3.5">
        <Button variant="outline" size="sm" onClick={handleReset} disabled={isSaving || isConfigLoading} className="border-stone-200 bg-white">
          Reset Changes
        </Button>
        <Button size="sm" onClick={handleSave} disabled={isSaving || isConfigLoading} className="bg-slate-900 hover:bg-slate-800 text-white">
          {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save Pharmacy Configuration
        </Button>
      </CardFooter>
    </Card>
  );
}
