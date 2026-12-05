import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { IndianRupee, Clock, Percent, Package, Wallet } from 'lucide-react';
import { StepProps } from './types';

export const ClinicConfigStep: React.FC<StepProps> = ({ data, onChange }) => {
  const updateSettings = (key: keyof typeof data.settings, value: any) => {
    onChange({
      settings: {
        ...data.settings,
        [key]: value,
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h3 className="text-lg font-semibold">Operational Configuration</h3>
        <p className="text-sm text-muted-foreground">
          Set default pricing, tax, and operational settings
        </p>
      </div>

      <div className="grid gap-4">
        {/* Pricing Defaults */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <IndianRupee className="h-4 w-4" />
              Pricing & Duration Defaults
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label className="text-sm">Consultation Fee (₹)</Label>
                <Input
                  type="number"
                  value={data.settings.default_consultation_price}
                  onChange={(e) => updateSettings('default_consultation_price', Number(e.target.value))}
                  min={0}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-sm">Follow-up Consultation Fee (₹)</Label>
                <Input
                  type="number"
                  value={data.settings.default_follow_up_price ?? data.settings.default_consultation_price}
                  placeholder={String(data.settings.default_consultation_price || 0)}
                  onChange={(e) => updateSettings('default_follow_up_price', Number(e.target.value))}
                  min={0}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-sm flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  Consultation Duration (min)
                </Label>
                <Input
                  type="number"
                  value={data.settings.default_consultation_duration}
                  onChange={(e) => updateSettings('default_consultation_duration', Number(e.target.value))}
                  min={5}
                  step={5}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-sm flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  Procedure Duration (min)
                </Label>
                <Input
                  type="number"
                  value={data.settings.default_procedure_duration}
                  onChange={(e) => updateSettings('default_procedure_duration', Number(e.target.value))}
                  min={5}
                  step={5}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tax Settings */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Percent className="h-4 w-4" />
              Tax Configuration
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm">Tax Name</Label>
                <Input
                  value={data.settings.tax_name}
                  onChange={(e) => updateSettings('tax_name', e.target.value)}
                  placeholder="GST"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-sm">Tax Percentage (%)</Label>
                <Input
                  type="number"
                  value={data.settings.tax_percent}
                  onChange={(e) => updateSettings('tax_percent', Number(e.target.value))}
                  min={0}
                  max={100}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Inventory Defaults */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Package className="h-4 w-4" />
              Inventory Defaults
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm">Default GST Rate (%)</Label>
                <Input
                  type="number"
                  value={data.settings.default_inventory_gst}
                  onChange={(e) => updateSettings('default_inventory_gst', Number(e.target.value))}
                  min={0}
                  max={28}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-sm">Minimum Stock Level</Label>
                <Input
                  type="number"
                  value={data.settings.default_min_stock_level}
                  onChange={(e) => updateSettings('default_min_stock_level', Number(e.target.value))}
                  min={0}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Wallet Settings */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Wallet className="h-4 w-4" />
              Patient Wallet
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label className="text-sm">Enable Patient Wallet</Label>
                <p className="text-xs text-muted-foreground">
                  Allow patients to maintain prepaid balance
                </p>
              </div>
              <Switch
                checked={data.settings.wallet_enabled}
                onCheckedChange={(checked) => updateSettings('wallet_enabled', checked)}
              />
            </div>
            {data.settings.wallet_enabled && (
              <div className="space-y-2">
                <Label className="text-sm">Minimum Wallet Balance (₹)</Label>
                <Input
                  type="number"
                  value={data.settings.wallet_min_balance}
                  onChange={(e) => updateSettings('wallet_min_balance', Number(e.target.value))}
                  min={0}
                />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
