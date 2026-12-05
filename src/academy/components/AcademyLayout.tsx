import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAcademyAuth } from '../hooks/useAcademyAuth';
import { useAuth } from '@/contexts/AuthContext';
import {
  LayoutDashboard, BookOpen, FileText, Users, Award, FlaskConical,
  Library, Video, CalendarCheck, ClipboardList, GraduationCap,
  Menu, X, LogOut, ChevronRight
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const instructorNav = [
  { label: 'Dashboard', path: '/academy/instructor/dashboard', icon: LayoutDashboard },
  { label: 'Courses', path: '/academy/instructor/courses', icon: BookOpen },
  { label: 'Exams', path: '/academy/instructor/exams', icon: ClipboardList },
  { label: 'Virtual Patients', path: '/academy/instructor/virtual-patients', icon: FlaskConical },
  { label: 'Students', path: '/academy/instructor/students', icon: Users },
  { label: 'Case Studies', path: '/academy/instructor/case-studies', icon: FileText },
  { label: 'Reference Library', path: '/academy/instructor/reference-library', icon: Library },
  { label: 'Videos', path: '/academy/instructor/videos', icon: Video },
  { label: 'Certificates', path: '/academy/instructor/certificates', icon: Award },
  { label: 'Sessions', path: '/academy/instructor/sessions', icon: CalendarCheck },
];

const studentNav = [
  { label: 'Dashboard', path: '/academy/student/dashboard', icon: LayoutDashboard },
  { label: 'My Courses', path: '/academy/student/courses', icon: BookOpen },
  { label: 'Certificates', path: '/academy/student/certificates', icon: Award },
  { label: 'Attendance', path: '/academy/student/attendance', icon: CalendarCheck },
];

const AcademyLayout = () => {
  const { isInstructor } = useAcademyAuth();
  const { signOut } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = isInstructor ? instructorNav : studentNav;

  return (
    <div className="flex h-screen bg-background">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={cn(
        "fixed lg:static inset-y-0 left-0 z-nav w-64 bg-card border-r border-border flex flex-col transition-transform lg:translate-x-0",
        sidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-6 w-6 text-primary" />
            <span className="font-bold text-lg">Academy</span>
          </div>
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setSidebarOpen(false)}>
            <X className="h-5 w-5" />
          </Button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map(item => {
            const isActive = location.pathname === item.path || location.pathname.startsWith(item.path + '/');
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {item.label}
                {isActive && <ChevronRight className="h-4 w-4 ml-auto" />}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-border">
          <Button variant="ghost" className="w-full justify-start gap-3 text-muted-foreground" onClick={() => signOut()}>
            <LogOut className="h-4 w-4" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-14 border-b border-border flex items-center px-4 gap-3 bg-card">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setSidebarOpen(true)}>
            <Menu className="h-5 w-5" />
          </Button>
          <h2 className="text-sm font-medium text-muted-foreground">
            {isInstructor ? 'Instructor Portal' : 'Student Portal'}
          </h2>
        </header>
        <main className="flex-1 overflow-y-auto px-4 md:px-6 pt-2 md:pt-3 pb-4 md:pb-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AcademyLayout;
