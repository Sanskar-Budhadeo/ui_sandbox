import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AlertCircle, CheckCircle, AlertTriangle, Phone, Calendar, FileText, TrendingUp } from 'lucide-react';
import { motion } from 'framer-motion';
interface ClinicalFinding {
  id: string;
  area: string;
  condition: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  priority: number;
  description: string;
  actionRequired: string;
  urgency: 'immediate' | 'urgent' | 'routine';
}
interface ClinicalExecutiveSummaryProps {
  findings: ClinicalFinding[];
  overallRiskLevel: 'low' | 'medium' | 'high' | 'critical';
  patientId: string;
  analysisDate: string;
  onUrgentReferral: () => void;
  onTreatmentPlan: () => void;
  onScheduleFollowup: () => void;
  onGeneratePatientSummary: () => void;
}
export const ClinicalExecutiveSummary: React.FC<ClinicalExecutiveSummaryProps> = ({
  findings,
  overallRiskLevel,
  patientId,
  analysisDate,
  onUrgentReferral,
  onTreatmentPlan,
  onScheduleFollowup,
  onGeneratePatientSummary
}) => {
  const getRiskConfig = (risk: string) => {
    switch (risk) {
      case 'critical':
        return {
          color: 'text-scoring-critical',
          bgColor: 'bg-scoring-critical/10 border-scoring-critical/30',
          icon: AlertCircle,
          label: 'CRITICAL RISK',
          description: 'Immediate intervention required'
        };
      case 'high':
        return {
          color: 'text-scoring-poor',
          bgColor: 'bg-scoring-poor/10 border-scoring-poor/30',
          icon: AlertTriangle,
          label: 'HIGH RISK',
          description: 'Urgent attention needed'
        };
      case 'medium':
        return {
          color: 'text-scoring-average',
          bgColor: 'bg-scoring-average/10 border-scoring-average/30',
          icon: AlertTriangle,
          label: 'MODERATE RISK',
          description: 'Monitoring recommended'
        };
      default:
        return {
          color: 'text-scoring-good',
          bgColor: 'bg-scoring-good/10 border-scoring-good/30',
          icon: CheckCircle,
          label: 'LOW RISK',
          description: 'Routine care sufficient'
        };
    }
  };
  const getSeverityConfig = (severity: string) => {
    switch (severity) {
      case 'critical':
        return {
          color: 'text-scoring-critical',
          bgColor: 'bg-scoring-critical/10'
        };
      case 'high':
        return {
          color: 'text-scoring-poor',
          bgColor: 'bg-scoring-poor/10'
        };
      case 'medium':
        return {
          color: 'text-scoring-average',
          bgColor: 'bg-scoring-average/10'
        };
      default:
        return {
          color: 'text-scoring-good',
          bgColor: 'bg-scoring-good/10'
        };
    }
  };
  const topPriorityFindings = findings.sort((a, b) => b.priority - a.priority).slice(0, 3);
  const riskConfig = getRiskConfig(overallRiskLevel);
  const RiskIcon = riskConfig.icon;
  const urgentCount = findings.filter(f => f.urgency === 'immediate').length;
  const highPriorityCount = findings.filter(f => f.urgency === 'urgent').length;
  return <motion.div initial={{
    opacity: 0,
    y: -20
  }} animate={{
    opacity: 1,
    y: 0
  }} className="space-y-6">
      {/* Overall Risk Assessment */}
      

      {/* Top Priority Findings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-scoring-poor" />
            Top Priority Findings
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {topPriorityFindings.length > 0 ? topPriorityFindings.map((finding, index) => {
            const severityConfig = getSeverityConfig(finding.severity);
            return <motion.div key={finding.id} initial={{
              opacity: 0,
              x: -20
            }} animate={{
              opacity: 1,
              x: 0
            }} transition={{
              delay: index * 0.1
            }} className={`p-4 rounded-lg border-l-4 ${severityConfig.bgColor} border-l-current`}>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Badge variant="secondary" className={`${severityConfig.color} font-medium`}>
                            #{index + 1}
                          </Badge>
                          <Badge variant="outline" className="text-xs">
                            {finding.area}
                          </Badge>
                          <Badge variant="secondary" className={`text-xs ${severityConfig.color}`}>
                            {finding.severity.toUpperCase()}
                          </Badge>
                        </div>
                        <h4 className="font-semibold text-foreground mb-1">
                          {finding.condition}
                        </h4>
                        <p className="text-sm text-muted-foreground mb-2">
                          {finding.description}
                        </p>
                        <p className="text-sm font-medium text-primary">
                          Action: {finding.actionRequired}
                        </p>
                      </div>
                      <div className="ml-4">
                        <Badge variant={finding.urgency === 'immediate' ? 'destructive' : 'secondary'} className="text-xs">
                          {finding.urgency}
                        </Badge>
                      </div>
                    </div>
                  </motion.div>;
          }) : <div className="text-center py-8 text-muted-foreground">
                <CheckCircle className="w-12 h-12 mx-auto mb-3 text-scoring-good" />
                <p>No significant findings requiring immediate attention</p>
                <p className="text-sm">Routine monitoring and care recommended</p>
              </div>}
          </div>
        </CardContent>
      </Card>
    </motion.div>;
};