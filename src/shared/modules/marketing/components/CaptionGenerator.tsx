import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ChevronLeft, Sparkles, Copy, Check, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { differenceInDays } from 'date-fns';

interface CaptionGeneratorProps {
  beforeImage: any;
  afterImage: any;
  patientId: string;
  onGenerate: (caption: string, hashtags: string[]) => void;
  onBack: () => void;
}

export const CaptionGenerator: React.FC<CaptionGeneratorProps> = ({
  beforeImage,
  afterImage,
  patientId,
  onGenerate,
  onBack
}) => {
  const { toast } = useToast();
  const [caption, setCaption] = useState('');
  const [hashtags, setHashtags] = useState<string[]>([]);
  const [tone, setTone] = useState('professional');
  const [description, setDescription] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const duration = differenceInDays(
        new Date(afterImage.capture_date),
        new Date(beforeImage.capture_date)
      );

      const { data, error } = await supabase.functions.invoke('generate-marketing-caption', {
        body: {
          treatment_type: afterImage.profile_type || 'Skin Treatment',
          zone_name: afterImage.zone_name,
          duration_days: duration,
          tone,
          description: description.trim()
        }
      });

      if (error) throw error;

      setCaption(data.caption);
      setHashtags(data.hashtags);
      toast({
        title: 'Caption Generated',
        description: 'AI has generated your professional caption'
      });
    } catch (error) {
      console.error('Error generating caption:', error);
      toast({
        title: 'Generation Failed',
        description: 'Could not generate caption. Please try again.',
        variant: 'destructive'
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(`${caption}\n\n${hashtags.join(' ')}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleContinue = () => {
    if (caption && hashtags.length > 0) {
      onGenerate(caption, hashtags);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-6">
        <div className="flex items-center gap-2 mb-4">
          <Button aria-label="Previous" variant="ghost" size="icon" onClick={onBack}>
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <h3 className="text-lg font-semibold">Generate AI Caption</h3>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <div>
            <p className="text-sm font-medium mb-2">Before</p>
            <img src={beforeImage.image_url} alt="Before" className="w-full h-48 object-cover rounded" />
          </div>
          <div>
            <p className="text-sm font-medium mb-2">After</p>
            <img src={afterImage.image_url} alt="After" className="w-full h-48 object-cover rounded" />
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Caption Tone</Label>
            <Select value={tone} onValueChange={setTone}>
              <SelectTrigger>
                <SelectValue placeholder="Select tone" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="professional">Professional</SelectItem>
                <SelectItem value="inspirational">Inspirational</SelectItem>
                <SelectItem value="educational">Educational</SelectItem>
                <SelectItem value="casual">Casual</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Treatment Description (Optional)</Label>
            <Textarea
              placeholder="Describe the treatment, results, or any specific details you want to highlight in the caption..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className="resize-none"
            />
            <p className="text-xs text-muted-foreground">
              This helps the AI generate more accurate and personalized captions
            </p>
          </div>

          {!caption ? (
            <Button 
              onClick={handleGenerate} 
              disabled={isGenerating}
              className="w-full"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" />
                  Generate Caption with AI
                </>
              )}
            </Button>
          ) : (
            <>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label>Caption</Label>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleCopy}
                  >
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
                <Textarea
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  rows={6}
                  placeholder="AI-generated caption will appear here..."
                />
              </div>

              <div>
                <Label className="mb-2 block">Hashtags</Label>
                <div className="flex flex-wrap gap-2 p-3 border rounded-lg bg-muted/50">
                  {hashtags.map((tag, idx) => (
                    <span key={idx} className="text-xs px-2 py-1 rounded-full bg-primary/10 text-primary">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={handleGenerate}
                  disabled={isGenerating}
                >
                  <Sparkles className="h-4 w-4 mr-2" />
                  Regenerate
                </Button>
                <Button
                  onClick={handleContinue}
                  className="flex-1"
                >
                  Continue to Design
                </Button>
              </div>
            </>
          )}
        </div>
      </Card>
    </div>
  );
};