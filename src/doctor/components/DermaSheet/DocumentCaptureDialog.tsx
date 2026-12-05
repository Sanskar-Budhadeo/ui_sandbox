import React, { useState, useRef, useCallback } from 'react';
import Webcam from 'react-webcam';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Camera, RotateCcw, Check, Upload, FileText } from 'lucide-react';

interface DocumentCaptureDialogProps {
  open: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
  title?: string;
  /** Accept attribute for file picker. Defaults to image/* and PDF. */
  accept?: string;
  /** Whether to allow PDF uploads in the file picker tab. */
  allowPdf?: boolean;
}

export const DocumentCaptureDialog: React.FC<DocumentCaptureDialogProps> = ({
  open,
  onClose,
  onCapture,
  title = 'Capture Document',
  accept,
  allowPdf = true,
}) => {
  const webcamRef = useRef<Webcam>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');

  const capture = useCallback(() => {
    const imageSrc = webcamRef.current?.getScreenshot();
    if (imageSrc) setCapturedImage(imageSrc);
  }, []);

  const retake = () => setCapturedImage(null);

  const confirm = () => {
    if (!capturedImage) return;
    const byteString = atob(capturedImage.split(',')[1]);
    const mimeString = capturedImage.split(',')[0].split(':')[1].split(';')[0];
    const ab = new ArrayBuffer(byteString.length);
    const ia = new Uint8Array(ab);
    for (let i = 0; i < byteString.length; i++) ia[i] = byteString.charCodeAt(i);
    const blob = new Blob([ab], { type: mimeString });
    const file = new File([blob], `capture-${Date.now()}.jpg`, { type: 'image/jpeg' });
    onCapture(file);
    setCapturedImage(null);
    onClose();
  };

  const handleClose = () => {
    setCapturedImage(null);
    onClose();
  };

  const handleFileChosen = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onCapture(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
    onClose();
  };

  const acceptAttr = accept ?? (allowPdf ? 'image/*,application/pdf' : 'image/*');

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="h-5 w-5" />
            {title}
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="camera">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="camera"><Camera className="h-3.5 w-3.5 mr-1.5" />Camera</TabsTrigger>
            <TabsTrigger value="upload"><Upload className="h-3.5 w-3.5 mr-1.5" />Upload {allowPdf ? 'Image / PDF' : 'Image'}</TabsTrigger>
          </TabsList>

          <TabsContent value="camera" className="space-y-3">
            <div className="relative rounded-lg overflow-hidden bg-black aspect-[4/3]">
              {capturedImage ? (
                <img src={capturedImage} alt="Captured" className="w-full h-full object-contain" />
              ) : (
                <Webcam
                  ref={webcamRef}
                  audio={false}
                  screenshotFormat="image/jpeg"
                  screenshotQuality={0.9}
                  videoConstraints={{ facingMode, width: 1280, height: 960 }}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
            <DialogFooter className="flex gap-2">
              {capturedImage ? (
                <>
                  <Button variant="outline" onClick={retake}>
                    <RotateCcw className="h-4 w-4 mr-2" />Retake
                  </Button>
                  <Button onClick={confirm}>
                    <Check className="h-4 w-4 mr-2" />Use Photo
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="outline" onClick={() => setFacingMode(f => f === 'user' ? 'environment' : 'user')}>
                    <RotateCcw className="h-4 w-4 mr-2" />Flip
                  </Button>
                  <Button onClick={capture}>
                    <Camera className="h-4 w-4 mr-2" />Capture
                  </Button>
                </>
              )}
            </DialogFooter>
          </TabsContent>

          <TabsContent value="upload">
            <div className="border-2 border-dashed rounded-lg p-8 text-center space-y-3 bg-muted/30">
              <FileText className="h-10 w-10 mx-auto text-muted-foreground" />
              <div className="text-sm text-muted-foreground">
                Select a photo or PDF of the report from your device.
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept={acceptAttr}
                className="hidden"
                onChange={handleFileChosen}
              />
              <Button onClick={() => fileInputRef.current?.click()} className="gap-2">
                <Upload className="h-4 w-4" />Choose File
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
