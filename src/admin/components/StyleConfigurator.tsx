import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Palette, Type, Layout, ImageIcon } from 'lucide-react';

export interface StyleConfig {
  colors?: {
    primary?: string;
    secondary?: string;
    accent?: string;
    background?: string;
    text?: string;
    border?: string;
  };
  typography?: {
    headingFont?: string;
    bodyFont?: string;
    baseFontSize?: string;
  };
  layout?: {
    maxWidth?: string;
    padding?: string;
    borderRadius?: string;
  };
  branding?: {
    showLogo?: boolean;
    logoPosition?: 'left' | 'center' | 'right';
    showClinicName?: boolean;
    showDoctorSignature?: boolean;
  };
}

interface StyleConfiguratorProps {
  styleConfig: StyleConfig;
  onChange: (config: StyleConfig) => void;
}

const FONT_OPTIONS = [
  'Inter',
  'Roboto',
  'Open Sans',
  'Lato',
  'Montserrat',
  'Poppins',
  'Source Sans Pro',
  'Nunito',
  'Playfair Display',
  'Merriweather'
];

const FONT_SIZE_OPTIONS = [
  { value: '12px', label: '12px - Small' },
  { value: '14px', label: '14px - Default' },
  { value: '16px', label: '16px - Large' },
  { value: '18px', label: '18px - Extra Large' }
];

