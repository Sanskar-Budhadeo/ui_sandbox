import { Navigate } from 'react-router-dom';
import { useAcademyAuth } from '../hooks/useAcademyAuth';
import { Loader2 } from 'lucide-react';

interface Props {
  children: React.ReactNode;
  requiredRole?: 'academy_instructor' | 'academy_student';
}

const AcademyProtectedRoute = ({ children, requiredRole }: Props) => {
  const { isInstructor, isStudent, academyEnabled, loading } = useAcademyAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!academyEnabled) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <h1 className="text-2xl font-bold">Academy Not Enabled</h1>
        <p className="text-muted-foreground">The Academy module is not activated for your clinic.</p>
      </div>
    );
  }

  if (requiredRole === 'academy_instructor' && !isInstructor) {
    return <Navigate to="/academy/student/dashboard" replace />;
  }

  if (requiredRole === 'academy_student' && !isStudent && !isInstructor) {
    return <Navigate to="/portal-login" replace />;
  }

  if (!isInstructor && !isStudent) {
    return <Navigate to="/portal-login" replace />;
  }

  return <>{children}</>;
};

export default AcademyProtectedRoute;
