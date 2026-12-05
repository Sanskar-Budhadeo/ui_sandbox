import { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { LogOut, User } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import { AdminGlobalSearch } from './AdminGlobalSearch';
import { EnvironmentBadge } from '@/components/EnvironmentBadge';

interface AdminHeaderProps {
  pageTitle?: string;
  actions?: ReactNode;
}

export const AdminHeader = ({ pageTitle, actions }: AdminHeaderProps) => {
  const { user, adminRole, logout } = useAdminAuth();

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case 'super_admin':
        return 'destructive';
      case 'admin':
        return 'default';
      case 'analyst':
        return 'secondary';
      default:
        return 'outline';
    }
  };

  return (
    <header className="sticky top-0 z-30 header-frosted h-12 flex items-center justify-between px-6">
      <div className="flex items-center space-x-4">
        <img
          src={MEDIKNO_LOGO_URL}
          alt="Medikno"
          className="h-7 w-7 shrink-0 rounded-md object-contain"
        />
        <div className="flex items-center gap-3">
          {pageTitle && (
            <h1 className="text-lg font-semibold">{pageTitle}</h1>
          )}
          {adminRole && (
            <Badge variant={getRoleBadgeVariant(adminRole)}>
              {adminRole.replace('_', ' ').toUpperCase()}
            </Badge>
          )}
          <EnvironmentBadge />
        </div>
      </div>
      
      <div className="flex items-center space-x-4">
        <AdminGlobalSearch />
        {actions}
        <span className="text-sm text-muted-foreground">
          {user?.email}
        </span>
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm">
              <User className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={logout}>
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
};