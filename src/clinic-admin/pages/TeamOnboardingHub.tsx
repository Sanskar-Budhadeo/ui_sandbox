import { lazy, Suspense, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Stethoscope, Users } from 'lucide-react';

const DoctorOnboarding = lazy(() => import('./DoctorOnboarding'));
const StaffOnboarding = lazy(() => import('./StaffOnboarding'));

const Fallback = () => (
  <div className="p-8 text-sm text-muted-foreground">Loading…</div>
);

export default function TeamOnboardingHub() {
  const [params, setParams] = useSearchParams();
  const initial = params.get('role') === 'staff' ? 'staff' : 'doctor';
  const [role, setRole] = useState<'doctor' | 'staff'>(initial);

  const handleChange = (v: string) => {
    const next = (v === 'staff' ? 'staff' : 'doctor') as 'doctor' | 'staff';
    setRole(next);
    const sp = new URLSearchParams(params);
    sp.set('role', next);
    setParams(sp, { replace: true });
  };

  return (
    <div className="p-4 md:p-6 space-y-4">
      <header>
        <h1 className="sr-only">Add Team Member</h1>
        <p className="text-sm text-muted-foreground">
          Choose the role you want to onboard — the same wizard handles both.
        </p>
      </header>

      <Tabs value={role} onValueChange={handleChange}>
        <TabsList>
          <TabsTrigger value="doctor" className="flex items-center gap-2">
            <Stethoscope className="h-4 w-4" /> Doctor
          </TabsTrigger>
          <TabsTrigger value="staff" className="flex items-center gap-2">
            <Users className="h-4 w-4" /> Staff
          </TabsTrigger>
        </TabsList>

        <TabsContent value="doctor" className="mt-4">
          <Suspense fallback={<Fallback />}><DoctorOnboarding /></Suspense>
        </TabsContent>
        <TabsContent value="staff" className="mt-4">
          <Suspense fallback={<Fallback />}><StaffOnboarding /></Suspense>
        </TabsContent>
      </Tabs>
    </div>
  );
}
