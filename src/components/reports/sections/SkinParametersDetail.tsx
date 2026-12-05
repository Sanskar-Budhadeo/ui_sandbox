import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { SkinAnalysis } from "@/components/reports/types";
import { Droplet, Sun, Shield, Activity, Target, Microscope, Grid3X3, AlertTriangle, Sparkles, Zap, Heart, Eye } from "lucide-react";
import { useMobileDetection } from "@/hooks/useMobileDetection";

interface SkinParametersDetailProps {
  analysis: SkinAnalysis;
}

export const SkinParametersDetail = ({ analysis }: SkinParametersDetailProps) => {
  const { isMobile } = useMobileDetection();

  // Helper function to format values properly
  const formatValue = (value: string | number | undefined, defaultValue: string = "Not Available"): string => {
    if (value === undefined || value === null) return defaultValue;
    return String(value);
  };

  // Helper function to safely parse numeric values for progress bars
  const parseProgressValue = (value: string | number | undefined, defaultValue: number = 75): number => {
    if (typeof value === 'number') return Math.min(Math.max(value, 0), 100);
    if (typeof value === 'string') {
      const parsed = parseInt(value, 10);
      return isNaN(parsed) ? defaultValue : Math.min(Math.max(parsed, 0), 100);
    }
    return defaultValue;
  };

  // Enhanced parameters with progress values and improved styling
  const enhancedParameters = [
    {
      label: "Hydration Level",
      value: `${analysis.hydration_level || 75}%`,
      icon: <Droplet className={`${isMobile ? 'h-5 w-5' : 'h-5 w-5'} text-white`} />,
      bgGradient: "from-blue-500 to-cyan-500",
      lightBg: "from-blue-50 to-cyan-50",
      category: "Enhanced",
      progressValue: parseProgressValue(analysis.hydration_level, 75),
      description: "Skin moisture content"
    },
    {
      label: "Elasticity Score",
      value: `${analysis.elasticity_score || 80}%`,
      icon: <Activity className={`${isMobile ? 'h-5 w-5' : 'h-5 w-5'} text-white`} />,
      bgGradient: "from-emerald-500 to-green-500",
      lightBg: "from-emerald-50 to-green-50",
      category: "Enhanced",
      progressValue: parseProgressValue(analysis.elasticity_score, 80),
      description: "Skin firmness & bounce"
    },
    {
      label: "Pigmentation Score",
      value: `${analysis.pigmentation_score || 85}%`,
      icon: <Sparkles className={`${isMobile ? 'h-5 w-5' : 'h-5 w-5'} text-white`} />,
      bgGradient: "from-amber-500 to-orange-500",
      lightBg: "from-amber-50 to-orange-50",
      category: "Enhanced",
      progressValue: parseProgressValue(analysis.pigmentation_score, 85),
      description: "Even skin tone"
    },
    {
      label: "Overall Health Score",
      value: `${analysis.overall_health_score || 78}%`,
      icon: <Target className={`${isMobile ? 'h-5 w-5' : 'h-5 w-5'} text-white`} />,
      bgGradient: "from-purple-500 to-violet-500",
      lightBg: "from-purple-50 to-violet-50",
      category: "Enhanced",
      progressValue: parseProgressValue(analysis.overall_health_score, 78),
      description: "Comprehensive score"
    }
  ];

  // Regular parameters with improved icons and styling
  const regularParameters = [
    {
      label: "Skin Type",
      value: formatValue(analysis.skin_type),
      icon: <Eye className={`${isMobile ? 'h-5 w-5' : 'h-5 w-5'} text-skin-primary`} />,
      bgColor: "bg-gradient-to-br from-skin-light/60 to-green-50/40",
      category: "Type",
      borderColor: "border-skin-primary/20"
    },
    {
      label: "Sensitivity Level",
      value: formatValue(analysis.sensitivity_level),
      icon: <Zap className={`${isMobile ? 'h-5 w-5' : 'h-5 w-5'} text-orange-600`} />,
      bgColor: "bg-gradient-to-br from-orange-50 to-red-50",
      category: "Health",
      borderColor: "border-orange-200"
    },
    {
      label: "UV Sensitivity",
      value: formatValue(analysis.environmental_impact?.uv_sensitivity, "Not Available"),
      icon: <Sun className={`${isMobile ? 'h-5 w-5' : 'h-5 w-5'} text-yellow-600`} />,
      bgColor: "bg-gradient-to-br from-yellow-50 to-amber-50",
      category: "Environmental",
      borderColor: "border-yellow-200"
    },
    {
      label: "Barrier Strength",
      value: formatValue(analysis.barrier_strength),
      icon: <Shield className={`${isMobile ? 'h-5 w-5' : 'h-5 w-5'} text-green-600`} />,
      bgColor: "bg-gradient-to-br from-green-50 to-emerald-50",
      category: "Health",
      borderColor: "border-green-200"
    },
    {
      label: "Sebum Production",
      value: formatValue(analysis.sebum_production),
      icon: <Droplet className={`${isMobile ? 'h-5 w-5' : 'h-5 w-5'} text-blue-600`} />,
      bgColor: "bg-gradient-to-br from-blue-50 to-cyan-50",
      category: "Type",
      borderColor: "border-blue-200"
    },
    {
      label: "Acne Assessment",
      value: formatValue(analysis.acne_assessment),
      icon: <AlertTriangle className={`${isMobile ? 'h-5 w-5' : 'h-5 w-5'} text-red-600`} />,
      bgColor: "bg-gradient-to-br from-red-50 to-pink-50",
      category: "Health",
      borderColor: "border-red-200"
    },
  ];

  if (isMobile) {
    return (
      <div className="space-y-6 px-1">
        {/* Enhanced Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-skin-primary to-green-500 rounded-2xl shadow-lg mb-4">
            <Microscope className="h-8 w-8 text-white" />
          </div>
          <h3 className="text-2xl font-bold text-skin-primary mb-2">Skin Parameters</h3>
          <p className="text-gray-600 text-sm">Detailed analysis of your skin health metrics</p>
          <div className="w-20 h-1 bg-gradient-to-r from-skin-primary via-green-500 to-skin-primary mx-auto mt-3 rounded-full opacity-60" />
        </div>

        {/* Enhanced Parameters Section */}
        <div className="space-y-6 mb-10">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 rounded-xl bg-gradient-to-br from-skin-primary to-green-500 shadow-lg">
              <Sparkles className="h-6 w-6 text-white" />
            </div>
            <div>
              <h4 className="text-xl font-bold text-skin-primary">Enhanced Analysis</h4>
              <p className="text-sm text-gray-600">AI-powered detailed metrics</p>
            </div>
          </div>
          
          {enhancedParameters.map((param, index) => (
            <div 
              key={index} 
              className={`relative overflow-hidden rounded-3xl shadow-xl hover:shadow-2xl transition-all duration-500 border-2 ${param.lightBg ? `bg-gradient-to-br ${param.lightBg}` : 'bg-white'} border-white/50 backdrop-blur-sm`}
            >
              {/* Gradient overlay */}
              <div className={`absolute inset-0 bg-gradient-to-br ${param.bgGradient} opacity-5`}></div>
              
              <div className="relative p-6">
                <div className="flex items-start justify-between gap-4 mb-5">
                  <div className="flex items-center gap-4 flex-1">
                    <div className={`p-4 rounded-2xl bg-gradient-to-br ${param.bgGradient} shadow-lg hover:scale-110 transition-transform duration-300`}>
                      {param.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-bold text-gray-800 mb-1">
                        {param.label}
                      </div>
                      <div className="text-xs text-gray-600 mb-2">
                        {param.description}
                      </div>
                      <div className="text-2xl font-black text-skin-primary leading-tight">
                        {param.value}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-gray-700 bg-white/90 px-3 py-2 rounded-full shadow-md border border-gray-200">
                    {param.category}
                  </div>
                </div>
                
                {/* Enhanced Progress Section */}
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-semibold text-gray-700">Analysis Progress</span>
                    <span className="text-sm font-bold text-skin-primary bg-white/80 px-2 py-1 rounded-lg shadow-sm">
                      {param.progressValue}%
                    </span>
                  </div>
                  <div className="relative">
                    <div className="h-3 bg-gray-200 rounded-full overflow-hidden shadow-inner">
                      <div 
                        className={`h-full bg-gradient-to-r ${param.bgGradient} rounded-full transition-all duration-1000 ease-out shadow-sm`}
                        style={{ width: `${param.progressValue}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Standard Parameters Section */}
        <div className="space-y-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 rounded-xl bg-gradient-to-br from-skin-primary to-green-500 shadow-lg">
              <Grid3X3 className="h-6 w-6 text-white" />
            </div>
            <div>
              <h4 className="text-xl font-bold text-skin-primary">Standard Parameters</h4>
              <p className="text-sm text-gray-600">Essential skin health indicators</p>
            </div>
          </div>
          
          <div className="grid grid-cols-1 gap-4">
            {regularParameters.map((param, index) => (
              <div 
                key={index} 
                className={`relative overflow-hidden rounded-2xl ${param.bgColor} ${param.borderColor} border-2 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-[1.02]`}
              >
                <div className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-4 flex-1">
                      <div className="p-3 rounded-xl bg-white/90 shadow-md border border-white/50 hover:scale-110 transition-transform duration-300">
                        {param.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-bold text-gray-800 mb-2">
                          {param.label}
                        </div>
                        <div className="text-lg font-black text-gray-900 leading-tight">
                          {param.value}
                        </div>
                      </div>
                    </div>
                    <div className="text-xs font-semibold text-gray-700 bg-white/90 px-3 py-2 rounded-full shadow-md border border-white/50">
                      {param.category}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Summary Card */}
        <div className="mt-8 p-6 bg-gradient-to-br from-skin-light/60 via-white to-green-50/40 rounded-3xl border-2 border-skin-primary/20 shadow-xl">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-xl bg-gradient-to-br from-skin-primary to-green-500 shadow-lg">
              <Heart className="h-6 w-6 text-white" />
            </div>
            <div>
              <h4 className="text-lg font-bold text-skin-primary">Health Summary</h4>
              <p className="text-sm text-gray-600">Overall skin condition overview</p>
            </div>
          </div>
          <div className="text-sm text-gray-700 leading-relaxed">
            Your skin analysis shows a comprehensive health score of <span className="font-bold text-skin-primary">{analysis.overall_health_score || 78}%</span>. 
            Focus on maintaining your current skincare routine while addressing any specific concerns identified above.
          </div>
        </div>
      </div>
    );
  }

  return (
    <Card className="border-skin-primary/30 shadow-md">
      <CardHeader className="bg-skin-light border-b border-skin-primary/20">
        <CardTitle className="text-lg text-skin-primary flex items-center gap-2">
          <Microscope className="h-5 w-5" />
          Skin Parameters Detail
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        {/* Enhanced Parameters Section */}
        <div className="mb-8">
          <h3 className="text-base font-semibold text-skin-primary mb-4 flex items-center gap-2">
            <Microscope className="h-4 w-4" />
            Enhanced Parameters
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
            {enhancedParameters.map((param, index) => (
              <div 
                key={index} 
                className={`rounded-lg p-4 ${param.lightBg ? `bg-gradient-to-br ${param.lightBg}` : 'bg-white'} border border-skin-primary/10 shadow-sm hover:shadow-md transition-shadow`}
              >
                <div className="flex items-center gap-2 mb-3">
                  <div className={`p-2 rounded-lg bg-gradient-to-br ${param.bgGradient}`}>
                    {param.icon}
                  </div>
                  <span className="text-sm font-medium text-gray-700">{param.label}</span>
                </div>
                <div className="text-lg font-semibold text-skin-primary mb-2">
                  {param.value}
                </div>
                <Progress value={param.progressValue} className="h-2 w-full" />
              </div>
            ))}
          </div>
        </div>

        {/* Standard Parameters Section */}
        <div>
          <h3 className="text-base font-semibold text-skin-primary mb-4 flex items-center gap-2">
            <Grid3X3 className="h-4 w-4" />
            Standard Parameters
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {regularParameters.map((param, index) => (
              <div 
                key={index} 
                className={`rounded-lg p-4 ${param.bgColor} ${param.borderColor} border shadow-sm hover:shadow-md transition-shadow flex flex-col h-full`}
              >
                <div className="flex items-center gap-2 mb-2">
                  {param.icon}
                  <span className="text-sm font-medium text-gray-700">{param.label}</span>
                </div>
                <div className="text-lg font-semibold text-skin-primary mt-1">
                  {param.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