export function StyleConfigurator({ styleConfig, onChange }: StyleConfiguratorProps) {
  const updateColors = (key: keyof NonNullable<StyleConfig['colors']>, value: string) => {
    onChange({
      ...styleConfig,
      colors: {
        ...styleConfig.colors,
        [key]: value
      }
    });
  };

  const updateTypography = (key: keyof NonNullable<StyleConfig['typography']>, value: string) => {
    onChange({
      ...styleConfig,
      typography: {
        ...styleConfig.typography,
        [key]: value
      }
    });
  };

  const updateLayout = (key: keyof NonNullable<StyleConfig['layout']>, value: string) => {
    onChange({
      ...styleConfig,
      layout: {
        ...styleConfig.layout,
        [key]: value
      }
    });
  };

  const updateBranding = (key: keyof NonNullable<StyleConfig['branding']>, value: boolean | string) => {
    onChange({
      ...styleConfig,
      branding: {
        ...styleConfig.branding,
        [key]: value
      }
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-heading-sm font-medium">Style Configuration</h3>
        <p className="text-body-sm text-muted-foreground">
          Customize the look and feel of reports using this template
        </p>
      </div>

      <Tabs defaultValue="colors">
        <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
          <TabsTrigger value="colors" className="flex items-center gap-2">
            <Palette className="h-4 w-4" />
            Colors
          </TabsTrigger>
          <TabsTrigger value="typography" className="flex items-center gap-2">
            <Type className="h-4 w-4" />
            Typography
          </TabsTrigger>
          <TabsTrigger value="layout" className="flex items-center gap-2">
            <Layout className="h-4 w-4" />
            Layout
          </TabsTrigger>
          <TabsTrigger value="branding" className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4" />
            Branding
          </TabsTrigger>
        </TabsList>

        <TabsContent value="colors" className="mt-4">
          <Card>
            <CardContent className="pt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-label-sm">Primary Color</Label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={styleConfig.colors?.primary || '#3b82f6'}
                      onChange={(e) => updateColors('primary', e.target.value)}
                      className="h-10 w-14 rounded border cursor-pointer"
                    />
                    <Input
                      value={styleConfig.colors?.primary || ''}
                      onChange={(e) => updateColors('primary', e.target.value)}
                      placeholder="hsl(221.2 83.2% 53.3%)"
                      className="flex-1"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-label-sm">Secondary Color</Label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={styleConfig.colors?.secondary || '#f1f5f9'}
                      onChange={(e) => updateColors('secondary', e.target.value)}
                      className="h-10 w-14 rounded border cursor-pointer"
                    />
                    <Input
                      value={styleConfig.colors?.secondary || ''}
                      onChange={(e) => updateColors('secondary', e.target.value)}
                      placeholder="hsl(210 40% 96.1%)"
                      className="flex-1"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-label-sm">Accent Color</Label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={styleConfig.colors?.accent || '#22c55e'}
                      onChange={(e) => updateColors('accent', e.target.value)}
                      className="h-10 w-14 rounded border cursor-pointer"
                    />
                    <Input
                      value={styleConfig.colors?.accent || ''}
                      onChange={(e) => updateColors('accent', e.target.value)}
                      placeholder="hsl(142.1 76.2% 36.3%)"
                      className="flex-1"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-label-sm">Background Color</Label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={styleConfig.colors?.background || '#ffffff'}
                      onChange={(e) => updateColors('background', e.target.value)}
                      className="h-10 w-14 rounded border cursor-pointer"
                    />
                    <Input
                      value={styleConfig.colors?.background || ''}
                      onChange={(e) => updateColors('background', e.target.value)}
                      placeholder="hsl(0 0% 100%)"
                      className="flex-1"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-label-sm">Text Color</Label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={styleConfig.colors?.text || '#0f172a'}
                      onChange={(e) => updateColors('text', e.target.value)}
                      className="h-10 w-14 rounded border cursor-pointer"
                    />
                    <Input
                      value={styleConfig.colors?.text || ''}
                      onChange={(e) => updateColors('text', e.target.value)}
                      placeholder="hsl(222.2 84% 4.9%)"
                      className="flex-1"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-label-sm">Border Color</Label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={styleConfig.colors?.border || '#e2e8f0'}
                      onChange={(e) => updateColors('border', e.target.value)}
                      className="h-10 w-14 rounded border cursor-pointer"
                    />
                    <Input
                      value={styleConfig.colors?.border || ''}
                      onChange={(e) => updateColors('border', e.target.value)}
                      placeholder="hsl(214.3 31.8% 91.4%)"
                      className="flex-1"
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="typography" className="mt-4">
          <Card>
            <CardContent className="pt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-label-sm">Heading Font</Label>
                  <Select
                    value={styleConfig.typography?.headingFont || 'Inter'}
                    onValueChange={(v) => updateTypography('headingFont', v)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FONT_OPTIONS.map(font => (
                        <SelectItem key={font} value={font} style={{ fontFamily: font }}>
                          {font}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-label-sm">Body Font</Label>
                  <Select
                    value={styleConfig.typography?.bodyFont || 'Inter'}
                    onValueChange={(v) => updateTypography('bodyFont', v)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FONT_OPTIONS.map(font => (
                        <SelectItem key={font} value={font} style={{ fontFamily: font }}>
                          {font}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-label-sm">Base Font Size</Label>
                  <Select
                    value={styleConfig.typography?.baseFontSize || '14px'}
                    onValueChange={(v) => updateTypography('baseFontSize', v)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FONT_SIZE_OPTIONS.map(option => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Preview */}
              <div className="mt-6 p-4 border rounded-lg bg-muted/30">
                <h4 
                  className="text-lg font-semibold mb-2" 
                  style={{ fontFamily: styleConfig.typography?.headingFont }}
                >
                  Typography Preview
                </h4>
                <p 
                  style={{ 
                    fontFamily: styleConfig.typography?.bodyFont,
                    fontSize: styleConfig.typography?.baseFontSize 
                  }}
                >
                  This is how body text will appear in your reports. The font family and size 
                  affect readability and the overall professional appearance of your clinical documents.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="layout" className="mt-4">
          <Card>
            <CardContent className="pt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label className="text-label-sm">Max Width</Label>
                  <Select
                    value={styleConfig.layout?.maxWidth || '800px'}
                    onValueChange={(v) => updateLayout('maxWidth', v)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="700px">700px - Narrow</SelectItem>
                      <SelectItem value="800px">800px - Standard</SelectItem>
                      <SelectItem value="900px">900px - Wide</SelectItem>
                      <SelectItem value="1000px">1000px - Extra Wide</SelectItem>
                      <SelectItem value="100%">100% - Full Width</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-label-sm">Padding</Label>
                  <Select
                    value={styleConfig.layout?.padding || '24px'}
                    onValueChange={(v) => updateLayout('padding', v)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="16px">16px - Compact</SelectItem>
                      <SelectItem value="24px">24px - Standard</SelectItem>
                      <SelectItem value="32px">32px - Spacious</SelectItem>
                      <SelectItem value="48px">48px - Generous</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-label-sm">Border Radius</Label>
                  <Select
                    value={styleConfig.layout?.borderRadius || '8px'}
                    onValueChange={(v) => updateLayout('borderRadius', v)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0px">0px - Sharp</SelectItem>
                      <SelectItem value="4px">4px - Subtle</SelectItem>
                      <SelectItem value="8px">8px - Standard</SelectItem>
                      <SelectItem value="12px">12px - Rounded</SelectItem>
                      <SelectItem value="16px">16px - Very Rounded</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="branding" className="mt-4">
          <Card>
            <CardContent className="pt-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-label-md">Show Clinic Logo</Label>
                    <p className="text-body-sm text-muted-foreground">
                      Display the clinic/doctor logo in the report header
                    </p>
                  </div>
                  <Switch
                    checked={styleConfig.branding?.showLogo ?? true}
                    onCheckedChange={(v) => updateBranding('showLogo', v)}
                  />
                </div>

                {styleConfig.branding?.showLogo && (
                  <div className="space-y-2 pl-4 border-l-2 border-muted">
                    <Label className="text-label-sm">Logo Position</Label>
                    <Select
                      value={styleConfig.branding?.logoPosition || 'left'}
                      onValueChange={(v) => updateBranding('logoPosition', v as 'left' | 'center' | 'right')}
                    >
                      <SelectTrigger className="w-[200px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="left">Left</SelectItem>
                        <SelectItem value="center">Center</SelectItem>
                        <SelectItem value="right">Right</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-label-md">Show Clinic Name</Label>
                    <p className="text-body-sm text-muted-foreground">
                      Display the clinic name in the report header
                    </p>
                  </div>
                  <Switch
                    checked={styleConfig.branding?.showClinicName ?? true}
                    onCheckedChange={(v) => updateBranding('showClinicName', v)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label className="text-label-md">Show Doctor Signature</Label>
                    <p className="text-body-sm text-muted-foreground">
                      Include a signature section at the end of the report
                    </p>
                  </div>
                  <Switch
                    checked={styleConfig.branding?.showDoctorSignature ?? true}
                    onCheckedChange={(v) => updateBranding('showDoctorSignature', v)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
