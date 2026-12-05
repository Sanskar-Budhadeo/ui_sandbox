import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface SystemConfigRow {
  id: string;
  config_category: string;
  config_key: string;
  config_value: any;
  description: string | null;
  updated_at: string;
  updated_by: string | null;
}

type ConfigCategory = 'ai' | 'system' | 'security' | 'features' | 'notifications';

interface AISettings {
  primary_model: string;
  max_tokens: number;
  temperature: number;
  fallback_enabled: boolean;
  rate_limit_per_minute: number;
}

interface SystemSettingsConfig {
  maintenance_mode: boolean;
  maintenance_message: string;
  enable_analytics: boolean;
  platform_name: string;
  support_email: string;
}

interface SecuritySettings {
  require_email_verification: boolean;
  session_timeout_minutes: number;
  two_factor_enabled: boolean;
  password_min_length: number;
}

interface FeatureFlags {
  kiosk_mode_enabled: boolean;
  doctor_portal_enabled: boolean;
  advanced_analysis_enabled: boolean;
  beta_features_enabled: boolean;
  consumer_self_scan_enabled: boolean;
}

export interface SystemConfig {
  ai: AISettings;
  system: SystemSettingsConfig;
  security: SecuritySettings;
  features: FeatureFlags;
}

const DEFAULT_CONFIG: SystemConfig = {
  ai: {
    primary_model: 'openai',
    max_tokens: 4000,
    temperature: 0.7,
    fallback_enabled: true,
    rate_limit_per_minute: 100,
  },
  system: {
    maintenance_mode: false,
    maintenance_message: 'System under maintenance',
    enable_analytics: true,
    platform_name: 'Medikno',
    support_email: 'support@example.com',
  },
  security: {
    require_email_verification: true,
    session_timeout_minutes: 30,
    two_factor_enabled: false,
    password_min_length: 8,
  },
  features: {
    kiosk_mode_enabled: true,
    doctor_portal_enabled: true,
    advanced_analysis_enabled: true,
    beta_features_enabled: false,
    consumer_self_scan_enabled: true,
  },
};

function parseConfigValue(value: any): any {
  if (typeof value === 'string') {
    // Handle quoted strings
    if (value.startsWith('"') && value.endsWith('"')) {
      return value.slice(1, -1);
    }
    // Handle booleans
    if (value === 'true') return true;
    if (value === 'false') return false;
    // Handle numbers
    const num = parseFloat(value);
    if (!isNaN(num)) return num;
  }
  return value;
}

function serializeConfigValue(value: any): any {
  if (typeof value === 'string') {
    return `"${value}"`;
  }
  if (typeof value === 'boolean') {
    return value.toString();
  }
  if (typeof value === 'number') {
    return value.toString();
  }
  return JSON.stringify(value);
}

export function useSystemConfig() {
  const queryClient = useQueryClient();

  const { data: configRows, isLoading, error } = useQuery({
    queryKey: ['system-config'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('system_config')
        .select('*')
        .order('config_category')
        .order('config_key');

      if (error) throw error;
      return data as SystemConfigRow[];
    },
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  // Transform rows into structured config object
  const config: SystemConfig = configRows?.reduce((acc, row) => {
    const category = row.config_category as keyof SystemConfig;
    if (!acc[category]) {
      acc[category] = {} as any;
    }
    (acc[category] as any)[row.config_key] = parseConfigValue(row.config_value);
    return acc;
  }, { ...DEFAULT_CONFIG } as SystemConfig) ?? DEFAULT_CONFIG;

  const updateConfigMutation = useMutation({
    mutationFn: async ({ 
      category, 
      key, 
      value 
    }: { 
      category: ConfigCategory; 
      key: string; 
      value: any 
    }) => {
      const { error } = await supabase
        .from('system_config')
        .update({ 
          config_value: serializeConfigValue(value),
          updated_at: new Date().toISOString(),
        })
        .eq('config_category', category)
        .eq('config_key', key);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['system-config'] });
    },
    onError: (error) => {
      toast.error('Failed to update setting: ' + error.message);
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ 
      category, 
      values 
    }: { 
      category: ConfigCategory; 
      values: Record<string, any> 
    }) => {
      const updates = Object.entries(values).map(([key, value]) => ({
        config_category: category,
        config_key: key,
        config_value: serializeConfigValue(value),
        updated_at: new Date().toISOString(),
      }));

      // Update each row
      for (const update of updates) {
        const { error } = await supabase
          .from('system_config')
          .update({ 
            config_value: update.config_value,
            updated_at: update.updated_at,
          })
          .eq('config_category', update.config_category)
          .eq('config_key', update.config_key);

        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['system-config'] });
      toast.success('Settings saved successfully');
    },
    onError: (error) => {
      toast.error('Failed to save settings: ' + error.message);
    },
  });

  return {
    config,
    isLoading,
    error,
    updateConfig: updateConfigMutation.mutate,
    updateCategory: updateCategoryMutation.mutate,
    isUpdating: updateConfigMutation.isPending || updateCategoryMutation.isPending,
  };
}

// Hook for accessing a single category
export function useSystemConfigCategory<K extends keyof SystemConfig>(category: K) {
  const { config, isLoading, updateCategory, isUpdating } = useSystemConfig();
  
  return {
    settings: config[category],
    isLoading,
    save: (values: Partial<SystemConfig[K]>) => 
      updateCategory({ category, values: values as Record<string, any> }),
    isUpdating,
  };
}
