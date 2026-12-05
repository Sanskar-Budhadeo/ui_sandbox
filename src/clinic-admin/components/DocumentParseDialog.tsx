import { useState, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Separator } from '@/components/ui/separator';
import { Upload, Camera, FileText, Loader2, CheckCircle2, AlertTriangle, Building2, Package } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { VendorMatchPopup, VendorMatch } from '@/components/bulk-upload/VendorMatchPopup';

interface ExtractedLineItem {
  itemName: string;
  quantity: number;
  unitPrice: number;
  taxPercent: number;
  total: number;
  matchedItemId?: string;
  matchedItemName?: string;
  matchScore?: number;
  isNewItem: boolean;
}

interface ExtractedData {
  documentNumber: string;
  documentDate: string;
  vendor: {
    name: string;
    address?: string;
    gstNumber?: string;
    email?: string;
    phone?: string;
  };
  lineItems: ExtractedLineItem[];
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
}

interface DocumentParseDialogProps {
  open: boolean;
  onClose: () => void;
  clinicId: string;
  documentType: 'invoice' | 'purchase_order';
  onComplete: (data: {
    vendorId: string;
    lineItems: ExtractedLineItem[];
    documentNumber: string;
    documentDate: string;
    totals: { subtotal: number; taxAmount: number; totalAmount: number };
  }) => void;
}

