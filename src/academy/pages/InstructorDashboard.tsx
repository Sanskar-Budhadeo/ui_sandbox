import { BookOpen, Users, ClipboardList, Award, FlaskConical } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAcademyAuth } from '../hooks/useAcademyAuth';

const stats = [
  { label: 'Active Courses', value: '—', icon: BookOpen, color: 'text-blue-500' },
  { label: 'Students Enrolled', value: '—', icon: Users, color: 'text-green-500' },
  { label: 'Exams Created', value: '—', icon: ClipboardList, color: 'text-amber-500' },
  { label: 'Virtual Patients', value: '—', icon: FlaskConical, color: 'text-purple-500' },
  { label: 'Certificates Issued', value: '—', icon: Award, color: 'text-primary' },
];

const InstructorDashboard = () => {
  const { clinicId } = useAcademyAuth();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="sr-only">Instructor Dashboard</h1>
        <p className="text-muted-foreground">Manage your academy courses, students, and assessments</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {stats.map(stat => (
          <Card key={stat.label}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Getting Started</CardTitle>
        </CardHeader>
        <CardContent className="text-muted-foreground space-y-2">
          <p>Welcome to the Medikno Academy! Here's how to get started:</p>
          <ol className="list-decimal list-inside space-y-1">
            <li>Create your first course from the <strong>Courses</strong> tab</li>
            <li>Add modules and lessons (or use AI to generate them)</li>
            <li>Enroll students from the <strong>Students</strong> tab</li>
            <li>Create exams and virtual patient scenarios</li>
            <li>Issue certificates upon course completion</li>
          </ol>
        </CardContent>
      </Card>
    </div>
  );
};

export default InstructorDashboard;
