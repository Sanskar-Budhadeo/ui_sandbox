import React, { useState } from 'react';
import { FacialZoneMap } from '@/types/skin-analysis';
interface FacialZoneMapVisualProps {
  facialZoneMap?: FacialZoneMap;
  imageUrl: string | null;
  areaImages?: {
    forehead?: string | null;
    right_cheek?: string | null;
    left_cheek?: string | null;
    nose?: string | null;
    chin?: string | null;
  };
  comprehensiveScores?: any; // Comprehensive scores from consumer skin analysis
}
interface ZoneCoordinates {
  points: string;
  center: {
    x: number;
    y: number;
  };
}

// Define facial zone coordinates for face-only images (aligned with comprehensive_scores zones)
const ZONE_COORDINATES: Record<string, Record<string, ZoneCoordinates>> = {
  primary: {
    forehead: {
      points: "30,10 70,10 73,30 27,30",
      center: {
        x: 50,
        y: 20
      }
    },
    cheeks: {
      points: "23,35 77,35 77,65 23,65",
      center: {
        x: 50,
        y: 50
      }
    },
    eye_area: {
      points: "27,25 73,25 73,35 27,35",
      center: {
        x: 50,
        y: 30
      }
    },
    nose: {
      points: "40,35 60,35 60,60 40,60",
      center: {
        x: 50,
        y: 47
      }
    },
    chin: {
      points: "33,65 67,65 63,88 37,88",
      center: {
        x: 50,
        y: 76
      }
    }
  },
  // Keep original area-specific views
  forehead: {
    t_zone: {
      points: "20,30 80,30 70,70 30,70",
      center: {
        x: 50,
        y: 50
      }
    }
  },
  right_cheek: {
    cheeks: {
      points: "10,20 90,20 85,80 15,80",
      center: {
        x: 50,
        y: 50
      }
    }
  },
  left_cheek: {
    cheeks: {
      points: "10,20 90,20 85,80 15,80",
      center: {
        x: 50,
        y: 50
      }
    }
  },
  nose: {
    t_zone: {
      points: "25,10 75,10 70,90 30,90",
      center: {
        x: 50,
        y: 50
      }
    }
  },
  chin: {
    u_zone: {
      points: "20,10 80,10 75,60 25,60",
      center: {
        x: 50,
        y: 35
      }
    },
    jawline: {
      points: "15,60 85,60 80,90 20,90",
      center: {
        x: 50,
        y: 75
      }
    }
  }
};
// Normalize severity from 0-100 to 0-10 scale
const normalizeSeverity = (severity: number): number => {
  return Math.round(severity / 10);
};

const getSeverityColor = (severity: number): string => {
  const normalized = normalizeSeverity(severity);
  if (normalized >= 8) return '#dc2626'; // Critical - Dark Red
  if (normalized >= 6) return '#ef4444'; // Poor - Red
  if (normalized >= 4) return '#f59e0b'; // Average - Amber
  if (normalized >= 2) return '#84cc16'; // Good - Light Green
  return '#10b981'; // Excellent - Green
};

