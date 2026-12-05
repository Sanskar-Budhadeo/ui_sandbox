import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Wallet,
  Star,
  Pill,
  FolderOpen,
  Calendar,
  CreditCard,
  Bell,
  MessageSquare,
  HelpCircle,
  LogOut,
  ChevronRight,
} from 'lucide-react';
import { BottomSheet } from './BottomSheet';
import { useAuth } from '@/consumer/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface MobileMoreMenuProps {
  isOpen: boolean;
  onClose: () => void;
}

interface MenuItem {
  icon: React.ReactNode;
  label: string;
  path?: string;
  onClick?: () => void;
  badge?: string;
}

interface MenuGroup {
  title: string;
  items: MenuItem[];
}

export const MobileMoreMenu: React.FC<MobileMoreMenuProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const go = (path: string) => {
    onClose();
    setTimeout(() => navigate(path), 150);
  };

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
      toast.success('Signed out');
      onClose();
      setTimeout(() => navigate('/login'), 150);
    } catch (e) {
      toast.error('Sign out failed');
    }
  };

  const groups: MenuGroup[] = [
    {
      title: 'Account',
      items: [
        { icon: <User className="h-5 w-5" />, label: 'Profile', onClick: () => go('/profile') },
        { icon: <Bell className="h-5 w-5" />, label: 'Notifications', onClick: () => go('/notifications') },
        { icon: <MessageSquare className="h-5 w-5" />, label: 'Messages', onClick: () => go('/messages') },
      ],
    },
    {
      title: 'Health & Records',
      items: [
        { icon: <Pill className="h-5 w-5" />, label: 'My Prescriptions', onClick: () => go('/prescriptions') },
        { icon: <FolderOpen className="h-5 w-5" />, label: 'My Documents', onClick: () => go('/my-documents') },
      ],
    },
    {
      title: 'Bookings',
      items: [
        { icon: <Calendar className="h-5 w-5" />, label: 'Book Appointment', onClick: () => go('/book-appointment') },
        { icon: <Calendar className="h-5 w-5" />, label: 'Book Lab Test', onClick: () => go('/book-lab-test') },
      ],
    },
    {
      title: 'Wallet & Rewards',
      items: [
        { icon: <Wallet className="h-5 w-5" />, label: 'My Wallet', onClick: () => go('/wallet') },
        { icon: <Star className="h-5 w-5" />, label: 'Loyalty Points', onClick: () => go('/loyalty') },
        { icon: <CreditCard className="h-5 w-5" />, label: 'Subscription', onClick: () => go('/subscription') },
      ],
    },
    {
      title: 'Help',
      items: [
        { icon: <HelpCircle className="h-5 w-5" />, label: 'Support', onClick: () => go('/support') },
      ],
    },
  ];

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title="Menu" snapPoints={[85]}>
      <div className="space-y-5 pt-2">
        {/* User card */}
        {user && (
          <div
            className="flex items-center gap-3 p-3 rounded-2xl border"
            style={{
              background: 'hsl(var(--ld-accent-tint))',
              borderColor: 'hsl(var(--ld-accent-border) / 0.6)',
            }}
          >
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center text-white font-semibold text-lg shadow-sm"
              style={{
                background: 'linear-gradient(135deg, hsl(var(--ld-accent)) 0%, hsl(var(--ld-accent-soft)) 100%)',
              }}
            >
              {(user.user_metadata?.full_name || user.email || 'U').charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-foreground truncate">
                {user.user_metadata?.full_name || user.email?.split('@')[0] || 'User'}
              </p>
              <p className="text-xs text-muted-foreground truncate">{user.email}</p>
            </div>
            <button
              onClick={() => go('/profile')}
              className="text-xs font-medium px-3 py-1.5 rounded-full bg-card border border-border text-foreground active:scale-95 transition-transform min-h-[36px]"
            >
              View
            </button>
          </div>
        )}

        {/* Menu groups */}
        {groups.map((group) => (
          <div key={group.title} className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-1">
              {group.title}
            </p>
            <div className="rounded-2xl bg-card border border-border overflow-hidden">
              {group.items.map((item, idx) => (
                <button
                  key={item.label}
                  onClick={item.onClick}
                  className={`w-full flex items-center gap-3 px-4 py-3.5 active:bg-muted transition-colors min-h-[52px] text-left ${
                    idx !== group.items.length - 1 ? 'border-b border-border' : ''
                  }`}
                >
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      background: 'hsl(var(--ld-accent-tint))',
                      color: 'hsl(var(--ld-accent-soft))',
                    }}
                  >
                    {item.icon}
                  </div>
                  <span className="flex-1 text-sm font-medium text-foreground">{item.label}</span>
                  {item.badge && (
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary text-primary-foreground">
                      {item.badge}
                    </span>
                  )}
                  <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                </button>
              ))}
            </div>
          </div>
        ))}

        {/* Sign out */}
        <button
          onClick={handleSignOut}
          className="w-full flex items-center justify-center gap-2 px-4 py-3.5 rounded-2xl bg-card border border-border text-destructive font-medium active:scale-[0.98] transition-transform min-h-[52px]"
        >
          <LogOut className="h-5 w-5" />
          Sign out
        </button>

        <div className="text-center text-xs text-muted-foreground pt-2 pb-4">
          Medikno · v1.0
        </div>
      </div>
    </BottomSheet>
  );
};

export default MobileMoreMenu;
