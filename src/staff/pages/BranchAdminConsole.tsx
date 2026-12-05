import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Users, 
  Monitor, 
  BarChart3,
  Settings,
  UserPlus,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Clock,
  TrendingUp
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { getRoleLabel } from '../utils/permissions';
import { format } from 'date-fns';

interface StaffMember {
  id: string;
  full_name: string;
  email: string;
  staff_role: string;
  is_active: boolean;
  phone: string | null;
  created_at: string;
}

interface BranchStats {
  total_staff: number;
  active_staff: number;
  today_appointments: number;
  today_patients: number;
  today_revenue: number;
}

export const BranchAdminConsole = () => {
  const { staffProfile } = useStaffAuth();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [stats, setStats] = useState<BranchStats>({
    total_staff: 0,
    active_staff: 0,
    today_appointments: 0,
    today_patients: 0,
    today_revenue: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (staffProfile?.branch_id) {
      fetchData();
    }
  }, [staffProfile?.branch_id]);

  const fetchData = async () => {
    try {
      // Fetch staff members
      const { data: staffData } = await supabase
        .from('branch_staff')
        .select('id, full_name, email, staff_role, is_active, phone, created_at')
        .eq('branch_id', staffProfile?.branch_id)
        .order('full_name');

      setStaff(staffData || []);

      // Calculate stats
      const activeStaff = staffData?.filter(s => s.is_active) || [];
      
      const today = format(new Date(), 'yyyy-MM-dd');
      
      // Fetch today's appointments count
      const { count: appointmentCount } = await supabase
        .from('appointments')
        .select('id', { count: 'exact', head: true })
        .eq('branch_id', staffProfile?.branch_id)
        .gte('appointment_date', `${today}T00:00:00`)
        .lte('appointment_date', `${today}T23:59:59`);

      // Fetch today's tokens count
      const { count: tokenCount } = await supabase
        .from('clinic_tokens')
        .select('id', { count: 'exact', head: true })
        .eq('branch_id', staffProfile?.branch_id)
        .eq('token_date', today);

      setStats({
        total_staff: staffData?.length || 0,
        active_staff: activeStaff.length,
        today_appointments: appointmentCount || 0,
        today_patients: tokenCount || 0,
        today_revenue: 0, // Would come from invoices
      });
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStaffStatus = async (staffId: string, currentStatus: boolean) => {
    try {
      await supabase
        .from('branch_staff')
        .update({ is_active: !currentStatus })
        .eq('id', staffId);

      setStaff(prev => 
        prev.map(s => s.id === staffId ? { ...s, is_active: !currentStatus } : s)
      );
    } catch (error) {
      console.error('Error updating staff status:', error);
    }
  };

  const roleColors: Record<string, string> = {
    branch_admin: 'bg-category-medicine text-white',
    receptionist: 'bg-category-cosmetic text-white',
    nurse: 'bg-category-skin text-white',
    lab_technician: 'bg-scoring-excellent text-white',
    pharmacist: 'bg-scoring-average text-white',
    billing_staff: 'bg-primary text-white',
    front_desk: 'bg-muted text-foreground',
    paramedic: 'bg-scoring-poor text-white',
    technician: 'bg-category-hair text-white',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Branch Admin Console</h1>
          <p className="text-muted-foreground">Staff & operations management</p>
        </div>
        <Button>
          <UserPlus className="h-4 w-4 mr-2" />
          Add Staff Member
        </Button>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <Users className="h-6 w-6 mx-auto text-primary mb-2" />
            <p className="text-2xl font-bold">{stats.total_staff}</p>
            <p className="text-xs text-muted-foreground">Total Staff</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <CheckCircle2 className="h-6 w-6 mx-auto text-scoring-excellent mb-2" />
            <p className="text-2xl font-bold">{stats.active_staff}</p>
            <p className="text-xs text-muted-foreground">Active</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Calendar className="h-6 w-6 mx-auto text-category-cosmetic mb-2" />
            <p className="text-2xl font-bold">{stats.today_appointments}</p>
            <p className="text-xs text-muted-foreground">Appointments</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Clock className="h-6 w-6 mx-auto text-amber-500 mb-2" />
            <p className="text-2xl font-bold">{stats.today_patients}</p>
            <p className="text-xs text-muted-foreground">Tokens Today</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <TrendingUp className="h-6 w-6 mx-auto text-scoring-good mb-2" />
            <p className="text-2xl font-bold">₹{stats.today_revenue.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">Revenue</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="staff" className="space-y-4">
        <TabsList>
          <TabsTrigger value="staff">
            <Users className="h-4 w-4 mr-2" />
            Staff Management
          </TabsTrigger>
          <TabsTrigger value="kiosks">
            <Monitor className="h-4 w-4 mr-2" />
            Kiosk Devices
          </TabsTrigger>
          <TabsTrigger value="reports">
            <BarChart3 className="h-4 w-4 mr-2" />
            Reports
          </TabsTrigger>
          <TabsTrigger value="settings">
            <Settings className="h-4 w-4 mr-2" />
            Settings
          </TabsTrigger>
        </TabsList>

        <TabsContent value="staff">
          <Card>
            <CardHeader>
              <CardTitle>Staff Members ({staff.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="text-center text-muted-foreground py-8">Loading...</p>
              ) : staff.length === 0 ? (
                <div className="text-center py-8">
                  <Users className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                  <p className="text-muted-foreground">No staff members found</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {staff.map((member) => (
                    <div 
                      key={member.id}
                      className="flex items-center justify-between p-4 bg-muted/30 rounded-lg border"
                    >
                      <div className="flex items-center gap-4">
                        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <span className="text-lg font-semibold text-primary">
                            {member.full_name.charAt(0)}
                          </span>
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-medium">{member.full_name}</p>
                            <Badge 
                              className={roleColors[member.staff_role] || 'bg-muted'}
                            >
                              {getRoleLabel(member.staff_role as any)}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">{member.email}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge variant={member.is_active ? 'default' : 'secondary'}>
                          {member.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => handleToggleStaffStatus(member.id, member.is_active)}
                        >
                          {member.is_active ? 'Deactivate' : 'Activate'}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="kiosks">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Kiosk Devices</CardTitle>
                <Button size="sm">
                  <Monitor className="h-4 w-4 mr-2" />
                  Register Device
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8">
                <Monitor className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                <p className="text-muted-foreground">No kiosk devices registered</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Register a device to enable self-service patient check-in
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reports">
          <div className="grid md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Daily Summary Report</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-sm mb-4">
                  Generate a comprehensive daily report including appointments, revenue, and staff activity.
                </p>
                <Button variant="outline" className="w-full">
                  Generate Report
                </Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Staff Performance</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-sm mb-4">
                  View staff activity metrics including check-ins processed and vitals recorded.
                </p>
                <Button variant="outline" className="w-full">
                  View Performance
                </Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Revenue Analysis</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-sm mb-4">
                  Analyze revenue trends, payment methods, and pending collections.
                </p>
                <Button variant="outline" className="w-full">
                  View Analysis
                </Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Patient Flow</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-sm mb-4">
                  Track patient wait times, queue efficiency, and bottlenecks.
                </p>
                <Button variant="outline" className="w-full">
                  View Flow Report
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="settings">
          <Card>
            <CardHeader>
              <CardTitle>Branch Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="font-medium">Operating Hours</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm text-muted-foreground">Opens At</label>
                      <Input type="time" defaultValue="09:00" />
                    </div>
                    <div>
                      <label className="text-sm text-muted-foreground">Closes At</label>
                      <Input type="time" defaultValue="18:00" />
                    </div>
                  </div>
                </div>
                <div className="space-y-4">
                  <h3 className="font-medium">Token Settings</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm text-muted-foreground">Token Prefix</label>
                      <Input defaultValue="T" />
                    </div>
                    <div>
                      <label className="text-sm text-muted-foreground">Daily Start Number</label>
                      <Input type="number" defaultValue="1" />
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex justify-end">
                <Button>Save Settings</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};
