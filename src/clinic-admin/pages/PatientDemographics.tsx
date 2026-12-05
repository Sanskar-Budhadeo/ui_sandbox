import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { supabase } from '@/integrations/supabase/client';
import { Users, UserPlus, RefreshCw, MapPin } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { differenceInYears, parseISO, startOfMonth, format } from 'date-fns';

interface DemographicStats {
  total: number;
  newThisMonth: number;
  returning: number;
  byGender: { gender: string; count: number }[];
  byAge: { range: string; count: number }[];
  byCity: { city: string; count: number }[];
  byMonth: { month: string; new: number; returning: number }[];
}

export const PatientDemographics = () => {
  const { clinicId } = useClinicAdminAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DemographicStats>({
    total: 0,
    newThisMonth: 0,
    returning: 0,
    byGender: [],
    byAge: [],
    byCity: [],
    byMonth: []
  });

  useEffect(() => {
    if (clinicId) {
      fetchDemographics();
    }
  }, [clinicId]);

  const fetchDemographics = async () => {
    if (!clinicId) return;
    setLoading(true);

    try {
      // Fetch patients linked to clinic
      const { data: relationships, error: relError } = await supabase
        .from('clinic_patient_relationships')
        .select(`
          patient_id,
          created_at,
          profiles!clinic_patient_relationships_patient_id_fkey(
            id,
            gender,
            birth_date,
            city
          )
        `)
        .eq('clinic_id', clinicId);

      if (relError) throw relError;

      const patients = relationships?.map(r => ({
        ...r.profiles,
        joinedAt: r.created_at
      })) || [];

      const total = patients.length;
      const thisMonth = startOfMonth(new Date());
      const newThisMonth = patients.filter(p => 
        new Date(p.joinedAt) >= thisMonth
      ).length;

      // By gender
      const genderMap: { [key: string]: number } = { Male: 0, Female: 0, Other: 0 };
      patients.forEach((p: any) => {
        const g = p?.gender || 'Other';
        genderMap[g] = (genderMap[g] || 0) + 1;
      });
      const byGender = Object.entries(genderMap)
        .map(([gender, count]) => ({ gender, count }))
        .filter(g => g.count > 0);

      // By age group
      const ageGroups = [
        { range: '0-18', min: 0, max: 18 },
        { range: '19-30', min: 19, max: 30 },
        { range: '31-45', min: 31, max: 45 },
        { range: '46-60', min: 46, max: 60 },
        { range: '60+', min: 61, max: 150 }
      ];
      const byAge = ageGroups.map(group => {
        const count = patients.filter((p: any) => {
          if (!p?.birth_date) return false;
          const age = differenceInYears(new Date(), parseISO(p.birth_date));
          return age >= group.min && age <= group.max;
        }).length;
        return { range: group.range, count };
      });

      // By city
      const cityMap: { [key: string]: number } = {};
      patients.forEach((p: any) => {
        const city = p?.city || 'Unknown';
        cityMap[city] = (cityMap[city] || 0) + 1;
      });
      const byCity = Object.entries(cityMap)
        .map(([city, count]) => ({ city, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      // Growth by month (last 6 months)
      const byMonth: { month: string; new: number; returning: number }[] = [];
      for (let i = 5; i >= 0; i--) {
        const monthStart = new Date();
        monthStart.setMonth(monthStart.getMonth() - i);
        const monthName = format(monthStart, 'MMM');
        
        const newPatients = patients.filter((p: any) => {
          const joined = new Date(p.joinedAt);
          return joined.getMonth() === monthStart.getMonth() && 
                 joined.getFullYear() === monthStart.getFullYear();
        }).length;
        
        byMonth.push({ month: monthName, new: newPatients, returning: 0 });
      }

      setStats({
        total,
        newThisMonth,
        returning: total - newThisMonth,
        byGender,
        byAge,
        byCity,
        byMonth
      });
    } catch (error) {
      console.error('Error fetching demographics:', error);
    } finally {
      setLoading(false);
    }
  };

  const COLORS = ['hsl(var(--primary))', 'hsl(var(--category-cosmetic, 217 91% 60%))', 'hsl(var(--category-medicine, 258 90% 66%))', 'hsl(var(--scoring-average, 38 92% 50%))', 'hsl(var(--scoring-poor, 0 84% 60%))'];

  return (
    <div className="space-y-6">

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              <div>
                <p className="text-sm text-muted-foreground">Total Patients</p>
                <p className="text-2xl font-bold">{stats.total}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-scoring-excellent" />
              <div>
                <p className="text-sm text-muted-foreground">New This Month</p>
                <p className="text-2xl font-bold">{stats.newThisMonth}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <RefreshCw className="h-5 w-5 text-scoring-good" />
              <div>
                <p className="text-sm text-muted-foreground">Returning</p>
                <p className="text-2xl font-bold">{stats.returning}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-scoring-average" />
              <div>
                <p className="text-sm text-muted-foreground">Cities</p>
                <p className="text-2xl font-bold">{stats.byCity.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Gender Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={stats.byGender}
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={80}
                  paddingAngle={2}
                  minAngle={15}
                  fill="hsl(var(--primary))"
                  dataKey="count"
                  nameKey="gender"
                  label={false}
                  labelLine={false}
                >
                  {stats.byGender.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: any, n: any) => [`${v} patients`, n]} />
                <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: 12, color: 'hsl(var(--foreground))' }}
                  formatter={(value: string, entry: any) => {
                    const total = stats.byGender.reduce((a: number, g: any) => a + (g.count || 0), 0) || 1;
                    return <span className="text-foreground font-medium">{value}: {entry?.payload?.count ?? 0} ({Math.round(((entry?.payload?.count ?? 0) / total) * 100)}%)</span>;
                  }} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Age Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={stats.byAge}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="range" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Top Cities</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={stats.byCity} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis dataKey="city" type="category" width={80} />
                <Tooltip />
                <Bar dataKey="count" fill="hsl(var(--secondary))" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Patient Growth (6 Months)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={stats.byMonth}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="new" fill="hsl(var(--primary))" name="New Patients" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};