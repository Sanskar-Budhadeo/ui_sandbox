import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import {
  Search,
  FlaskConical,
  Clock,
  AlertCircle,
  Loader2,
  Check,
} from 'lucide-react';
import { useLabCategories } from '@/hooks/useLabCategories';

interface LabTest {
  id: string;
  test_name: string;
  test_code: string | null;
  category: string;
  sample_type: string | null;
  description: string | null;
  turnaround_hours: number | null;
}

interface LabOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  doctorId: string;
  caseSheetId?: string;
  sessionId?: string;
  clinicId?: string;
  branchId?: string;
  onOrderCreated?: (orders: any[]) => void;
}

export const LabOrderDialog: React.FC<LabOrderDialogProps> = ({
  open,
  onOpenChange,
  patientId,
  doctorId,
  caseSheetId,
  sessionId,
  clinicId,
  branchId,
  onOrderCreated,
}) => {
  const { categoryOptions, getCategoryColor, isLoading: categoriesLoading } = useLabCategories();
  const [tests, setTests] = useState<LabTest[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedTests, setSelectedTests] = useState<Set<string>>(new Set());
  const [priority, setPriority] = useState<'routine' | 'urgent' | 'stat'>('routine');
  const [clinicalNotes, setClinicalNotes] = useState('');

  // Build categories list with "All Tests" option
  const CATEGORIES = [
    { value: 'all', label: 'All Tests' },
    ...categoryOptions,
  ];

  useEffect(() => {
    if (open) {
      loadTests();
    }
  }, [open, clinicId]);

  const loadTests = async () => {
    try {
      // Lab catalog is clinic-owned — without a clinic show nothing rather than every clinic's tests.
      if (!clinicId) { setTests([]); return; }
      setLoading(true);
      const { data, error } = await supabase
        .from('lab_test_catalog')
        .select('id, test_name, test_code, category, sample_type, description, turnaround_hours')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('category')
        .order('test_name');

      if (error) throw error;
      setTests(data || []);
    } catch (error) {
      console.error('Error loading tests:', error);
      toast.error('Failed to load test catalog');
    } finally {
      setLoading(false);
    }
  };

  const filteredTests = tests.filter(test => {
    const matchesSearch = test.test_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (test.test_code?.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCategory = selectedCategory === 'all' || test.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const toggleTest = (testId: string) => {
    const newSelected = new Set(selectedTests);
    if (newSelected.has(testId)) {
      newSelected.delete(testId);
    } else {
      newSelected.add(testId);
    }
    setSelectedTests(newSelected);
  };

  const generateOrderNumber = () => {
    const date = new Date();
    const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `LAB-${dateStr}-${random}`;
  };

  const handleSubmit = async () => {
    if (selectedTests.size === 0) {
      toast.error('Please select at least one test');
      return;
    }

    setSubmitting(true);
    try {
      const orders = Array.from(selectedTests).map(testId => {
        const test = tests.find(t => t.id === testId);
        return {
          order_number: generateOrderNumber(),
          clinic_id: clinicId || null,
          branch_id: branchId || null,
          patient_id: patientId,
          doctor_id: doctorId,
          case_sheet_id: caseSheetId || null,
          session_id: sessionId || null,
          test_id: testId,
          test_name: test?.test_name || 'Unknown',
          test_category: test?.category || null,
          priority,
          clinical_notes: clinicalNotes || null,
          status: 'pending',
        };
      });

      const { data, error } = await supabase
        .from('lab_test_orders')
        .insert(orders)
        .select();

      if (error) throw error;

      toast.success(`${orders.length} lab test(s) ordered successfully`);
      onOrderCreated?.(data || []);
      
      // Reset form
      setSelectedTests(new Set());
      setClinicalNotes('');
      setPriority('routine');
      onOpenChange(false);
    } catch (error: any) {
      console.error('Error creating orders:', error);
      toast.error(error.message || 'Failed to create lab orders');
    } finally {
      setSubmitting(false);
    }
  };

  // getCategoryColor is now provided by useLabCategories hook

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-primary" />
            Order Lab Tests
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 min-h-0 flex flex-col gap-4 overflow-hidden">
          {/* Search and Filters */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search tests..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-2 border rounded-md text-sm bg-background"
            >
              {CATEGORIES.map(cat => (
                <option key={cat.value} value={cat.value}>{cat.label}</option>
              ))}
            </select>
          </div>

          {/* Test List */}
          <ScrollArea className="flex-1 min-h-[180px] h-full border rounded-lg overscroll-contain">
            {loading ? (
              <div className="flex items-center justify-center h-40">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : filteredTests.length === 0 ? (
              <div className="flex items-center justify-center h-40 text-muted-foreground">
                No tests found
              </div>
            ) : (
              <div className="p-2 space-y-1">
                {filteredTests.map(test => (
                  <button
                    key={test.id}
                    onClick={() => toggleTest(test.id)}
                    className={`w-full p-3 rounded-lg border text-left transition-colors ${
                      selectedTests.has(test.id)
                        ? 'border-primary bg-primary/5'
                        : 'border-border hover:bg-accent/50'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`mt-0.5 h-5 w-5 rounded border flex items-center justify-center ${
                        selectedTests.has(test.id) ? 'bg-primary border-primary' : 'border-muted-foreground'
                      }`}>
                        {selectedTests.has(test.id) && (
                          <Check className="h-3 w-3 text-primary-foreground" />
                        )}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">{test.test_name}</span>
                          {test.test_code && (
                            <span className="text-xs text-muted-foreground">({test.test_code})</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge className={getCategoryColor(test.category)}>
                            {test.category}
                          </Badge>
                          {test.sample_type && (
                            <span className="text-xs text-muted-foreground">
                              Sample: {test.sample_type.replace('_', ' ')}
                            </span>
                          )}
                          {test.turnaround_hours && (
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {test.turnaround_hours < 24 
                                ? `${test.turnaround_hours}h` 
                                : `${Math.round(test.turnaround_hours / 24)}d`}
                            </span>
                          )}
                        </div>
                        {test.description && (
                          <p className="text-xs text-muted-foreground mt-1">{test.description}</p>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </ScrollArea>

          {/* Priority and Notes */}
          <div className="shrink-0 space-y-4 border-t pt-4">
            <div>
              <Label className="text-sm font-medium mb-2 block">Priority</Label>
              <RadioGroup
                value={priority}
                onValueChange={(v) => setPriority(v as any)}
                className="flex gap-4"
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="routine" id="routine" />
                  <Label htmlFor="routine" className="text-sm font-normal">Routine</Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="urgent" id="urgent" />
                  <Label htmlFor="urgent" className="text-sm font-normal text-amber-600">Urgent</Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="stat" id="stat" />
                  <Label htmlFor="stat" className="text-sm font-normal text-red-600">STAT</Label>
                </div>
              </RadioGroup>
            </div>

            <div>
              <Label htmlFor="notes" className="text-sm font-medium mb-2 block">Clinical Notes</Label>
              <Textarea
                id="notes"
                placeholder="Add clinical context or special instructions..."
                value={clinicalNotes}
                onChange={(e) => setClinicalNotes(e.target.value)}
                rows={2}
              />
            </div>
          </div>
        </div>

        <DialogFooter className="flex items-center justify-between border-t pt-4">
          <div className="text-sm text-muted-foreground">
            {selectedTests.size} test(s) selected
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={submitting || selectedTests.size === 0}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Ordering...
                </>
              ) : (
                <>
                  <FlaskConical className="h-4 w-4 mr-2" />
                  Order Tests
                </>
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
