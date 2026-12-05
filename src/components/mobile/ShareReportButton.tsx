import React from 'react';
import { Share, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useEnhancedShare } from '@/hooks/useEnhancedShare';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface ShareReportButtonProps {
  reportData: {
    title: string;
    summary: string;
    url?: string;
    imageUrl?: string;
  };
  reportElementId?: string;
  variant?: 'default' | 'outline' | 'ghost';
  size?: 'sm' | 'default' | 'lg';
  className?: string;
  iconOnly?: boolean;
}

export const ShareReportButton = ({ 
  reportData, 
  reportElementId,
  variant = 'outline',
  size = 'default',
  className,
  iconOnly = false
}: ShareReportButtonProps) => {
  const { shareWithFiles, isSharing } = useEnhancedShare();
  const { toast } = useToast();

  const handleShare = async () => {
    const success = await shareWithFiles({
      title: reportData.title,
      text: reportData.summary,
      url: reportData.url,
      imageUrl: reportData.imageUrl,
      reportElementId,
    });
    
    if (success) {
      toast({
        title: "Report shared!",
        description: "Your health report has been shared successfully.",
      });
    }
    // No 'else' block to avoid showing an error if the user cancels the share action.
  };

  return (
    <Button
      onClick={handleShare}
      variant={variant}
      size={size}
      disabled={isSharing}
      className={cn(iconOnly ? "px-2.5" : "gap-2", className)}
    >
      {isSharing ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Share className="h-4 w-4" />
      )}
      {!iconOnly && <span>Share</span>}
    </Button>
  );
};
