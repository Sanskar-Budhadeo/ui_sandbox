import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronLeft, Download, Copy, Check } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { PostScheduler } from './PostScheduler';
import { Textarea } from '@/components/ui/textarea';

interface DownloadPreviewProps {
  imageUrl: string;
  caption: string;
  hashtags: string[];
  patientId: string;
  beforeImageId: string;
  afterImageId: string;
  onBack: () => void;
  treatmentType?: string;
}

export const DownloadPreview: React.FC<DownloadPreviewProps> = ({
  imageUrl,
  caption,
  hashtags,
  patientId,
  beforeImageId,
  afterImageId,
  onBack,
  treatmentType
}) => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [postId, setPostId] = useState<string | null>(null);
  const [scheduledDate, setScheduledDate] = useState<Date | null>(null);
  const [notes, setNotes] = useState('');

  const handleDownload = async () => {
    try {
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `medikno-post-${Date.now()}.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      await savePost('downloaded');
      
      toast({
        title: 'Downloaded Successfully',
        description: 'Your Instagram post is ready to share!'
      });
    } catch (error) {
      console.error('Error downloading:', error);
      toast({
        title: 'Download Failed',
        description: 'Could not download image',
        variant: 'destructive'
      });
    }
  };

  const handleCopyCaption = () => {
    navigator.clipboard.writeText(`${caption}\n\n${hashtags.join(' ')}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({
      title: 'Copied to Clipboard',
      description: 'Caption and hashtags copied'
    });
  };

  const savePost = async (status: 'draft' | 'downloaded') => {
    // Prevent duplicate saves
    if (postId) {
      // Update existing post
      const { error } = await supabase
        .from('marketing_posts')
        .update({ 
          post_status: status,
          scheduled_date: scheduledDate?.toISOString(),
          notes
        })
        .eq('id', postId);
      
      if (error) throw error;
      return;
    }

    setIsSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('marketing_posts')
        .insert({
          doctor_id: user.id,
          patient_id: patientId,
          before_image_id: beforeImageId,
          after_image_id: afterImageId,
          generated_caption: caption,
          generated_image_url: imageUrl,
          post_status: status,
          hashtags,
          treatment_type: treatmentType,
          scheduled_date: scheduledDate?.toISOString(),
          notes
        })
        .select()
        .single();

      if (error) throw error;
      if (data) setPostId(data.id);
    } catch (error) {
      console.error('Error saving post:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveDraft = async () => {
    await savePost('draft');
    toast({
      title: 'Saved as Draft',
      description: 'You can access this later from your marketing dashboard'
    });
    navigate('/doctor/marketing');
  };

  return (
    <div className="space-y-4">
      <Card className="p-6">
        <div className="flex items-center gap-2 mb-4">
          <Button aria-label="Previous" variant="ghost" size="icon" onClick={onBack}>
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <h3 className="text-lg font-semibold">Download & Share</h3>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Left Column - Image and Caption */}
          <div className="space-y-4">
            {/* Image Preview */}
            <div className="border rounded-lg overflow-hidden bg-white">
              <img src={imageUrl} alt="Composed post" className="w-full" />
            </div>

            {/* Caption */}
            <Card className="p-4 bg-muted/30">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-semibold">Caption & Hashtags</h4>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleCopyCaption}
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{caption}</p>
              <div className="flex flex-wrap gap-2 mt-3">
                {hashtags.map((tag, idx) => (
                  <span key={idx} className="text-xs text-primary">
                    {tag}
                  </span>
                ))}
              </div>
            </Card>
          </div>

          {/* Right Column - Schedule and Notes */}
          <div className="space-y-4">
            <PostScheduler
              onSchedule={setScheduledDate}
              initialDate={scheduledDate}
            />

            <Card className="p-4">
              <h4 className="text-sm font-medium mb-2">Notes (Optional)</h4>
              <Textarea
                placeholder="Add notes about this post..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={4}
                className="resize-none"
              />
            </Card>

            {/* Actions */}
            <div className="flex flex-col gap-2">
              <Button
                onClick={handleDownload}
                className="w-full"
                size="lg"
              >
                <Download className="h-4 w-4 mr-2" />
                Download for Instagram
              </Button>
              <Button
                variant="outline"
                onClick={handleSaveDraft}
                disabled={isSaving}
                className="w-full"
              >
                Save as Draft
              </Button>
            </div>

            {/* Instructions */}
            <div className="text-xs text-muted-foreground space-y-1 bg-muted/30 p-3 rounded">
              <p>✓ Image optimized for Instagram</p>
              <p>✓ Click "Download" to save to your device</p>
              <p>✓ Click copy icon to copy caption & hashtags</p>
              <p>✓ Open Instagram app and paste to share!</p>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
};