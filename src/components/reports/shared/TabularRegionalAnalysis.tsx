import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Eye, Heart, TrendingUp, Shield, 
  AlertTriangle, Droplets, Zap, Brain 
} from 'lucide-react';
import { 
  getNumericValue, 
  getStringValue, 
  getArrayValue, 
  getSeverityColor, 
  getSeverityBg,
  fadeInUp 
} from '@/utils/reportUtils';

interface RegionData {
  key: string;
  title: string;
  analysis: any;
  icon: React.ReactNode;
}

interface TabularRegionalAnalysisProps {
  regions: RegionData[];
}

export const TabularRegionalAnalysis: React.FC<TabularRegionalAnalysisProps> = ({ regions }) => {
  const [activeTab, setActiveTab] = useState(regions[0]?.key || '');

  const renderRegionContent = (region: RegionData) => {
    if (!region.analysis || typeof region.analysis !== 'object') {
      return (
        <Card className="border-2 border-dashed border-gray-300 bg-gray-50/50">
          <CardContent className="p-6 text-center">
            <div className="text-gray-400 mb-3">{region.icon}</div>
            <h3 className="font-medium text-gray-500 mb-2">{region.title}</h3>
            <p className="text-sm text-gray-400">No analysis data available</p>
          </CardContent>
        </Card>
      );
    }

    const healthScore = region.analysis.healthScore || 0;
    const metrics = region.analysis.metrics || {};
    
    // Extract AI-generated scores and rationales
    const redness = metrics.redness || {};
    const texture = metrics.texture || {};
    const hydration = metrics.hydration || {};
    const poreVisibility = metrics.poreVisibility || {};
    const acneScore = metrics.acneScore || {};
    const primaryDiagnosis = metrics.primaryDiagnosis || {};

    // Extract detailed descriptions from new data structure
    const skinAspects = [
      { key: 'texture', label: 'Texture Quality', icon: Zap, color: 'text-green-600', bgColor: 'bg-green-50', borderColor: 'border-green-200' },
      { key: 'pores', label: 'Pore Analysis', icon: Eye, color: 'text-purple-600', bgColor: 'bg-purple-50', borderColor: 'border-purple-200' },
      { key: 'hydration', label: 'Hydration Status', icon: Droplets, color: 'text-blue-600', bgColor: 'bg-blue-50', borderColor: 'border-blue-200' },
      { key: 'redness', label: 'Redness Analysis', icon: Heart, color: 'text-red-600', bgColor: 'bg-red-50', borderColor: 'border-red-200' },
      { key: 'acne', label: 'Acne Assessment', icon: AlertTriangle, color: 'text-orange-600', bgColor: 'bg-orange-50', borderColor: 'border-orange-200' },
      { key: 'pigmentation', label: 'Pigmentation', icon: Shield, color: 'text-amber-600', bgColor: 'bg-amber-50', borderColor: 'border-amber-200' },
      { key: 'sebum', label: 'Oil/Sebum Analysis', icon: Droplets, color: 'text-yellow-600', bgColor: 'bg-yellow-50', borderColor: 'border-yellow-200' },
      { key: 'elasticity', label: 'Skin Elasticity', icon: TrendingUp, color: 'text-indigo-600', bgColor: 'bg-indigo-50', borderColor: 'border-indigo-200' },
      { key: 'skin_barrier', label: 'Skin Barrier Function', icon: Shield, color: 'text-cyan-600', bgColor: 'bg-cyan-50', borderColor: 'border-cyan-200' },
      { key: 'sensitivity', label: 'Skin Sensitivity', icon: AlertTriangle, color: 'text-pink-600', bgColor: 'bg-pink-50', borderColor: 'border-pink-200' },
      { key: 'microrelief', label: 'Microrelief', icon: Eye, color: 'text-emerald-600', bgColor: 'bg-emerald-50', borderColor: 'border-emerald-200' },
      { key: 'skin_thickness', label: 'Skin Thickness', icon: TrendingUp, color: 'text-teal-600', bgColor: 'bg-teal-50', borderColor: 'border-teal-200' },
      { key: 'blackheads', label: 'Blackheads', icon: Eye, color: 'text-gray-600', bgColor: 'bg-gray-50', borderColor: 'border-gray-200' },
      { key: 'scars', label: 'Scarring', icon: AlertTriangle, color: 'text-slate-600', bgColor: 'bg-slate-50', borderColor: 'border-slate-200' },
      { key: 'uv_damage', label: 'UV Damage', icon: TrendingUp, color: 'text-orange-500', bgColor: 'bg-orange-50', borderColor: 'border-orange-200' },
      { key: 'unwanted_hair', label: 'Unwanted Hair', icon: Eye, color: 'text-brown-600', bgColor: 'bg-brown-50', borderColor: 'border-brown-200' },
      { key: 'eye_concerns', label: 'Eye Area Concerns', icon: Eye, color: 'text-violet-600', bgColor: 'bg-violet-50', borderColor: 'border-violet-200' },
      { key: 'dermatitis_signs', label: 'Dermatitis Signs', icon: AlertTriangle, color: 'text-red-500', bgColor: 'bg-red-50', borderColor: 'border-red-200' }
    ];

    return (
      <motion.div variants={fadeInUp} className="space-y-6">
        {/* Overview Card */}
        <Card className={`border-2 ${getSeverityBg(healthScore)}`}>
          <CardHeader>
            <CardTitle className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${getSeverityColor(healthScore)} bg-white/80`}>
                {region.icon}
              </div>
              {region.title}
              <Badge variant="outline" className="ml-auto">
                {healthScore}/100
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Regional Health Score Overview */}
            <div className="bg-white/60 p-4 rounded-lg mb-4">
              <h6 className="text-sm font-medium text-gray-700 mb-2">Overall Regional Health Score</h6>
              <div className={`text-2xl font-bold ${getSeverityColor(healthScore)} mb-2`}>
                {healthScore}/100
              </div>
              <div className="text-sm text-gray-600">
                Composite assessment based on all skin aspects analyzed in this region
              </div>
            </div>

            {/* Detailed Skin Aspects Analysis */}
            <div className="space-y-4">
              <h6 className="text-sm font-medium text-gray-700 mb-3">Detailed Skin Analysis</h6>
              
              <div className="grid gap-4">
                {skinAspects.map((aspect) => {
                  const aspectData = metrics[aspect.key];
                  if (!aspectData || !aspectData.detailed_description) return null;
                  
                  const IconComponent = aspect.icon;
                  
                  return (
                    <div key={aspect.key} className={`${aspect.bgColor} ${aspect.borderColor} border rounded-lg p-4`}>
                      <div className="flex items-center gap-2 mb-3">
                        <IconComponent className={`w-4 h-4 ${aspect.color}`} />
                        <h5 className={`font-medium ${aspect.color}`}>{aspect.label}</h5>
                      </div>
                      
                      <div className="space-y-3">
                        {aspectData.detailed_description && (
                          <div>
                            <h6 className="text-xs font-medium text-gray-600 mb-1">OBSERVATION</h6>
                            <p className="text-sm text-gray-700">{aspectData.detailed_description}</p>
                          </div>
                        )}
                        
                        {aspectData.clinical_significance && (
                          <div>
                            <h6 className="text-xs font-medium text-gray-600 mb-1">CLINICAL SIGNIFICANCE</h6>
                            <p className="text-sm text-gray-700">{aspectData.clinical_significance}</p>
                          </div>
                        )}
                        
                        {aspectData.recommendations && (
                          <div>
                            <h6 className="text-xs font-medium text-gray-600 mb-1">RECOMMENDATIONS</h6>
                            <p className="text-sm text-gray-700 font-medium">{aspectData.recommendations}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* AI Diagnosis */}
            {primaryDiagnosis.condition && (
              <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                <h5 className="font-medium text-blue-800 mb-2 flex items-center gap-2">
                  <Brain className="w-4 h-4" />
                  AI Diagnosis
                </h5>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="font-medium">Condition:</span> {primaryDiagnosis.condition}
                  </div>
                  <div>
                    <span className="font-medium">Confidence:</span> {primaryDiagnosis.confidence}%
                  </div>
                  <div className="text-blue-700 italic">
                    "{primaryDiagnosis.rationale}"
                  </div>
                </div>
              </div>
            )}

          </CardContent>
        </Card>
      </motion.div>
    );
  };

  if (!regions || regions.length === 0) {
    return (
      <div className="text-center text-gray-500 py-8">
        No regional analysis data available
      </div>
    );
  }

  return (
    <motion.div variants={fadeInUp} className="w-full">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 mb-6">
          {regions.map((region) => (
            <TabsTrigger 
              key={region.key} 
              value={region.key}
              className="flex items-center gap-2 text-xs"
            >
              {region.icon}
              <span className="hidden sm:inline">{region.title.split(' ')[0]}</span>
            </TabsTrigger>
          ))}
        </TabsList>
        
        {regions.map((region) => (
          <TabsContent key={region.key} value={region.key}>
            {renderRegionContent(region)}
          </TabsContent>
        ))}
      </Tabs>
    </motion.div>
  );
};