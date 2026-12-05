import React, { useEffect, useMemo, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Printer } from 'lucide-react';

interface Procedure {
  id: string;
  procedure_name: string;
  base_price?: number | null;
  duration_minutes?: number | null;
  treatment_category_id?: string | null;
  procedure_category?: string | null;
  is_active?: boolean;
}

interface Category {
  id: string;
  category_name: string;
  parent_id: string | null;
  level: number;
}

type Theme = 'classic' | 'compact' | 'cards';

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  procedures: Procedure[];
  categories: Category[];
  clinicName?: string;
}

const Barcode: React.FC<{ value: string; height?: number; width?: number }> = ({ value, height = 40, width = 1.4 }) => {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (ref.current) {
      try {
        JsBarcode(ref.current, value, { format: 'CODE128', height, width, displayValue: false, margin: 0 });
      } catch { /* noop */ }
    }
  }, [value, height, width]);
  return <svg ref={ref} />;
};

export const PrintServiceMenuDialog: React.FC<Props> = ({ open, onOpenChange, procedures, categories, clinicName }) => {
  const [theme, setTheme] = useState<Theme>('classic');

  const grouped = useMemo(() => {
    const catName = new Map(categories.map(c => [c.id, c]));
    const parentNameFor = (id?: string | null) => {
      if (!id) return 'Uncategorised';
      const c = catName.get(id);
      if (!c) return 'Uncategorised';
      if (c.level === 0) return c.category_name;
      return c.parent_id ? catName.get(c.parent_id)?.category_name ?? c.category_name : c.category_name;
    };
    const map = new Map<string, Procedure[]>();
    procedures.filter(p => p.is_active !== false).forEach(p => {
      const key = parentNameFor(p.treatment_category_id) || p.procedure_category || 'Uncategorised';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(p);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [procedures, categories]);

  const handlePrint = () => {
    const el = document.getElementById('service-menu-print-area');
    if (!el) return;
    const win = window.open('', '_blank', 'width=900,height=1000');
    if (!win) return;
    win.document.write(`<html><head><title>Service Menu</title>
      <style>
        body { font-family: Inter, Arial, sans-serif; color: #171717; padding: 24px; }
        h1 { font-size: 22px; margin: 0 0 4px; }
        h2 { font-size: 16px; margin: 24px 0 8px; border-bottom: 1px solid #e5e5e5; padding-bottom: 4px; }
        .row { display:flex; justify-content:space-between; align-items:center; padding:8px 0; border-bottom:1px dashed #eee; gap:12px; }
        .name { font-weight:500; }
        .meta { color:#6b7280; font-size:12px; }
        .price { font-weight:600; }
        .cards { display:grid; grid-template-columns:repeat(2,1fr); gap:12px; }
        .card { border:1px solid #e5e5e5; border-radius:8px; padding:12px; }
        .compact .row { padding:4px 0; font-size:12px; }
        svg { display:block; }
      </style>
    </head><body>${el.innerHTML}</body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); win.close(); }, 300);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Print Service Menu</DialogTitle>
        </DialogHeader>

        <div className="flex items-center gap-2 mb-3">
          <span className="text-sm text-muted-foreground">Theme:</span>
          <Select value={theme} onValueChange={v => setTheme(v as Theme)}>
            <SelectTrigger className="w-[220px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="classic">Classic</SelectItem>
              <SelectItem value="compact">Compact</SelectItem>
              <SelectItem value="cards">Cards with Barcode</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex-1 overflow-auto bg-muted/30 p-4 rounded">
          <div id="service-menu-print-area" className={`bg-white p-6 mx-auto ${theme === 'compact' ? 'compact' : ''}`} style={{ maxWidth: 760 }}>
            <h1>{clinicName || 'Service Menu'}</h1>
            <p className="meta" style={{ color: '#6b7280', fontSize: 12 }}>Generated {new Date().toLocaleDateString()}</p>

            {grouped.map(([cat, list]) => (
              <div key={cat}>
                <h2>{cat}</h2>
                {theme === 'cards' ? (
                  <div className="cards">
                    {list.map(p => (
                      <div className="card" key={p.id}>
                        <div className="name">{p.procedure_name}</div>
                        <div className="meta">{p.duration_minutes ?? '-'} min</div>
                        <div className="price">{p.base_price ? `₹${p.base_price}` : '-'}</div>
                        <div style={{ marginTop: 6 }}><Barcode value={p.id} /></div>
                      </div>
                    ))}
                  </div>
                ) : (
                  list.map(p => (
                    <div className="row" key={p.id}>
                      <div style={{ flex: 1 }}>
                        <div className="name">{p.procedure_name}</div>
                        <div className="meta">{p.duration_minutes ?? '-'} min</div>
                      </div>
                      {theme === 'classic' && <Barcode value={p.id} height={28} width={1} />}
                      <div className="price">{p.base_price ? `₹${p.base_price}` : '-'}</div>
                    </div>
                  ))
                )}
              </div>
            ))}

            {grouped.length === 0 && <p className="meta">No active services to print.</p>}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          <Button onClick={handlePrint}><Printer className="h-4 w-4 mr-2" />Print</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
