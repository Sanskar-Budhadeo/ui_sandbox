import React, { useEffect } from "react";
import { useClinicAdminHeaderActions } from "../hooks/useClinicAdminHeaderActions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  MessageSquare, 
  AlertTriangle, 
  Package, 
  TrendingUp,
  RefreshCw,
  Sparkles
} from "lucide-react";
import { useClinic } from "@/hooks/useClinic";
import { useAuth } from "@/contexts/AuthContext";
import { useDynamicInsights } from "@/hooks/useDynamicInsights";
import { useNoShowPredictions } from "@/hooks/useNoShowPredictions";
import { useInventoryForecasts } from "@/hooks/useInventoryForecasts";
import { BusinessQueryChat } from "@/components/ai-insights/BusinessQueryChat";
import { InsightCard } from "@/components/ai-insights/InsightCard";
import { NoShowRiskBadge } from "@/components/ai-insights/NoShowRiskBadge";
import { StockoutWarning } from "@/components/ai-insights/StockoutWarning";
import { format } from "date-fns";
import { Link } from "react-router-dom";

export const AIInsights = () => {
  const { clinic } = useClinic();
  const { user } = useAuth();
  const clinicId = clinic?.id;

  const { insights, priorityInsights, isLoading: insightsLoading, dismissInsight } = useDynamicInsights(clinicId);
  const { predictions, isLoading: predictionsLoading, predictBatch } = useNoShowPredictions(clinicId);
  const { criticalAlerts, generateForecasts, isLoadingAlerts } = useInventoryForecasts(clinicId);

  const handleDismissInsight = (id: string) => {
    if (user?.id) {
      dismissInsight.mutate({ insightId: id, userId: user.id });
    }
  };

  const handleRunPredictions = () => {
    if (clinicId) {
      predictBatch.mutate(clinicId);
    }
  };

  const handleGenerateForecasts = () => {
    generateForecasts.mutate({});
  };

  const { setActions, clearActions } = useClinicAdminHeaderActions();

  useEffect(() => {
    setActions(
      <Button onClick={handleGenerateForecasts} disabled={generateForecasts.isPending}>
        <RefreshCw className={`h-4 w-4 mr-2 ${generateForecasts.isPending ? 'animate-spin' : ''}`} />
        Refresh Predictions
      </Button>
    );
    return () => clearActions();
  }, [setActions, clearActions, generateForecasts.isPending]);

  return (
    <div className="space-y-6">

      {/* Priority Alerts */}
      {(priorityInsights?.length || 0) > 0 && (
        <Card className="border-amber-200 bg-amber-50/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2 text-amber-800">
              <AlertTriangle className="h-5 w-5" />
              Priority Alerts
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {priorityInsights?.slice(0, 3).map((insight) => (
              <InsightCard 
                key={insight.id} 
                insight={insight} 
                onDismiss={handleDismissInsight}
                compact 
              />
            ))}
          </CardContent>
        </Card>
      )}

      {/* Quick Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">High-Risk Appointments</p>
                <p className="text-3xl font-bold">
                  {predictions?.filter(p => p.risk_level === "high" || p.risk_level === "critical").length || 0}
                </p>
              </div>
              <AlertTriangle className="h-10 w-10 text-orange-500 opacity-80" />
            </div>
            <Link to="/clinic-admin/no-show-risk">
              <Button variant="link" className="p-0 h-auto mt-2">
                View All →
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Critical Stock Items</p>
                <p className="text-3xl font-bold">
                  {criticalAlerts?.filter(a => a.urgency_level === "critical").length || 0}
                </p>
              </div>
              <Package className="h-10 w-10 text-red-500 opacity-80" />
            </div>
            <Link to="/clinic-admin/inventory-forecast">
              <Button variant="link" className="p-0 h-auto mt-2">
                View All →
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Active Insights</p>
                <p className="text-3xl font-bold">{insights?.length || 0}</p>
              </div>
              <TrendingUp className="h-10 w-10 text-primary opacity-80" />
            </div>
            <Button variant="link" className="p-0 h-auto mt-2" onClick={handleGenerateForecasts}>
              Generate New →
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Tabs */}
      <Tabs defaultValue="query" className="space-y-4">
        <TabsList>
          <TabsTrigger value="query" className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            Business Query
          </TabsTrigger>
          <TabsTrigger value="noshow" className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            No-Show Risk
          </TabsTrigger>
          <TabsTrigger value="inventory" className="flex items-center gap-2">
            <Package className="h-4 w-4" />
            Inventory Alerts
          </TabsTrigger>
        </TabsList>

        <TabsContent value="query">
          {clinicId && user?.id && (
            <BusinessQueryChat clinicId={clinicId} userId={user.id} />
          )}
        </TabsContent>

        <TabsContent value="noshow">
          <Card>
            <CardHeader>
              <CardTitle>High-Risk Appointments</CardTitle>
            </CardHeader>
            <CardContent>
              {predictionsLoading ? (
                <p className="text-muted-foreground">Loading predictions...</p>
              ) : predictions?.length === 0 ? (
                <div className="text-center py-8">
                  <AlertTriangle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No high-risk appointments detected</p>
                  <Button className="mt-4" onClick={handleRunPredictions}>
                    Run Risk Analysis
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {predictions?.slice(0, 5).map((prediction) => (
                    <div 
                      key={prediction.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div>
                        <p className="font-medium">
                          {prediction.appointment?.patient?.full_name || "Unknown Patient"}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {prediction.appointment?.appointment_date 
                            ? format(new Date(prediction.appointment.appointment_date), "MMM d, yyyy 'at' h:mm a")
                            : "Unknown date"}
                        </p>
                      </div>
                      <NoShowRiskBadge 
                        riskLevel={prediction.risk_level}
                        riskScore={prediction.risk_score}
                        showScore
                      />
                    </div>
                  ))}
                  <Link to="/clinic-admin/no-show-risk">
                    <Button variant="outline" className="w-full">
                      View All Predictions
                    </Button>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="inventory">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Stockout Alerts</CardTitle>
              <Button 
                variant="outline" 
                size="sm"
                onClick={handleGenerateForecasts}
                disabled={generateForecasts.isPending}
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${generateForecasts.isPending ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </CardHeader>
            <CardContent>
              {isLoadingAlerts ? (
                <p className="text-muted-foreground">Loading forecasts...</p>
              ) : criticalAlerts?.length === 0 ? (
                <div className="text-center py-8">
                  <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No critical stock alerts</p>
                  <Button className="mt-4" onClick={handleGenerateForecasts}>
                    Generate Forecasts
                  </Button>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {criticalAlerts?.slice(0, 4).map((alert) => (
                    <StockoutWarning 
                      key={alert.id} 
                      prediction={alert}
                      compact
                    />
                  ))}
                </div>
              )}
              <Link to="/clinic-admin/inventory-forecast">
                <Button variant="outline" className="w-full mt-4">
                  View All Forecasts
                </Button>
              </Link>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dynamic Insights Grid */}
      {insights && insights.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold mb-4">Recent Insights</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {insights.slice(0, 4).map((insight) => (
              <InsightCard 
                key={insight.id} 
                insight={insight}
                onDismiss={handleDismissInsight}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default AIInsights;
