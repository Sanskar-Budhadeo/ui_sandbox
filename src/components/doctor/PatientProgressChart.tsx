
import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { TrendingUp, Activity, Target } from 'lucide-react';

interface ProgressData {
  improvement_percentage?: number;
  treatment_effectiveness?: string;
  progress_metrics?: any;
  notes?: string;
  tracking_date: string;
}

interface PatientProgressChartProps {
  patientId: string;
  doctorId: string;
  progressData: ProgressData | null;
}

export const PatientProgressChart: React.FC<PatientProgressChartProps> = ({
  progressData
}) => {
  // Mock data for demonstration - in real implementation, this would come from actual progress tracking
  const mockProgressData = [
    { date: '2024-01-01', improvement: 0, skinHealth: 60, hairHealth: 55 },
    { date: '2024-02-01', improvement: 15, skinHealth: 65, hairHealth: 60 },
    { date: '2024-03-01', improvement: 28, skinHealth: 72, hairHealth: 68 },
    { date: '2024-04-01', improvement: 35, skinHealth: 78, hairHealth: 72 },
    { date: '2024-05-01', improvement: 42, skinHealth: 82, hairHealth: 75 },
    { date: '2024-06-01', improvement: 48, skinHealth: 85, hairHealth: 78 },
  ];

  const treatmentEffectivenessData = [
    { category: 'Skin Hydration', score: 85 },
    { category: 'Hair Strength', score: 72 },
    { category: 'Scalp Health', score: 78 },
    { category: 'Overall Improvement', score: progressData?.improvement_percentage || 45 },
  ];

  return (
    <div className="space-y-6">
      {/* Progress Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Overall Improvement</p>
                <p className="text-2xl font-bold text-green-600">
                  {progressData?.improvement_percentage ? 
                    `${Math.round(progressData.improvement_percentage)}%` : '48%'}
                </p>
              </div>
              <TrendingUp className="w-8 h-8 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Treatment Effectiveness</p>
                <p className="text-2xl font-bold text-blue-600 capitalize">
                  {progressData?.treatment_effectiveness || 'Good'}
                </p>
              </div>
              <Activity className="w-8 h-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Next Milestone</p>
                <p className="text-2xl font-bold text-purple-600">60%</p>
              </div>
              <Target className="w-8 h-8 text-purple-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Progress Timeline Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Progress Timeline</CardTitle>
          <CardDescription>Patient improvement over time</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={mockProgressData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis 
                dataKey="date" 
                tickFormatter={(value) => new Date(value).toLocaleDateString('en-US', { month: 'short' })}
              />
              <YAxis />
              <Tooltip 
                labelFormatter={(value) => new Date(value).toLocaleDateString()}
                formatter={(value: number, name: string) => [`${value}%`, name]}
              />
              <Legend />
              <Line 
                type="monotone" 
                dataKey="improvement" 
                stroke="#10b981" 
                strokeWidth={3}
                name="Overall Improvement"
              />
              <Line 
                type="monotone" 
                dataKey="skinHealth" 
                stroke="#3b82f6" 
                strokeWidth={2}
                name="Skin Health"
              />
              <Line 
                type="monotone" 
                dataKey="hairHealth" 
                stroke="#f59e0b" 
                strokeWidth={2}
                name="Hair Health"
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Treatment Effectiveness Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Treatment Effectiveness by Category</CardTitle>
          <CardDescription>Detailed breakdown of treatment success</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={treatmentEffectivenessData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="category" />
              <YAxis />
              <Tooltip formatter={(value: number) => [`${value}%`, 'Effectiveness']} />
              <Bar 
                dataKey="score" 
                fill="#10b981"
                radius={[4, 4, 0, 0]}
                name="Effectiveness Score"
              />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Progress Notes */}
      {progressData?.notes && (
        <Card>
          <CardHeader>
            <CardTitle>Latest Progress Notes</CardTitle>
            <CardDescription>
              Recorded on {new Date(progressData.tracking_date).toLocaleDateString()}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-gray-700">{progressData.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
