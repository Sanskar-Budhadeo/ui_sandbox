
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { ReportImageViewer } from "@/components/reports/ReportImageViewer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HairAnalysis } from "@/types/hair-analysis";
import { Camera, ZoomIn } from "lucide-react";

interface MicroscopicImagesGalleryProps {
  analysis: HairAnalysis;
}

export const MicroscopicImagesGallery = ({ analysis }: MicroscopicImagesGalleryProps) => {
  const [selected, setSelected] = useState<{ src: string; label: string } | null>(null);
  const images = analysis.microscopic_images;
  
  if (!images || !Array.isArray(images) || images.length === 0) {
    return null;
  }

  return (
    <Card className="border-none shadow-xl">
      <CardHeader className="bg-hair-light border-b border-hair-primary/20">
        <CardTitle className="text-xl text-hair-primary flex items-center gap-2">
          <Camera className="h-5 w-5" />
          Microscopic Images
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {images.map((imageUrl, index) => (
            <Button key={index} variant="ghost" aria-label={`Enlarge microscopic view ${index + 1}`} onClick={() => setSelected({ src: imageUrl, label: `Microscopic view ${index + 1}` })} className="relative group block h-48 w-full p-0">
              <img
                src={imageUrl}
                alt={`Microscopic view ${index + 1}`}
                className="w-full h-48 object-cover rounded-lg border border-hair-primary/20 group-hover:shadow-lg transition-shadow"
              />
              <div className="absolute inset-0 bg-foreground/0 group-hover:bg-foreground/20 rounded-lg transition-colors flex items-center justify-center">
                <ZoomIn className="h-6 w-6 text-primary-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </Button>
          ))}
        </div>
        <ReportImageViewer image={selected} onClose={() => setSelected(null)} />
      </CardContent>
    </Card>
  );
};
