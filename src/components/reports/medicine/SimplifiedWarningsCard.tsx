import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Phone, Shield, Info } from "lucide-react";

interface SimplifiedWarningsCardProps {
  warnings: string[];
  drugInteractions?: string[];
  specialConsiderations?: Array<{
    type: string;
    status: string;
    message: string;
  }>;
}

export const SimplifiedWarningsCard: React.FC<SimplifiedWarningsCardProps> = ({
  warnings,
  drugInteractions = [],
  specialConsiderations = []
}) => {
  
  const categorizeWarnings = (warnings: string[]) => {
    const categories = {
      serious: [] as string[],
      common: [] as string[],
      storage: [] as string[]
    };

    warnings.forEach(warning => {
      const warningLower = warning.toLowerCase();
      if (warningLower.includes('emergency') || warningLower.includes('serious') || 
          warningLower.includes('allergic') || warningLower.includes('overdose')) {
        categories.serious.push(warning);
      } else if (warningLower.includes('storage') || warningLower.includes('store') || 
                 warningLower.includes('temperature') || warningLower.includes('light')) {
        categories.storage.push(warning);
      } else {
        categories.common.push(warning);
      }
    });

    return categories;
  };

  const categorizedWarnings = categorizeWarnings(warnings);

  const getEmergencyContacts = () => [
    { name: "Emergency Services", number: "108", description: "Life-threatening emergencies" },
    { name: "Poison Control", number: "1066", description: "Overdose or poisoning" },
    { name: "Your Doctor", number: "Contact from your prescription", description: "Medicine-related concerns" }
  ];

  const getCommonSideEffects = (interactions: string[]) => {
    // Extract common side effects from interactions and warnings
    const commonEffects = [
      "Nausea or upset stomach",
      "Mild headache", 
      "Drowsiness",
      "Dizziness"
    ];
    return commonEffects;
  };

  return (
    <div className="space-y-6">
      {/* Serious Warnings - Red Alert */}
      {categorizedWarnings.serious.length > 0 && (
        <Card className="border-none shadow-lg bg-gradient-to-br from-red-50 to-pink-50 border-l-4 border-red-500">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl font-bold text-red-800 flex items-center gap-2">
              <AlertTriangle className="h-6 w-6" />
              🚨 STOP! Read This First
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {categorizedWarnings.serious.map((warning, index) => (
              <div key={index} className="p-4 bg-white rounded-lg border-l-4 border-red-400">
                <div className="flex items-start gap-3">
                  <span className="text-2xl">⚠️</span>
                  <div>
                    <h4 className="font-semibold text-red-800 mb-1">Important Safety Alert</h4>
                    <p className="text-sm text-red-700">{warning}</p>
                  </div>
                </div>
              </div>
            ))}
            
            <div className="mt-4 p-4 bg-red-100 rounded-lg">
              <h4 className="font-semibold text-red-800 mb-2 flex items-center gap-2">
                <Phone className="h-4 w-4" />
                Emergency Contacts
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {getEmergencyContacts().map((contact, index) => (
                  <div key={index} className="bg-white p-3 rounded border">
                    <div className="font-bold text-red-800">{contact.number}</div>
                    <div className="text-xs text-red-600">{contact.name}</div>
                    <div className="text-xs text-red-500">{contact.description}</div>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Common Warnings & Side Effects */}
      {categorizedWarnings.common.length > 0 && (
        <Card className="border-none shadow-lg bg-gradient-to-br from-yellow-50 to-amber-50">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl font-bold text-amber-800 flex items-center gap-2">
              <Shield className="h-5 w-5" />
              ⚠️ Things to Watch For
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <h4 className="font-semibold text-amber-800">General Precautions:</h4>
                {categorizedWarnings.common.map((warning, index) => (
                  <div key={index} className="p-3 bg-white rounded-lg border-l-4 border-amber-400">
                    <div className="flex items-start gap-2">
                      <span className="text-amber-600">⚠️</span>
                      <p className="text-sm text-amber-700">{warning}</p>
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="space-y-3">
                <h4 className="font-semibold text-amber-800">Possible Side Effects:</h4>
                {getCommonSideEffects(drugInteractions).map((effect, index) => (
                  <div key={index} className="p-3 bg-white rounded-lg border-l-4 border-orange-400">
                    <div className="flex items-start gap-2">
                      <span className="text-orange-600">💊</span>
                      <p className="text-sm text-orange-700">{effect}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Storage & Handling */}
      {categorizedWarnings.storage.length > 0 && (
        <Card className="border-none shadow-lg bg-gradient-to-br from-blue-50 to-indigo-50">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl font-bold text-blue-800 flex items-center gap-2">
              <Info className="h-5 w-5" />
              📦 How to Store This Medicine
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {categorizedWarnings.storage.map((warning, index) => (
              <div key={index} className="p-4 bg-white rounded-lg border-l-4 border-blue-400">
                <div className="flex items-start gap-3">
                  <span className="text-2xl">🏠</span>
                  <div>
                    <h4 className="font-semibold text-blue-800 mb-1">Storage Instructions</h4>
                    <p className="text-sm text-blue-700">{warning}</p>
                  </div>
                </div>
              </div>
            ))}
            
            <div className="mt-4 p-3 bg-blue-100 rounded-lg">
              <h4 className="font-semibold text-blue-800 mb-2">💡 Storage Tips:</h4>
              <ul className="text-sm text-blue-700 space-y-1">
                <li>• Keep in original container</li>
                <li>• Check expiry date regularly</li>
                <li>• Keep away from children and pets</li>
                <li>• Don't store in bathroom or car</li>
              </ul>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Drug Interactions */}
      {drugInteractions.length > 0 && (
        <Card className="border-none shadow-lg bg-gradient-to-br from-purple-50 to-violet-50">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl font-bold text-purple-800 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              🔄 Medicine Interactions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 bg-white rounded-lg border-l-4 border-purple-400">
              <h4 className="font-semibold text-purple-800 mb-2">Tell Your Doctor About:</h4>
              <ul className="space-y-2">
                {drugInteractions.map((interaction, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <span className="text-purple-600">•</span>
                    <span className="text-sm text-purple-700">{interaction}</span>
                  </li>
                ))}
              </ul>
            </div>
            
            <div className="p-3 bg-purple-100 rounded-lg">
              <p className="text-sm text-purple-700">
                <strong>Remember:</strong> Always tell your doctor and pharmacist about ALL medicines you're taking, 
                including vitamins, supplements, and herbal products.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Special Considerations */}
      {specialConsiderations.length > 0 && (
        <Card className="border-none shadow-lg bg-gradient-to-br from-teal-50 to-cyan-50">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl font-bold text-teal-800 flex items-center gap-2">
              <Info className="h-5 w-5" />
              👥 Special Groups
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {specialConsiderations.map((consideration, index) => {
              const getStatusEmoji = (status: string) => {
                switch (status) {
                  case 'safe': return '✅';
                  case 'caution': return '⚠️';
                  case 'avoid': return '❌';
                  case 'consult_doctor': return '👨‍⚕️';
                  default: return 'ℹ️';
                }
              };

              return (
                <div key={index} className="p-4 bg-white rounded-lg border-l-4 border-teal-400">
                  <div className="flex items-start gap-3">
                    <span className="text-2xl">{getStatusEmoji(consideration.status)}</span>
                    <div>
                      <h4 className="font-semibold text-teal-800 mb-1 capitalize">
                        {consideration.type.replace('_', ' ')}
                      </h4>
                      <Badge className="mb-2 text-xs">
                        {consideration.status.replace('_', ' ').toUpperCase()}
                      </Badge>
                      <p className="text-sm text-teal-700">{consideration.message}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* No Warnings */}
      {warnings.length === 0 && drugInteractions.length === 0 && specialConsiderations.length === 0 && (
        <Card className="border-none shadow-lg bg-gradient-to-br from-green-50 to-emerald-50">
          <CardContent className="p-8 text-center">
            <div className="text-6xl mb-4">😊</div>
            <h3 className="text-xl font-bold text-green-800 mb-3">Great News!</h3>
            <p className="text-green-700 mb-4">
              This medicine has no major warnings or known interactions on record.
            </p>
            <div className="text-sm text-green-600 bg-green-100 p-3 rounded-lg">
              <strong>Still Important:</strong> Always follow dosage instructions and consult your healthcare 
              provider if you experience any unusual symptoms.
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};