export function DocumentParseDialog({
  open,
  onClose,
  clinicId,
  documentType,
  onComplete
}: DocumentParseDialogProps) {
  const [step, setStep] = useState<'upload' | 'processing' | 'review'>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [extractedData, setExtractedData] = useState<ExtractedData | null>(null);
  const [vendorMatches, setVendorMatches] = useState<VendorMatch[]>([]);
  const [showVendorPopup, setShowVendorPopup] = useState(false);
  const [selectedVendorId, setSelectedVendorId] = useState<string | null>(null);
  const [createNewItems, setCreateNewItems] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetState = () => {
    setStep('upload');
    setFile(null);
    setFilePreview(null);
    setExtractedData(null);
    setVendorMatches([]);
    setShowVendorPopup(false);
    setSelectedVendorId(null);
    setCreateNewItems(true);
    setIsProcessing(false);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleFileSelect = async (selectedFile: File) => {
    setFile(selectedFile);
    
    // Create preview for images
    if (selectedFile.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => setFilePreview(e.target?.result as string);
      reader.readAsDataURL(selectedFile);
    } else {
      setFilePreview(null);
    }
  };

  const handleScanDocument = async () => {
    if (!file) return;

    setStep('processing');
    setIsProcessing(true);

    try {
      // Convert file to base64
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = reader.result as string;
          // Remove data URL prefix
          const base64Data = result.split(',')[1];
          resolve(base64Data);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const { data, error } = await supabase.functions.invoke('parse-purchase-document', {
        body: {
          document_type: documentType,
          file_base64: base64,
          file_type: file.type,
          clinic_id: clinicId
        }
      });

      if (error) throw error;

      if (!data.success) {
        throw new Error(data.error || 'Failed to parse document');
      }

      // Transform response
      const extracted: ExtractedData = {
        documentNumber: data.extracted_data.document_number || '',
        documentDate: data.extracted_data.document_date || new Date().toISOString().split('T')[0],
        vendor: {
          name: data.extracted_data.vendor?.name || 'Unknown Vendor',
          address: data.extracted_data.vendor?.address,
          gstNumber: data.extracted_data.vendor?.gst_number,
          email: data.extracted_data.vendor?.email,
          phone: data.extracted_data.vendor?.phone
        },
        lineItems: (data.extracted_data.line_items || []).map((item: any) => ({
          itemName: item.item_name || '',
          quantity: item.quantity || 1,
          unitPrice: item.unit_price || 0,
          taxPercent: item.tax_percent || 18,
          total: item.total || 0,
          matchedItemId: item.matched_item_id,
          matchedItemName: item.matched_item_name,
          matchScore: item.match_score,
          isNewItem: !item.matched_item_id
        })),
        subtotal: data.extracted_data.subtotal || 0,
        taxAmount: data.extracted_data.tax_amount || 0,
        totalAmount: data.extracted_data.total_amount || 0
      };

      setExtractedData(extracted);

      // Handle vendor matches
      if (data.vendor_matches && data.vendor_matches.length > 0) {
        const matches: VendorMatch[] = data.vendor_matches.map((m: any) => ({
          vendorId: m.vendor_id,
          vendorName: m.vendor_name,
          gstNumber: m.gst_number,
          email: m.email,
          matchScore: Math.round(m.match_score * 100),
          matchReason: m.match_reason
        }));
        setVendorMatches(matches);
        
        if (matches.length === 1 && matches[0].matchScore >= 95) {
          // Auto-select if high confidence single match
          setSelectedVendorId(matches[0].vendorId);
        } else {
          setShowVendorPopup(true);
        }
      }

      setStep('review');
    } catch (error) {
      console.error('Document parsing error:', error);
      toast.error('Failed to parse document. Please try again.');
      setStep('upload');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleVendorSelect = (vendorId: string) => {
    setSelectedVendorId(vendorId);
    setShowVendorPopup(false);
  };

  const handleCreateNewVendor = async () => {
    if (!extractedData) return;
    
    try {
      const { data: newVendor, error } = await supabase
        .from('vendors')
        .insert({
          clinic_id: clinicId,
          vendor_name: extractedData.vendor.name,
          address: extractedData.vendor.address,
          gst_number: extractedData.vendor.gstNumber,
          email: extractedData.vendor.email,
          phone: extractedData.vendor.phone
        })
        .select()
        .single();

      if (error) throw error;

      setSelectedVendorId(newVendor.id);
      setShowVendorPopup(false);
      toast.success('New vendor created');
    } catch (error) {
      console.error('Error creating vendor:', error);
      toast.error('Failed to create vendor');
    }
  };

  const updateLineItem = (index: number, field: keyof ExtractedLineItem, value: any) => {
    if (!extractedData) return;
    
    const updated = [...extractedData.lineItems];
    updated[index] = { ...updated[index], [field]: value };
    
    // Recalculate total
    if (field === 'quantity' || field === 'unitPrice' || field === 'taxPercent') {
      const qty = field === 'quantity' ? value : updated[index].quantity;
      const price = field === 'unitPrice' ? value : updated[index].unitPrice;
      const tax = field === 'taxPercent' ? value : updated[index].taxPercent;
      updated[index].total = qty * price * (1 + tax / 100);
    }
    
    setExtractedData({ ...extractedData, lineItems: updated });
  };

  const handleConfirm = () => {
    if (!extractedData || !selectedVendorId) {
      toast.error('Please select a vendor');
      return;
    }

    onComplete({
      vendorId: selectedVendorId,
      lineItems: extractedData.lineItems,
      documentNumber: extractedData.documentNumber,
      documentDate: extractedData.documentDate,
      totals: {
        subtotal: extractedData.subtotal,
        taxAmount: extractedData.taxAmount,
        totalAmount: extractedData.totalAmount
      }
    });
    handleClose();
  };

  const newItemsCount = extractedData?.lineItems.filter(i => i.isNewItem).length || 0;
  const matchedItemsCount = extractedData?.lineItems.filter(i => !i.isNewItem).length || 0;

  return (
    <>
      <Dialog open={open && !showVendorPopup} onOpenChange={(isOpen) => !isOpen && handleClose()}>
        <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Scan {documentType === 'invoice' ? 'Invoice' : 'Purchase Order'}
            </DialogTitle>
          </DialogHeader>

          {step === 'upload' && (
            <div className="space-y-6 py-4">
              <div
                className="border-2 border-dashed rounded-lg p-12 text-center hover:border-primary/50 transition-colors cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
              >
                {file ? (
                  <div className="space-y-4">
                    {filePreview ? (
                      <img 
                        src={filePreview} 
                        alt="Preview" 
                        className="max-h-48 mx-auto rounded-lg shadow-md"
                      />
                    ) : (
                      <FileText className="h-16 w-16 mx-auto text-muted-foreground" />
                    )}
                    <p className="font-medium">{file.name}</p>
                    <p className="text-sm text-muted-foreground">
                      Click to change file
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-center gap-4 mb-4">
                      <Upload className="h-12 w-12 text-muted-foreground" />
                      <Camera className="h-12 w-12 text-muted-foreground" />
                    </div>
                    <p className="text-lg font-medium mb-2">
                      Upload PDF or Photo
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Drag & drop or click to browse
                    </p>
                  </>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
                />
              </div>

              {file && (
                <div className="flex justify-center">
                  <Button onClick={handleScanDocument} size="lg">
                    <FileText className="h-4 w-4 mr-2" />
                    Scan Document
                  </Button>
                </div>
              )}
            </div>
          )}

          {step === 'processing' && (
            <div className="py-16 text-center">
              <Loader2 className="h-16 w-16 animate-spin mx-auto text-primary mb-6" />
              <p className="text-xl font-medium mb-2">Analyzing Document...</p>
              <p className="text-muted-foreground">
                Extracting vendor details and line items
              </p>
            </div>
          )}

          {step === 'review' && extractedData && (
            <ScrollArea className="flex-1 min-h-0">
              <div className="space-y-6 pr-4">
                {/* Document Info */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Document Number</Label>
                    <Input
                      value={extractedData.documentNumber}
                      onChange={(e) => setExtractedData({ 
                        ...extractedData, 
                        documentNumber: e.target.value 
                      })}
                    />
                  </div>
                  <div>
                    <Label>Document Date</Label>
                    <Input
                      type="date"
                      value={extractedData.documentDate}
                      onChange={(e) => setExtractedData({ 
                        ...extractedData, 
                        documentDate: e.target.value 
                      })}
                    />
                  </div>
                </div>

                {/* Vendor Card */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4" />
                        Vendor
                      </div>
                      {selectedVendorId ? (
                        <Badge variant="default" className="bg-scoring-excellent">
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          Matched
                        </Badge>
                      ) : (
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => setShowVendorPopup(true)}
                        >
                          Select Vendor
                        </Button>
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="font-medium">{extractedData.vendor.name}</p>
                    {extractedData.vendor.gstNumber && (
                      <p className="text-sm text-muted-foreground">
                        GST: {extractedData.vendor.gstNumber}
                      </p>
                    )}
                    {extractedData.vendor.address && (
                      <p className="text-sm text-muted-foreground">
                        {extractedData.vendor.address}
                      </p>
                    )}
                  </CardContent>
                </Card>

                {/* Line Items */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Package className="h-4 w-4" />
                        Line Items
                      </div>
                      <div className="flex gap-2">
                        <Badge variant="default">{matchedItemsCount} matched</Badge>
                        {newItemsCount > 0 && (
                          <Badge variant="secondary">{newItemsCount} new</Badge>
                        )}
                      </div>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Item</TableHead>
                          <TableHead className="w-24">Qty</TableHead>
                          <TableHead className="w-28">Unit Price</TableHead>
                          <TableHead className="w-24">Tax %</TableHead>
                          <TableHead className="w-28 text-right">Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {extractedData.lineItems.map((item, idx) => (
                          <TableRow key={idx}>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Input
                                  value={item.itemName}
                                  onChange={(e) => updateLineItem(idx, 'itemName', e.target.value)}
                                  className="h-8"
                                />
                                {item.isNewItem ? (
                                  <Badge variant="outline" className="shrink-0">New</Badge>
                                ) : (
                                  <Badge variant="default" className="shrink-0 bg-scoring-excellent">
                                    {item.matchScore}%
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                value={item.quantity}
                                onChange={(e) => updateLineItem(idx, 'quantity', Number(e.target.value))}
                                className="h-8"
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                value={item.unitPrice}
                                onChange={(e) => updateLineItem(idx, 'unitPrice', Number(e.target.value))}
                                className="h-8"
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                value={item.taxPercent}
                                onChange={(e) => updateLineItem(idx, 'taxPercent', Number(e.target.value))}
                                className="h-8"
                              />
                            </TableCell>
                            <TableCell className="text-right font-medium">
                              ₹{item.total.toFixed(2)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>

                {/* Totals */}
                <div className="flex justify-end">
                  <div className="w-64 space-y-2">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Subtotal</span>
                      <span>₹{extractedData.subtotal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Tax</span>
                      <span>₹{extractedData.taxAmount.toFixed(2)}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between font-medium text-lg">
                      <span>Total</span>
                      <span>₹{extractedData.totalAmount.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                {/* Options */}
                {newItemsCount > 0 && (
                  <div className="flex items-center space-x-2 p-4 bg-muted rounded-lg">
                    <Checkbox
                      id="create-items"
                      checked={createNewItems}
                      onCheckedChange={(checked) => setCreateNewItems(checked as boolean)}
                    />
                    <Label htmlFor="create-items" className="cursor-pointer">
                      Create {newItemsCount} new inventory item(s)
                    </Label>
                  </div>
                )}
              </div>
            </ScrollArea>
          )}

          <DialogFooter>
            {step === 'upload' && (
              <Button variant="outline" onClick={handleClose}>Cancel</Button>
            )}
            {step === 'review' && (
              <>
                <Button variant="outline" onClick={handleClose}>Cancel</Button>
                <Button onClick={handleConfirm} disabled={!selectedVendorId}>
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                  Create {documentType === 'invoice' ? 'GRN' : 'Purchase Order'}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {extractedData && (
        <VendorMatchPopup
          open={showVendorPopup}
          onClose={() => setShowVendorPopup(false)}
          extractedVendor={extractedData.vendor}
          matches={vendorMatches}
          onSelectExisting={handleVendorSelect}
          onCreateNew={handleCreateNewVendor}
        />
      )}
    </>
  );
}
