import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, User, Scissors, Scan } from 'lucide-react';

export default function DoctorScanSelection() {
  const navigate = useNavigate();

  const scanCategories = [
    {
      id: 'face',
      title: 'Face Profile Analysis',
      description: 'Comprehensive facial skin analysis with multi-zone capture',
      icon: User,
      color: 'bg-blue-500',
      zones: ['Forehead', 'Left Cheek', 'Right Cheek', 'Chin', 'Around Eyes', 'Nose Area']
    },
    {
      id: 'hair',
      title: 'Hair Profile Analysis', 
      description: 'Detailed scalp and hair health assessment',
      icon: Scissors,
      color: 'bg-green-500',
      zones: ['Scalp Front', 'Scalp Crown', 'Scalp Back', 'Hair Strands', 'Scalp Sides']
    },
    {
      id: 'skin_area',
      title: 'Targeted Skin Areas',
      description: 'Analysis of specific skin concerns and problem areas',
      icon: Scan,
      color: 'bg-purple-500',
      zones: ['Arms', 'Hands', 'Neck', 'Back', 'Legs', 'Other Areas']
    }
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center">
            <Button
              variant="ghost"
              onClick={() => navigate('/doctor/dashboard')}
              className="mr-4"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Medical Analysis Categories</h1>
              <p className="text-gray-600">Choose the type of analysis to perform</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {scanCategories.map((category, index) => {
            const IconComponent = category.icon;
            
            return (
              <motion.div
                key={category.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Card className="h-full hover:shadow-lg transition-shadow cursor-pointer">
                  <CardHeader>
                    <div className="flex items-center space-x-3">
                      <div className={`w-12 h-12 ${category.color} rounded-lg flex items-center justify-center`}>
                        <IconComponent className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <CardTitle className="text-lg">{category.title}</CardTitle>
                      </div>
                    </div>
                    <CardDescription className="mt-2">
                      {category.description}
                    </CardDescription>
                  </CardHeader>
                  
                  <CardContent>
                    <div className="space-y-4">
                      <div>
                        <h4 className="font-medium text-sm text-gray-700 mb-2">Analysis Zones:</h4>
                        <div className="flex flex-wrap gap-1">
                          {category.zones.map((zone) => (
                            <span
                              key={zone}
                              className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded-full"
                            >
                              {zone}
                            </span>
                          ))}
                        </div>
                      </div>
                      
                      <Button
                        className="w-full"
                        onClick={() => navigate(`/doctor/scan/${category.id}`)}
                      >
                        Start {category.title}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>

        {/* Information Panel */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="mt-12"
        >
          <Card>
            <CardHeader>
              <CardTitle>Medical-Grade Analysis Features</CardTitle>
              <CardDescription>
                Advanced capabilities for professional medical assessment
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <h4 className="font-semibold text-gray-900">Multi-Zone Capture</h4>
                  <p className="text-sm text-gray-600">
                    Systematic photography of all relevant areas for comprehensive analysis
                  </p>
                </div>
                <div className="space-y-2">
                  <h4 className="font-semibold text-gray-900">AI-Powered Diagnosis</h4>
                  <p className="text-sm text-gray-600">
                    Advanced AI analysis with medical-grade insights and recommendations
                  </p>
                </div>
                <div className="space-y-2">
                  <h4 className="font-semibold text-gray-900">Progress Tracking</h4>
                  <p className="text-sm text-gray-600">
                    Before/after comparisons and treatment effectiveness monitoring
                  </p>
                </div>
                <div className="space-y-2">
                  <h4 className="font-semibold text-gray-900">Treatment Plans</h4>
                  <p className="text-sm text-gray-600">
                    Personalized treatment recommendations based on analysis results
                  </p>
                </div>
                <div className="space-y-2">
                  <h4 className="font-semibold text-gray-900">Patient Reports</h4>
                  <p className="text-sm text-gray-600">
                    Detailed medical reports for patient records and follow-up care
                  </p>
                </div>
                <div className="space-y-2">
                  <h4 className="font-semibold text-gray-900">Secure Storage</h4>
                  <p className="text-sm text-gray-600">
                    HIPAA-compliant storage and sharing of patient medical data
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
