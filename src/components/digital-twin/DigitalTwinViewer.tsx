import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Stepper } from '@/components/ui/stepper';
import { Sparkles, ImageIcon, Camera, Scan, FileText, ChevronLeft, ChevronRight } from 'lucide-react';
import { useMobileDetection } from '@/hooks/useMobileDetection';
import { AssessmentPanel } from './AssessmentPanel';
import { SimulationPanel } from './SimulationPanel';
import { GuidedCaptureWizard } from './GuidedCaptureWizard';
import { TwinToolbar } from './components/TwinToolbar';
import { TwinCanvas } from './components/TwinCanvas';
import { ZonePanel } from './components/ZonePanel';
import { AddPinDialog, type NewPinState } from './components/AddPinDialog';
import { PinDetailDialog } from './components/PinDetailDialog';
import { HistoryPanel } from './components/HistoryPanel';
import { PatientImagesCard } from './components/ReferencePhotoCard';
import { FACE_ZONE_POSITIONS, SCALP_ZONE_POSITIONS } from './components/Scene3D';
import { supabase } from '@/integrations/supabase/client';
import {
  useDigitalTwin,
  FACIAL_ZONES,
  SCALP_ZONES,
  type DigitalTwinPin,
} from '@/hooks/useDigitalTwin';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger,
} from '@/components/ui/drawer';

interface DigitalTwinViewerProps {
  patientId: string;
  doctorId: string;
  clinicId?: string;
  sessionId?: string;
}

const STEPS = [
  { title: 'Capture', icon: Camera },
  { title: 'Map', icon: Scan },
  { title: 'Assess', icon: Sparkles },
  { title: 'Simulate', icon: ImageIcon },
  { title: 'Report', icon: FileText },
];

