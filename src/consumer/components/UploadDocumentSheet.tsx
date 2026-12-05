import React, { useRef } from 'react';
import { Upload, X, FileText, Image as ImageIcon, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ConsumerSheet } from '@/consumer/components/ConsumerSheet';
import { cn } from '@/lib/utils';

export interface UploadCategory {
  value: string;
  label: string;
}

interface UploadDocumentSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  file: File | null;
  category: string;
  description: string;
  isUploading: boolean;
  categories: UploadCategory[];
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClearFile: () => void;
  onCategoryChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onUpload: () => void;
  onCancel: () => void;
}

export const UploadDocumentSheet: React.FC<UploadDocumentSheetProps> = ({
  open,
  onOpenChange,
  file,
  category,
  description,
  isUploading,
  categories,
  onFileSelect,
  onClearFile,
  onCategoryChange,
  onDescriptionChange,
  onUpload,
  onCancel,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <ConsumerSheet
      open={open}
      onOpenChange={onOpenChange}
      dismissible={!isUploading}
      title="Upload Health Document"
      icon={<Upload className="h-5 w-5 text-primary" />}
      footer={
        <>
          <Button
            variant="outline"
            onClick={onCancel}
            disabled={isUploading}
            className="rounded-xl"
          >
            Cancel
          </Button>
          <Button
            onClick={onUpload}
            disabled={!file || isUploading}
            className="rounded-xl"
          >
            {isUploading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4 mr-2" />
                Upload
              </>
            )}
          </Button>
        </>
      }
    >
      {/* File Drop Zone */}
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className={cn(
          'w-full border-2 border-dashed rounded-xl p-5 text-center transition-colors touch-manipulation',
          file
            ? 'border-primary bg-primary/5'
            : 'border-border hover:border-primary/50 hover:bg-muted/50'
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.webp"
          onChange={onFileSelect}
          className="hidden"
        />
        {file ? (
          <div className="space-y-2">
            <div className="w-12 h-12 mx-auto rounded-xl bg-primary/10 flex items-center justify-center">
              {file.type.startsWith('image/') ? (
                <ImageIcon className="h-6 w-6 text-primary" />
              ) : (
                <FileText className="h-6 w-6 text-primary" />
              )}
            </div>
            <p className="text-sm font-medium text-foreground truncate max-w-[240px] mx-auto">
              {file.name}
            </p>
            <p className="text-xs text-muted-foreground">
              {(file.size / 1024 / 1024).toFixed(2)} MB
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onClearFile();
                if (fileInputRef.current) fileInputRef.current.value = '';
              }}
              className="text-destructive hover:text-destructive h-9"
            >
              <X className="h-4 w-4 mr-1" />
              Remove
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="w-12 h-12 mx-auto rounded-xl bg-muted flex items-center justify-center">
              <Upload className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium text-foreground">Tap to select a file</p>
            <p className="text-xs text-muted-foreground">PDF, JPG, PNG · Max 10MB</p>
          </div>
        )}
      </button>

      {/* Category Selector */}
      <div className="space-y-2">
        <Label>Category</Label>
        <Select value={category} onValueChange={onCategoryChange}>
          <SelectTrigger className="rounded-xl h-11">
            <SelectValue placeholder="Select category" />
          </SelectTrigger>
          <SelectContent className="bg-card border-border">
            {categories.map((cat) => (
              <SelectItem key={cat.value} value={cat.value}>
                {cat.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Description */}
      <div className="space-y-2">
        <Label>Description (optional)</Label>
        <Textarea
          placeholder="Add notes about this document..."
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
          className="rounded-xl resize-none"
          rows={2}
        />
      </div>
    </ConsumerSheet>
  );
};

export default UploadDocumentSheet;
