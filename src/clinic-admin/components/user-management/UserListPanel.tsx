import { useState, useMemo } from 'react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { STAFF_ROLE_BADGE_COLORS, STAFF_ROLE_LABELS, type StaffRole } from '@/config/roleConfig';

export interface UnifiedUser {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  type: 'staff' | 'doctor';
  role_label: string;
  branch_name?: string;
  specialty?: string;
  is_active: boolean;
  avatar_url?: string | null;
  raw?: any;
}

interface UserListPanelProps {
  users: UnifiedUser[];
  isLoading: boolean;
  selectedUser: UnifiedUser | null;
  onSelectUser: (user: UnifiedUser) => void;
}

export function UserListPanel({ users, isLoading, selectedUser, onSelectUser }: UserListPanelProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  const filtered = useMemo(() => {
    let list = users;
    if (filter === 'doctor') list = list.filter(u => u.type === 'doctor');
    else if (filter === 'staff') list = list.filter(u => u.type === 'staff');
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(u =>
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone?.includes(q)
      );
    }
    return list;
  }, [users, filter, search]);

  const getRoleBadgeClass = (user: UnifiedUser) => {
    if (user.type === 'doctor') return 'bg-purple-100 text-purple-700';
    const key = user.role_label as StaffRole;
    return STAFF_ROLE_BADGE_COLORS[key] || 'bg-muted text-muted-foreground';
  };

  const getRoleDisplayLabel = (user: UnifiedUser) => {
    if (user.type === 'doctor') return 'Doctor';
    const key = user.role_label as StaffRole;
    return STAFF_ROLE_LABELS[key] || user.role_label;
  };

  return (
    <div className="w-80 border-r flex flex-col bg-card shrink-0">
      {/* Header */}
      <div className="p-3 border-b space-y-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search name, email, phone..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8 h-9 text-sm"
          />
        </div>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Users ({users.length})</SelectItem>
            <SelectItem value="doctor">Doctors ({users.filter(u => u.type === 'doctor').length})</SelectItem>
            <SelectItem value="staff">Staff ({users.filter(u => u.type === 'staff').length})</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-sm text-muted-foreground">No users found</div>
        ) : (
          filtered.map(user => (
            <button
              key={`${user.type}-${user.id}`}
              onClick={() => onSelectUser(user)}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-3 text-left hover:bg-muted/50 transition-colors border-b border-border/50",
                selectedUser?.id === user.id && selectedUser?.type === user.type && "bg-muted"
              )}
            >
              <Avatar className="h-9 w-9 shrink-0">
                {user.avatar_url && <AvatarImage src={user.avatar_url} />}
                <AvatarFallback className="text-xs bg-primary/10 text-primary">
                  {user.full_name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{user.full_name}</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0 h-4 font-medium", getRoleBadgeClass(user))}>
                    {getRoleDisplayLabel(user)}
                  </Badge>
                  {user.branch_name && (
                    <span className="text-[10px] text-muted-foreground truncate">{user.branch_name}</span>
                  )}
                </div>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
