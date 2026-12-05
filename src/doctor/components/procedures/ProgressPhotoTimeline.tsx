import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { 
  Calendar, 
  ArrowRight, 
  Download, 
  Maximize2,
  TrendingUp,
  TrendingDown,
  Minus
} from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

interface SessionPhoto {
  session_number: number;
  session_date: string;
  image_url: string;
  analysis_data?: {
    health_score?: number;
    key_metrics?: Array<{
      name: string;
      value: number;
      change?: number;
    }>;
  };
  status: 'completed' | 'scheduled';
}

interface ProgressPhotoTimelineProps {
  sessions: SessionPhoto[];
  procedureName: string;
  patientName: string;
  onExportPDF?: () => void;
}

export const ProgressPhotoTimeline: React.FC<ProgressPhotoTimelineProps> = ({
  sessions,
  procedureName,
  patientName,
  onExportPDF
}) => {
  const [selectedSessionIndex, setSelectedSessionIndex] = useState(0);
  const [comparisonSessionIndex, setComparisonSessionIndex] = useState(
    sessions.length > 1 ? sessions.length - 1 : 0
  );
  const [sliderValue, setSliderValue] = useState([50]);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const completedSessions = sessions.filter(s => s.status === 'completed');
  const baselineSession = completedSessions[0];
  const currentSession = completedSessions[selectedSessionIndex];
  const comparisonSession = completedSessions[comparisonSessionIndex];

  const getMetricChange = (metricName: string) => {
    const baseline = baselineSession?.analysis_data?.key_metrics?.find(m => m.name === metricName);
    const current = currentSession?.analysis_data?.key_metrics?.find(m => m.name === metricName);
    
    if (!baseline || !current) return null;
    
    const change = current.value - baseline.value;
    return {
      value: change,
      percentage: baseline.value !== 0 ? ((change / baseline.value) * 100).toFixed(1) : '0'
    };
  };

  const getChangeIcon = (change: number) => {
    if (change > 0) return <TrendingUp className="w-4 h-4 text-scoring-good" />;
    if (change < 0) return <TrendingDown className="w-4 h-4 text-scoring-critical" />;
    return <Minus className="w-4 h-4 text-muted-foreground" />;
  };

  if (completedSessions.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Calendar className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-heading-5 font-medium mb-2">No Progress Photos Yet</h3>
          <p className="text-body text-muted-foreground">
            Progress photos will appear here after each completed session
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-heading-3">Progress Photo Timeline</CardTitle>
              <p className="text-body text-muted-foreground mt-1">
                {procedureName} - {patientName}
              </p>
            </div>
            {onExportPDF && (
              <Button variant="outline" onClick={onExportPDF}>
                <Download className="w-4 h-4 mr-2" />
                Export as PDF
              </Button>
            )}
          </div>
        </CardHeader>
      </Card>

      {/* Timeline Navigation */}
      <Card>
        <CardHeader>
          <CardTitle className="text-heading-5">Session Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center space-x-2 overflow-x-auto pb-4">
            {completedSessions.map((session, index) => (
              <button
                key={session.session_number}
                onClick={() => setSelectedSessionIndex(index)}
                className={cn(
                  "flex-shrink-0 px-4 py-3 rounded-lg border-2 transition-all",
                  selectedSessionIndex === index
                    ? "border-primary bg-primary/10"
                    : "border-border hover:border-primary/50"
                )}
              >
                <div className="text-sm font-medium">Session {session.session_number}</div>
                <div className="text-xs text-muted-foreground mt-1">
                  {format(new Date(session.session_date), 'MMM d, yyyy')}
                </div>
                {index === 0 && (
                  <Badge variant="secondary" className="mt-2">Baseline</Badge>
                )}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Before/After Comparison */}
      {completedSessions.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-heading-5">Before & After Comparison</CardTitle>
            <p className="text-body-sm text-muted-foreground">
              Drag the slider to compare images
            </p>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {/* Session Selector for Comparison */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex-1">
                  <label className="text-label-sm font-medium mb-2 block">Before (Session)</label>
                  <select
                    value={selectedSessionIndex}
                    onChange={(e) => setSelectedSessionIndex(Number(e.target.value))}
                    className="w-full px-3 py-2 border rounded-md"
                  >
                    {completedSessions.map((session, index) => (
                      <option key={index} value={index}>
                        Session {session.session_number} - {format(new Date(session.session_date), 'MMM d')}
                      </option>
                    ))}
                  </select>
                </div>
                <ArrowRight className="w-6 h-6 text-muted-foreground mt-6" />
                <div className="flex-1">
                  <label className="text-label-sm font-medium mb-2 block">After (Session)</label>
                  <select
                    value={comparisonSessionIndex}
                    onChange={(e) => setComparisonSessionIndex(Number(e.target.value))}
                    className="w-full px-3 py-2 border rounded-md"
                  >
                    {completedSessions.map((session, index) => (
                      <option key={index} value={index}>
                        Session {session.session_number} - {format(new Date(session.session_date), 'MMM d')}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Image Comparison Slider */}
              <div className="relative aspect-[4/3] rounded-lg overflow-hidden border bg-muted">
                {/* After Image (Full) */}
                <img
                  src={comparisonSession.image_url}
                  alt={`Session ${comparisonSession.session_number}`}
                  className="absolute inset-0 w-full h-full object-cover"
                />
                
                {/* Before Image (Clipped) */}
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - sliderValue[0]}% 0 0)` }}
                >
                  <img
                    src={currentSession.image_url}
                    alt={`Session ${currentSession.session_number}`}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                </div>

                {/* Slider Line */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-white shadow-lg"
                  style={{ left: `${sliderValue[0]}%` }}
                >
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-white rounded-full shadow-lg flex items-center justify-center">
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </div>

                {/* Labels */}
                <div className="absolute top-4 left-4 bg-black/70 text-white px-3 py-1 rounded-md text-xs">
                  Before - Session {currentSession.session_number}
                </div>
                <div className="absolute top-4 right-4 bg-black/70 text-white px-3 py-1 rounded-md text-xs">
                  After - Session {comparisonSession.session_number}
                </div>

                {/* Fullscreen Button */}
                <Button
                  size="sm"
                  variant="secondary"
                  className="absolute bottom-4 right-4"
                  onClick={() => setIsFullscreen(true)}
                >
                  <Maximize2 className="w-4 h-4" />
                </Button>
              </div>

              {/* Slider Control */}
              <Slider
                value={sliderValue}
                onValueChange={setSliderValue}
                max={100}
                step={1}
                className="w-full"
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Single Session View */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-heading-5">
              Session {currentSession.session_number} Details
            </CardTitle>
            <Badge variant={selectedSessionIndex === 0 ? 'default' : 'secondary'}>
              {selectedSessionIndex === 0 ? 'Baseline' : `Day ${selectedSessionIndex * 7}`}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Session Image */}
          <div className="relative aspect-[4/3] rounded-lg overflow-hidden border">
            <img
              src={currentSession.image_url}
              alt={`Session ${currentSession.session_number}`}
              className="w-full h-full object-cover"
            />
          </div>

          {/* Metrics Comparison */}
          {currentSession.analysis_data?.key_metrics && selectedSessionIndex > 0 && (
            <div>
              <h4 className="text-heading-6 font-semibold mb-4">Progress Metrics</h4>
              <div className="grid gap-3">
                {currentSession.analysis_data.key_metrics.map((metric) => {
                  const change = getMetricChange(metric.name);
                  return (
                    <div
                      key={metric.name}
                      className="flex items-center justify-between p-3 rounded-lg border bg-card"
                    >
                      <div className="flex items-center gap-3">
                        {change && getChangeIcon(change.value)}
                        <span className="font-medium">{metric.name}</span>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold">{metric.value}</div>
                        {change && (
                          <div className={cn(
                            "text-xs",
                            change.value > 0 ? "text-scoring-good" : 
                            change.value < 0 ? "text-scoring-critical" : 
                            "text-muted-foreground"
                          )}>
                            {change.value > 0 ? '+' : ''}{change.percentage}%
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Overall Score */}
          {currentSession.analysis_data?.health_score && (
            <div className="p-4 rounded-lg border bg-card">
              <div className="flex items-center justify-between">
                <span className="font-medium">Overall Health Score</span>
                <div className="text-right">
                  <div className="text-2xl font-bold text-primary">
                    {currentSession.analysis_data.health_score}/10
                  </div>
                  {baselineSession?.analysis_data?.health_score && selectedSessionIndex > 0 && (
                    <div className={cn(
                      "text-sm",
                      currentSession.analysis_data.health_score > baselineSession.analysis_data.health_score
                        ? "text-scoring-good"
                        : "text-scoring-critical"
                    )}>
                      {currentSession.analysis_data.health_score > baselineSession.analysis_data.health_score
                        ? '↑'
                        : '↓'}{' '}
                      {Math.abs(
                        currentSession.analysis_data.health_score - baselineSession.analysis_data.health_score
                      ).toFixed(1)}{' '}
                      from baseline
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
