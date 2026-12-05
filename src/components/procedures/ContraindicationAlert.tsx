import React from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, AlertCircle, XCircle, Info } from 'lucide-react';
import { Contraindication } from '@/hooks/useContraindications';

interface ContraindicationAlertProps {
  contraindications: Contraindication[];
  onAcknowledge?: (id: string) => void;
  acknowledged?: string[];
}

const severityConfig = {
  info: { icon: Info, color: 'bg-blue-50 border-blue-200 text-blue-800', badge: 'secondary' as const },
  warning: { icon: AlertCircle, color: 'bg-amber-50 border-amber-200 text-amber-800', badge: 'outline' as const },
  critical: { icon: AlertTriangle, color: 'bg-orange-50 border-orange-200 text-orange-800', badge: 'destructive' as const },
  absolute: { icon: XCircle, color: 'bg-red-50 border-red-200 text-red-900', badge: 'destructive' as const },
};

export const ContraindicationAlert: React.FC<ContraindicationAlertProps> = ({
  contraindications,
  onAcknowledge,
  acknowledged = [],
}) => {
  if (contraindications.length === 0) return null;

  const hasAbsolute = contraindications.some(c => c.severity === 'absolute');
  const hasCritical = contraindications.some(c => c.severity === 'critical');

  return (
    <div className="space-y-3">
      {hasAbsolute && (
        <Alert variant="destructive" className="border-2">
          <XCircle className="h-5 w-5" />
          <AlertTitle className="font-bold">Absolute Contraindication Detected</AlertTitle>
          <AlertDescription>
            This procedure cannot proceed. The patient has a condition that absolutely contraindicates this treatment.
          </AlertDescription>
        </Alert>
      )}

      {hasCritical && !hasAbsolute && (
        <Alert className="border-orange-500 bg-orange-50">
          <AlertTriangle className="h-5 w-5 text-orange-600" />
          <AlertTitle className="font-bold text-orange-800">Critical Warning</AlertTitle>
          <AlertDescription className="text-orange-700">
            Significant contraindications found. Proceed only with extreme caution and documented override.
          </AlertDescription>
        </Alert>
      )}

      <div className="space-y-2">
        {contraindications.map((item) => {
          const config = severityConfig[item.severity];
          const Icon = config.icon;
          const isAcknowledged = acknowledged.includes(item.id);

          return (
            <div
              key={item.id}
              className={`p-3 rounded-lg border ${config.color} ${
                isAcknowledged ? 'opacity-60' : ''
              }`}
            >
              <div className="flex items-start gap-3">
                <Icon className="h-5 w-5 mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold">{item.condition_name}</span>
                    <Badge variant={config.badge} className="text-xs">
                      {item.severity.toUpperCase()}
                    </Badge>
                  </div>
                  {item.condition_description && (
                    <p className="text-sm opacity-90">{item.condition_description}</p>
                  )}
                  {item.action_required && (
                    <p className="text-sm font-medium mt-2">
                      Action: {item.action_required}
                    </p>
                  )}
                </div>
                {onAcknowledge && item.severity !== 'absolute' && (
                  <button
                    onClick={() => onAcknowledge(item.id)}
                    className={`text-xs underline ${isAcknowledged ? 'line-through' : ''}`}
                    disabled={isAcknowledged}
                  >
                    {isAcknowledged ? 'Acknowledged' : 'Acknowledge'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
