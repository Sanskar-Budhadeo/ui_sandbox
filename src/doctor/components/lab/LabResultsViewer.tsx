import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  FlaskConical, Clock, CheckCircle, AlertTriangle,
  ChevronDown, FileText, Loader2, ExternalLink, ArrowUpRight,
} from 'lucide-react';
import { format } from 'date-fns';

interface LabOrder {
  id: string;
  order_number: string;
  test_name: string;
  test_category: string | null;
  priority: string;
  status: string;
  ordered_at: string;
  completed_at: string | null;
  clinical_notes: string | null;
  result?: LabResult;
}

interface LabResult {
  id: string;
  result_value: string | null;
  result_numeric: number | null;
  unit: string | null;
  normal_range: string | null;
  is_abnormal: boolean;
  abnormality_type: string | null;
  interpretation: string | null;
  technician_notes: string | null;
  attachment_urls: string[];
  status: string;
}

interface LabResultsViewerProps {
  patientId: string;
  caseSheetId?: string;
  sessionId?: string;
  compact?: boolean;
}

// Export helper to get lab summary counts
export const useLabOrderCounts = (patientId: string, caseSheetId?: string) => {
  const [counts, setCounts] = useState({ pending: 0, completed: 0, total: 0 });

  useEffect(() => {
    const fetchCounts = async () => {
      let query = supabase
        .from('lab_test_orders')
        .select('id, status')
        .eq('patient_id', patientId);
      if (caseSheetId) query = query.eq('case_sheet_id', caseSheetId);
      const { data } = await query;
      if (data) {
        const pending = data.filter(o => ['pending', 'collected', 'in_progress'].includes(o.status)).length;
        const completed = data.filter(o => o.status === 'completed').length;
        setCounts({ pending, completed, total: data.length });
      }
    };
    fetchCounts();
  }, [patientId, caseSheetId]);

  return counts;
};