export const DigitalTwinViewer: React.FC<DigitalTwinViewerProps> = ({
  patientId, doctorId, clinicId, sessionId,
}) => {
  const { isMobile } = useMobileDetection();
  const {
    models, modelsLoading, assessments,
    createModel, createModelFromImage, createPin, createPinWithImage,
    deletePin, deactivateModel, finalizeSession, usePins,
  } = useDigitalTwin(patientId);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dermFileInputRef = useRef<HTMLInputElement>(null);
  const newPhotoInputRef = useRef<HTMLInputElement>(null);

  const [modelType, setModelType] = useState<'face' | 'scalp'>('face');
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [hoveredZone, setHoveredZone] = useState<string | null>(null);
  const [selectedPin, setSelectedPin] = useState<DigitalTwinPin | null>(null);
  const [addPinOpen, setAddPinOpen] = useState(false);
  const [newPin, setNewPin] = useState<NewPinState>({ label: '', pin_type: 'note', description: '', severity: '' });
  const [currentStep, setCurrentStep] = useState(1);
  const [patientImageUrls, setPatientImageUrls] = useState<string[]>([]);
  const [guidedCaptureOpen, setGuidedCaptureOpen] = useState(false);
  const [isFollowUp, setIsFollowUp] = useState(false);
  const [mobileZoneDrawerOpen, setMobileZoneDrawerOpen] = useState(false);

  const activeModel = models.find(m => m.model_type === modelType);
  const activeModelId = activeModel?.id || '';
  const pinsQuery = usePins(activeModelId);
  const pins = activeModel ? (pinsQuery.data || []) : [];
  const zones = modelType === 'face' ? FACIAL_ZONES : SCALP_ZONES;
  const selectedZoneLabel = zones.find(z => z.id === selectedZone)?.label;

  useEffect(() => {
    if (activeModel && currentStep === 1) setCurrentStep(2);
  }, [activeModel]);

  useEffect(() => {
    const loadPatientImages = async () => {
      const analysisType = modelType === 'face' ? 'skin_facial' : 'hair';
      const { data } = await supabase
        .from('analysis_results')
        .select('image_urls')
        .eq('patient_id', patientId)
        .eq('analysis_type', analysisType)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(5);

      const urlSet = new Set<string>();
      data?.forEach((row: any) => {
        if (row.image_urls && typeof row.image_urls === 'object') {
          Object.values(row.image_urls).forEach((url) => {
            if (typeof url === 'string' && url.startsWith('http')) urlSet.add(url);
          });
        }
      });
      if (activeModel?.source_image_urls && Array.isArray(activeModel.source_image_urls)) {
        activeModel.source_image_urls.forEach((url: any) => {
          if (typeof url === 'string' && url.startsWith('http')) urlSet.add(url);
        });
      }
      setPatientImageUrls(Array.from(urlSet));
    };
    if (patientId) loadPatientImages();
  }, [patientId, modelType, activeModel]);

  // --- Handlers ---
  const handleCreateFromPhoto = async (file: File, additionalFiles?: File[]) => {
    if (isFollowUp && activeModel) await deactivateModel.mutateAsync(activeModel.id);
    await createModelFromImage.mutateAsync({ patientId, doctorId, clinicId, modelType, file, additionalFiles });
    setIsFollowUp(false);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.size <= 10 * 1024 * 1024) handleCreateFromPhoto(file);
    e.target.value = '';
  };

  const handleGuidedCaptureComplete = async (photos: { stepId: string; file: File }[]) => {
    if (photos.length === 0) return;
    const frontPhoto = photos.find(p => p.stepId === 'front') || photos[0];
    const additionalPhotos = photos.filter(p => p.stepId !== frontPhoto.stepId).map(p => p.file);
    await handleCreateFromPhoto(frontPhoto.file, additionalPhotos);
    setGuidedCaptureOpen(false);
  };

  const handleNewPhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeModel) return;
    try {
      await deactivateModel.mutateAsync(activeModel.id);
      handleCreateFromPhoto(file);
    } catch { toast.error('Failed to deactivate current model'); }
    e.target.value = '';
  };

  const handleDermFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeModel || !selectedZone) return;
    if (file.size > 10 * 1024 * 1024) { toast.error('File too large (max 10MB)'); return; }
    const pos = (modelType === 'face' ? FACE_ZONE_POSITIONS : SCALP_ZONE_POSITIONS)[selectedZone] || [0, 0, 0];
    await createPinWithImage.mutateAsync({
      modelId: activeModel.id, patientId, doctorId, sessionId,
      zoneId: selectedZone, coordinates: { x: pos[0], y: pos[1], z: pos[2] },
      label: `Dermascope - ${selectedZoneLabel || selectedZone}`, file,
    });
    e.target.value = '';
  };

  const handleAddPin = async () => {
    if (!activeModel || !selectedZone || !newPin.label) return;
    const pos = (modelType === 'face' ? FACE_ZONE_POSITIONS : SCALP_ZONE_POSITIONS)[selectedZone] || [0, 0, 0];
    await createPin.mutateAsync({
      model_id: activeModel.id, patient_id: patientId, doctor_id: doctorId,
      session_id: sessionId || null, zone_id: selectedZone,
      x: pos[0], y: pos[1], z: pos[2],
      pin_type: newPin.pin_type, label: newPin.label,
      description: newPin.description || null, severity: newPin.severity || null,
      linked_analysis_id: null, linked_image_url: null, metadata: {},
    });
    setAddPinOpen(false);
    setNewPin({ label: '', pin_type: 'note', description: '', severity: '' });
  };

  const handleFinalizeSession = async () => {
    const simCount = assessments.filter(a => a.assessment_type === 'treatment_simulation').length;
    const assessCount = assessments.filter(a => a.assessment_type !== 'session_summary' && a.assessment_type !== 'treatment_simulation').length;
    await finalizeSession.mutateAsync({
      patientId, doctorId, sessionId, modelId: activeModelId || undefined,
      modelType, pinCount: pins.length, assessmentCount: assessCount, simulationCount: simCount,
    });
    setCurrentStep(5);
  };

  if (modelsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  const stepContentVariants = {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -8 },
  };

  return (
    <div className="flex flex-col h-full overflow-hidden gap-1.5">
      {/* Hidden file inputs */}
      <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleFileSelect} />
      <input ref={dermFileInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleDermFileSelect} />
      <input ref={newPhotoInputRef} type="file" accept="image/*" className="hidden" onChange={handleNewPhotoSelect} />

      {/* Compact header: Prev + Stepper + Toolbar + Next */}
      <div className="flex items-center gap-2 px-2 py-1.5 rounded-xl border border-border/50 bg-card/80 backdrop-blur-md shadow-sm shrink-0">
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          onClick={() => setCurrentStep(Math.max(1, currentStep - 1))}
          disabled={currentStep === 1}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>

        <div className="flex-1 min-w-0">
          <Stepper steps={STEPS} currentStep={currentStep} onStepClick={setCurrentStep} />
        </div>

        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          onClick={() => setCurrentStep(Math.min(5, currentStep + 1))}
          disabled={currentStep === 5}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Toolbar */}
      <div className="shrink-0">
        <TwinToolbar
          modelType={modelType}
          onModelTypeChange={(t) => { setModelType(t); setSelectedZone(null); }}
          hasActiveModel={!!activeModel}
          hasSelectedZone={!!selectedZone}
          onStartGuidedScan={() => setGuidedCaptureOpen(true)}
          onQuickPhotoClick={() => fileInputRef.current?.click()}
          onCreateEmpty={() => createModel.mutateAsync({
            patient_id: patientId, doctor_id: doctorId, clinic_id: clinicId || null,
            model_type: modelType, landmark_data: {}, mesh_data: {}, texture_url: null, source_image_urls: [],
          })}
          isCreatingFromImage={createModelFromImage.isPending}
          isCreatingEmpty={createModel.isPending}
          onAddPin={() => setAddPinOpen(true)}
          onDermascope={() => dermFileInputRef.current?.click()}
          isDermascoping={createPinWithImage.isPending}
          onNewScan={async () => {
            if (!activeModel) return;
            try { await deactivateModel.mutateAsync(activeModel.id); setIsFollowUp(false); setGuidedCaptureOpen(true); }
            catch { toast.error('Failed to deactivate current model'); }
          }}
          onFollowUpScan={() => { setIsFollowUp(true); setGuidedCaptureOpen(true); }}
          onNewPhotoClick={() => newPhotoInputRef.current?.click()}
          onAIAssess={() => setCurrentStep(3)}
          onFinalize={handleFinalizeSession}
          isFinalizing={finalizeSession.isPending}
          isDeactivating={deactivateModel.isPending}
        />
      </div>

      {/* Step Content — fills remaining space */}
      <div className="flex-1 min-h-0 overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            className="h-full"
            variants={stepContentVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={{ duration: 0.25 }}
          >
            {currentStep === 1 && (
              <TwinCanvas
                modelType={modelType}
                hasActiveModel={false}
                isCreatingFromImage={createModelFromImage.isPending}
                isMobile={isMobile}
                pins={[]}
                selectedZone={null}
                hoveredZone={null}
                onZoneClick={() => {}}
                onZoneHover={() => {}}
                onPinClick={() => {}}
                onSvgAddPin={() => {}}
                onStartGuidedScan={() => setGuidedCaptureOpen(true)}
              />
            )}

            {currentStep === 2 && (
              <div className={cn("grid gap-2 h-full", isMobile ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-3")}>
                <TwinCanvas
                  modelType={modelType}
                  hasActiveModel={!!activeModel}
                  isCreatingFromImage={createModelFromImage.isPending}
                  isMobile={isMobile}
                  pins={pins}
                  selectedZone={selectedZone}
                  hoveredZone={hoveredZone}
                  onZoneClick={setSelectedZone}
                  onZoneHover={setHoveredZone}
                  onPinClick={setSelectedPin}
                  onSvgAddPin={(zoneId) => { setSelectedZone(zoneId); setAddPinOpen(true); }}
                  onStartGuidedScan={() => setGuidedCaptureOpen(true)}
                  referenceImageUrl={activeModel?.texture_url}
                />
                {/* Desktop: side panel. Mobile: zone chips + drawer */}
                {isMobile ? (
                  <div>
                    <ZonePanel
                      zones={zones} pins={pins}
                      selectedZone={selectedZone} selectedZoneLabel={selectedZoneLabel}
                      onZoneSelect={setSelectedZone} onPinClick={setSelectedPin}
                      onAddPin={() => setAddPinOpen(true)}
                      onDermascope={() => dermFileInputRef.current?.click()}
                    />
                    {selectedZone && (
                      <Drawer open={mobileZoneDrawerOpen} onOpenChange={setMobileZoneDrawerOpen}>
                        <DrawerTrigger asChild>
                          <Button size="sm" variant="outline" className="w-full mt-2" onClick={() => setMobileZoneDrawerOpen(true)}>
                            View Zone Details
                          </Button>
                        </DrawerTrigger>
                        <DrawerContent>
                          <DrawerHeader>
                            <DrawerTitle className="text-sm">{selectedZoneLabel}</DrawerTitle>
                          </DrawerHeader>
                          <div className="px-4 pb-6">
                            <ZonePanel
                              zones={zones} pins={pins}
                              selectedZone={selectedZone} selectedZoneLabel={selectedZoneLabel}
                              onZoneSelect={(z) => { setSelectedZone(z); if (!z) setMobileZoneDrawerOpen(false); }}
                              onPinClick={(pin) => { setSelectedPin(pin); setMobileZoneDrawerOpen(false); }}
                              onAddPin={() => { setAddPinOpen(true); setMobileZoneDrawerOpen(false); }}
                              onDermascope={() => { dermFileInputRef.current?.click(); setMobileZoneDrawerOpen(false); }}
                            />
                          </div>
                        </DrawerContent>
                      </Drawer>
                    )}
                  </div>
                ) : (
                  <Card className="border-border/50 overflow-hidden flex flex-col">
                    <CardContent className="p-3 flex-1 min-h-0 overflow-hidden">
                      <ZonePanel
                        zones={zones} pins={pins}
                        selectedZone={selectedZone} selectedZoneLabel={selectedZoneLabel}
                        onZoneSelect={setSelectedZone} onPinClick={setSelectedPin}
                        onAddPin={() => setAddPinOpen(true)}
                        onDermascope={() => dermFileInputRef.current?.click()}
                      />
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {currentStep === 3 && (
              <div className={cn("grid gap-2 h-full overflow-auto", isMobile ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-3")}>
                <div className="lg:col-span-2">
                  <Card className="border-border/50">
                    <CardContent className="p-3 sm:p-4">
                      <AssessmentPanel
                        patientId={patientId} doctorId={doctorId} sessionId={sessionId}
                        modelId={activeModelId || undefined} modelType={modelType}
                        assessments={assessments} onAssessmentCreated={() => {}}
                        patientImageUrls={patientImageUrls}
                      />
                    </CardContent>
                  </Card>
                </div>
                <PatientImagesCard imageUrls={patientImageUrls} />
              </div>
            )}

            {currentStep === 4 && (
              <div className={cn("grid gap-2 h-full overflow-auto", isMobile ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-3")}>
                <div className="lg:col-span-2">
                  <Card className="border-border/50">
                    <CardContent className="p-3 sm:p-4">
                      <SimulationPanel
                        patientId={patientId} doctorId={doctorId} sessionId={sessionId}
                        modelId={activeModelId || undefined} modelType={modelType}
                        assessments={assessments} onSimulationCreated={() => {}}
                        patientImageUrls={patientImageUrls}
                      />
                    </CardContent>
                  </Card>
                </div>
                <PatientImagesCard imageUrls={patientImageUrls} />
              </div>
            )}

            {currentStep === 5 && (
              <Card className="border-border/50 h-full overflow-auto">
                <CardContent className="p-4 sm:p-6">
                  <HistoryPanel patientId={patientId} models={models} assessments={assessments} />
                </CardContent>
              </Card>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Guided Capture Wizard */}
      <GuidedCaptureWizard
        open={guidedCaptureOpen}
        onClose={() => { setGuidedCaptureOpen(false); setIsFollowUp(false); }}
        onComplete={handleGuidedCaptureComplete}
        modelType={modelType}
        previousTextureUrl={isFollowUp ? activeModel?.texture_url : null}
        isProcessing={createModelFromImage.isPending}
      />

      {/* Dialogs */}
      <AddPinDialog
        open={addPinOpen}
        onOpenChange={setAddPinOpen}
        zoneLabel={selectedZoneLabel}
        newPin={newPin}
        onNewPinChange={setNewPin}
        onSubmit={handleAddPin}
        isSubmitting={createPin.isPending}
      />

      <PinDetailDialog
        pin={selectedPin}
        onClose={() => setSelectedPin(null)}
        onDelete={async (pin) => { await deletePin.mutateAsync({ id: pin.id, modelId: pin.model_id }); setSelectedPin(null); }}
        isDeleting={deletePin.isPending}
        zones={zones}
      />
    </div>
  );
};
