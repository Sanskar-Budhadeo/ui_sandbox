import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Clock, 
  Sun, 
  Moon, 
  Coffee, 
  Utensils,
  Pill,
  Calendar,
  Bell,
  CheckCircle,
  AlertTriangle,
  Info
} from "lucide-react";

interface DetailedUsageGuideProps {
  dosageForm?: string;
  routeOfAdministration?: string;
  usageGuidelines?: string;
  medicineName: string;
}

interface DosageTime {
  time: string;
  description: string;
  icon: React.ReactNode;
  tips: string[];
}

export const DetailedUsageGuide: React.FC<DetailedUsageGuideProps> = ({
  dosageForm,
  routeOfAdministration,
  usageGuidelines,
  medicineName
}) => {
  const [selectedSchedule, setSelectedSchedule] = useState<'once' | 'twice' | 'thrice'>('twice');

  const getDosageSchedules = () => {
    const schedules = {
      once: [
        {
          time: "Morning (8:00 AM)",
          description: "Take with breakfast",
          icon: <Sun className="h-4 w-4 text-yellow-500" />,
          tips: ["Take with food to reduce stomach upset", "Set a daily alarm", "Take at the same time each day"]
        }
      ],
      twice: [
        {
          time: "Morning (8:00 AM)",
          description: "Take with breakfast",
          icon: <Sun className="h-4 w-4 text-yellow-500" />,
          tips: ["Take with food", "Morning routine"]
        },
        {
          time: "Evening (8:00 PM)",
          description: "Take with dinner",
          icon: <Moon className="h-4 w-4 text-blue-500" />,
          tips: ["12 hours apart", "With evening meal"]
        }
      ],
      thrice: [
        {
          time: "Morning (8:00 AM)",
          description: "Take with breakfast",
          icon: <Sun className="h-4 w-4 text-yellow-500" />,
          tips: ["Start your day", "With food"]
        },
        {
          time: "Afternoon (2:00 PM)",
          description: "Take with lunch or snack",
          icon: <Coffee className="h-4 w-4 text-orange-500" />,
          tips: ["8 hours apart", "Light snack okay"]
        },
        {
          time: "Night (10:00 PM)",
          description: "Take before bed",
          icon: <Moon className="h-4 w-4 text-blue-500" />,
          tips: ["Before sleeping", "With water"]
        }
      ]
    };
    return schedules[selectedSchedule];
  };

  const getStepByStepInstructions = () => {
    const formLower = dosageForm?.toLowerCase() || '';
    
    if (formLower.includes('tablet') || formLower.includes('capsule')) {
      return [
        { step: 1, icon: <Pill className="h-5 w-5 text-blue-500" />, title: "Prepare", description: "Wash your hands and have a full glass of water ready" },
        { step: 2, icon: <Utensils className="h-5 w-5 text-green-500" />, title: "With Food", description: "Take with food or shortly after eating to reduce stomach upset" },
        { step: 3, icon: <CheckCircle className="h-5 w-5 text-purple-500" />, title: "Swallow Whole", description: "Swallow the tablet/capsule whole with water. Do not crush or chew" },
        { step: 4, icon: <Calendar className="h-5 w-5 text-orange-500" />, title: "Track", description: "Mark it down in your medication tracker or phone app" }
      ];
    }
    
    if (formLower.includes('liquid') || formLower.includes('syrup')) {
      return [
        { step: 1, icon: <Pill className="h-5 w-5 text-blue-500" />, title: "Shake Well", description: "Shake the bottle for 10-15 seconds before each use" },
        { step: 2, icon: <Utensils className="h-5 w-5 text-green-500" />, title: "Measure Carefully", description: "Use the measuring cup or spoon provided. Kitchen spoons are not accurate" },
        { step: 3, icon: <CheckCircle className="h-5 w-5 text-purple-500" />, title: "Take as Directed", description: "Swallow the measured dose. Can be taken with or without food" },
        { step: 4, icon: <Calendar className="h-5 w-5 text-orange-500" />, title: "Store Properly", description: "Recap tightly and store as directed on the label" }
      ];
    }

    return [
      { step: 1, icon: <Info className="h-5 w-5 text-blue-500" />, title: "Read Label", description: "Always read the medication label and follow instructions exactly" },
      { step: 2, icon: <Utensils className="h-5 w-5 text-green-500" />, title: "Follow Timing", description: "Take at the recommended times for best effectiveness" },
      { step: 3, icon: <CheckCircle className="h-5 w-5 text-purple-500" />, title: "Be Consistent", description: "Take the same way each time for consistent results" },
      { step: 4, icon: <Calendar className="h-5 w-5 text-orange-500" />, title: "Track Progress", description: "Keep track of when you take it and how you feel" }
    ];
  };

  const getBestPractices = () => [
    { icon: "⏰", title: "Set Reminders", tip: "Use phone alarms or medication reminder apps" },
    { icon: "📝", title: "Keep a Log", tip: "Write down when you take each dose" },
    { icon: "🥛", title: "Drink Water", tip: "Take with a full glass of water unless directed otherwise" },
    { icon: "🍽️", title: "Food Timing", tip: "Take with food if it causes stomach upset" },
    { icon: "💊", title: "Pill Box", tip: "Use a weekly pill organizer to avoid missing doses" },
    { icon: "📞", title: "Ask Questions", tip: "Contact pharmacist or doctor if you're unsure about anything" }
  ];

  return (
    <div className="space-y-6">
      {/* Dosage Schedule Selector */}
      <Card className="border-none shadow-lg bg-gradient-to-br from-blue-50 to-indigo-50">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl font-bold text-blue-800 flex items-center gap-2">
            <Clock className="h-6 w-6" />
            ⏰ When to Take This Medicine
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2 mb-4">
            <Button
              onClick={() => setSelectedSchedule('once')}
              variant={selectedSchedule === 'once' ? 'default' : 'outline'}
              size="sm"
            >
              Once Daily
            </Button>
            <Button
              onClick={() => setSelectedSchedule('twice')}
              variant={selectedSchedule === 'twice' ? 'default' : 'outline'}
              size="sm"
            >
              Twice Daily
            </Button>
            <Button
              onClick={() => setSelectedSchedule('thrice')}
              variant={selectedSchedule === 'thrice' ? 'default' : 'outline'}
              size="sm"
            >
              Three Times Daily
            </Button>
          </div>

          <div className="grid gap-4">
            {getDosageSchedules().map((schedule, index) => (
              <div key={index} className="p-4 bg-white rounded-lg border-l-4 border-blue-400">
                <div className="flex items-center gap-3 mb-2">
                  {schedule.icon}
                  <h4 className="font-semibold text-blue-800">{schedule.time}</h4>
                  <Badge className="bg-blue-100 text-blue-800">{schedule.description}</Badge>
                </div>
                <div className="flex flex-wrap gap-2">
                  {schedule.tips.map((tip, tipIndex) => (
                    <span key={tipIndex} className="text-xs bg-blue-50 text-blue-600 px-2 py-1 rounded">
                      💡 {tip}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="p-3 bg-blue-100 rounded-lg">
            <p className="text-sm text-blue-700">
              <strong>⚡ Important:</strong> Try to take your medicine at the same times each day. 
              This helps maintain steady levels in your body for best results.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Step-by-Step Instructions */}
      <Card className="border-none shadow-lg bg-gradient-to-br from-green-50 to-emerald-50">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl font-bold text-green-800 flex items-center gap-2">
            <CheckCircle className="h-6 w-6" />
            📋 How to Take This Medicine (Step-by-Step)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4">
            {getStepByStepInstructions().map((instruction) => (
              <div key={instruction.step} className="flex items-start gap-4 p-4 bg-white rounded-lg border-l-4 border-green-400">
                <div className="flex items-center justify-center w-8 h-8 bg-green-100 rounded-full flex-shrink-0">
                  <span className="text-sm font-bold text-green-800">{instruction.step}</span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    {instruction.icon}
                    <h4 className="font-semibold text-green-800">{instruction.title}</h4>
                  </div>
                  <p className="text-sm text-green-700">{instruction.description}</p>
                </div>
              </div>
            ))}
          </div>

          {usageGuidelines && (
            <div className="p-4 bg-green-100 rounded-lg border-l-4 border-green-500">
              <h4 className="font-semibold text-green-800 mb-2">📖 Additional Instructions:</h4>
              <p className="text-sm text-green-700">{usageGuidelines}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Best Practices */}
      <Card className="border-none shadow-lg bg-gradient-to-br from-purple-50 to-pink-50">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl font-bold text-purple-800 flex items-center gap-2">
            <Bell className="h-6 w-6" />
            💡 Pro Tips for Success
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {getBestPractices().map((practice, index) => (
              <div key={index} className="p-4 bg-white rounded-lg border-l-4 border-purple-400">
                <div className="flex items-start gap-3">
                  <span className="text-2xl">{practice.icon}</span>
                  <div>
                    <h4 className="font-semibold text-purple-800 mb-1">{practice.title}</h4>
                    <p className="text-sm text-purple-700">{practice.tip}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 p-4 bg-purple-100 rounded-lg">
            <h4 className="font-semibold text-purple-800 mb-2">🎯 Success Tracker:</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div className="text-center p-3 bg-white rounded">
                <div className="text-2xl mb-1">📅</div>
                <div className="font-bold text-purple-800">Day 1-3</div>
                <div className="text-purple-600">Getting started</div>
              </div>
              <div className="text-center p-3 bg-white rounded">
                <div className="text-2xl mb-1">⚡</div>
                <div className="font-bold text-purple-800">Day 4-7</div>
                <div className="text-purple-600">Building routine</div>
              </div>
              <div className="text-center p-3 bg-white rounded">
                <div className="text-2xl mb-1">🏆</div>
                <div className="font-bold text-purple-800">Week 2+</div>
                <div className="text-purple-600">Steady habit</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Emergency Information */}
      <Card className="border-none shadow-lg bg-gradient-to-br from-red-50 to-orange-50">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl font-bold text-red-800 flex items-center gap-2">
            <AlertTriangle className="h-6 w-6" />
            🚨 When to Stop & Call Doctor
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-white rounded-lg border-l-4 border-red-400">
              <h4 className="font-semibold text-red-800 mb-2">🛑 Stop Immediately If:</h4>
              <ul className="text-sm text-red-700 space-y-1">
                <li>• Severe allergic reaction (rash, swelling, difficulty breathing)</li>
                <li>• Severe stomach pain or nausea</li>
                <li>• Unusual bleeding or bruising</li>
                <li>• Severe dizziness or fainting</li>
              </ul>
            </div>
            
            <div className="p-4 bg-white rounded-lg border-l-4 border-orange-400">
              <h4 className="font-semibold text-orange-800 mb-2">📞 Call Doctor If:</h4>
              <ul className="text-sm text-orange-700 space-y-1">
                <li>• No improvement after recommended time</li>
                <li>• New or worsening symptoms</li>
                <li>• Questions about side effects</li>
                <li>• Need to stop for any reason</li>
              </ul>
            </div>
          </div>

          <div className="p-3 bg-red-100 rounded-lg">
            <p className="text-sm text-red-700">
              <strong>Emergency:</strong> Call 108 for life-threatening reactions. 
              <strong>Poison Control:</strong> Call 1066 for overdose situations.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};