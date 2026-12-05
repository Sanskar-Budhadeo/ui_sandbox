import { useNavigate } from 'react-router-dom';
import { Users, Check, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useFamily } from '@/consumer/context/FamilyContext';
import { cn } from '@/lib/utils';

const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0]?.toUpperCase())
    .join('') || 'M';

export const FamilySwitcher = ({ className }: { className?: string }) => {
  const navigate = useNavigate();
  const { members, activePatientId, activeMember, isViewingDependent, setActivePatientId } = useFamily();

  if (!activePatientId) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            'h-8 gap-1.5 rounded-full px-2 max-w-[45vw]',
            isViewingDependent && 'bg-accent text-accent-foreground',
            className,
          )}
          aria-label="Switch profile"
        >
          <span className="w-5 h-5 rounded-full bg-primary/15 text-primary text-[10px] font-semibold flex items-center justify-center shrink-0">
            {initials(activeMember?.fullName ?? 'Me')}
          </span>
          <span className="text-body-xs font-medium truncate">
            {activeMember?.isSelf ? 'Me' : activeMember?.fullName ?? 'Me'}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 bg-popover z-[60]">
        <DropdownMenuLabel className="text-body-xs text-muted-foreground">
          Viewing records for
        </DropdownMenuLabel>
        {members.map(m => (
          <DropdownMenuItem
            key={m.patientId}
            onClick={() => setActivePatientId(m.patientId)}
            className="gap-2"
          >
            <span className="w-6 h-6 rounded-full bg-muted text-[10px] font-semibold flex items-center justify-center">
              {initials(m.fullName)}
            </span>
            <span className="flex-1 min-w-0">
              <span className="block truncate text-body-sm">{m.isSelf ? 'Me' : m.fullName}</span>
              {!m.isSelf && (
                <span className="block text-body-xs text-muted-foreground capitalize">
                  {m.relationship}
                </span>
              )}
            </span>
            {m.patientId === activePatientId && <Check className="h-4 w-4 text-primary" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => navigate('/family')} className="gap-2">
          <Plus className="h-4 w-4" />
          <span className="text-body-sm">Manage family</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate('/family')} className="gap-2">
          <Users className="h-4 w-4" />
          <span className="text-body-sm">Family profiles</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default FamilySwitcher;
