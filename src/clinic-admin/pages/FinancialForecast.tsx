import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { TrendingUp, DollarSign, Calendar, BarChart3, Loader2, RefreshCcw, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

const FinancialForecast = () => {
  const { clinicId } = useClinicAdminAuth();
  const queryClient = useQueryClient();
  const [period, setPeriod] = useState('30d');

  const { data: forecasts = [], isLoading } = useQuery({
    queryKey: ['revenue-forecasts', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('revenue_forecasts')
        .select('*')
        .eq('clinic_id', clinicId!)
        .order('created_at', { ascending: false })
        .limit(10);
      if (error) throw error;
      return data;
    },
    enabled: !!clinicId,
  });

  const generateForecast = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('ai-financial-forecast', {
        body: { clinic_id: clinicId, forecast_period: period },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['revenue-forecasts'] });
      toast.success('Forecast generated successfully');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const latestForecast = forecasts[0];
  const forecastData = latestForecast?.forecast_data as any;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">AI Financial Forecast</h1>
          <p className="text-muted-foreground">Revenue predictions and business intelligence</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="30d">30 Days</SelectItem>
              <SelectItem value="60d">60 Days</SelectItem>
              <SelectItem value="90d">90 Days</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={() => generateForecast.mutate()} disabled={generateForecast.isPending} className="gap-2">
            {generateForecast.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCcw className="h-4 w-4" />}
            Generate Forecast
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Predicted Revenue', value: latestForecast ? `₹${Number(latestForecast.predicted_revenue).toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : '--', sub: 'AI forecast', icon: DollarSign, gradient: 'from-primary/15 to-primary/5', border: 'border-t-primary', iconBg: 'bg-primary/15', iconColor: 'text-primary' },
          { label: 'Predicted Appointments', value: latestForecast?.predicted_appointments || '--', sub: 'Expected bookings', icon: Calendar, gradient: 'from-scoring-excellent/15 to-scoring-excellent/5', border: 'border-t-scoring-excellent', iconBg: 'bg-scoring-excellent/15', iconColor: 'text-scoring-excellent' },
          { label: 'Confidence', value: latestForecast ? `${(Number(latestForecast.confidence) * 100).toFixed(0)}%` : '--', sub: 'Model accuracy', icon: BarChart3, gradient: 'from-category-cosmetic/15 to-category-cosmetic/5', border: 'border-t-category-cosmetic', iconBg: 'bg-category-cosmetic/15', iconColor: 'text-category-cosmetic' },
          { label: 'Growth Rate', value: forecastData?.growth_rate ? `${(forecastData.growth_rate * 100).toFixed(1)}%` : '--', sub: 'Period over period', icon: forecastData?.growth_rate > 0 ? ArrowUpRight : ArrowDownRight, gradient: forecastData?.growth_rate > 0 ? 'from-scoring-excellent/15 to-scoring-excellent/5' : 'from-scoring-poor/15 to-scoring-poor/5', border: forecastData?.growth_rate > 0 ? 'border-t-scoring-excellent' : 'border-t-scoring-poor', iconBg: forecastData?.growth_rate > 0 ? 'bg-scoring-excellent/15' : 'bg-scoring-poor/15', iconColor: forecastData?.growth_rate > 0 ? 'text-scoring-excellent' : 'text-scoring-poor' },
        ].map((card, i) => (
          <motion.div key={card.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <Card className={cn('border-t-2 overflow-hidden', card.border)}>
              <div className={cn('bg-gradient-to-br p-3', card.gradient)}>
                <div className="flex items-center gap-2 mb-2">
                  <div className={cn('w-7 h-7 rounded-lg flex items-center justify-center', card.iconBg)}>
                    <card.icon className={cn('h-3.5 w-3.5', card.iconColor)} />
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">{card.label}</span>
                </div>
                <p className="text-xl font-bold text-foreground">{card.value}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{card.sub}</p>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>

      <Tabs defaultValue="insights">
        <TabsList>
          <TabsTrigger value="insights">AI Insights</TabsTrigger>
          <TabsTrigger value="history">Forecast History</TabsTrigger>
        </TabsList>

        <TabsContent value="insights" className="space-y-4">
          {!forecastData ? (
            <Card><CardContent className="py-12 text-center text-muted-foreground">
              <TrendingUp className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>Generate your first forecast to see AI insights</p>
            </CardContent></Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {forecastData.seasonal_insights && (
                <Card>
                  <CardHeader><CardTitle className="text-base">Seasonal Insights</CardTitle></CardHeader>
                  <CardContent><p className="text-sm text-muted-foreground">{forecastData.seasonal_insights}</p></CardContent>
                </Card>
              )}

              {forecastData.peak_days?.length > 0 && (
                <Card>
                  <CardHeader><CardTitle className="text-base">Peak Revenue Days</CardTitle></CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      {forecastData.peak_days.map((day: string) => (
                        <Badge key={day} variant="outline">{day}</Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {forecastData.recommendations?.length > 0 && (
                <Card className="md:col-span-2">
                  <CardHeader><CardTitle className="text-base">Revenue Optimization Recommendations</CardTitle></CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {forecastData.recommendations.map((rec: string, i: number) => (
                        <li key={i} className="flex items-start gap-2 text-sm">
                          <TrendingUp className="h-4 w-4 mt-0.5 text-primary shrink-0" />
                          <span>{rec}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}

              {forecastData.risk_factors?.length > 0 && (
                <Card className="md:col-span-2">
                  <CardHeader><CardTitle className="text-base">Risk Factors</CardTitle></CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {forecastData.risk_factors.map((risk: string, i: number) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                          <span className="h-1.5 w-1.5 rounded-full bg-scoring-average mt-2 shrink-0" />
                          <span>{risk}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardContent className="pt-6">
              {isLoading ? (
                <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
              ) : forecasts.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No forecasts generated yet</p>
              ) : (
                <div className="space-y-3">
                  {forecasts.map(f => (
                    <div key={f.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <p className="font-medium">
                          ₹{Number(f.predicted_revenue).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {f.predicted_appointments} appointments • {f.forecast_period} forecast
                        </p>
                      </div>
                      <div className="text-right">
                        <Badge variant="outline">{(Number(f.confidence) * 100).toFixed(0)}% confidence</Badge>
                        <p className="text-xs text-muted-foreground mt-1">{format(new Date(f.created_at), 'MMM d, yyyy')}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default FinancialForecast;
