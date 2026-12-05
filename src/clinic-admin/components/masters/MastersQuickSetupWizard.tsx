import { useState } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Stepper } from '@/components/ui/stepper';
import { Badge } from '@/components/ui/badge';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import {
  ListTree, Stethoscope, Pill, Activity, MapPin, Monitor,
  ArrowLeft, ArrowRight, Check, SkipForward, Sparkles, Loader2,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface MastersQuickSetupWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNavigateToTab: (group: string, tab: string) => void;
  counts?: Record<string, number>;
}

const steps = [
  {
    title: 'Categories',
    icon: ListTree,
    masterType: 'treatment_category',
    tabGroup: 'Clinical',
    tabKey: 'treatcats',
    description: 'Set up treatment categories to organize your procedures (e.g., Skin, Hair, Body).',
    countKey: 'treatCats',
  },
  {
    title: 'Procedures',
    icon: Stethoscope,
    masterType: 'procedure',
    tabGroup: 'Clinical',
    tabKey: 'procedures',
    description: 'Add your clinic procedures with pricing, duration, and scan requirements.',
    countKey: 'procedures',
  },
  {
    title: 'Medicines',
    icon: Pill,
    masterType: 'medicine',
    tabGroup: 'Pharmacy',
    tabKey: 'medicines',
    description: 'Add medicines your clinic prescribes. AI can auto-fill drug details.',
    countKey: 'medicines',
  },
  {
    title: 'Lab Tests',
    icon: Activity,
    masterType: 'lab_test',
    tabGroup: 'Clinical',
    tabKey: 'lab',
    description: 'Configure lab tests your clinic orders or refers.',
    countKey: 'labTests',
  },
  {
    title: 'Service Areas',
    icon: MapPin,
    masterType: 'service_area',
    tabGroup: 'Clinical',
    tabKey: 'areas',
    description: 'Define body regions and treatment zones (e.g., Full Face, Scalp, Arms).',
    countKey: 'serviceAreas',
  },
  {
    title: 'Devices',
    icon: Monitor,
    masterType: 'device',
    tabGroup: 'Operations',
    tabKey: 'devices',
    description: 'Register your clinic equipment and devices.',
    countKey: 'devices',
  },
];

const SEED_TYPES = ['treatment_category', 'procedure', 'medicine', 'lab_test', 'service_area', 'device'] as const;

export function MastersQuickSetupWizard({
  open,
  onOpenChange,
  onNavigateToTab,
  counts = {},
}: MastersQuickSetupWizardProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [isSeeding, setIsSeeding] = useState(false);
  const step = steps[currentStep - 1];
  const count = counts[step.countKey] ?? 0;
  const isLast = currentStep === steps.length;

  const handleGoToMaster = () => {
    onOpenChange(false);
    onNavigateToTab(step.tabGroup, step.tabKey);
  };

  const handleAiGenerated = (_data: Record<string, any>) => {
    handleGoToMaster();
  };

  const handleSeedAll = async () => {
    setIsSeeding(true);
    try {
      let successCount = 0;
      for (const masterType of SEED_TYPES) {
        try {
          const { data, error } = await supabase.functions.invoke('ai-generate-master-data', {
            body: {
              master_type: masterType,
              hint: 'Generate a standard starter pack for a dermatology and aesthetics clinic. Include the most common items.',
            },
          });
          if (!error && data?.success) successCount++;
        } catch {
          // Continue with other types
        }
      }
      toast.success(`Seeded ${successCount}/${SEED_TYPES.length} master categories with sample data`);
      onOpenChange(false);
    } catch (e: any) {
      toast.error('Seed failed: ' + e.message);
    } finally {
      setIsSeeding(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Quick Setup Wizard</DialogTitle>
          <DialogDescription>
            Set up essential master data in {steps.length} easy steps. You can skip any step.
          </DialogDescription>
        </DialogHeader>

        {/* Seed All Banner */}
        <div className="border border-dashed border-primary/40 rounded-lg p-3 bg-primary/5 flex items-center justify-between">
          <div className="min-w-0">
            <p className="text-sm font-medium">Aesthetics Starter Pack</p>
            <p className="text-xs text-muted-foreground">Auto-fill all {steps.length} categories with common dermatology & aesthetics data</p>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={handleSeedAll}
            disabled={isSeeding}
            className="gap-1.5 border-primary/50 text-primary hover:bg-primary/10 shrink-0"
          >
            {isSeeding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            {isSeeding ? 'Seeding...' : 'Seed All'}
          </Button>
        </div>

        {/* Stepper */}
        <Stepper steps={steps} currentStep={currentStep} className="my-4" />

        {/* Current step content */}
        <div className="border rounded-lg p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <step.icon className="h-5 w-5 text-primary" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold">{step.title}</h3>
                {count > 0 && (
                  <Badge variant="secondary" className="text-xs gap-1">
                    <Check className="h-3 w-3" />
                    {count} configured
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground mt-1">{step.description}</p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={handleGoToMaster}>
              {count > 0 ? 'Manage' : 'Set Up Now'}
            </Button>
            <AiGenerateButton
              masterType={step.masterType}
              onGenerated={handleAiGenerated}
              buttonLabel="AI Auto-Fill"
              placeholder={`Describe ${step.title.toLowerCase()} to generate...`}
            />
          </div>
        </div>

        <DialogFooter className="flex-row justify-between sm:justify-between">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentStep(s => s - 1)}
            disabled={currentStep === 1}
            className="gap-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Button>
          <div className="flex gap-2">
            {!isLast && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCurrentStep(s => s + 1)}
                className="gap-1 text-muted-foreground"
              >
                <SkipForward className="h-3.5 w-3.5" />
                Skip
              </Button>
            )}
            {isLast ? (
              <Button size="sm" onClick={() => onOpenChange(false)} className="gap-1">
                <Check className="h-3.5 w-3.5" />
                Finish
              </Button>
            ) : (
              <Button size="sm" onClick={() => setCurrentStep(s => s + 1)} className="gap-1">
                Next
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
