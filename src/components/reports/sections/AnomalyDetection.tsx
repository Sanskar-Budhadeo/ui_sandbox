import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  AlertTriangle, 
  AlertCircle,
  Stethoscope,
  Phone,
  Clock,
  ExternalLink
} from 'lucide-react';
import { motion } from 'framer-motion';

export interface Anomaly {
  id: string;
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: string;
  indicatorValues?: {
    actual: string | number;
    expected: string | number;
    unit?: string;
  };
  recommendations: string[];
  requiresConsultation: boolean;
  urgencyLevel: 'routine' | 'urgent' | 'immediate';
  confidence: number; // 0-100
}

interface AnomalyDetectionProps {
  anomalies: Anomaly[];
  analysisType: 'facial' | 'hair' | 'skin';
  patientId: string;
  onConsultDoctor?: () => void;
}

const getSeverityConfig = (severity: Anomaly['severity']) => {
  switch (severity) {
    case 'critical':
      return {
        color: 'bg-red-100 text-red-800 border-red-200',
        icon: <AlertTriangle className="w-4 h-4" />,
        bgClass: 'bg-red-50 border-red-200'
      };
    case 'high':
      return {
        color: 'bg-orange-100 text-orange-800 border-orange-200',
        icon: <AlertCircle className="w-4 h-4" />,
        bgClass: 'bg-orange-50 border-orange-200'
      };
    case 'medium':
      return {
        color: 'bg-yellow-100 text-yellow-800 border-yellow-200',
        icon: <AlertCircle className="w-4 h-4" />,
        bgClass: 'bg-yellow-50 border-yellow-200'
      };
    case 'low':
      return {
        color: 'bg-blue-100 text-blue-800 border-blue-200',
        icon: <AlertCircle className="w-4 h-4" />,
        bgClass: 'bg-blue-50 border-blue-200'
      };
  }
};

const getUrgencyConfig = (urgency: Anomaly['urgencyLevel']) => {
  switch (urgency) {
    case 'immediate':
      return {
        text: 'Immediate consultation required',
        icon: <AlertTriangle className="w-4 h-4" />,
        color: 'text-red-600',
        bgColor: 'bg-red-100'
      };
    case 'urgent':
      return {
        text: 'Consultation within 24-48 hours',
        icon: <Clock className="w-4 h-4" />,
        color: 'text-orange-600',
        bgColor: 'bg-orange-100'
      };
    case 'routine':
      return {
        text: 'Schedule routine consultation',
        icon: <Stethoscope className="w-4 h-4" />,
        color: 'text-blue-600',
        bgColor: 'bg-blue-100'
      };
  }
};

