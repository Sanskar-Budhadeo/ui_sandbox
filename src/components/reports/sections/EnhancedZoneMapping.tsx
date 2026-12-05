import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { MapPin, AlertTriangle, Droplets, Activity } from 'lucide-react';

interface ScalpZone {
  severity: number;
  concerns: string[];
}

interface ScalpZoneMap {
  frontal?: ScalpZone;
  temporal?: ScalpZone;
  parietal?: ScalpZone;
  occipital?: ScalpZone;
  priority_zones?: string[];
}

interface ScalpHealthMetric {
  metric: string;
  value: number;
  fullMark: number;
}

interface EnhancedZoneMappingProps {
  scalpZoneMap?: ScalpZoneMap;
  scalpHealthMetrics?: ScalpHealthMetric[];
  regionData?: {
    [key: string]: {
      zone_map: {
        thinning_zones?: string[];
        dandruff_zones?: string[];
        blocked_follicles_zones?: string[];
        painful_zones_on_touch?: string[];
      };
      scalp_health: {
        hydration_score: number;
        dandruff_flakes_present: boolean;
        redness_or_scaling: boolean;
      };
    };
  };
}

export const EnhancedZoneMapping: React.FC<EnhancedZoneMappingProps> = ({
  scalpZoneMap,
  scalpHealthMetrics,
  regionData
}) => {
  const getSeverityColor = (severity: number) => {
    if (severity >= 80) return 'bg-red-100 text-red-800 border-red-200';
    if (severity >= 60) return 'bg-orange-100 text-orange-800 border-orange-200';
    if (severity >= 40) return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    return 'bg-green-100 text-green-800 border-green-200';
  };

  const getZoneIcon = (zoneType: string) => {
    switch (zoneType) {
      case 'thinning': return '🔻';
      case 'dandruff': return '❄️';
      case 'blocked_follicles': return '🔴';
      case 'painful': return '⚡';
      default: return '📍';
    }
  };

  // Aggregate zone data from all regions
  const aggregateZoneData = () => {
    const zones: { [key: string]: string[] } = {
      thinning_zones: [],
      dandruff_zones: [],
      blocked_follicles_zones: [],
      painful_zones_on_touch: []
    };

    if (regionData) {
      Object.values(regionData).forEach(region => {
        // Add null safety checks
        if (region && region.zone_map) {
          Object.entries(region.zone_map).forEach(([zoneType, zoneList]) => {
            if (Array.isArray(zoneList) && zones[zoneType]) {
              zones[zoneType] = [...(zones[zoneType] || []), ...zoneList];
            }
          });
        }
      });
    }

    return zones;
  };

  const aggregatedZones = aggregateZoneData();

  return (
    <Card className="border-none shadow-xl">
      <CardHeader className="bg-gradient-to-r from-purple-50 to-pink-50 border-b border-purple-100">
        <CardTitle className="text-xl text-purple-800 flex items-center gap-2">
          <MapPin className="h-5 w-5" />
          Enhanced Scalp Zone Mapping
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 space-y-6">
        {/* Scalp Zone Map */}
        {scalpZoneMap && (
          <div>
            <h3 className="font-semibold text-gray-800 mb-4">Zone-Specific Analysis</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.entries(scalpZoneMap).filter(([key]) => key !== 'priority_zones').map(([zone, data]) => (
                <div key={zone} className={`p-4 rounded-lg border ${getSeverityColor(data.severity)}`}>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-medium capitalize">{zone.replace('_', ' ')} Zone</h4>
                    <Badge variant="outline" className="text-xs">
                      Severity: {data.severity}%
                    </Badge>
                  </div>
                  <div className="mb-2">
                    <Progress value={data.severity} className="h-2" />
                  </div>
                  {data.concerns && data.concerns.length > 0 && (
                    <div>
                      <p className="text-xs font-medium mb-1">Concerns:</p>
                      <ul className="space-y-1">
                        {data.concerns.map((concern, index) => (
                          <li key={index} className="text-xs flex items-start gap-1">
                            <AlertTriangle className="h-3 w-3 mt-0.5 flex-shrink-0" />
                            {concern}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))}
            </div>
            
            {/* Priority Zones */}
            {scalpZoneMap.priority_zones && scalpZoneMap.priority_zones.length > 0 && (
              <div className="mt-4">
                <h4 className="font-medium text-gray-800 mb-2">Priority Treatment Zones</h4>
                <div className="flex flex-wrap gap-2">
                  {scalpZoneMap.priority_zones.map((zone, index) => (
                    <Badge key={index} variant="destructive" className="text-sm">
                      🚨 {zone}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Scalp Health Metrics */}
        {scalpHealthMetrics && scalpHealthMetrics.length > 0 && (
          <div>
            <h3 className="font-semibold text-gray-800 mb-4">Scalp Health Metrics</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {scalpHealthMetrics.map((metric, index) => (
                <div key={index} className="p-4 bg-gray-50 rounded-lg border">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-medium text-gray-800">{metric.metric}</h4>
                    <Badge variant="outline" className="text-xs">
                      {metric.value}/{metric.fullMark}
                    </Badge>
                  </div>
                  <Progress value={(metric.value / metric.fullMark) * 100} className="h-2" />
                  <p className="text-xs text-gray-600 mt-1">
                    {Math.round((metric.value / metric.fullMark) * 100)}% of optimal
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Aggregated Zone Issues */}
        {Object.keys(aggregatedZones).some(key => aggregatedZones[key].length > 0) && (
          <div>
            <h3 className="font-semibold text-gray-800 mb-4">Zone Issue Summary</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.entries(aggregatedZones).filter(([, zones]) => zones.length > 0).map(([zoneType, zones]) => (
                <div key={zoneType} className="p-4 bg-orange-50 rounded-lg border border-orange-200">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-lg">{getZoneIcon(zoneType.split('_')[0])}</span>
                    <h4 className="font-medium text-orange-800 capitalize">
                      {zoneType.replace('_', ' ')}
                    </h4>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {Array.from(new Set(zones)).map((zone, index) => (
                      <Badge key={index} variant="outline" className="text-xs">
                        {zone}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Regional Hydration Summary */}
        {regionData && Object.keys(regionData).length > 0 && (
          <div>
            <h3 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <Droplets className="h-4 w-4" />
              Regional Hydration Status
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {Object.entries(regionData)
                .filter(([, data]) => data && data.scalp_health) // Filter out undefined entries
                .map(([region, data]) => (
                <div key={region} className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <h4 className="font-medium text-blue-800 mb-2 capitalize">
                    {region.replace('_', ' ')}
                  </h4>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-blue-700">Hydration</span>
                      <span className="text-sm font-medium text-blue-800">
                        {data.scalp_health?.hydration_score || 0}%
                      </span>
                    </div>
                    <Progress value={data.scalp_health?.hydration_score || 0} className="h-1" />
                    <div className="flex gap-1">
                      {data.scalp_health?.dandruff_flakes_present && (
                        <Badge variant="destructive" className="text-xs">Dandruff</Badge>
                      )}
                      {data.scalp_health?.redness_or_scaling && (
                        <Badge variant="destructive" className="text-xs">Irritation</Badge>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};