export const LabResultsViewer: React.FC<LabResultsViewerProps> = ({
  patientId,
  caseSheetId,
  sessionId,
  compact = false,
}) => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<LabOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedOrders, setExpandedOrders] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadOrders();
  }, [patientId, caseSheetId, sessionId]);

  const loadOrders = async () => {
    try {
      setLoading(true);
      let query = supabase
        .from('lab_test_orders')
        .select(`id, order_number, test_name, test_category, priority, status, ordered_at, completed_at, clinical_notes`)
        .eq('patient_id', patientId)
        .order('ordered_at', { ascending: false });

      if (caseSheetId) query = query.eq('case_sheet_id', caseSheetId);

      const { data: ordersData, error: ordersError } = await query;
      if (ordersError) throw ordersError;

      const orderIds = (ordersData || []).filter(o => o.status === 'completed').map(o => o.id);
      let resultsMap: Record<string, LabResult> = {};
      
      if (orderIds.length > 0) {
        const { data: resultsData } = await supabase
          .from('lab_test_results')
          .select('*')
          .in('order_id', orderIds);

        if (resultsData) {
          resultsData.forEach(r => {
            resultsMap[r.order_id] = {
              id: r.id,
              result_value: r.result_value,
              result_numeric: r.result_numeric,
              unit: r.unit,
              normal_range: r.normal_range,
              is_abnormal: r.is_abnormal,
              abnormality_type: r.abnormality_type,
              interpretation: r.interpretation,
              technician_notes: r.technician_notes,
              attachment_urls: (r.attachment_urls as string[]) || [],
              status: r.status,
            };
          });
        }
      }

      setOrders((ordersData || []).map(o => ({ ...o, result: resultsMap[o.id] })));
    } catch (error) {
      console.error('Error loading lab orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleExpand = (orderId: string) => {
    const newExpanded = new Set(expandedOrders);
    newExpanded.has(orderId) ? newExpanded.delete(orderId) : newExpanded.add(orderId);
    setExpandedOrders(newExpanded);
  };

  const getStatusTag = (status: string) => {
    if (status === 'completed') {
      return <Badge className="bg-scoring-excellent/10 text-scoring-excellent border border-scoring-excellent/20">Report Ready</Badge>;
    }
    return <Badge className="bg-amber-100 text-amber-700 border border-amber-200">Pending Lab Report</Badge>;
  };

  const getPriorityBadge = (priority: string) => {
    const styles: Record<string, string> = {
      routine: 'bg-muted text-muted-foreground',
      urgent: 'bg-amber-100 text-amber-700',
      stat: 'bg-red-100 text-red-700',
    };
    return styles[priority] || 'bg-muted text-muted-foreground';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <FlaskConical className="h-8 w-8 mx-auto mb-2 opacity-40" />
        <p className="text-sm">No lab orders yet</p>
      </div>
    );
  }

  if (compact) {
    return (
      <div className="space-y-2">
        {orders.slice(0, 5).map(order => (
          <div key={order.id} className="flex items-center justify-between p-2 rounded-lg border bg-card">
            <div className="flex items-center gap-2">
              {order.status === 'completed' ? (
                <CheckCircle className="h-4 w-4 text-scoring-excellent" />
              ) : (
                <Clock className="h-4 w-4 text-amber-500" />
              )}
              <span className="text-sm font-medium">{order.test_name}</span>
            </div>
            <div className="flex items-center gap-2">
              {order.result?.is_abnormal && <AlertTriangle className="h-4 w-4 text-red-500" />}
              {getStatusTag(order.status)}
            </div>
          </div>
        ))}
        {orders.length > 5 && (
          <p className="text-xs text-center text-muted-foreground">+{orders.length - 5} more orders</p>
        )}
      </div>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <FlaskConical className="h-4 w-4" />
          Lab Orders & Results
          {orders.length > 0 && (
            <div className="flex items-center gap-1.5 ml-auto">
              {orders.filter(o => ['pending', 'collected', 'in_progress'].includes(o.status)).length > 0 && (
                <Badge className="bg-amber-100 text-amber-700 text-[10px]">
                  {orders.filter(o => ['pending', 'collected', 'in_progress'].includes(o.status)).length} Pending
                </Badge>
              )}
              {orders.filter(o => o.status === 'completed').length > 0 && (
                <Badge className="bg-scoring-excellent/10 text-scoring-excellent text-[10px]">
                  {orders.filter(o => o.status === 'completed').length} Ready
                </Badge>
              )}
            </div>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="max-h-[400px]">
          <div className="space-y-3">
            {orders.map(order => (
              <Collapsible
                key={order.id}
                open={expandedOrders.has(order.id)}
                onOpenChange={() => toggleExpand(order.id)}
              >
                <div className="border rounded-lg">
                  <CollapsibleTrigger asChild>
                    <button className="w-full p-3 flex items-center justify-between hover:bg-accent/50 transition-colors rounded-lg">
                      <div className="flex items-center gap-3">
                        {order.status === 'completed' ? (
                          <CheckCircle className="h-4 w-4 text-scoring-excellent" />
                        ) : (
                          <Clock className="h-4 w-4 text-amber-500" />
                        )}
                        <div className="text-left">
                          <p className="font-medium text-sm">{order.test_name}</p>
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(order.ordered_at), 'MMM d, yyyy h:mm a')}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {order.result?.is_abnormal && (
                          <Badge className="bg-red-100 text-red-700">Abnormal</Badge>
                        )}
                        <Badge className={getPriorityBadge(order.priority)}>{order.priority}</Badge>
                        {getStatusTag(order.status)}
                        <ChevronDown className={`h-4 w-4 transition-transform ${expandedOrders.has(order.id) ? 'rotate-180' : ''}`} />
                      </div>
                    </button>
                  </CollapsibleTrigger>
                  
                  <CollapsibleContent>
                    <div className="px-3 pb-3 pt-1 border-t">
                      {order.clinical_notes && (
                        <div className="mb-3">
                          <p className="text-xs font-medium text-muted-foreground mb-1">Clinical Notes</p>
                          <p className="text-sm">{order.clinical_notes}</p>
                        </div>
                      )}

                      {order.result ? (
                        <div className="space-y-3">
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <p className="text-xs font-medium text-muted-foreground mb-1">Result</p>
                              <p className={`text-sm font-medium ${order.result.is_abnormal ? 'text-red-600' : ''}`}>
                                {order.result.result_value || order.result.result_numeric}
                                {order.result.unit && ` ${order.result.unit}`}
                              </p>
                            </div>
                            {order.result.normal_range && (
                              <div>
                                <p className="text-xs font-medium text-muted-foreground mb-1">Normal Range</p>
                                <p className="text-sm">{order.result.normal_range}</p>
                              </div>
                            )}
                          </div>

                          {order.result.interpretation && (
                            <div>
                              <p className="text-xs font-medium text-muted-foreground mb-1">Interpretation</p>
                              <p className="text-sm">{order.result.interpretation}</p>
                            </div>
                          )}

                          {order.result.attachment_urls?.length > 0 && (
                            <div>
                              <p className="text-xs font-medium text-muted-foreground mb-1">Attachments</p>
                              <div className="flex flex-wrap gap-2">
                                {order.result.attachment_urls.map((url, i) => (
                                  <Button key={i} variant="outline" size="sm" asChild>
                                    <a href={url} target="_blank" rel="noopener noreferrer">
                                      <FileText className="h-3 w-3 mr-1" />
                                      Report {i + 1}
                                      <ExternalLink className="h-3 w-3 ml-1" />
                                    </a>
                                  </Button>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="pt-2 flex justify-end">
                            <Button variant="ghost" size="sm" onClick={() => navigate(`/doctor/lab-orders/${order.id}`)}>
                              Open full detail <ArrowUpRight className="h-3 w-3 ml-1" />
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="p-3 bg-amber-50 rounded-lg border border-amber-200">
                          <p className="text-sm text-amber-700 flex items-center gap-2">
                            <Clock className="h-4 w-4" />
                            Lab report is pending. Results will appear here once completed.
                          </p>
                        </div>
                      )}
                    </div>
                  </CollapsibleContent>
                </div>
              </Collapsible>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
};
