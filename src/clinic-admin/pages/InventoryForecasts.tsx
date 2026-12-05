import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Package, 
  RefreshCw, 
  AlertTriangle,
  TrendingDown,
  ShoppingCart,
  Calendar,
  CheckCircle,
  ArrowLeft,
} from "lucide-react";
import { useClinic } from "@/hooks/useClinic";
import { useAuth } from "@/contexts/AuthContext";
import { useInventoryForecasts, getUrgencyColor, getUrgencyLabel } from "@/hooks/useInventoryForecasts";
import { StockoutWarning } from "@/components/ai-insights/StockoutWarning";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";

export const InventoryForecasts = () => {
  const { clinic } = useClinic();
  const { user } = useAuth();
  const navigate = useNavigate();
  const clinicId = clinic?.id;

  const { 
    stockoutAlerts, 
    criticalAlerts, 
    unacknowledgedAlerts,
    isLoadingAlerts, 
    generateForecasts,
    acknowledgeAlert
  } = useInventoryForecasts(clinicId);

  const handleGenerateForecasts = () => {
    generateForecasts.mutate({});
  };

  const handleAcknowledge = (id: string) => {
    if (user?.id) {
      acknowledgeAlert.mutate({ alertId: id, userId: user.id });
    }
  };

  const handleCreatePO = (itemId: string) => {
    navigate(`/clinic-admin/purchase-orders?item=${itemId}`);
  };

  const criticalCount = stockoutAlerts?.filter(a => a.urgency_level === "critical").length || 0;
  const highCount = stockoutAlerts?.filter(a => a.urgency_level === "high").length || 0;
  const mediumCount = stockoutAlerts?.filter(a => a.urgency_level === "medium").length || 0;

  const handleBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate("/clinic-admin/ai-insights");
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="ghost" size="icon" onClick={handleBack} aria-label="Back">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="min-w-0">
            <h1 className="sr-only">Inventory Forecasts</h1>
            <p className="text-sm text-muted-foreground">Stockout predictions and reorder recommendations</p>
          </div>
        </div>
        <Button onClick={handleGenerateForecasts} disabled={generateForecasts.isPending}>
          <RefreshCw className={`h-4 w-4 mr-2 ${generateForecasts.isPending ? 'animate-spin' : ''}`} />
          Refresh Predictions
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">{stockoutAlerts?.length || 0}</p>
              <p className="text-sm text-muted-foreground">Items Tracked</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-red-200 bg-red-50/50">
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-red-600">{criticalCount}</p>
              <p className="text-sm text-red-600">Critical (≤3 days)</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-orange-200 bg-orange-50/50">
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-orange-600">{highCount}</p>
              <p className="text-sm text-orange-600">High (≤7 days)</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-yellow-200 bg-yellow-50/50">
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-yellow-600">{mediumCount}</p>
              <p className="text-sm text-yellow-600">Medium (≤14 days)</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Unacknowledged Alerts */}
      {unacknowledgedAlerts && unacknowledgedAlerts.length > 0 && (
        <Card className="border-red-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2 text-red-700">
              <AlertTriangle className="h-5 w-5" />
              Action Required ({unacknowledgedAlerts.length} alerts)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {unacknowledgedAlerts.slice(0, 6).map((alert) => (
                <StockoutWarning
                  key={alert.id}
                  prediction={alert}
                  onAcknowledge={handleAcknowledge}
                  onCreatePO={handleCreatePO}
                  compact
                />
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* All Stockout Predictions */}
      <Card>
        <CardHeader>
          <CardTitle>All Stockout Predictions</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoadingAlerts ? (
            <div className="text-center py-8">
              <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">Loading forecasts...</p>
            </div>
          ) : stockoutAlerts?.length === 0 ? (
            <div className="text-center py-8">
              <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
              <p className="font-medium">All inventory levels are healthy!</p>
              <p className="text-muted-foreground mt-1">
                No items are predicted to run out in the next 30 days.
              </p>
              <Button className="mt-4" onClick={handleGenerateForecasts}>
                Run New Forecast
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Group by urgency */}
              {["critical", "high", "medium", "low"].map((urgency) => {
                const items = stockoutAlerts?.filter(a => a.urgency_level === urgency) || [];
                if (items.length === 0) return null;

                return (
                  <div key={urgency}>
                    <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                      <Badge className={getUrgencyColor(urgency)}>
                        {getUrgencyLabel(urgency)}
                      </Badge>
                      <span className="text-muted-foreground">({items.length} items)</span>
                    </h3>
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                      {items.map((alert) => (
                        <StockoutWarning
                          key={alert.id}
                          prediction={alert}
                          onAcknowledge={handleAcknowledge}
                          onCreatePO={handleCreatePO}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Forecast Methodology */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">How Forecasts Work</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-3 gap-6 text-sm">
            <div className="flex gap-3">
              <Calendar className="h-5 w-5 text-primary shrink-0" />
              <div>
                <p className="font-medium">Appointment Analysis</p>
                <p className="text-muted-foreground">
                  We analyze upcoming confirmed appointments and their associated procedures.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <Package className="h-5 w-5 text-primary shrink-0" />
              <div>
                <p className="font-medium">Consumables Mapping</p>
                <p className="text-muted-foreground">
                  Each procedure is mapped to the consumables it requires.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <TrendingDown className="h-5 w-5 text-primary shrink-0" />
              <div>
                <p className="font-medium">Stockout Prediction</p>
                <p className="text-muted-foreground">
                  We calculate when stock will run out based on usage patterns.
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default InventoryForecasts;
