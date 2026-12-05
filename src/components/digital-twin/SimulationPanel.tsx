import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Loader2, Wand2, Clock, ChevronDown, ChevronUp, ImageIcon } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { BeforeAfterSlider } from './BeforeAfterSlider';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { type AestheticsAssessment } from '@/hooks/useDigitalTwin';
import { useAssessmentTypes } from '@/hooks/useAssessmentTypes';
import { useMobileDetection } from '@/hooks/useMobileDetection';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface SimulationPanelProps {
  patientId: string;
  doctorId: string;
  sessionId?: string;
  modelId?: string;
  modelType: 'face' | 'scalp';
  assessments: AestheticsAssessment[];
  onSimulationCreated: () => void;
  patientImageUrls: string[];
}

export const SimulationPanel: React.FC<SimulationPanelProps> = ({
  patientId, doctorId, sessionId, modelId, modelType,
  assessments, onSimulationCreated, patientImageUrls,
}) => {
  const [selectedType, setSelectedType] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [expandedSim, setExpandedSim] = useState<string | null>(null);
  const [selectedImageUrl, setSelectedImageUrl] = useState('');
  const [selectedZones, setSelectedZones] = useState<string[]>([]);
  const [selectedVolume, setSelectedVolume] = useState('');
  const [selectedAreas, setSelectedAreas] = useState<string[]>([]);
  const [transplantArea, setTransplantArea] = useState('frontal hairline');
  const [transplantDensity, setTransplantDensity] = useState('');
  const [agingYears, setAgingYears] = useState([10]);
  const [agingWithTreatment, setAgingWithTreatment] = useState(false);
  const [paramsOpen, setParamsOpen] = useState(true);
  const { isMobile } = useMobileDetection();

  const { simulationTypes, isLoading: typesLoading } = useAssessmentTypes();

  const filteredTypes = simulationTypes.filter(
    t => t.category === 'both' || t.category === modelType
  );

  const currentTypeRecord = simulationTypes.find(t => t.type_key === selectedType);
  const schema = currentTypeRecord?.parameters_schema || {};

  const handleTypeChange = (typeKey: string) => {
    setSelectedType(typeKey);
    const record = simulationTypes.find(t => t.type_key === typeKey);
    const params = record?.parameters_schema || {};
    if (params.zones?.length) setSelectedZones([params.zones[0]]);
    if (params.volume_options?.length) setSelectedVolume(params.volume_options[1] || params.volume_options[0]);
    if (params.areas?.length) setSelectedAreas([params.areas[0]]);
    if (params.density_options?.length) setTransplantDensity(params.density_options[2]?.value || params.density_options[0]?.value);
    if (params.default_years) setAgingYears([params.default_years]);
  };

  const simulationAssessments = useMemo(() =>
    assessments.filter(a => a.assessment_type.startsWith('simulation_'))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [assessments]
  );

  const buildParameters = () => {
    switch (selectedType) {
      case 'filler': return { zones: selectedZones, volume: selectedVolume };
      case 'botox': return { areas: selectedAreas };
      case 'transplant': return { area: transplantArea, density: transplantDensity };
      case 'aging': return { years: agingYears[0], withTreatment: agingWithTreatment };
      default: return {};
    }
  };

  const handleGenerate = async () => {
    const imageUrl = selectedImageUrl || patientImageUrls[0];
    if (!imageUrl) { toast.error('No patient image available for simulation'); return; }
    if (!selectedType) { toast.error('Select a simulation type'); return; }
    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('treatment-simulation', {
        body: { patientId, doctorId, sessionId, modelId, simulationType: selectedType, imageUrl, parameters: buildParameters() },
      });
      if (error) throw error;
      if (data?.error) {
        if (data.error.includes('Rate limit') || data.error.includes('credits')) { toast.error(data.error); return; }
        throw new Error(data.error);
      }
      toast.success('Simulation generated successfully');
      onSimulationCreated();
    } catch (err: any) {
      console.error('Simulation error:', err);
      toast.error(err.message || 'Failed to generate simulation');
    } finally { setIsGenerating(false); }
  };

  const toggleItem = (item: string, current: string[], setter: (v: string[]) => void) => {
    setter(current.includes(item) ? current.filter(z => z !== item) : [...current, item]);
  };

  const getSimLabel = (type: string) => {
    const key = type.replace('simulation_', '');
    const t = simulationTypes.find(s => s.type_key === key);
    return t ? `${t.icon} ${t.label}` : type;
  };

  const renderParameterControls = () => {
    if (!currentTypeRecord) return null;

    const content = (() => {
      if (schema.zones && schema.volume_options) {
        return (
          <div className="space-y-2">
            <Label className="text-xs">Target Zones</Label>
            <div className="flex flex-wrap gap-1">
              {(schema.zones as string[]).map((zone: string) => (
                <Badge key={zone} variant={selectedZones.includes(zone) ? 'default' : 'outline'} className="cursor-pointer text-xs" onClick={() => toggleItem(zone, selectedZones, setSelectedZones)}>{zone}</Badge>
              ))}
            </div>
            <div>
              <Label className="text-xs">Volume</Label>
              <Select value={selectedVolume} onValueChange={setSelectedVolume}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(schema.volume_options as string[]).map((v: string) => (<SelectItem key={v} value={v}>{v}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
          </div>
        );
      }
      if (schema.areas) {
        return (
          <div>
            <Label className="text-xs">Target Areas</Label>
            <div className="flex flex-wrap gap-1 mt-1">
              {(schema.areas as string[]).map((area: string) => (
                <Badge key={area} variant={selectedAreas.includes(area) ? 'default' : 'outline'} className="cursor-pointer text-xs" onClick={() => toggleItem(area, selectedAreas, setSelectedAreas)}>{area}</Badge>
              ))}
            </div>
          </div>
        );
      }
      if (schema.density_options) {
        return (
          <div className="space-y-2">
            <div>
              <Label className="text-xs">Target Area</Label>
              <Input value={transplantArea} onChange={(e) => setTransplantArea(e.target.value)} className="h-8 text-xs" placeholder="e.g., frontal hairline and crown" />
            </div>
            <div>
              <Label className="text-xs">Graft Density</Label>
              <Select value={transplantDensity} onValueChange={setTransplantDensity}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(schema.density_options as { value: string; label: string }[]).map((opt) => (<SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
          </div>
        );
      }
      if (schema.min_years != null) {
        return (
          <div className="space-y-2">
            <div>
              <Label className="text-xs">Years: {agingYears[0]}</Label>
              <Slider value={agingYears} onValueChange={setAgingYears} min={schema.min_years as number} max={schema.max_years as number} step={1} className="mt-2" />
            </div>
            <div className="flex gap-1">
              <Badge variant={!agingWithTreatment ? 'default' : 'outline'} className="cursor-pointer text-xs" onClick={() => setAgingWithTreatment(false)}>Without Treatment</Badge>
              <Badge variant={agingWithTreatment ? 'default' : 'outline'} className="cursor-pointer text-xs" onClick={() => setAgingWithTreatment(true)}>With Treatment</Badge>
            </div>
          </div>
        );
      }
      return null;
    })();

    if (!content) return null;

    // Mobile: collapsible accordion
    if (isMobile) {
      return (
        <Collapsible open={paramsOpen} onOpenChange={setParamsOpen}>
          <CollapsibleTrigger className="flex items-center justify-between w-full text-xs font-medium text-muted-foreground py-1.5">
            Parameters
            {paramsOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-1">{content}</CollapsibleContent>
        </Collapsible>
      );
    }

    return (
      <div className="p-3 rounded-lg border border-border/50 bg-muted/20">
        <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-2">Parameters</p>
        {content}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Generator */}
      <Card variant="minimal" padding="sm">
        <CardHeader className="p-3 pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Wand2 className="h-4 w-4 text-primary" />
            Treatment Simulation
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 pt-0 space-y-3">
          {/* Image selector */}
          {patientImageUrls.length > 0 && (
            <div>
              <Label className="text-xs mb-1 block">Source Photo</Label>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {patientImageUrls.slice(0, 6).map((url, i) => (
                  <button
                    key={i}
                    onClick={() => setSelectedImageUrl(url)}
                    className={cn(
                      "shrink-0 w-12 h-12 rounded-md overflow-hidden border-2 transition-all",
                      (selectedImageUrl || patientImageUrls[0]) === url
                        ? 'border-primary shadow-sm'
                        : 'border-border/50 hover:border-primary/50'
                    )}
                  >
                    <img src={url} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {patientImageUrls.length === 0 && (
            <div className="text-xs text-muted-foreground bg-muted/50 rounded-md p-3 text-center">
              <ImageIcon className="h-5 w-5 mx-auto mb-1 opacity-40" />
              No patient photos available. Run an AI analysis first to capture images.
            </div>
          )}

          {/* Simulation type — visual cards */}
          <div>
            <Label className="text-xs mb-1.5 block">Simulation Type</Label>
            <div className={cn("grid gap-1.5", isMobile ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3")}>
              {typesLoading ? (
                <div className="col-span-full text-center py-3">
                  <Loader2 className="h-4 w-4 animate-spin mx-auto text-muted-foreground" />
                </div>
              ) : (
                filteredTypes.map((t, i) => (
                  <motion.button
                    key={t.type_key}
                    onClick={() => handleTypeChange(t.type_key)}
                    className={cn(
                      "flex items-center gap-2 p-2.5 rounded-lg border text-left transition-all",
                      selectedType === t.type_key
                        ? "border-primary bg-primary/5 shadow-sm"
                        : "border-border/50 hover:border-border hover:bg-accent/30"
                    )}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                  >
                    <span className="text-base">{t.icon}</span>
                    <span className="text-xs font-medium">{t.label}</span>
                  </motion.button>
                ))
              )}
            </div>
          </div>

          {/* Dynamic parameter controls */}
          {selectedType && renderParameterControls()}

          <Button onClick={handleGenerate} disabled={isGenerating || !selectedType || patientImageUrls.length === 0} className="w-full" size="sm">
            {isGenerating ? (
              <><Loader2 className="h-4 w-4 animate-spin mr-1" /> Generating (~15s)...</>
            ) : (
              <><Wand2 className="h-4 w-4 mr-1" /> Generate Preview</>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Simulation History */}
      {simulationAssessments.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
            <Clock className="h-3 w-3" />
            Previous Simulations ({simulationAssessments.length})
          </p>
          {simulationAssessments.map((sim, i) => {
            const data = sim.assessment_data as any;
            const isExpanded = expandedSim === sim.id;
            return (
              <motion.div
                key={sim.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
              >
                <Card variant="minimal" padding="none">
                  <button
                    onClick={() => setExpandedSim(isExpanded ? null : sim.id)}
                    className="w-full flex items-center gap-2 p-3 text-left hover:bg-accent/30 transition-colors rounded-lg"
                  >
                    <span className="text-sm flex-1">{getSimLabel(sim.assessment_type)}</span>
                    <span className="text-xs text-muted-foreground">{format(new Date(sim.created_at), 'MMM d, HH:mm')}</span>
                    {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                  </button>
                  {isExpanded && data && (
                    <div className="px-3 pb-3 space-y-3">
                      {data.source_image_url && data.generated_image_url ? (
                        <BeforeAfterSlider beforeUrl={data.source_image_url} afterUrl={data.generated_image_url} />
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <p className="text-xs text-muted-foreground mb-1 text-center">Before</p>
                            {data.source_image_url ? (
                              <img src={data.source_image_url} alt="Before" className="w-full rounded-md object-cover aspect-square border border-border/50" />
                            ) : (
                              <div className="w-full rounded-md aspect-square bg-muted flex items-center justify-center"><ImageIcon className="h-6 w-6 text-muted-foreground/40" /></div>
                            )}
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground mb-1 text-center">After</p>
                            {data.generated_image_url ? (
                              <img src={data.generated_image_url} alt="Simulation" className="w-full rounded-md object-cover aspect-square border border-primary/30" />
                            ) : (
                              <div className="w-full rounded-md aspect-square bg-muted flex items-center justify-center"><ImageIcon className="h-6 w-6 text-muted-foreground/40" /></div>
                            )}
                          </div>
                        </div>
                      )}
                      {data.parameters && Object.keys(data.parameters).length > 0 && (
                        <div className="text-xs text-muted-foreground bg-muted/30 rounded-md p-2">
                          <p className="font-medium mb-1">Parameters:</p>
                          {Object.entries(data.parameters).map(([k, v]) => (
                            <p key={k}><span className="capitalize">{k.replace(/([A-Z])/g, ' $1')}</span>: {Array.isArray(v) ? (v as string[]).join(', ') : String(v)}</p>
                          ))}
                        </div>
                      )}
                      {data.ai_notes && <p className="text-xs text-muted-foreground italic">{data.ai_notes}</p>}
                    </div>
                  )}
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};
