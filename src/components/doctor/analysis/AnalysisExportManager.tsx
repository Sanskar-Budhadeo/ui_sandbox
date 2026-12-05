import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  Download, 
  Share2, 
  FileImage, 
  FileText, 
  Mail, 
  MessageSquare,
  Printer,
  Copy,
  Check,
  Image as ImageIcon,
  PaintBucket
} from 'lucide-react';
import { useNativeShare } from '@/hooks/useNativeShare';
import { useToast } from '@/hooks/use-toast';

interface ExportOptions {
  includeImages: boolean;
  includeTreatmentInfo: boolean;
  includeTimeline: boolean;
  includeMetrics: boolean;
  watermark: boolean;
  format: 'png' | 'jpeg' | 'pdf';
  quality: 'high' | 'medium' | 'low';
  resolution: '1080p' | '2K' | '4K';
}

interface AnalysisExportManagerProps {
  patientName: string;
  analysisType: string;
  comparisonData: {
    baseline_date: string;
    followup_date: string;
    improvement_score: number;
    key_changes: string[];
    treatment_info?: any;
  };
  images: {
    baseline: string[];
    followup: string[];
  };
  onExport?: (options: ExportOptions) => Promise<string>;
  onGenerateShareableLink?: () => Promise<string>;
}

export const AnalysisExportManager = ({
  patientName,
  analysisType,
  comparisonData,
  images,
  onExport,
  onGenerateShareableLink
}: AnalysisExportManagerProps) => {
  const [exportOptions, setExportOptions] = useState<ExportOptions>({
    includeImages: true,
    includeTreatmentInfo: true,
    includeTimeline: false,
    includeMetrics: true,
    watermark: true,
    format: 'png',
    quality: 'high',
    resolution: '1080p'
  });
  
  const [isExporting, setIsExporting] = useState(false);
  const [isGeneratingLink, setIsGeneratingLink] = useState(false);
  const [shareableLink, setShareableLink] = useState<string>('');
  const [linkCopied, setLinkCopied] = useState(false);

  const { shareReport } = useNativeShare();
  const { toast } = useToast();

  const handleExport = async () => {
    if (!onExport) return;
    
    try {
      setIsExporting(true);
      const exportedFile = await onExport(exportOptions);
      
      toast({
        title: "Export Complete",
        description: `Analysis comparison exported successfully as ${exportOptions.format.toUpperCase()}.`,
      });

      // Trigger download
      const link = document.createElement('a');
      link.href = exportedFile;
      link.download = `${patientName}_${analysisType}_comparison_${Date.now()}.${exportOptions.format}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
    } catch (error) {
      console.error('Export failed:', error);
      toast({
        title: "Export Failed",
        description: "Failed to export analysis comparison. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleShare = async () => {
    try {
      const shareData = {
        title: `${patientName} - ${analysisType} Analysis`,
        summary: `Analysis comparison showing ${comparisonData.improvement_score}% improvement from ${new Date(comparisonData.baseline_date).toLocaleDateString()} to ${new Date(comparisonData.followup_date).toLocaleDateString()}.`
      };

      const success = await shareReport(shareData);
      if (success) {
        toast({
          title: "Shared Successfully",
          description: "Analysis comparison shared successfully.",
        });
      }
    } catch (error) {
      console.error('Share failed:', error);
      toast({
        title: "Share Failed",
        description: "Failed to share analysis comparison.",
        variant: "destructive",
      });
    }
  };

  const handleGenerateShareableLink = async () => {
    if (!onGenerateShareableLink) return;
    
    try {
      setIsGeneratingLink(true);
      const link = await onGenerateShareableLink();
      setShareableLink(link);
      
      toast({
        title: "Link Generated",
        description: "Shareable link created successfully.",
      });
    } catch (error) {
      console.error('Link generation failed:', error);
      toast({
        title: "Link Generation Failed",
        description: "Failed to generate shareable link.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingLink(false);
    }
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(shareableLink);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
      
      toast({
        title: "Link Copied",
        description: "Shareable link copied to clipboard.",
      });
    } catch (error) {
      toast({
        title: "Copy Failed",
        description: "Failed to copy link to clipboard.",
        variant: "destructive",
      });
    }
  };

  const updateExportOption = <K extends keyof ExportOptions>(
    key: K,
    value: ExportOptions[K]
  ) => {
    setExportOptions(prev => ({ ...prev, [key]: value }));
  };

  return (
    <div className="space-y-6">
      {/* Export Options */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="w-5 h-5" />
            Export Options
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Content Options */}
          <div className="space-y-4">
            <Label className="text-sm font-medium">Include in Export</Label>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="images"
                  checked={exportOptions.includeImages}
                  onCheckedChange={(checked) => updateExportOption('includeImages', !!checked)}
                />
                <Label htmlFor="images" className="text-sm">Before/After Images</Label>
              </div>
              
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="treatment"
                  checked={exportOptions.includeTreatmentInfo}
                  onCheckedChange={(checked) => updateExportOption('includeTreatmentInfo', !!checked)}
                />
                <Label htmlFor="treatment" className="text-sm">Treatment Information</Label>
              </div>
              
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="timeline"
                  checked={exportOptions.includeTimeline}
                  onCheckedChange={(checked) => updateExportOption('includeTimeline', !!checked)}
                />
                <Label htmlFor="timeline" className="text-sm">Treatment Timeline</Label>
              </div>
              
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="metrics"
                  checked={exportOptions.includeMetrics}
                  onCheckedChange={(checked) => updateExportOption('includeMetrics', !!checked)}
                />
                <Label htmlFor="metrics" className="text-sm">Progress Metrics</Label>
              </div>
            </div>
          </div>

          <Separator />

          {/* Format Options */}
          <div className="space-y-4">
            <Label className="text-sm font-medium">Export Format</Label>
            <div className="flex gap-2">
              {(['png', 'jpeg', 'pdf'] as const).map((format) => (
                <Button
                  key={format}
                  size="sm"
                  variant={exportOptions.format === format ? "default" : "outline"}
                  onClick={() => updateExportOption('format', format)}
                >
                  {format.toUpperCase()}
                </Button>
              ))}
            </div>
          </div>

          {/* Quality Options */}
          {exportOptions.format !== 'pdf' && (
            <div className="space-y-4">
              <Label className="text-sm font-medium">Image Quality</Label>
              <div className="flex gap-2">
                {(['high', 'medium', 'low'] as const).map((quality) => (
                  <Button
                    key={quality}
                    size="sm"
                    variant={exportOptions.quality === quality ? "default" : "outline"}
                    onClick={() => updateExportOption('quality', quality)}
                  >
                    {quality.charAt(0).toUpperCase() + quality.slice(1)}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Resolution Options */}
          {exportOptions.format !== 'pdf' && (
            <div className="space-y-4">
              <Label className="text-sm font-medium">Resolution</Label>
              <div className="flex gap-2">
                {(['1080p', '2K', '4K'] as const).map((resolution) => (
                  <Button
                    key={resolution}
                    size="sm"
                    variant={exportOptions.resolution === resolution ? "default" : "outline"}
                    onClick={() => updateExportOption('resolution', resolution)}
                  >
                    {resolution}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Watermark Option */}
          <div className="flex items-center space-x-2">
            <Checkbox
              id="watermark"
              checked={exportOptions.watermark}
              onCheckedChange={(checked) => updateExportOption('watermark', !!checked)}
            />
            <Label htmlFor="watermark" className="text-sm">Add clinic watermark</Label>
          </div>

          {/* Export Button */}
          <Button 
            onClick={handleExport} 
            disabled={isExporting || !onExport}
            className="w-full"
          >
            {isExporting ? (
              <>
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
                Exporting...
              </>
            ) : (
              <>
                <Download className="w-4 h-4 mr-2" />
                Export Comparison
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Quick Share Options */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Share2 className="w-5 h-5" />
            Share Options
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Analysis Summary */}
          <div className="p-4 bg-muted/50 rounded-lg space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-medium">{patientName}</span>
              <Badge variant="secondary">{analysisType}</Badge>
            </div>
            <div className="text-sm text-muted-foreground">
              {comparisonData.improvement_score}% improvement from{' '}
              {new Date(comparisonData.baseline_date).toLocaleDateString()} to{' '}
              {new Date(comparisonData.followup_date).toLocaleDateString()}
            </div>
          </div>

          {/* Quick Share Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={handleShare}>
              <Share2 className="w-4 h-4 mr-2" />
              Native Share
            </Button>
            
            <Button 
              variant="outline" 
              onClick={handleGenerateShareableLink}
              disabled={isGeneratingLink}
            >
              {isGeneratingLink ? (
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
              ) : (
                <MessageSquare className="w-4 h-4 mr-2" />
              )}
              Get Link
            </Button>
          </div>

          {/* Shareable Link */}
          {shareableLink && (
            <div className="space-y-2">
              <Label className="text-sm font-medium">Shareable Link</Label>
              <div className="flex gap-2">
                <Input
                  value={shareableLink}
                  readOnly
                  className="flex-1"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={copyToClipboard}
                >
                  {linkCopied ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </Button>
              </div>
            </div>
          )}

          {/* Template Options */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Share Templates</Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              <Button size="sm" variant="outline" className="h-16 flex flex-col gap-1">
                <ImageIcon className="w-4 h-4" />
                <span className="text-xs">Social Media</span>
              </Button>
              
              <Button size="sm" variant="outline" className="h-16 flex flex-col gap-1">
                <Mail className="w-4 h-4" />
                <span className="text-xs">Email Report</span>
              </Button>
              
              <Button size="sm" variant="outline" className="h-16 flex flex-col gap-1">
                <Printer className="w-4 h-4" />
                <span className="text-xs">Print Ready</span>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};