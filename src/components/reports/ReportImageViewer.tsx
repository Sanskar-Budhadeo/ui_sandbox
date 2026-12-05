import { useEffect, useState } from 'react';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';

export function ReportImageViewer({ image, onClose }: {
  image: { src: string; label: string } | null;
  onClose: () => void;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [image?.src]);
  return <Dialog open={!!image} onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="w-[calc(100vw-1rem)] max-w-6xl p-3 sm:p-6 print:hidden">
      <DialogHeader>
        <DialogTitle>{image?.label || 'Report image'}</DialogTitle>
        <DialogDescription className="sr-only">Enlarged report image</DialogDescription>
      </DialogHeader>
      {image && <TransformWrapper key={image.src} minScale={1} maxScale={8} wheel={{ step: 0.08 }} centerOnInit>
        {({ zoomIn, zoomOut, resetTransform }) => <>
          <div className="flex gap-2">
            <Button variant="outline" size="icon" aria-label="Zoom in" title="Zoom in" onClick={() => zoomIn()}><ZoomIn className="h-4 w-4" /></Button>
            <Button variant="outline" size="icon" aria-label="Zoom out" title="Zoom out" onClick={() => zoomOut()}><ZoomOut className="h-4 w-4" /></Button>
            <Button variant="outline" size="icon" aria-label="Reset zoom" title="Reset zoom" onClick={() => resetTransform()}><RotateCcw className="h-4 w-4" /></Button>
          </div>
          <div className="h-[65dvh] min-h-48 overflow-hidden bg-muted rounded-md touch-none">
            <TransformComponent wrapperClass="!w-full !h-full" contentClass="!w-full !h-full flex items-center justify-center">
              {failed ? <p role="alert" className="text-muted-foreground">Image could not be loaded.</p> :
                <img src={image.src} alt={image.label} draggable={false} className="max-w-full max-h-full object-contain" onLoad={() => setFailed(false)} onError={() => setFailed(true)} />}
            </TransformComponent>
          </div>
        </>}
      </TransformWrapper>}
    </DialogContent>
  </Dialog>;
}