const getSeverityLabel = (severity: number): string => {
  const normalized = normalizeSeverity(severity);
  if (normalized >= 8) return 'Critical';
  if (normalized >= 6) return 'Poor';
  if (normalized >= 4) return 'Average';
  if (normalized >= 2) return 'Good';
  return 'Excellent';
};
const SectionTitle: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => (
  <h3 className="text-lg font-semibold mb-4 text-foreground">{children}</h3>
);
export const FacialZoneMapVisual: React.FC<FacialZoneMapVisualProps> = ({
  facialZoneMap,
  imageUrl,
  areaImages,
  comprehensiveScores
}) => {
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [showOverlay, setShowOverlay] = useState(true);
  const [currentImageType, setCurrentImageType] = useState<'primary' | 'forehead' | 'right_cheek' | 'left_cheek' | 'nose' | 'chin'>('primary');
  const getRelevantZones = () => {
    const imageTypeKey = currentImageType === 'primary' ? 'primary' : currentImageType;
    const availableZoneCoords = ZONE_COORDINATES[imageTypeKey] || {};
    
    // If comprehensiveScores available and we're on primary view, extract zone data from it
    if (comprehensiveScores && currentImageType === 'primary') {
      return Object.keys(availableZoneCoords).map(zoneName => {
        const zoneScore = comprehensiveScores[zoneName];
        
        if (zoneScore?.zone_analysis) {
          // Calculate average severity from zone metrics
          let totalSeverity = 0;
          let count = 0;
          
          Object.values(zoneScore.zone_analysis).forEach((metric: any) => {
            if (typeof metric === 'number') {
              totalSeverity += metric;
              count++;
            }
          });
          
          const avgSeverity = count > 0 ? totalSeverity / count : 0;
          
          return [zoneName, {
            description: `${zoneName.replace(/_/g, ' ')} analysis`,
            severity: avgSeverity,
            concerns: [],
            treatments: []
          }];
        }
        
        return [zoneName, {
          description: `${zoneName.replace(/_/g, ' ')}`,
          severity: 0,
          concerns: [],
          treatments: []
        }];
      });
    }

    // Fallback to facialZoneMap if available
    if (!facialZoneMap) return [];

    // Filter facial zone map data to only include zones that have coordinates for this image type
    return Object.entries(facialZoneMap).filter(([key, zoneData]) => {
      // Skip priority_zones and empty zones
      if (key === 'priority_zones' || !zoneData || Object.keys(zoneData).length === 0) {
        return false;
      }
      // Only include zones that have coordinates for the current image type
      return availableZoneCoords.hasOwnProperty(key);
    });
  };
  const getAvailableImages = () => {
    type ImageType = 'primary' | 'forehead' | 'right_cheek' | 'left_cheek' | 'nose' | 'chin';
    const images: Array<{
      type: ImageType;
      label: string;
      url: string | null;
    }> = [{
      type: 'primary',
      label: 'Primary View',
      url: imageUrl
    }];
    if (areaImages) {
      if (areaImages.forehead) images.push({
        type: 'forehead',
        label: 'Forehead',
        url: areaImages.forehead
      });
      if (areaImages.right_cheek) images.push({
        type: 'right_cheek',
        label: 'Right Cheek',
        url: areaImages.right_cheek
      });
      if (areaImages.left_cheek) images.push({
        type: 'left_cheek',
        label: 'Left Cheek',
        url: areaImages.left_cheek
      });
      if (areaImages.nose) images.push({
        type: 'nose',
        label: 'Nose',
        url: areaImages.nose
      });
      if (areaImages.chin) images.push({
        type: 'chin',
        label: 'Chin',
        url: areaImages.chin
      });
    }
    return images.filter(img => img.url);
  };
  if (!facialZoneMap) {
    return null;
  }

  // Use the new function to get relevant zones for current image type
  const zones = getRelevantZones();
  const priorityZones = facialZoneMap.priority_zones || [];
  const handleZoneClick = (zoneName: string) => {
    setSelectedZone(selectedZone === zoneName ? null : zoneName);
  };
  const getZoneData = (zoneName: string) => {
    return (facialZoneMap as any)[zoneName];
  };
  const getCurrentImageUrl = () => {
    if (currentImageType === 'primary') return imageUrl;
    return areaImages?.[currentImageType] || imageUrl;
  };
  return <section className="break-inside-avoid">
      <SectionTitle>Interactive Facial Zone Analysis</SectionTitle>
      
      <div className="space-y-3 sm:space-y-4">
        <div className="space-y-2 sm:space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="font-bold text-base sm:text-lg">Visual Zone Mapping</h3>
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              {/* Image Type Selector */}
              {getAvailableImages().length > 1 && <select value={currentImageType} onChange={e => setCurrentImageType(e.target.value as any)} className="px-2 py-1.5 text-xs sm:text-sm border border-gray-300 rounded-md bg-white hover:border-gray-400 focus:border-blue-500 focus:outline-none">
                  {getAvailableImages().map(img => <option key={img.type} value={img.type}>
                      {img.label}
                    </option>)}
                </select>}
              
              <button onClick={() => setShowOverlay(!showOverlay)} className="px-2 py-1.5 text-xs sm:text-sm bg-gray-200 hover:bg-gray-300 rounded-md transition-colors">
                {showOverlay ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>
          
          {getCurrentImageUrl() ? <div className="relative w-full max-w-sm sm:max-w-md mx-auto">
              <div className="relative">
                <img src={getCurrentImageUrl()!} alt={`Facial analysis - ${getAvailableImages().find(img => img.type === currentImageType)?.label || 'Primary view'}`} className="rounded-lg border border-gray-200 shadow-sm w-full h-auto" />
                
                {/* Image type indicator */}
                <div className="absolute top-2 left-2 px-2 py-1 bg-black/70 text-white text-xs rounded">
                  {getAvailableImages().find(img => img.type === currentImageType)?.label || 'Primary'}
                </div>
              </div>
              
              {showOverlay && zones.length > 0 && <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
                  {zones.map(([zoneName, zoneData]) => {
              const imageTypeKey = currentImageType === 'primary' ? 'primary' : currentImageType;
              const coordinates = ZONE_COORDINATES[imageTypeKey]?.[zoneName];
              if (!coordinates) return null;
              const severity = zoneData.severity || 0;
              const color = getSeverityColor(severity);
              const isSelected = selectedZone === zoneName;
              return <g key={zoneName}>
                        {/* Zone overlay */}
                        <polygon points={coordinates.points} fill={color} opacity={isSelected ? 0.6 : 0.3} stroke={color} strokeWidth={isSelected ? 2 : 1} className="cursor-pointer pointer-events-auto transition-all duration-200 hover:opacity-50" onClick={() => handleZoneClick(zoneName)} />
                        
                        {/* Zone label */}
                        <circle cx={coordinates.center.x} cy={coordinates.center.y} r="3" fill="white" stroke={color} strokeWidth="2" className="cursor-pointer pointer-events-auto" onClick={() => handleZoneClick(zoneName)} />
                        <text x={coordinates.center.x} y={coordinates.center.y - 5} textAnchor="middle" className="text-xs font-semibold fill-white stroke-gray-800 stroke-1 pointer-events-none" style={{
                  fontSize: '3px'
                }}>
                          {normalizeSeverity(severity)}
                        </text>
                      </g>;
            })}
                </svg>}
              
              {/* Severity Legend */}
              <div className="absolute bottom-2 left-2 bg-white/90 backdrop-blur-sm rounded-lg p-1.5 sm:p-2 text-[10px] sm:text-xs">
                <div className="font-semibold mb-0.5 sm:mb-1">Scale</div>
                <div className="flex flex-col gap-0.5 sm:gap-1">
                  {[{
                range: '8-10',
                label: 'Critical',
                color: '#dc2626'
              }, {
                range: '6-7',
                label: 'Poor',
                color: '#ef4444'
              }, {
                range: '4-5',
                label: 'Average',
                color: '#f59e0b'
              }, {
                range: '2-3',
                label: 'Good',
                color: '#84cc16'
              }, {
                range: '0-1',
                label: 'Excellent',
                color: '#10b981'
              }].map(item => <div key={item.range} className="flex items-center gap-1">
                      <div className="w-2 h-2 sm:w-3 sm:h-3 rounded" style={{
                  backgroundColor: item.color
                }}></div>
                      <span className="whitespace-nowrap">{item.range}: {item.label}</span>
                    </div>)}
                </div>
              </div>

              {/* No zones message for specific area views */}
              {showOverlay && zones.length === 0 && currentImageType !== 'primary' && <div className="absolute inset-0 flex items-center justify-center">
                  <div className="bg-white/90 backdrop-blur-sm rounded-lg p-3 text-sm text-gray-600 text-center">
                    <div className="font-medium">Area-Specific View</div>
                    <div>Detailed {getAvailableImages().find(img => img.type === currentImageType)?.label} analysis</div>
                  </div>
                </div>}
            </div> : <div className="aspect-square bg-gray-100 rounded-lg flex items-center justify-center text-gray-500 max-w-md mx-auto">
              No image available
            </div>}
        </div>
        
        {/* Zone Analysis Details - Only show if there are zones for this view */}
        {zones.length > 0 && <div className="space-y-4">
            <h3 className="font-bold text-lg">Zone Analysis Details</h3>
            
            {selectedZone ? <div className="p-4 border-2 border-blue-500 rounded-lg bg-blue-50">
                <h4 className="font-semibold text-lg mb-2 capitalize flex items-center gap-2">
                  <div className="w-4 h-4 rounded" style={{
              backgroundColor: getSeverityColor(getZoneData(selectedZone)?.severity || 0)
            }}></div>
                  {selectedZone.replace(/_/g, ' ')} Zone
                </h4>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">Severity:</span>
                    <span className="px-2 py-1 rounded text-sm font-medium" style={{
                backgroundColor: getSeverityColor(getZoneData(selectedZone)?.severity || 0),
                color: 'white'
              }}>
                      {normalizeSeverity(getZoneData(selectedZone)?.severity || 0)}/10 - {getSeverityLabel(getZoneData(selectedZone)?.severity || 0)}
                    </span>
                  </div>
                  {getZoneData(selectedZone)?.concerns && getZoneData(selectedZone).concerns.length > 0 && <div>
                      <span className="font-medium">Concerns:</span>
                      <ul className="list-disc list-inside mt-1 text-sm text-gray-700">
                        {getZoneData(selectedZone).concerns.map((concern: string, index: number) => <li key={index}>{concern}</li>)}
                      </ul>
                    </div>}
                  {getZoneData(selectedZone)?.treatments && getZoneData(selectedZone).treatments.length > 0 && <div>
                      <span className="font-medium">Recommended Treatments:</span>
                      <ul className="list-disc list-inside mt-1 text-sm text-gray-700">
                        {getZoneData(selectedZone).treatments.map((treatment: string, index: number) => <li key={index}>{treatment}</li>)}
                      </ul>
                    </div>}
                </div>
              </div> : <div className="p-3 border border-gray-200 rounded-lg bg-gray-50 text-center text-gray-600 text-sm">
                Click on a zone in the image to view detailed analysis
              </div>}
            
            {/* Zone Overview */}
            <div className="space-y-3">
              <h4 className="font-semibold">All Zones Overview</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {zones.map(([zone, data]) => <div key={zone} className={`p-2 border rounded-md cursor-pointer transition-all ${selectedZone === zone ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-gray-50/50 hover:bg-gray-100'}`} onClick={() => handleZoneClick(zone)}>
                    <div className="flex items-center justify-between">
                      <h5 className="font-semibold capitalize text-gray-800 flex items-center gap-2 text-sm">
                        <div className="w-3 h-3 rounded" style={{
                    backgroundColor: getSeverityColor(data.severity || 0)
                  }}></div>
                        {zone.replace(/_/g, ' ')}
                      </h5>
                      <span className="text-xs font-medium px-2 py-1 rounded" style={{
                  backgroundColor: getSeverityColor(data.severity || 0),
                  color: 'white'
                }}>
                        {normalizeSeverity(data.severity || 0)}/10
                      </span>
                    </div>
                    {data.concerns && data.concerns.length > 0 && <p className="text-xs text-gray-600 mt-1">
                        <span className="font-medium">Concerns:</span> {data.concerns.slice(0, 2).join(', ')}
                        {data.concerns.length > 2 && '...'}
                      </p>}
                  </div>)}
              </div>
            </div>
            
            {priorityZones.length > 0 && <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg">
                <h4 className="font-bold text-gray-800 flex items-center gap-2 text-sm">
                  <div className="w-3 h-3 bg-orange-500 rounded"></div>
                  Priority Treatment Areas
                </h4>
                <p className="text-xs text-gray-700 mt-1">
                  Focus initial care on: <strong>{priorityZones.map(z => z.replace(/_/g, ' ')).join(', ')}</strong>
                </p>
              </div>}
          </div>}

        {/* Area-specific message when no zones available */}
        {zones.length === 0 && currentImageType !== 'primary' && <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <h3 className="font-bold text-lg mb-2">Area-Specific Analysis</h3>
            <p className="text-sm text-gray-700">
              You're viewing the detailed {getAvailableImages().find(img => img.type === currentImageType)?.label.toLowerCase()} image. 
              This view shows the specific captured image for this facial area. Switch to "Primary View" to see zone mappings.
            </p>
          </div>}
      </div>
    </section>;
};