const AnomalyCard: React.FC<{ anomaly: Anomaly; onConsultDoctor?: () => void }> = ({ 
  anomaly, 
  onConsultDoctor 
}) => {
  const severityConfig = getSeverityConfig(anomaly.severity);
  const urgencyConfig = getUrgencyConfig(anomaly.urgencyLevel);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={`border-2 rounded-lg p-4 ${severityConfig.bgClass}`}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          {severityConfig.icon}
          <h4 className="font-semibold text-gray-900">{anomaly.title}</h4>
          <Badge className={severityConfig.color}>
            {anomaly.severity.toUpperCase()}
          </Badge>
        </div>
        <div className="text-right text-xs text-gray-500">
          {anomaly.confidence}% confidence
        </div>
      </div>

      <p className="text-gray-700 text-sm mb-3">{anomaly.description}</p>

      {/* Indicator Values */}
      {anomaly.indicatorValues && (
        <div className="bg-white/60 p-3 rounded-lg mb-3">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-gray-600">Observed:</span>
              <span className="ml-2 font-medium text-red-600">
                {anomaly.indicatorValues.actual}
                {anomaly.indicatorValues.unit && ` ${anomaly.indicatorValues.unit}`}
              </span>
            </div>
            <div>
              <span className="text-gray-600">Expected:</span>
              <span className="ml-2 font-medium text-green-600">
                {anomaly.indicatorValues.expected}
                {anomaly.indicatorValues.unit && ` ${anomaly.indicatorValues.unit}`}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Recommendations */}
      {anomaly.recommendations.length > 0 && (
        <div className="mb-3">
          <p className="text-sm font-medium text-gray-800 mb-2">Recommendations:</p>
          <ul className="space-y-1">
            {anomaly.recommendations.slice(0, 3).map((rec, idx) => (
              <li key={idx} className="text-xs text-gray-600 flex items-start gap-1">
                <span className="w-1 h-1 rounded-full bg-gray-400 mt-1.5 flex-shrink-0" />
                {rec}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Consultation Alert */}
      {anomaly.requiresConsultation && (
        <Alert className={`${urgencyConfig.bgColor} border-0`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {urgencyConfig.icon}
              <AlertDescription className={`text-sm font-medium ${urgencyConfig.color}`}>
                {urgencyConfig.text}
              </AlertDescription>
            </div>
            {onConsultDoctor && (
              <Button 
                size="sm" 
                variant="outline"
                onClick={onConsultDoctor}
                className="ml-2"
              >
                <Phone className="w-3 h-3 mr-1" />
                Consult Doctor
              </Button>
            )}
          </div>
        </Alert>
      )}
    </motion.div>
  );
};

export const AnomalyDetection: React.FC<AnomalyDetectionProps> = ({
  anomalies,
  analysisType,
  patientId,
  onConsultDoctor
}) => {
  // Sort anomalies by severity and urgency
  const sortedAnomalies = [...anomalies].sort((a, b) => {
    const severityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
    const urgencyOrder = { immediate: 3, urgent: 2, routine: 1 };
    
    if (severityOrder[a.severity] !== severityOrder[b.severity]) {
      return severityOrder[b.severity] - severityOrder[a.severity];
    }
    return urgencyOrder[b.urgencyLevel] - urgencyOrder[a.urgencyLevel];
  });

  const criticalAnomalies = anomalies.filter(a => a.severity === 'critical');
  const requiresConsultation = anomalies.some(a => a.requiresConsultation);
  const immediateAnomalies = anomalies.filter(a => a.urgencyLevel === 'immediate');

  if (anomalies.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-green-600">
            <Stethoscope className="w-5 h-5" />
            Anomaly Detection - No Concerns Detected
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-6">
            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
              <Stethoscope className="w-6 h-6 text-green-600" />
            </div>
            <p className="text-gray-600">
              No unusual patterns or concerning anomalies detected in your {analysisType} analysis.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-2 border-orange-200">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-orange-600">
            <AlertTriangle className="w-5 h-5" />
            Anomaly Detection - {anomalies.length} Issue{anomalies.length > 1 ? 's' : ''} Found
          </CardTitle>
          <div className="flex items-center gap-2">
            {criticalAnomalies.length > 0 && (
              <Badge className="bg-red-100 text-red-800 border-red-200">
                {criticalAnomalies.length} Critical
              </Badge>
            )}
            {requiresConsultation && onConsultDoctor && (
              <Button 
                size="sm" 
                variant="destructive"
                onClick={onConsultDoctor}
                className="flex items-center gap-2"
              >
                <Phone className="w-4 h-4" />
                Consult Doctor Now
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Immediate Action Alert */}
        {immediateAnomalies.length > 0 && (
          <Alert className="bg-red-50 border-red-200">
            <AlertTriangle className="w-4 h-4 text-red-600" />
            <AlertDescription className="text-red-800 font-medium">
              <strong>Immediate medical attention required!</strong> {immediateAnomalies.length} critical anomal{immediateAnomalies.length > 1 ? 'ies' : 'y'} detected that need urgent professional evaluation.
            </AlertDescription>
          </Alert>
        )}

        {/* Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
          <div className="text-center p-3 bg-red-50 rounded-lg">
            <div className="text-lg font-bold text-red-600">
              {anomalies.filter(a => a.severity === 'critical').length}
            </div>
            <div className="text-xs text-red-600">Critical</div>
          </div>
          <div className="text-center p-3 bg-orange-50 rounded-lg">
            <div className="text-lg font-bold text-orange-600">
              {anomalies.filter(a => a.severity === 'high').length}
            </div>
            <div className="text-xs text-orange-600">High</div>
          </div>
          <div className="text-center p-3 bg-yellow-50 rounded-lg">
            <div className="text-lg font-bold text-yellow-600">
              {anomalies.filter(a => a.severity === 'medium').length}
            </div>
            <div className="text-xs text-yellow-600">Medium</div>
          </div>
          <div className="text-center p-3 bg-blue-50 rounded-lg">
            <div className="text-lg font-bold text-blue-600">
              {anomalies.filter(a => a.severity === 'low').length}
            </div>
            <div className="text-xs text-blue-600">Low</div>
          </div>
        </div>

        {/* Anomaly Cards */}
        <div className="space-y-4">
          {sortedAnomalies.map((anomaly, index) => (
            <AnomalyCard 
              key={anomaly.id} 
              anomaly={anomaly} 
              onConsultDoctor={onConsultDoctor}
            />
          ))}
        </div>

        {/* Contact Information */}
        {requiresConsultation && (
          <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
            <div className="flex items-center gap-2 mb-2">
              <Phone className="w-4 h-4 text-blue-600" />
              <span className="font-medium text-blue-800">Need Medical Consultation</span>
            </div>
            <p className="text-blue-700 text-sm mb-3">
              Based on the detected anomalies, professional medical evaluation is recommended. 
              {immediateAnomalies.length > 0 && " Some findings require immediate attention."}
            </p>
            {onConsultDoctor && (
              <Button 
                onClick={onConsultDoctor}
                className="w-full"
                variant="default"
              >
                <ExternalLink className="w-4 h-4 mr-2" />
                Schedule Consultation
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};