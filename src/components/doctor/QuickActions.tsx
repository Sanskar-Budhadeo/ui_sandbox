import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  Plus, 
  Users, 
  Calendar, 
  FileText, 
  ClipboardList,
  ArrowRight,
  Stethoscope
} from 'lucide-react';

export function QuickActions() {
  const navigate = useNavigate();

  const actions = [
    {
      title: 'New Session',
      description: 'Book appointment & start analysis',
      icon: Plus,
      action: () => navigate('/doctor/calendar'),
      variant: 'default' as const,
      color: 'bg-primary'
    },
    {
      title: 'Patient Management',
      description: 'View and manage patients',
      icon: Users,
      action: () => navigate('/doctor/patients'),
      variant: 'outline' as const,
      color: 'bg-category-medicine'
    },
    {
      title: 'Active Sessions',
      description: 'Continue ongoing work',
      icon: FileText,
      action: () => navigate('/doctor/workflow/sessions'),
      variant: 'outline' as const,
      color: 'bg-category-cosmetic'
    },
    {
      title: 'Review Queue',
      description: 'Approve treatments',
      icon: ClipboardList,
      action: () => navigate('/doctor/workflow/approvals'),
      variant: 'outline' as const,
      color: 'bg-category-skin'
    },
    {
      title: 'Schedule',
      description: 'Manage appointments',
      icon: Calendar,
      action: () => navigate('/doctor/calendar'),
      variant: 'outline' as const,
      color: 'bg-category-hair'
    },
    {
      title: 'Reports',
      description: 'View analytics',
      icon: Stethoscope,
      action: () => navigate('/doctor/reports'),
      variant: 'outline' as const,
      color: 'bg-info'
    }
  ];

  return (
    <Card className="border border-border bg-card h-full">
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          <Plus className="w-5 h-5 text-category-medicine" />
          <div>
            <CardTitle className="text-lg font-semibold text-foreground">Quick Actions</CardTitle>
            <p className="text-sm text-muted-foreground">Common tasks</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {actions.slice(0, 4).map((action, index) => (
          <Button
            key={index}
            variant="ghost"
            onClick={action.action}
            className="w-full justify-start h-auto p-3 hover:bg-muted/50 transition-all group"
          >
            <div className="w-8 h-8 rounded-lg flex items-center justify-center mr-3 bg-category-medicine/10">
              <action.icon className="w-4 h-4 text-category-medicine" />
            </div>
            <div className="text-left flex-1 min-w-0">
              <div className="font-medium text-sm text-foreground">
                {action.title}
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-muted-foreground" />
          </Button>
        ))}
        
        <div className="pt-2 border-t border-border">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/doctor/workflow')}
            className="w-full text-sm"
          >
            View All Actions
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}