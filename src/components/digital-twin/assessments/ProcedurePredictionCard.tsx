import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sparkles, Syringe, Zap, ShieldAlert, Heart } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BotoxPrediction {
  zone_id: string;
  zone_label: string;
  units: number;
  product_suggestion: string;
  priority: 'essential' | 'recommended' | 'optional' | string;
  rationale: string;
}

interface FillerPrediction {
  zone_id: string;
  zone_label: string;
  filler_cc: number;
  filler_type: string;
  product_suggestion: string;
  injection_depth: string;
  priority: 'essential' | 'recommended' | 'optional' | string;
  rationale: string;
}

interface OtherProcedurePrediction {
  procedure_name: string;
  target_area: string;
  session_count: number;
  priority: 'essential' | 'recommended' | 'optional' | string;
  rationale: string;
}

interface ProcedurePredictionData {
  overall_aesthetic_score: number;
  clinical_summary: string;
  botox: BotoxPrediction[];
  fillers: FillerPrediction[];
  other_procedures: OtherProcedurePrediction[];
  pre_post_care_recommendations: string[];
}

export const ProcedurePredictionCard: React.FC<{ data: Partial<ProcedurePredictionData> }> = ({ data }) => {
  const [activeTab, setActiveTab] = useState<'all' | 'botox' | 'fillers' | 'other'>('all');
  
  const botoxList = data?.botox || [];
  const fillersList = data?.fillers || [];
  const otherList = data?.other_procedures || [];
  const careList = data?.pre_post_care_recommendations || [];

  const totalBotoxUnits = botoxList.reduce((sum, item) => sum + (item.units || 0), 0);
  const totalFillerCC = fillersList.reduce((sum, item) => sum + (item.filler_cc || 0), 0);

  const getPriorityBadge = (priority: string) => {
    const p = priority?.toLowerCase();
    if (p === 'essential') {
      return <Badge className="bg-rose-500/10 text-rose-500 border border-rose-500/20 hover:bg-rose-500/20 text-[10px] font-medium uppercase tracking-wider">Essential</Badge>;
    }
    if (p === 'recommended') {
      return <Badge className="bg-amber-500/10 text-amber-500 border border-amber-500/20 hover:bg-amber-500/20 text-[10px] font-medium uppercase tracking-wider">Recommended</Badge>;
    }
    return <Badge className="bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 hover:bg-emerald-500/20 text-[10px] font-medium uppercase tracking-wider">Optional</Badge>;
  };

  const getScoreColor = (score: number) => {
    if (score >= 85) return 'text-scoring-excellent';
    if (score >= 70) return 'text-scoring-good';
    if (score >= 50) return 'text-scoring-average';
    return 'text-scoring-poor';
  };

  return (
    <div className="space-y-4">
      {/* Aesthetics Score and Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <Card variant="minimal" className="md:col-span-1 bg-gradient-to-br from-primary/5 via-transparent to-transparent">
          <CardContent className="p-4 flex flex-col items-center justify-center text-center h-full min-h-[110px]">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">Aesthetic Harmony</span>
            <div className={cn("text-3xl font-extrabold my-1", getScoreColor(data?.overall_aesthetic_score ?? 0))}>
              {data?.overall_aesthetic_score ?? 0}%
            </div>
            <span className="text-[10px] text-muted-foreground">Overall Symmetry & Ratio</span>
          </CardContent>
        </Card>

        <Card variant="minimal" className="md:col-span-3">
          <CardContent className="p-4 h-full flex flex-col justify-between">
            <div>
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Plan Summary</span>
              <p className="text-xs text-foreground/90 mt-1 leading-relaxed">{data?.clinical_summary || 'No summary available'}</p>
            </div>
            <div className="flex flex-wrap gap-4 mt-3 pt-3 border-t border-border/40">
              {totalBotoxUnits > 0 && (
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-indigo-500" />
                  <span className="text-xs font-medium text-muted-foreground">Botox: <strong className="text-foreground">{totalBotoxUnits} Units</strong></span>
                </div>
              )}
              {totalFillerCC > 0 && (
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-pink-500" />
                  <span className="text-xs font-medium text-muted-foreground">Fillers: <strong className="text-foreground">{totalFillerCC} CC</strong></span>
                </div>
              )}
              {otherList.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  <span className="text-xs font-medium text-muted-foreground">Other: <strong className="text-foreground">{otherList.length} Procedures</strong></span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter Tabs */}
      <div className="flex border-b border-border/50 pb-1 gap-1">
        <Button 
          type="button"
          variant={activeTab === 'all' ? 'default' : 'ghost'} 
          size="sm" 
          onClick={() => setActiveTab('all')}
          className="h-8 text-xs px-3"
        >
          <Sparkles className="h-3.5 w-3.5 mr-1" />
          All Predictions
        </Button>
        <Button 
          type="button"
          variant={activeTab === 'botox' ? 'default' : 'ghost'} 
          size="sm" 
          onClick={() => setActiveTab('botox')}
          className={cn("h-8 text-xs px-3", botoxList.length === 0 && "opacity-50")}
          disabled={botoxList.length === 0}
        >
          <Zap className="h-3.5 w-3.5 mr-1 text-indigo-400" />
          Botox ({botoxList.length})
        </Button>
        <Button 
          type="button"
          variant={activeTab === 'fillers' ? 'default' : 'ghost'} 
          size="sm" 
          onClick={() => setActiveTab('fillers')}
          className={cn("h-8 text-xs px-3", fillersList.length === 0 && "opacity-50")}
          disabled={fillersList.length === 0}
        >
          <Syringe className="h-3.5 w-3.5 mr-1 text-pink-400" />
          Fillers ({fillersList.length})
        </Button>
        <Button 
          type="button"
          variant={activeTab === 'other' ? 'default' : 'ghost'} 
          size="sm" 
          onClick={() => setActiveTab('other')}
          className={cn("h-8 text-xs px-3", otherList.length === 0 && "opacity-50")}
          disabled={otherList.length === 0}
        >
          <Heart className="h-3.5 w-3.5 mr-1 text-emerald-400" />
          Other ({otherList.length})
        </Button>
      </div>

      {/* Predictions Content */}
      <div className="space-y-3">
        {/* Botox Section */}
        {(activeTab === 'all' || activeTab === 'botox') && botoxList.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-indigo-500 dark:text-indigo-400 flex items-center gap-1.5 tracking-wider uppercase">
              <Zap className="h-3.5 w-3.5" /> Botox & Neurotoxin Plan
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {botoxList.map((item, idx) => (
                <div key={`botox-${idx}`} className="p-3 rounded-lg border border-indigo-500/10 bg-indigo-500/[0.02] hover:bg-indigo-500/[0.04] transition-colors flex flex-col justify-between gap-2 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-foreground">{item.zone_label}</span>
                      <p className="text-[10px] text-muted-foreground mt-0.5">Product: {item.product_suggestion}</p>
                    </div>
                    <div className="text-right flex flex-col items-end gap-1">
                      <span className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400">{item.units} Units</span>
                      {getPriorityBadge(item.priority)}
                    </div>
                  </div>
                  <div className="text-[11px] text-muted-foreground leading-relaxed bg-background/50 p-2 rounded border border-border/30 italic">
                    {item.rationale}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Fillers Section */}
        {(activeTab === 'all' || activeTab === 'fillers') && fillersList.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-border/20">
            <h4 className="text-xs font-semibold text-pink-500 dark:text-pink-400 flex items-center gap-1.5 tracking-wider uppercase">
              <Syringe className="h-3.5 w-3.5" /> Dermal Filler Plan
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {fillersList.map((item, idx) => (
                <div key={`filler-${idx}`} className="p-3 rounded-lg border border-pink-500/10 bg-pink-500/[0.02] hover:bg-pink-500/[0.04] transition-colors flex flex-col justify-between gap-2 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-foreground">{item.zone_label}</span>
                      <p className="text-[10px] text-muted-foreground mt-0.5">Product: {item.product_suggestion} ({item.filler_type})</p>
                      <p className="text-[9px] text-muted-foreground/80">Depth: <span className="capitalize">{item.injection_depth}</span></p>
                    </div>
                    <div className="text-right flex flex-col items-end gap-1">
                      <span className="text-sm font-extrabold text-pink-600 dark:text-pink-400">{item.filler_cc} CC</span>
                      {getPriorityBadge(item.priority)}
                    </div>
                  </div>
                  <div className="text-[11px] text-muted-foreground leading-relaxed bg-background/50 p-2 rounded border border-border/30 italic">
                    {item.rationale}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Other Procedures Section */}
        {(activeTab === 'all' || activeTab === 'other') && otherList.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-border/20">
            <h4 className="text-xs font-semibold text-emerald-500 dark:text-emerald-400 flex items-center gap-1.5 tracking-wider uppercase">
              <Heart className="h-3.5 w-3.5" /> Other Aesthetic Procedures
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {otherList.map((item, idx) => (
                <div key={`other-${idx}`} className="p-3 rounded-lg border border-emerald-500/10 bg-emerald-500/[0.02] hover:bg-emerald-500/[0.04] transition-colors flex flex-col justify-between gap-2 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-foreground">{item.procedure_name}</span>
                      <p className="text-[10px] text-muted-foreground mt-0.5">Target Area: {item.target_area}</p>
                    </div>
                    <div className="text-right flex flex-col items-end gap-1">
                      <span className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">{item.session_count} Session{item.session_count !== 1 ? 's' : ''}</span>
                      {getPriorityBadge(item.priority)}
                    </div>
                  </div>
                  <div className="text-[11px] text-muted-foreground leading-relaxed bg-background/50 p-2 rounded border border-border/30 italic">
                    {item.rationale}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Pre & Post Care Instructions */}
      {careList.length > 0 && (
        <Card variant="minimal" className="mt-4 border-amber-500/10 bg-amber-500/[0.01]">
          <CardContent className="p-4 space-y-2">
            <h4 className="text-xs font-semibold text-amber-500 flex items-center gap-1.5 uppercase tracking-wider">
              <ShieldAlert className="h-4 w-4" /> Pre & Post Care Instructions
            </h4>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1.5 text-xs text-foreground/90 pl-1">
              {careList.map((tip, idx) => (
                <li key={`care-${idx}`} className="flex items-start gap-2">
                  <span className="mt-1 w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
