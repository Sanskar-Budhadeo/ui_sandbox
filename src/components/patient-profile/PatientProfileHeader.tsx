import React from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { User } from 'lucide-react';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';

interface PatientProfileHeaderProps {
  profile: any;
  appointmentId?: string | null;
}

export const PatientProfileHeader: React.FC<PatientProfileHeaderProps> = ({ profile, appointmentId }) => {
  if (!profile) return null;
  const contactEmail = patientContactEmail(profile.email);

  const initials = (profile.full_name || 'P')
    .split(' ')
    .map((n: string) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const age = profile.age || (profile.birth_date ? Math.floor((Date.now() - new Date(profile.birth_date).getTime()) / 31557600000) : null);

  return (
    <div className="border-b bg-background px-4 py-3 flex items-center gap-4">
      <Avatar className="h-12 w-12">
        <AvatarImage src={profile.avatar_url} />
        <AvatarFallback className="bg-primary/10 text-primary font-semibold">
          {initials}
        </AvatarFallback>
      </Avatar>
      
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold text-foreground truncate">{profile.full_name || 'Patient'}</h2>
          {profile.gender && (
            <Badge variant="outline" className="text-[10px] capitalize">{profile.gender}</Badge>
          )}
          {age && (
            <span className="text-sm text-muted-foreground">{age} yrs</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          {profile.phone && <span>{profile.phone}</span>}
          {contactEmail && <span className="break-all">• {contactEmail}</span>}
          {profile.city && <span>• {profile.city}</span>}
        </div>
      </div>

      {profile.skin_type && (
        <Badge variant="secondary" className="text-xs capitalize">{profile.skin_type} skin</Badge>
      )}
    </div>
  );
};
