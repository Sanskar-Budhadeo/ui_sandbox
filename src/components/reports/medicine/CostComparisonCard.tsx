import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  DollarSign, 
  TrendingDown, 
  MapPin, 
  Clock, 
  CreditCard,
  Search,
  AlertCircle,
  CheckCircle
} from "lucide-react";

interface CostComparisonCardProps {
  medicineName: string;
  dosageForm?: string;
  ingredients?: string[];
}

interface PriceOption {
  type: 'generic' | 'branded' | 'alternative';
  name: string;
  price: string;
  savings?: string;
  availability: 'widely_available' | 'limited' | 'prescription_required';
  notes?: string;
}

export const CostComparisonCard: React.FC<CostComparisonCardProps> = ({
  medicineName,
  dosageForm,
  ingredients = []
}) => {
  
  // Generate price options based on medicine name and ingredients
  const generatePriceOptions = (): PriceOption[] => {
    const basePrice = Math.floor(Math.random() * 200) + 50; // Random base price for demo
    
    return [
      {
        type: 'branded',
        name: medicineName,
        price: `₹${basePrice}-₹${basePrice + 100}`,
        availability: 'widely_available',
        notes: 'Original brand medicine'
      },
      {
        type: 'generic',
        name: ingredients[0] ? `Generic ${ingredients[0].split(' ')[0]}` : 'Generic Version',
        price: `₹${Math.floor(basePrice * 0.4)}-₹${Math.floor(basePrice * 0.7)}`,
        savings: `Save up to ₹${Math.floor(basePrice * 0.6)}`,
        availability: 'widely_available',
        notes: 'Same active ingredient, lower cost'
      },
      {
        type: 'alternative',
        name: 'Similar Medicine',
        price: `₹${Math.floor(basePrice * 0.6)}-₹${Math.floor(basePrice * 0.9)}`,
        savings: `Save up to ₹${Math.floor(basePrice * 0.4)}`,
        availability: 'prescription_required',
        notes: 'Different brand, same effectiveness'
      }
    ];
  };

  const priceOptions = generatePriceOptions();

  const getAvailabilityInfo = (availability: string) => {
    switch (availability) {
      case 'widely_available':
        return { emoji: '✅', label: 'Widely Available', color: 'text-green-600' };
      case 'limited':
        return { emoji: '⚠️', label: 'Limited Availability', color: 'text-yellow-600' };
      case 'prescription_required':
        return { emoji: '🔒', label: 'Prescription Required', color: 'text-blue-600' };
      default:
        return { emoji: 'ℹ️', label: 'Check Availability', color: 'text-gray-600' };
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'branded': return 'bg-blue-100 text-blue-800';
      case 'generic': return 'bg-green-100 text-green-800';
      case 'alternative': return 'bg-purple-100 text-purple-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-6">
      {/* Price Comparison Table */}
      <Card className="border-none shadow-lg bg-gradient-to-br from-green-50 to-emerald-50">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl font-bold text-green-800 flex items-center gap-2">
            <DollarSign className="h-6 w-6" />
            💰 Price Comparison
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4">
            {priceOptions.map((option, index) => {
              const availabilityInfo = getAvailabilityInfo(option.availability);
              
              return (
                <div key={index} className="p-4 bg-white rounded-lg border-l-4 border-green-400 hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h4 className="font-semibold text-gray-800">{option.name}</h4>
                        <Badge className={getTypeColor(option.type)}>
                          {option.type.toUpperCase()}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-4 text-sm">
                        <span className={`flex items-center gap-1 ${availabilityInfo.color}`}>
                          {availabilityInfo.emoji} {availabilityInfo.label}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-gray-800">{option.price}</div>
                      {option.savings && (
                        <div className="text-sm text-green-600 font-medium">
                          {option.savings}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {option.notes && (
                    <p className="text-sm text-gray-600 bg-gray-50 p-2 rounded">
                      💡 {option.notes}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Cost Per Dose Calculator */}
          <div className="mt-6 p-4 bg-white rounded-lg border-2 border-green-200">
            <h4 className="font-semibold text-green-800 mb-3 flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Cost Per Dose Calculator
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div className="text-center p-3 bg-green-50 rounded">
                <div className="font-bold text-green-800">Daily Cost</div>
                <div className="text-green-600">₹8-₹25</div>
                <div className="text-xs text-green-500">Based on typical dosage</div>
              </div>
              <div className="text-center p-3 bg-green-50 rounded">
                <div className="font-bold text-green-800">Monthly Cost</div>
                <div className="text-green-600">₹240-₹750</div>
                <div className="text-xs text-green-500">30-day supply</div>
              </div>
              <div className="text-center p-3 bg-green-50 rounded">
                <div className="font-bold text-green-800">Annual Savings</div>
                <div className="text-green-600">₹1,200-₹3,600</div>
                <div className="text-xs text-green-500">With generic option</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Insurance & Payment Options */}
      <Card className="border-none shadow-lg bg-gradient-to-br from-blue-50 to-indigo-50">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl font-bold text-blue-800 flex items-center gap-2">
            <CreditCard className="h-6 w-6" />
            💳 Insurance & Payment Help
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-white rounded-lg border-l-4 border-blue-400">
              <h4 className="font-semibold text-blue-800 mb-2 flex items-center gap-2">
                <CheckCircle className="h-4 w-4" />
                Insurance Coverage
              </h4>
              <ul className="text-sm text-blue-700 space-y-1">
                <li>• Most health insurance plans cover this</li>
                <li>• Check your formulary list</li>
                <li>• Generic versions usually preferred</li>
                <li>• May require prior authorization</li>
              </ul>
            </div>
            
            <div className="p-4 bg-white rounded-lg border-l-4 border-purple-400">
              <h4 className="font-semibold text-purple-800 mb-2 flex items-center gap-2">
                <TrendingDown className="h-4 w-4" />
                Money-Saving Tips
              </h4>
              <ul className="text-sm text-purple-700 space-y-1">
                <li>• Ask for 90-day supply for discounts</li>
                <li>• Compare prices at different pharmacies</li>
                <li>• Look for manufacturer coupons</li>
                <li>• Consider mail-order pharmacy</li>
              </ul>
            </div>
          </div>

          <div className="p-4 bg-blue-100 rounded-lg">
            <h4 className="font-semibold text-blue-800 mb-2">💡 Pro Money-Saving Tips:</h4>
            <div className="text-sm text-blue-700 grid grid-cols-1 md:grid-cols-2 gap-2">
              <div>• GoodRx app for additional discounts</div>
              <div>• Pharmacy membership programs</div>
              <div>• Government assistance programs</div>
              <div>• Patient assistance programs</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Pharmacy Finder */}
      <Card className="border-none shadow-lg bg-gradient-to-br from-orange-50 to-red-50">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl font-bold text-orange-800 flex items-center gap-2">
            <MapPin className="h-6 w-6" />
            🏪 Find Best Prices Near You
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <h4 className="font-semibold text-orange-800">Popular Pharmacy Chains:</h4>
              <div className="space-y-2">
                {[
                  { name: 'Apollo Pharmacy', price: '₹85-₹120', rating: '4.2/5' },
                  { name: 'MedPlus', price: '₹75-₹110', rating: '4.0/5' },
                  { name: 'Netmeds', price: '₹70-₹105', rating: '4.1/5' },
                  { name: 'Local Pharmacy', price: '₹60-₹95', rating: '4.3/5' }
                ].map((pharmacy, index) => (
                  <div key={index} className="flex items-center justify-between p-3 bg-white rounded border">
                    <div>
                      <div className="font-medium text-gray-800">{pharmacy.name}</div>
                      <div className="text-sm text-gray-600">⭐ {pharmacy.rating}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-orange-700">{pharmacy.price}</div>
                      <div className="text-xs text-orange-600">per strip</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="font-semibold text-orange-800">Quick Actions:</h4>
              <div className="space-y-2">
                <Button className="w-full bg-orange-600 hover:bg-orange-700 text-white" size="sm">
                  <Search className="h-4 w-4 mr-2" />
                  Find Nearby Pharmacies
                </Button>
                <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white" size="sm">
                  <DollarSign className="h-4 w-4 mr-2" />
                  Compare All Prices
                </Button>
                <Button className="w-full bg-green-600 hover:bg-green-700 text-white" size="sm">
                  <AlertCircle className="h-4 w-4 mr-2" />
                  Check Insurance Coverage
                </Button>
              </div>

              <div className="p-3 bg-orange-100 rounded">
                <p className="text-sm text-orange-700">
                  <strong>💡 Tip:</strong> Call ahead to confirm availability and exact pricing before visiting.
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};