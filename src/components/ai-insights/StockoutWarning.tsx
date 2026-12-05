import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Package, Calendar, ShoppingCart, X, Check } from "lucide-react";
import { format } from "date-fns";
import { StockoutPrediction, getUrgencyColor, getUrgencyLabel } from "@/hooks/useInventoryForecasts";

interface StockoutWarningProps {
  prediction: StockoutPrediction;
  onAcknowledge?: (id: string) => void;
  onCreatePO?: (itemId: string) => void;
  compact?: boolean;
}

export const StockoutWarning: React.FC<StockoutWarningProps> = ({
  prediction,
  onAcknowledge,
  onCreatePO,
  compact = false,
}) => {
  const urgencyColor = getUrgencyColor(prediction.urgency_level);
  const urgencyLabel = getUrgencyLabel(prediction.urgency_level);
  const itemName = prediction.inventory_item?.item_name || "Unknown Item";
  const unit = prediction.inventory_item?.unit_of_measure || "units";

  if (compact) {
    return (
      <div className={`flex items-center justify-between p-3 rounded-lg border ${urgencyColor}`}>
        <div className="flex items-center gap-3">
          <AlertTriangle className="h-5 w-5" />
          <div>
            <p className="font-medium text-sm">{itemName}</p>
            <p className="text-xs opacity-80">
              {prediction.days_until_stockout} days until stockout
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {onAcknowledge && !prediction.is_acknowledged && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onAcknowledge(prediction.id)}
            >
              <Check className="h-4 w-4" />
            </Button>
          )}
          {onCreatePO && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onCreatePO(prediction.inventory_item_id)}
            >
              <ShoppingCart className="h-4 w-4 mr-1" />
              Order
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <Card className={`border-2 ${urgencyColor}`}>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            <CardTitle className="text-base">{itemName}</CardTitle>
          </div>
          <Badge variant="outline" className={urgencyColor}>
            {urgencyLabel}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-muted-foreground">Current Stock</p>
              <p className="font-medium">
                {prediction.current_stock} {unit}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-muted-foreground">Stockout Date</p>
              <p className="font-medium">
                {format(new Date(prediction.predicted_stockout_date), "MMM d, yyyy")}
              </p>
            </div>
          </div>
        </div>

        <div className="p-3 bg-muted/50 rounded-lg">
          <p className="text-sm text-muted-foreground mb-1">Recommendation</p>
          <p className="text-sm font-medium">
            Order {prediction.recommended_order_qty} {unit} by{" "}
            {format(new Date(prediction.recommended_order_date), "MMM d")}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {onCreatePO && (
            <Button
              className="flex-1"
              onClick={() => onCreatePO(prediction.inventory_item_id)}
            >
              <ShoppingCart className="h-4 w-4 mr-2" />
              Create Purchase Order
            </Button>
          )}
          {onAcknowledge && !prediction.is_acknowledged && (
            <Button
              variant="outline"
              onClick={() => onAcknowledge(prediction.id)}
            >
              Dismiss
            </Button>
          )}
        </div>

        <p className="text-xs text-muted-foreground text-center">
          Daily usage rate: {prediction.daily_usage_rate.toFixed(2)} {unit}/day
        </p>
      </CardContent>
    </Card>
  );
};

export default StockoutWarning;
