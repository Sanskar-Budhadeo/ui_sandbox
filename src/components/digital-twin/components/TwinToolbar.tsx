import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import {
  Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger,
} from '@/components/ui/drawer';
import {
  Plus, MapPin, Upload, Camera, Loader2, Microscope,
  CheckCircle, RefreshCw, ImagePlus, ScanLine, Sparkles, Menu,
} from 'lucide-react';
import { useMobileDetection } from '@/hooks/useMobileDetection';
import { motion, AnimatePresence } from 'framer-motion';

interface TwinToolbarProps {
  modelType: 'face' | 'scalp';
  onModelTypeChange: (type: 'face' | 'scalp') => void;
  hasActiveModel: boolean;
  hasSelectedZone: boolean;
  onStartGuidedScan: () => void;
  onQuickPhotoClick: () => void;
  onCreateEmpty: () => void;
  isCreatingFromImage: boolean;
  isCreatingEmpty: boolean;
  onAddPin: () => void;
  onDermascope: () => void;
  isDermascoping: boolean;
  onNewScan: () => void;
  onFollowUpScan: () => void;
  onNewPhotoClick: () => void;
  onAIAssess: () => void;
  onFinalize: () => void;
  isFinalizing: boolean;
  isDeactivating: boolean;
}

interface ToolbarBtnProps {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  variant?: 'default' | 'outline' | 'ghost';
  className?: string;
}

const ToolbarBtn: React.FC<ToolbarBtnProps> = ({ icon, label, onClick, disabled, variant = 'outline', className }) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <Button size="sm" variant={variant} onClick={onClick} disabled={disabled} className={className}>
        {icon}
        <span className="hidden md:inline ml-1">{label}</span>
      </Button>
    </TooltipTrigger>
    <TooltipContent side="bottom"><p>{label}</p></TooltipContent>
  </Tooltip>
);

const MobileActionBtn: React.FC<{ icon: React.ReactNode; label: string; onClick: () => void; disabled?: boolean }> = ({ icon, label, onClick, disabled }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className="flex flex-col items-center gap-1 py-2 px-3 rounded-xl hover:bg-accent/50 transition-colors disabled:opacity-40 min-w-[60px]"
  >
    <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">{icon}</div>
    <span className="text-[10px] font-medium text-muted-foreground">{label}</span>
  </button>
);

