import React, { useRef } from 'react';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Upload, X, FileText, Image as ImageIcon } from 'lucide-react';

interface PreviousVisitSectionProps {
  hasPriorVisit: 'yes' | 'no' | null;
  onHasPriorVisitChange: (value: 'yes' | 'no' | null) => void;
  prescriptionFiles: File[];
  onFilesChange: (files: File[]) => void;
  notAvailable: boolean;
  onNotAvailableChange: (checked: boolean) => void;
}

export const PreviousVisitSection: React.FC<PreviousVisitSectionProps> = ({
  hasPriorVisit,
  onHasPriorVisitChange,
  prescriptionFiles,
  onFilesChange,
  notAvailable,
  onNotAvailableChange,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const validFiles = files.filter(f => {
      const validTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
      return validTypes.includes(f.type) && f.size <= 10 * 1024 * 1024;
    });
    onFilesChange([...prescriptionFiles, ...validFiles]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeFile = (index: number) => {
    onFilesChange(prescriptionFiles.filter((_, i) => i !== index));
  };

  const getFileIcon = (file: File) => {
    return file.type.startsWith('image/') ? (
      <ImageIcon className="h-3.5 w-3.5 text-muted-foreground" />
    ) : (
      <FileText className="h-3.5 w-3.5 text-muted-foreground" />
    );
  };

  return (
    <div className="rounded-lg border bg-muted/30 p-3 space-y-3">
      <p className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground">
        Previous Doctor Visit
      </p>

      <div className="space-y-2">
        <Label className="text-sm font-medium">
          Have you previously visited any doctor for this concern?
        </Label>
        <RadioGroup
          value={hasPriorVisit || ''}
          onValueChange={(v) => onHasPriorVisitChange(v as 'yes' | 'no')}
          className="flex gap-4"
        >
          <div className="flex items-center gap-2">
            <RadioGroupItem value="yes" id="prior-yes" className="min-h-[20px] min-w-[20px] md:min-h-[16px] md:min-w-[16px]" />
            <Label htmlFor="prior-yes" className="text-sm cursor-pointer">Yes</Label>
          </div>
          <div className="flex items-center gap-2">
            <RadioGroupItem value="no" id="prior-no" className="min-h-[20px] min-w-[20px] md:min-h-[16px] md:min-w-[16px]" />
            <Label htmlFor="prior-no" className="text-sm cursor-pointer">No</Label>
          </div>
        </RadioGroup>
      </div>

      {hasPriorVisit === 'yes' && (
        <div className="space-y-3 pl-1">
          {/* Not Available checkbox */}
          <div className="flex items-center gap-2">
            <Checkbox
              id="prescriptions-na"
              checked={notAvailable}
              onCheckedChange={(checked) => onNotAvailableChange(!!checked)}
              className="min-h-[20px] min-w-[20px] md:min-h-[16px] md:min-w-[16px]"
            />
            <Label htmlFor="prescriptions-na" className="text-sm cursor-pointer text-muted-foreground">
              Previous prescriptions not available
            </Label>
          </div>

          {/* File upload */}
          {!notAvailable && (
            <div className="space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={handleFileSelect}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="w-full border-dashed"
              >
                <Upload className="h-4 w-4 mr-2" />
                Upload Previous Prescriptions
              </Button>
              <p className="text-[11px] text-muted-foreground">
                PDF, JPG, PNG accepted. Max 10MB per file.
              </p>

              {/* File chips */}
              {prescriptionFiles.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {prescriptionFiles.map((file, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-background border text-xs"
                    >
                      {getFileIcon(file)}
                      <span className="max-w-[120px] truncate">{file.name}</span>
                      <button
                        type="button"
                        onClick={() => removeFile(i)}
                        className="text-muted-foreground hover:text-destructive transition-colors"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
