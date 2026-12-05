import React, { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronLeft, Sparkles } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { BrandingEditor } from './BrandingEditor';
import { TemplateLibrary } from './TemplateLibrary';
import { useToast } from '@/hooks/use-toast';
import { composeMarketingPost } from '../utils/marketingCanvasComposer';

interface ImageComposerProps {
  beforeImage: any;
  afterImage: any;
  caption: string;
  onCompose: (imageUrl: string) => void;
  onBack: () => void;
}

export const ImageComposer: React.FC<ImageComposerProps> = ({
  beforeImage,
  afterImage,
  caption,
  onCompose,
  onBack
}) => {
  const { toast } = useToast();
  const [clinicName, setClinicName] = useState('');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [layoutTemplate, setLayoutTemplate] = useState('classic');
  const [outputFormat, setOutputFormat] = useState<'post' | 'story'>('post');
  const [isComposing, setIsComposing] = useState(false);
  const [composingProgress, setComposingProgress] = useState('');

  const { data: doctorProfile } = useQuery({
    queryKey: ['doctor-profile'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('doctor_profiles')
        .select('clinic_name')
        .eq('user_id', user.id)
        .single();

      if (error) throw error;
      return data;
    }
  });

  useEffect(() => {
    if (doctorProfile?.clinic_name) {
      setClinicName(doctorProfile.clinic_name);
    }
  }, [doctorProfile]);

  const composeImage = async () => {
    setIsComposing(true);
    setComposingProgress('Initializing AI composition...');
    
    try {
      let finalImageUrl: string | null = null;
      let usedEngine = 'template';

      // 1. Attempt AI Generation via Supabase Edge Function (Gemini 2.5 Flash Image)
      try {
        setComposingProgress('Generating post with Gemini AI...');
        const aiPromise = supabase.functions.invoke('compose-marketing-image', {
          body: {
            beforeImageUrl: beforeImage.image_url,
            afterImageUrl: afterImage.image_url,
            clinicName: clinicName || 'Medical Aesthetics',
            logoUrl,
            outputFormat,
            layoutTemplate,
            useAi: true
          }
        });

        // Set a reasonable timeout so user is never stuck
        const timeoutPromise = new Promise<any>((_, reject) => 
          setTimeout(() => reject(new Error('AI generation timeout')), 25000)
        );

        const { data, error } = await Promise.race([aiPromise, timeoutPromise]);
        if (!error && data?.imageUrl && data.brandingApplied === true) {
          finalImageUrl = data.imageUrl;
          usedEngine = data.engine || 'gemini-ai';
        }
      } catch (aiErr) {
        console.warn('AI composition fallback to client canvas:', aiErr);
      }

      // 2. If AI didn't return an image, use high-precision canvas composer
      if (!finalImageUrl) {
        setComposingProgress(`Composing ${layoutTemplate.toUpperCase()} layout...`);
        const { blob, dataUrl } = await composeMarketingPost({
          beforeImageUrl: beforeImage.image_url,
          afterImageUrl: afterImage.image_url,
          clinicName: clinicName || 'Medical Aesthetics',
          logoUrl,
          layoutTemplate,
          outputFormat
        });
        finalImageUrl = dataUrl;

        // Upload to Supabase Storage (doctor-branding bucket)
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            const fileName = `${user.id}/composed-${Date.now()}.jpg`;
            const { data, error: uploadErr } = await supabase.storage
              .from('doctor-branding')
              .upload(fileName, blob, {
                contentType: 'image/jpeg',
                cacheControl: '3600',
                upsert: true
              });

            if (!uploadErr && data?.path) {
              const { data: urlData } = supabase.storage
                .from('doctor-branding')
                .getPublicUrl(data.path);
              if (urlData?.publicUrl) {
                finalImageUrl = urlData.publicUrl;
              }
            }
          }
        } catch (storageErr) {
          console.warn('Storage upload fallback:', storageErr);
        }
      }

      setComposingProgress('Finalizing post...');
      toast({
        title: usedEngine.includes('gemini') ? 'AI Post Generated Successfully' : 'Post Generated Successfully',
        description: usedEngine.includes('gemini')
          ? `Created AI-synthesized ${outputFormat === 'story' ? 'Story (1080x1920)' : 'Post (1080x1080)'}`
          : `Created high-resolution ${outputFormat === 'story' ? 'Story (1080x1920)' : 'Post (1080x1080)'} with ${layoutTemplate} template`
      });

      onCompose(finalImageUrl);

    } catch (error: any) {
      console.error('Error composing image:', error);
      toast({
        title: 'Composition Error',
        description: error?.message || 'Failed to compose image. Please check image sources and try again.',
        variant: 'destructive'
      });
    } finally {
      setIsComposing(false);
      setComposingProgress('');
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-6">
        <div className="flex items-center gap-2 mb-4">
          <Button aria-label="Previous" variant="ghost" size="icon" onClick={onBack}>
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <h3 className="text-lg font-semibold">Design Your Post</h3>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <div>
            <div className="border rounded-lg p-4 bg-muted/30 mb-4">
              <p className="text-sm font-medium mb-2">Preview</p>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <img src={beforeImage.image_url} alt="Before" className="w-full rounded" />
                  <p className="text-xs text-center mt-1 font-medium">BEFORE</p>
                </div>
                <div>
                  <img src={afterImage.image_url} alt="After" className="w-full rounded" />
                  <p className="text-xs text-center mt-1 font-medium">AFTER</p>
                </div>
              </div>
            </div>

            <TemplateLibrary
              selectedTemplate={layoutTemplate}
              onSelectTemplate={setLayoutTemplate}
            />

            {isComposing && composingProgress && (
              <div className="text-sm text-center text-muted-foreground mb-2 flex items-center justify-center gap-2">
                <Sparkles className="h-4 w-4 animate-pulse" />
                {composingProgress}
              </div>
            )}
            
            <Button
              onClick={composeImage}
              disabled={isComposing}
              className="w-full mt-4"
              size="lg"
            >
              {isComposing ? (
                <>
                  <Sparkles className="mr-2 h-4 w-4 animate-pulse" />
                  AI Composing...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" />
                  Generate with AI
                </>
              )}
            </Button>
          </div>

          <BrandingEditor
            clinicName={clinicName}
            onClinicNameChange={setClinicName}
            logoUrl={logoUrl}
            onLogoUrlChange={setLogoUrl}
            layoutTemplate={layoutTemplate}
            onLayoutTemplateChange={setLayoutTemplate}
            outputFormat={outputFormat}
            onOutputFormatChange={setOutputFormat}
          />
        </div>
      </Card>
    </div>
  );
};