export const TwinToolbar: React.FC<TwinToolbarProps> = ({
  modelType, onModelTypeChange,
  hasActiveModel, hasSelectedZone,
  onStartGuidedScan, onQuickPhotoClick, onCreateEmpty,
  isCreatingFromImage, isCreatingEmpty,
  onAddPin, onDermascope, isDermascoping,
  onNewScan, onFollowUpScan, onNewPhotoClick,
  onAIAssess, onFinalize, isFinalizing, isDeactivating,
}) => {
  const { isMobile } = useMobileDetection();
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Mobile bottom sheet
  if (isMobile) {
    return (
      <TooltipProvider>
        <div className="flex items-center justify-between gap-2 px-1">
          <Tabs value={modelType} onValueChange={(v) => onModelTypeChange(v as 'face' | 'scalp')}>
            <TabsList className="h-8">
              <TabsTrigger value="face" className="text-xs px-3 h-7">Face</TabsTrigger>
              <TabsTrigger value="scalp" className="text-xs px-3 h-7">Scalp</TabsTrigger>
            </TabsList>
          </Tabs>

          <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
            <DrawerTrigger asChild>
              <Button size="sm" variant="outline" className="h-8">
                <Menu className="h-4 w-4 mr-1" /> Actions
              </Button>
            </DrawerTrigger>
            <DrawerContent>
              <DrawerHeader className="pb-2">
                <DrawerTitle className="text-sm">Actions</DrawerTitle>
              </DrawerHeader>
              <div className="px-4 pb-6">
                <AnimatePresence mode="wait">
                  {!hasActiveModel && (
                    <motion.div className="flex justify-center gap-2 flex-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                      <MobileActionBtn icon={isCreatingFromImage ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />} label="Guided Scan" onClick={() => { onStartGuidedScan(); setDrawerOpen(false); }} disabled={isCreatingFromImage} />
                      <MobileActionBtn icon={<Upload className="h-5 w-5" />} label="Quick Photo" onClick={() => { onQuickPhotoClick(); setDrawerOpen(false); }} disabled={isCreatingFromImage} />
                      <MobileActionBtn icon={<Plus className="h-5 w-5" />} label="Empty" onClick={() => { onCreateEmpty(); setDrawerOpen(false); }} disabled={isCreatingEmpty} />
                    </motion.div>
                  )}
                  {hasActiveModel && (
                    <motion.div className="flex justify-center gap-2 flex-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                      {hasSelectedZone && (
                        <>
                          <MobileActionBtn icon={<MapPin className="h-5 w-5" />} label="Add Pin" onClick={() => { onAddPin(); setDrawerOpen(false); }} />
                          <MobileActionBtn icon={isDermascoping ? <Loader2 className="h-5 w-5 animate-spin" /> : <Microscope className="h-5 w-5" />} label="Dermascope" onClick={() => { onDermascope(); setDrawerOpen(false); }} disabled={isDermascoping} />
                        </>
                      )}
                      <MobileActionBtn icon={<ScanLine className="h-5 w-5" />} label="New Scan" onClick={() => { onNewScan(); setDrawerOpen(false); }} disabled={isCreatingFromImage || isDeactivating} />
                      <MobileActionBtn icon={<RefreshCw className="h-5 w-5" />} label="Follow-Up" onClick={() => { onFollowUpScan(); setDrawerOpen(false); }} disabled={isCreatingFromImage} />
                      <MobileActionBtn icon={<ImagePlus className="h-5 w-5" />} label="Photo" onClick={() => { onNewPhotoClick(); setDrawerOpen(false); }} disabled={isCreatingFromImage || isDeactivating} />
                      <MobileActionBtn icon={<Sparkles className="h-5 w-5" />} label="AI Assess" onClick={() => { onAIAssess(); setDrawerOpen(false); }} />
                      <MobileActionBtn icon={isFinalizing ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle className="h-5 w-5" />} label="Finalize" onClick={() => { onFinalize(); setDrawerOpen(false); }} disabled={isFinalizing} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </DrawerContent>
          </Drawer>
        </div>
      </TooltipProvider>
    );
  }

  // Desktop glassmorphic bar
  return (
    <TooltipProvider>
      <motion.div
        className="flex items-center gap-3 flex-wrap px-4 py-2.5 rounded-xl border border-border/50 bg-card/80 backdrop-blur-md shadow-sm"
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <Tabs value={modelType} onValueChange={(v) => onModelTypeChange(v as 'face' | 'scalp')}>
          <TabsList>
            <TabsTrigger value="face">Face</TabsTrigger>
            <TabsTrigger value="scalp">Scalp</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="w-px h-6 bg-border/40" />

        <AnimatePresence mode="wait">
          {!hasActiveModel && (
            <motion.div className="flex items-center gap-2" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }}>
              <ToolbarBtn icon={isCreatingFromImage ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />} label={isCreatingFromImage ? 'Analyzing...' : 'Guided Scan'} onClick={onStartGuidedScan} disabled={isCreatingFromImage} variant="default" />
              <ToolbarBtn icon={<Upload className="h-4 w-4" />} label="Quick Photo" onClick={onQuickPhotoClick} disabled={isCreatingFromImage} />
              <ToolbarBtn icon={<Plus className="h-4 w-4" />} label="Empty" onClick={onCreateEmpty} disabled={isCreatingEmpty} variant="ghost" />
            </motion.div>
          )}

          {hasActiveModel && hasSelectedZone && (
            <motion.div className="flex items-center gap-2" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
              <ToolbarBtn icon={<MapPin className="h-4 w-4" />} label="Add Pin" onClick={onAddPin} />
              <ToolbarBtn icon={isDermascoping ? <Loader2 className="h-4 w-4 animate-spin" /> : <Microscope className="h-4 w-4" />} label="Capture to Pin" onClick={onDermascope} disabled={isDermascoping} />
              <div className="w-px h-6 bg-border/40" />
            </motion.div>
          )}

          {hasActiveModel && (
            <motion.div className="flex items-center gap-2 ml-auto" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }}>
              <ToolbarBtn icon={<ScanLine className="h-4 w-4" />} label="New Scan" onClick={onNewScan} disabled={isCreatingFromImage || isDeactivating} />
              <ToolbarBtn icon={<RefreshCw className="h-4 w-4" />} label="Follow-Up" onClick={onFollowUpScan} disabled={isCreatingFromImage} />
              <ToolbarBtn icon={<ImagePlus className="h-4 w-4" />} label="Quick Photo" onClick={onNewPhotoClick} disabled={isCreatingFromImage || isDeactivating} />
              <ToolbarBtn icon={<Sparkles className="h-4 w-4" />} label="AI Assess" onClick={onAIAssess} />
              <ToolbarBtn icon={isFinalizing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />} label="Finalize" onClick={onFinalize} disabled={isFinalizing} variant="default" />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </TooltipProvider>
  );
};
