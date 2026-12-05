import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, Image as ImageIcon, Check } from 'lucide-react';
import { format } from 'date-fns';
import { Skeleton } from '@/components/ui/progressive-loading';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface ImageSelectorProps {
  patientId: string;
  onSelect: (before: any, after: any) => void;
  onBack: () => void;
}

export const ImageSelector: React.FC<ImageSelectorProps> = ({ patientId, onSelect, onBack }) => {
  const { toast } = useToast();
  const [selectedBefore, setSelectedBefore] = useState<any>(null);
  const [selectedAfter, setSelectedAfter] = useState<any>(null);
  const [beforePage, setBeforePage] = useState(0);
  const [afterPage, setAfterPage] = useState(0);
  const imagesPerPage = 6;

  const { data: images, isLoading } = useQuery({
    queryKey: ['patient-images', patientId],
    queryFn: async () => {
      // Fetch facial analysis images
      const { data: facialData, error: facialError } = await supabase
        .from('comprehensive_facial_analysis')
        .select('id, created_at, primary_image_url, forehead_image_url, left_cheek_image_url, right_cheek_image_url, nose_image_url, chin_image_url')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false });

      if (facialError) throw facialError;

      // Fetch hair analysis images
      const { data: hairData, error: hairError } = await supabase
        .from('comprehensive_hair_analysis')
        .select('id, created_at, frontal_image_url, crown_image_url, left_side_image_url, right_side_image_url, back_image_url, macro_image_url')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false });

      if (hairError) throw hairError;

      // Transform facial images into flat array
      const facialImages = facialData?.flatMap(analysis => {
        const images = [];
        if (analysis.primary_image_url) images.push({ id: `${analysis.id}-primary`, image_url: analysis.primary_image_url, zone_name: 'Primary Face', capture_date: analysis.created_at });
        if (analysis.forehead_image_url) images.push({ id: `${analysis.id}-forehead`, image_url: analysis.forehead_image_url, zone_name: 'Forehead', capture_date: analysis.created_at });
        if (analysis.left_cheek_image_url) images.push({ id: `${analysis.id}-left-cheek`, image_url: analysis.left_cheek_image_url, zone_name: 'Left Cheek', capture_date: analysis.created_at });
        if (analysis.right_cheek_image_url) images.push({ id: `${analysis.id}-right-cheek`, image_url: analysis.right_cheek_image_url, zone_name: 'Right Cheek', capture_date: analysis.created_at });
        if (analysis.nose_image_url) images.push({ id: `${analysis.id}-nose`, image_url: analysis.nose_image_url, zone_name: 'Nose', capture_date: analysis.created_at });
        if (analysis.chin_image_url) images.push({ id: `${analysis.id}-chin`, image_url: analysis.chin_image_url, zone_name: 'Chin', capture_date: analysis.created_at });
        return images;
      }) || [];

      // Transform hair images into flat array
      const hairImages = hairData?.flatMap(analysis => {
        const images = [];
        if (analysis.frontal_image_url) images.push({ id: `${analysis.id}-frontal`, image_url: analysis.frontal_image_url, zone_name: 'Frontal Hair', capture_date: analysis.created_at });
        if (analysis.crown_image_url) images.push({ id: `${analysis.id}-crown`, image_url: analysis.crown_image_url, zone_name: 'Crown', capture_date: analysis.created_at });
        if (analysis.left_side_image_url) images.push({ id: `${analysis.id}-left-side`, image_url: analysis.left_side_image_url, zone_name: 'Left Side', capture_date: analysis.created_at });
        if (analysis.right_side_image_url) images.push({ id: `${analysis.id}-right-side`, image_url: analysis.right_side_image_url, zone_name: 'Right Side', capture_date: analysis.created_at });
        if (analysis.back_image_url) images.push({ id: `${analysis.id}-back`, image_url: analysis.back_image_url, zone_name: 'Back', capture_date: analysis.created_at });
        if (analysis.macro_image_url) images.push({ id: `${analysis.id}-macro`, image_url: analysis.macro_image_url, zone_name: 'Macro View', capture_date: analysis.created_at });
        return images;
      }) || [];

      // Combine and sort all images by date
      const allImages = [...facialImages, ...hairImages].sort((a, b) => 
        new Date(b.capture_date).getTime() - new Date(a.capture_date).getTime()
      );

      return allImages;
    }
  });

  const handleContinue = () => {
    if (selectedBefore && selectedAfter) {
      if (selectedBefore.id === selectedAfter.id) {
        toast({ 
          title: "Invalid selection", 
          description: "Please select different images for Before and After",
          variant: "destructive"
        });
        return;
      }
      onSelect(selectedBefore, selectedAfter);
    }
  };

  const paginatedBeforeImages = useMemo(() => {
    if (!images) return [];
    const start = beforePage * imagesPerPage;
    return images.slice(start, start + imagesPerPage);
  }, [images, beforePage, imagesPerPage]);

  const paginatedAfterImages = useMemo(() => {
    if (!images) return [];
    const start = afterPage * imagesPerPage;
    return images.slice(start, start + imagesPerPage);
  }, [images, afterPage, imagesPerPage]);

  const totalBeforePages = Math.ceil((images?.length || 0) / imagesPerPage);
  const totalAfterPages = Math.ceil((images?.length || 0) / imagesPerPage);

  if (isLoading) {
    return (
      <Card className="p-6">
        <div className="grid grid-cols-2 gap-6">
          {[0, 1].map((col) => (
            <div key={col} className="space-y-2">
              <Skeleton className="h-6 w-32 mb-3" />
              {[0, 1, 2].map((i) => (
                <Card key={i} className="p-2">
                  <Skeleton className="w-full h-32 mb-2" />
                  <Skeleton className="h-4 w-24 mb-1" />
                  <Skeleton className="h-3 w-32" />
                </Card>
              ))}
            </div>
          ))}
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card className="p-6">
        <div className="flex items-center gap-2 mb-4">
          <Button aria-label="Previous" variant="ghost" size="icon" onClick={onBack}>
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <h3 className="text-lg font-semibold">Select Before & After Images</h3>
        </div>

        {!images || images.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <ImageIcon className="h-12 w-12 mx-auto mb-2" />
            <p>No images available for this patient</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-6">
            {/* Before Images */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-medium">Before Image</h4>
                {totalBeforePages > 1 && (
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setBeforePage(p => Math.max(0, p - 1))}
                      disabled={beforePage === 0}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="text-xs text-muted-foreground">
                      {beforePage + 1} / {totalBeforePages}
                    </span>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setBeforePage(p => Math.min(totalBeforePages - 1, p + 1))}
                      disabled={beforePage >= totalBeforePages - 1}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
              <div className="space-y-2">
                {paginatedBeforeImages.map((img) => {
                  const isSelectedInAfter = selectedAfter?.id === img.id;
                  return (
                    <Card
                      key={img.id}
                      className={cn(
                        "p-2 transition-all relative",
                        isSelectedInAfter && "opacity-50 cursor-not-allowed",
                        !isSelectedInAfter && "cursor-pointer",
                        selectedBefore?.id === img.id && "ring-2 ring-primary",
                        !selectedBefore?.id && !isSelectedInAfter && "hover:bg-accent/50"
                      )}
                      onClick={() => {
                        if (isSelectedInAfter) {
                          toast({ title: "Already selected", description: "This image is already selected as 'After'" });
                          return;
                        }
                        setSelectedBefore(img);
                      }}
                    >
                      {isSelectedInAfter && (
                        <div className="absolute top-2 right-2 bg-yellow-500 text-white text-[10px] px-2 py-0.5 rounded-full z-10">
                          In After
                        </div>
                      )}
                      {selectedBefore?.id === img.id && (
                        <div className="absolute top-2 left-2 bg-primary text-primary-foreground rounded-full p-1 z-10">
                          <Check className="h-3 w-3" />
                        </div>
                      )}
                      <img
                        src={img.image_url}
                        alt={img.zone_name}
                        loading="lazy"
                        className="w-full h-32 object-cover rounded mb-2"
                      />
                      <p className="text-xs font-medium">{img.zone_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(img.capture_date), 'MMM d, yyyy')}
                      </p>
                    </Card>
                  );
                })}
              </div>
            </div>

            {/* After Images */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-medium">After Image</h4>
                {totalAfterPages > 1 && (
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setAfterPage(p => Math.max(0, p - 1))}
                      disabled={afterPage === 0}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="text-xs text-muted-foreground">
                      {afterPage + 1} / {totalAfterPages}
                    </span>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setAfterPage(p => Math.min(totalAfterPages - 1, p + 1))}
                      disabled={afterPage >= totalAfterPages - 1}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
              <div className="space-y-2">
                {paginatedAfterImages.map((img) => {
                  const isSelectedInBefore = selectedBefore?.id === img.id;
                  return (
                    <Card
                      key={img.id}
                      className={cn(
                        "p-2 transition-all relative",
                        isSelectedInBefore && "opacity-50 cursor-not-allowed",
                        !isSelectedInBefore && "cursor-pointer",
                        selectedAfter?.id === img.id && "ring-2 ring-primary",
                        !selectedAfter?.id && !isSelectedInBefore && "hover:bg-accent/50"
                      )}
                      onClick={() => {
                        if (isSelectedInBefore) {
                          toast({ title: "Already selected", description: "This image is already selected as 'Before'" });
                          return;
                        }
                        setSelectedAfter(img);
                      }}
                    >
                      {isSelectedInBefore && (
                        <div className="absolute top-2 right-2 bg-yellow-500 text-white text-[10px] px-2 py-0.5 rounded-full z-10">
                          In Before
                        </div>
                      )}
                      {selectedAfter?.id === img.id && (
                        <div className="absolute top-2 left-2 bg-primary text-primary-foreground rounded-full p-1 z-10">
                          <Check className="h-3 w-3" />
                        </div>
                      )}
                      <img
                        src={img.image_url}
                        alt={img.zone_name}
                        loading="lazy"
                        className="w-full h-32 object-cover rounded mb-2"
                      />
                      <p className="text-xs font-medium">{img.zone_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(img.capture_date), 'MMM d, yyyy')}
                      </p>
                    </Card>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <Button
            onClick={handleContinue}
            disabled={!selectedBefore || !selectedAfter}
          >
            Continue to Caption Generation
          </Button>
        </div>
      </Card>
    </div>
  );
};