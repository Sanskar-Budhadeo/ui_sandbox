import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Settings, Save, AlertTriangle, Database, Cpu, Globe, Shield, Plus, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { LicenseTierEditor } from '../components/LicenseTierEditor';
import { useSystemConfig } from '@/hooks/useSystemConfig';
import { PlatformWhatsAppCard } from '../components/PlatformWhatsAppCard';
import { WhatsAppPartnerConfigCard } from '../components/WhatsAppPartnerConfigCard';

interface LicenseTier {
  id: string;
  tier_name: string;
  tier_label: string;
  max_branches: number;
  max_kiosks: number;
  display_order: number;
  is_active: boolean;
  description: string | null;
}

const SystemSettings = () => {
  const { isSuperAdmin } = useAdminAuth();
  const [editorOpen, setEditorOpen] = useState(false);
  const [selectedTier, setSelectedTier] = useState<LicenseTier | null>(null);
  
  // Use the system config hook
  const { config, isLoading: configLoading, updateCategory, isUpdating } = useSystemConfig();
  
  // Local state for form editing
  const [aiSettings, setAiSettings] = useState(config.ai);
  const [systemSettings, setSystemSettings] = useState(config.system);
  const [securitySettings, setSecuritySettings] = useState(config.security);
  const [featureSettings, setFeatureSettings] = useState(config.features);

  // Update local state when config loads
  useEffect(() => {
    setAiSettings(config.ai);
    setSystemSettings(config.system);
    setSecuritySettings(config.security);
    setFeatureSettings(config.features);
  }, [config]);

  const handleSaveAI = () => {
    updateCategory({ category: 'ai', values: aiSettings });
  };

  const handleSaveSystem = () => {
    updateCategory({ category: 'system', values: systemSettings });
  };

  const handleSaveSecurity = () => {
    updateCategory({ category: 'security', values: securitySettings });
  };

  const handleSaveFeatures = () => {
    updateCategory({ category: 'features', values: featureSettings });
  };

  const handleMaintenanceToggle = () => {
    const newValue = !systemSettings.maintenance_mode;
    setSystemSettings(prev => ({ ...prev, maintenance_mode: newValue }));
    updateCategory({ category: 'system', values: { ...systemSettings, maintenance_mode: newValue } });
    toast.warning('Maintenance mode updated. Changes will take effect immediately.');
  };

  // Fetch license tiers
  const { data: tiers, isLoading: tiersLoading, refetch: refetchTiers } = useQuery({
    queryKey: ['license-tiers'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('license_tiers')
        .select('*')
        .order('display_order');
      
      if (error) throw error;
      return data as LicenseTier[];
    },
  });

  const handleEditTier = (tier: LicenseTier) => {
    setSelectedTier(tier);
    setEditorOpen(true);
  };

  const handleAddTier = () => {
    setSelectedTier(null);
    setEditorOpen(true);
  };

  const handleDeleteTier = async (tierId: string) => {
    if (!confirm('Are you sure you want to delete this tier? This may affect existing doctor licenses.')) {
      return;
    }

    const { error } = await supabase
      .from('license_tiers')
      .delete()
      .eq('id', tierId);

    if (error) {
      toast.error('Failed to delete tier');
      return;
    }

    toast.success('Tier deleted successfully');
    refetchTiers();
  };

  if (!isSuperAdmin) {
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="p-6 text-center">
            <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Super Admin Access Required</h2>
            <p className="text-muted-foreground">
              You need Super Admin privileges to access system settings.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (configLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end items-center">
        <div className="flex items-center space-x-2">
          {systemSettings.maintenance_mode && (
            <Badge variant="destructive">Maintenance Mode</Badge>
          )}
        </div>
      </div>

      <Tabs defaultValue="ai" className="space-y-6">
        <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
          <TabsTrigger value="ai">AI Configuration</TabsTrigger>
          <TabsTrigger value="system">System</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
          <TabsTrigger value="features">Features</TabsTrigger>
          <TabsTrigger value="licenses">License Tiers</TabsTrigger>
          <TabsTrigger value="integrations">Integrations</TabsTrigger>
        </TabsList>

        {/* Integrations */}
        <TabsContent value="integrations" className="space-y-6">
          <WhatsAppPartnerConfigCard />
          <PlatformWhatsAppCard />
        </TabsContent>



        {/* AI Configuration */}
        <TabsContent value="ai">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Cpu className="mr-2 h-5 w-5" />
                AI Model Configuration
              </CardTitle>
              <CardDescription>
                Configure AI models and analysis parameters
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="aiProvider">Primary AI Provider</Label>
                  <select 
                    id="aiProvider"
                    className="w-full p-2 border rounded-md"
                    value={aiSettings.primary_model}
                    onChange={(e) => setAiSettings(prev => ({ ...prev, primary_model: e.target.value }))}
                  >
                    <option value="openai">OpenAI (GPT-4)</option>
                    <option value="gemini">Google Gemini</option>
                    <option value="claude">Anthropic Claude</option>
                  </select>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="maxTokens">Max Tokens</Label>
                  <Input
                    id="maxTokens"
                    type="number"
                    value={aiSettings.max_tokens}
                    onChange={(e) => setAiSettings(prev => ({ ...prev, max_tokens: parseInt(e.target.value) || 4000 }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="temperature">Temperature (0.0 - 1.0)</Label>
                  <Input
                    id="temperature"
                    type="number"
                    step="0.1"
                    min="0"
                    max="1"
                    value={aiSettings.temperature}
                    onChange={(e) => setAiSettings(prev => ({ ...prev, temperature: parseFloat(e.target.value) || 0.7 }))}
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="rateLimit">Rate Limit (requests/minute)</Label>
                  <Input
                    id="rateLimit"
                    type="number"
                    value={aiSettings.rate_limit_per_minute}
                    onChange={(e) => setAiSettings(prev => ({ ...prev, rate_limit_per_minute: parseInt(e.target.value) || 100 }))}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="enableFallback">Enable Fallback Model</Label>
                  <p className="text-sm text-muted-foreground">
                    Use backup AI model if primary fails
                  </p>
                </div>
                <Switch
                  id="enableFallback"
                  checked={aiSettings.fallback_enabled}
                  onCheckedChange={(checked) => setAiSettings(prev => ({ ...prev, fallback_enabled: checked }))}
                />
              </div>

              <div className="flex justify-end">
                <Button onClick={handleSaveAI} disabled={isUpdating}>
                  {isUpdating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <Save className="mr-2 h-4 w-4" />
                  Save AI Settings
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* System Configuration */}
        <TabsContent value="system">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Database className="mr-2 h-5 w-5" />
                System Configuration
              </CardTitle>
              <CardDescription>
                Core system and performance settings
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between p-4 border rounded-lg bg-destructive/5">
                <div>
                  <Label htmlFor="maintenance">Maintenance Mode</Label>
                  <p className="text-sm text-muted-foreground">
                    Temporarily disable user access for system updates
                  </p>
                </div>
                <Switch
                  id="maintenance"
                  checked={systemSettings.maintenance_mode}
                  onCheckedChange={handleMaintenanceToggle}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="platformName">Platform Name</Label>
                  <Input
                    id="platformName"
                    value={systemSettings.platform_name}
                    onChange={(e) => setSystemSettings(prev => ({ ...prev, platform_name: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="supportEmail">Support Email</Label>
                  <Input
                    id="supportEmail"
                    type="email"
                    value={systemSettings.support_email}
                    onChange={(e) => setSystemSettings(prev => ({ ...prev, support_email: e.target.value }))}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="maintenanceMessage">Maintenance Message</Label>
                <Input
                  id="maintenanceMessage"
                  value={systemSettings.maintenance_message}
                  onChange={(e) => setSystemSettings(prev => ({ ...prev, maintenance_message: e.target.value }))}
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="enableAnalytics">Enable Analytics</Label>
                  <p className="text-sm text-muted-foreground">
                    Collect usage analytics and performance metrics
                  </p>
                </div>
                <Switch
                  id="enableAnalytics"
                  checked={systemSettings.enable_analytics}
                  onCheckedChange={(checked) => setSystemSettings(prev => ({ ...prev, enable_analytics: checked }))}
                />
              </div>

              <div className="flex justify-end">
                <Button onClick={handleSaveSystem} disabled={isUpdating}>
                  {isUpdating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <Save className="mr-2 h-4 w-4" />
                  Save System Settings
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security Settings */}
        <TabsContent value="security">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Shield className="mr-2 h-5 w-5" />
                Security Settings
              </CardTitle>
              <CardDescription>
                Authentication and security configuration
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="emailVerification">Require Email Verification</Label>
                  <p className="text-sm text-muted-foreground">
                    Users must verify email before account activation
                  </p>
                </div>
                <Switch
                  id="emailVerification"
                  checked={securitySettings.require_email_verification}
                  onCheckedChange={(checked) => setSecuritySettings(prev => ({ ...prev, require_email_verification: checked }))}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="sessionTimeout">Session Timeout (minutes)</Label>
                  <Input
                    id="sessionTimeout"
                    type="number"
                    value={securitySettings.session_timeout_minutes}
                    onChange={(e) => setSecuritySettings(prev => ({ ...prev, session_timeout_minutes: parseInt(e.target.value) || 30 }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="passwordLength">Minimum Password Length</Label>
                  <Input
                    id="passwordLength"
                    type="number"
                    min="6"
                    value={securitySettings.password_min_length}
                    onChange={(e) => setSecuritySettings(prev => ({ ...prev, password_min_length: parseInt(e.target.value) || 8 }))}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="twoFactor">Enable Two-Factor Authentication</Label>
                  <p className="text-sm text-muted-foreground">
                    Require 2FA for admin accounts
                  </p>
                </div>
                <Switch
                  id="twoFactor"
                  checked={securitySettings.two_factor_enabled}
                  onCheckedChange={(checked) => setSecuritySettings(prev => ({ ...prev, two_factor_enabled: checked }))}
                />
              </div>

              <div className="flex justify-end">
                <Button onClick={handleSaveSecurity} disabled={isUpdating}>
                  {isUpdating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <Save className="mr-2 h-4 w-4" />
                  Save Security Settings
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Feature Flags */}
        <TabsContent value="features">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Globe className="mr-2 h-5 w-5" />
                Feature Flags
              </CardTitle>
              <CardDescription>
                Enable or disable specific platform features
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                {[
                  { key: 'kiosk_mode_enabled', label: 'Kiosk Mode', description: 'Allow doctors to use kiosk interface for patient scanning' },
                  { key: 'doctor_portal_enabled', label: 'Doctor Portal', description: 'Full doctor dashboard and patient management features' },
                  { key: 'advanced_analysis_enabled', label: 'Advanced Analysis', description: 'AI-powered detailed analysis and comparisons' },
                  { key: 'consumer_self_scan_enabled', label: 'Consumer Self-Scan', description: 'Allow consumers to perform self-scans' },
                  { key: 'beta_features_enabled', label: 'Beta Features', description: 'Experimental features for testing (use with caution)' },
                ].map((feature) => (
                  <div key={feature.key} className="flex items-center justify-between p-4 border rounded-lg">
                    <div>
                      <Label htmlFor={feature.key}>{feature.label}</Label>
                      <p className="text-sm text-muted-foreground">{feature.description}</p>
                    </div>
                    <Switch
                      id={feature.key}
                      checked={featureSettings[feature.key as keyof typeof featureSettings] as boolean}
                      onCheckedChange={(checked) => setFeatureSettings(prev => ({ ...prev, [feature.key]: checked }))}
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <Button onClick={handleSaveFeatures} disabled={isUpdating}>
                  {isUpdating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <Save className="mr-2 h-4 w-4" />
                  Save Feature Flags
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* License Tiers */}
        <TabsContent value="licenses">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center">
                    <Shield className="mr-2 h-5 w-5" />
                    License Tiers
                  </CardTitle>
                  <CardDescription>
                    Manage license tier configurations for doctor quotas
                  </CardDescription>
                </div>
                <Button onClick={handleAddTier}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Tier
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {tiersLoading ? (
                <div className="text-center py-8 text-muted-foreground">Loading tiers...</div>
              ) : !tiers || tiers.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No license tiers configured
                </div>
              ) : (
                <div className="space-y-3">
                  {tiers.map((tier) => (
                    <div
                      key={tier.id}
                      className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-3">
                          <h3 className="text-heading-xs font-semibold">{tier.tier_label}</h3>
                          {!tier.is_active && (
                            <span className="px-2 py-1 text-xs rounded-full bg-muted text-muted-foreground">
                              Inactive
                            </span>
                          )}
                        </div>
                        <p className="text-body-sm text-muted-foreground mt-1">
                          {tier.description || 'No description'}
                        </p>
                        <div className="flex gap-4 mt-2 text-body-sm">
                          <span>
                            <span className="font-medium">Branches:</span> {tier.max_branches}
                          </span>
                          <span>
                            <span className="font-medium">Kiosks:</span> {tier.max_kiosks}
                          </span>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => handleEditTier(tier)}>
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteTier(tier.id)}
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <LicenseTierEditor
        open={editorOpen}
        onOpenChange={setEditorOpen}
        tier={selectedTier}
        onSuccess={() => {
          refetchTiers();
          setEditorOpen(false);
        }}
      />
    </div>
  );
};

export default SystemSettings;
