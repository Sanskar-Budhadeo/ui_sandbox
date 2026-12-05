
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Droplets, LineChart, Ruler, Scissors, Wind } from "lucide-react";

interface HairCharacteristicsProps {
  hairType: string;
  density: string;
  elasticity: string;
  breakageRate: number;
  protectionLevel: string;
}

export const HairCharacteristics = ({
  hairType,
  density,
  elasticity,
  breakageRate,
  protectionLevel,
}: HairCharacteristicsProps) => {
  const characteristics = [
    { label: "Hair Type", value: hairType, icon: Wind },
    { label: "Density", value: density, icon: Ruler },
    { label: "Elasticity", value: elasticity, icon: Droplets },
    { label: "Breakage Rate", value: `${breakageRate}%`, icon: Scissors },
    { label: "Protection", value: protectionLevel, icon: LineChart },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Hair Characteristics</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {characteristics.map(({ label, value, icon: Icon }) => (
            <div key={label} className="flex items-center space-x-3 p-3 border rounded-lg">
              <Icon className="w-5 h-5 text-gray-400" />
              <div>
                <p className="text-sm text-gray-500">{label}</p>
                <p className="font-medium">{value}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
