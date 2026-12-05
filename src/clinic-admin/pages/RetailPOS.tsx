import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { BranchSelect } from '../components/BranchSelect';
import { ShoppingCart, Search, Plus, Minus, Trash2, CreditCard, IndianRupee } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';

interface CartItem {
  inventory_item_id: string;
  item_name: string;
  quantity: number;
  unit_price: number;
  discount: number;
  total: number;
  max_stock: number;
  barcode?: string;
}

export default function RetailPOS() {
  const { clinicId, user } = useClinicAdminAuth();
  const { selectedBranchId, setSelectedBranchId } = useBranchFilter();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [processing, setProcessing] = useState(false);
  const [recentSales, setRecentSales] = useState<any[]>([]);
  const barcodeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (clinicId) {
      fetchRecentSales();
      const interval = setInterval(fetchRecentSales, 30_000);
      return () => clearInterval(interval);
    }
  }, [clinicId, selectedBranchId]);

  useEffect(() => {
    if (searchTerm.length < 2) { setSearchResults([]); return; }
    const timeout = setTimeout(() => searchProducts(searchTerm), 300);
    return () => clearTimeout(timeout);
  }, [searchTerm]);

  const searchProducts = async (term: string) => {
    if (!clinicId) return;
    let query = supabase
      .from('inventory_items')
      .select('id, item_name, mrp, selling_price, current_stock, barcode')
      .eq('clinic_id', clinicId)
      .eq('is_active', true)
      .gt('current_stock', 0)
      .or(`item_name.ilike.%${term}%,barcode.ilike.%${term}%`)
      .limit(10);
    if (selectedBranchId) {
      query = query.or(`branch_id.eq.${selectedBranchId},branch_id.is.null`);
    }
    const { data } = await query;
    setSearchResults(data || []);
  };

  const handleBarcodeScan = async () => {
    if (!barcodeInput || !clinicId) return;
    let query = supabase
      .from('inventory_items')
      .select('id, item_name, mrp, selling_price, current_stock, barcode')
      .eq('clinic_id', clinicId)
      .eq('barcode', barcodeInput)
      .eq('is_active', true)
      .single();
    const { data, error } = await query;
    if (error || !data) {
      toast.error('Product not found for barcode: ' + barcodeInput);
    } else {
      addToCart(data);
    }
    setBarcodeInput('');
    barcodeRef.current?.focus();
  };

  const addToCart = (product: any) => {
    const existing = cart.find(c => c.inventory_item_id === product.id);
    const price = Number(product.selling_price || product.mrp) || 0;
    if (existing) {
      if (existing.quantity >= product.current_stock) {
        toast.error('Not enough stock');
        return;
      }
      setCart(cart.map(c => c.inventory_item_id === product.id
        ? { ...c, quantity: c.quantity + 1, total: (c.quantity + 1) * c.unit_price - c.discount }
        : c
      ));
    } else {
      setCart([...cart, {
        inventory_item_id: product.id,
        item_name: product.item_name,
        quantity: 1,
        unit_price: price,
        discount: 0,
        total: price,
        max_stock: product.current_stock,
        barcode: product.barcode,
      }]);
    }
    setSearchTerm('');
    setSearchResults([]);
  };

  const updateQty = (id: string, delta: number) => {
    setCart(cart.map(c => {
      if (c.inventory_item_id !== id) return c;
      const newQty = Math.max(1, Math.min(c.max_stock, c.quantity + delta));
      return { ...c, quantity: newQty, total: newQty * c.unit_price - c.discount };
    }));
  };

  const updateDiscount = (id: string, discount: number) => {
    setCart(cart.map(c => {
      if (c.inventory_item_id !== id) return c;
      return { ...c, discount, total: c.quantity * c.unit_price - discount };
    }));
  };

  const removeFromCart = (id: string) => {
    setCart(cart.filter(c => c.inventory_item_id !== id));
  };

  const cartTotal = cart.reduce((s, c) => s + c.total, 0);
  const cartDiscount = cart.reduce((s, c) => s + c.discount, 0);

  const completeSale = async () => {
    if (!clinicId || cart.length === 0) return;
    setProcessing(true);
    try {
      // Generate a sale_number to group all cart items into one receipt
      const saleNumber = `SAL-${format(new Date(), 'yyMMdd')}-${Date.now().toString(36).toUpperCase()}`;

      const inserts = cart.map(c => ({
        clinic_id: clinicId,
        branch_id: selectedBranchId || null,
        inventory_item_id: c.inventory_item_id,
        quantity_sold: c.quantity,
        unit_price: c.unit_price,
        discount_amount: c.discount,
        total_amount: c.total,
        payment_method: paymentMethod,
        customer_name: customerName || null,
        customer_phone: customerPhone || null,
        sold_by: user?.id || null,
        barcode_scanned: c.barcode || null,
        sale_number: saleNumber,
      }));

      const { error } = await supabase.from('retail_sales').insert(inserts);
      if (error) throw error;

      toast.success(`Sale completed — ₹${cartTotal.toLocaleString()}`);
      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      fetchRecentSales();
    } catch (err: any) {
      toast.error(err.message || 'Sale failed');
    } finally {
      setProcessing(false);
    }
  };

  const fetchRecentSales = async () => {
    if (!clinicId) return;
    let query = supabase
      .from('retail_sales')
      .select('*, inventory_items(item_name)')
      .eq('clinic_id', clinicId)
      .order('sale_date', { ascending: false })
      .limit(20);
    if (selectedBranchId) {
      query = query.eq('branch_id', selectedBranchId);
    }
    const { data } = await query;
    setRecentSales(data || []);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="sr-only">Retail POS</h1>
          <p className="text-muted-foreground">Point-of-sale for over-the-counter product sales</p>
        </div>
        <BranchSelect value={selectedBranchId} onChange={setSelectedBranchId} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Product search & cart */}
        <div className="lg:col-span-2 space-y-4">
          {/* Barcode scan */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex gap-2">
                <div className="flex-1 relative">
                  <Input
                    ref={barcodeRef}
                    placeholder="Scan barcode…"
                    value={barcodeInput}
                    onChange={e => setBarcodeInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleBarcodeScan()}
                  />
                </div>
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search products…"
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="pl-9"
                  />
                  {searchResults.length > 0 && (
                    <div className="absolute top-full left-0 right-0 bg-card border rounded-md shadow-lg z-10 max-h-48 overflow-y-auto mt-1">
                      {searchResults.map(p => (
                        <button key={p.id} className="w-full px-3 py-2 text-left hover:bg-muted/50 text-sm flex justify-between" onClick={() => addToCart(p)}>
                          <span>{p.item_name}</span>
                          <span className="text-muted-foreground">₹{Number(p.selling_price || p.mrp).toLocaleString()} (Stock: {p.current_stock})</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Cart */}
          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2"><ShoppingCart className="h-5 w-5" />Cart ({cart.length} items)</CardTitle></CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead className="text-center w-32">Qty</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-right w-24">Disc</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cart.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Cart is empty — scan or search to add products</TableCell></TableRow>
                  ) : cart.map(c => (
                    <TableRow key={c.inventory_item_id}>
                      <TableCell className="font-medium">{c.item_name}</TableCell>
                      <TableCell>
                        <div className="flex items-center justify-center gap-1">
                          <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => updateQty(c.inventory_item_id, -1)}><Minus className="h-3 w-3" /></Button>
                          <span className="w-8 text-center">{c.quantity}</span>
                          <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => updateQty(c.inventory_item_id, 1)}><Plus className="h-3 w-3" /></Button>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">₹{c.unit_price.toLocaleString()}</TableCell>
                      <TableCell className="text-right">
                        <Input type="number" className="w-20 h-7 text-right" value={c.discount || ''} onChange={e => updateDiscount(c.inventory_item_id, Number(e.target.value) || 0)} />
                      </TableCell>
                      <TableCell className="text-right font-medium">₹{c.total.toLocaleString()}</TableCell>
                      <TableCell><Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeFromCart(c.inventory_item_id)}><Trash2 className="h-4 w-4 text-destructive" /></Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>

        {/* Right: Payment panel */}
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Customer Info</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div><Label>Name</Label><Input value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="Optional" /></div>
              <div><Label>Phone</Label><Input value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} placeholder="Optional" /></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Payment</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="upi">UPI</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>₹{(cartTotal + cartDiscount).toLocaleString()}</span></div>
                {cartDiscount > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Discount</span><span className="text-destructive">-₹{cartDiscount.toLocaleString()}</span></div>}
                <div className="flex justify-between text-lg font-bold border-t pt-2"><span>Total</span><span>₹{cartTotal.toLocaleString()}</span></div>
              </div>

              <Button className="w-full" size="lg" disabled={cart.length === 0 || processing} onClick={completeSale}>
                <CreditCard className="h-4 w-4 mr-2" />
                {processing ? 'Processing…' : `Complete Sale — ₹${cartTotal.toLocaleString()}`}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Recent Sales */}
      <Card>
        <CardHeader><CardTitle>Recent Sales</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentSales.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-6 text-muted-foreground">No sales yet</TableCell></TableRow>
              ) : recentSales.map(s => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.inventory_items?.item_name || '—'}</TableCell>
                  <TableCell className="text-right">{s.quantity_sold}</TableCell>
                  <TableCell className="text-right">₹{Number(s.total_amount).toLocaleString()}</TableCell>
                  <TableCell><Badge variant="outline">{s.payment_method}</Badge></TableCell>
                  <TableCell>{s.customer_name || '—'}</TableCell>
                  <TableCell>{format(new Date(s.sale_date), 'dd MMM HH:mm')}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
