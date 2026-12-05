
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MechanismStep } from './mechanism/MechanismStep';
import { TargetSystems } from './mechanism/TargetSystems';
import { Activity, Clock, Loader2 } from 'lucide-react';

interface MechanismOfActionProps {
  description: string;
  mechanismSteps: string[];
  targetSystems: string[];
  onset?: string;
  duration?: string;
  isLoading?: boolean;
}

export const MechanismOfAction: React.FC<MechanismOfActionProps> = ({
  description,
  mechanismSteps,
  targetSystems,
  onset,
  duration,
  isLoading = false
}) => {
  if (isLoading) {
    return (
      <Card className="mt-6 overflow-hidden border-medicine-dark/10">
        <CardHeader className="bg-medicine-light pb-2">
          <CardTitle className="text-base flex items-center">
            <Activity className="mr-2 h-4 w-4" /> Mechanism of Action
          </CardTitle>
        </CardHeader>
        <CardContent className="flex justify-center items-center py-12">
          <Loader2 className="h-8 w-8 text-medicine-primary animate-spin" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mt-6 overflow-hidden border-medicine-dark/10">
      <CardHeader className="bg-medicine-light pb-2">
        <CardTitle className="text-base flex items-center">
          <Activity className="mr-2 h-4 w-4" /> Mechanism of Action
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4">
        <div className="mb-4">
          <p className="text-sm">{description}</p>
        </div>

        <div className="my-4">
          <h4 className="text-sm font-medium mb-2">How It Works:</h4>
          <div className="space-y-3">
            {mechanismSteps.map((step, index) => (
              <MechanismStep
                key={index}
                step={step}
                index={index}
                isLast={index === mechanismSteps.length - 1}
              />
            ))}
          </div>
        </div>

        <div className="mt-4">
          <h4 className="text-sm font-medium mb-2">Target Systems:</h4>
          <TargetSystems systems={targetSystems} />
        </div>

        {(onset || duration) && (
          <div className="mt-4 flex flex-wrap gap-4">
            {onset && (
              <div className="flex items-center bg-gray-50 px-3 py-2 rounded-md border border-gray-200">
                <Clock className="h-4 w-4 text-medicine-primary mr-2" />
                <div>
                  <p className="text-xs text-gray-500">Onset Time</p>
                  <p className="text-sm font-medium">{onset}</p>
                </div>
              </div>
            )}
            
            {duration && (
              <div className="flex items-center bg-gray-50 px-3 py-2 rounded-md border border-gray-200">
                <Clock className="h-4 w-4 text-medicine-primary mr-2" />
                <div>
                  <p className="text-xs text-gray-500">Duration</p>
                  <p className="text-sm font-medium">{duration}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
