import { useState } from 'react';
import { searchPatients as sharedPatientSearch } from '@/shared/hooks/usePatientSearch';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Search, Phone, Calendar, Users, Clock, MessageSquare, Headphones } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { toast } from 'sonner';
import { StaffTaskBoard } from '../components/StaffTaskBoard';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';


interface PatientResult {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
}

const CustomerSupportDashboard = () => {
  const { staffProfile } = useStaffAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PatientResult[]>([]);
  const [searching, setSearching] = useState(false);

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const data = await sharedPatientSearch(searchQuery, { withEmail: true });
      setSearchResults((data || []) as any);
      if (!data?.length) toast.info('No patients found');
    } catch (error) {
      console.error('Search error:', error);
      toast.error('Failed to search patients');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="sr-only">
          <Headphones className="h-6 w-6 text-primary" />
          Customer Support
        </h1>
        <p className="text-muted-foreground mt-1">
          Everything waiting on you today, in one place.
        </p>
      </div>

      {/* Plain-language pending work for support */}
      <StaffTaskBoard
        quickLinks={[
          { label: 'Find a patient', description: 'Search by name, phone or email below', to: '/staff/support' },
          { label: 'Book an appointment', description: 'Open the clinic calendar', to: '/staff/calendar' },
          { label: 'Register a new patient', description: 'Quick registration form', to: '/staff/quick-register' },
        ]}
      />


      {/* Patient Search */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Search className="h-5 w-5" />
            Patient Search
          </CardTitle>
          <CardDescription>Search by name, phone number, or email</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input
              placeholder="Search patients..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="flex-1"
            />
            <Button onClick={handleSearch} disabled={searching}>
              {searching ? 'Searching...' : 'Search'}
            </Button>
          </div>

          {searchResults.length > 0 && (
            <div className="mt-4 space-y-2">
              {searchResults.map((patient) => (
                <div
                  key={patient.id}
                  className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-full bg-teal-100 flex items-center justify-center">
                      <Users className="h-4 w-4 text-teal-700" />
                    </div>
                    <div>
                      <p className="font-medium text-sm">{patient.full_name || 'Unknown'}</p>
                      <p className="text-xs text-muted-foreground">
                        {patient.phone || patientContactEmail(patient.email) || 'No contact'}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {patient.phone && (
                      <Button variant="outline" size="sm">
                        <Phone className="h-3 w-3 mr-1" />
                        Call
                      </Button>
                    )}
                    <Button variant="outline" size="sm">
                      <Calendar className="h-3 w-3 mr-1" />
                      Book
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Pending Follow-ups</CardTitle>
            <CardDescription>Procedure reminders due today or overdue</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground text-center py-6">
              No pending follow-ups at this time
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Recent Interactions</CardTitle>
            <CardDescription>Latest calls and messages</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground text-center py-6">
              No recent interactions to display
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default CustomerSupportDashboard;
