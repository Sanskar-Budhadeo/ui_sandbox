import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { useGPAuth } from '../hooks/useGPAuth';
import { supabase } from '@/integrations/supabase/client';
import { useNativeShare } from '@/hooks/useNativeShare';
import { ArrowLeft, Search, Send, Share2, Loader2, UserCheck, ExternalLink, Sparkles, Copy, Save } from 'lucide-react';
import { MediKnoLogo } from '@/components/mobile/MediknoLogo';
import { useToast } from '@/hooks/use-toast';
import { ReferralDocumentGenerator } from '../components/ReferralDocumentGenerator';

interface MediknoDoctorResult {
  id: string;
  user_id: string;
  full_name: string;
  specialization: string[];
  clinic_name: string | null;
  is_verified: boolean;
}

export const GPReferralPage: React.FC = () => {
  const { patientId } = useParams<{ patientId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { gpProfile, user } = useGPAuth();
  const { shareReport } = useNativeShare();
  const { toast } = useToast();

  const reportType = searchParams.get('reportType');
  const reportId = searchParams.get('reportId');

  const [patientName, setPatientName] = useState('');
  const [activeTab, setActiveTab] = useState('medikno');
  
  // Medikno doctor search
  const [doctorSearch, setDoctorSearch] = useState('');
  const [searchResults, setSearchResults] = useState<MediknoDoctorResult[]>([]);
  const [selectedDoctor, setSelectedDoctor] = useState<MediknoDoctorResult | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [referralNotes, setReferralNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // External doctor
  const [extDoctorName, setExtDoctorName] = useState('');
  const [extDoctorPhone, setExtDoctorPhone] = useState('');
  const [extDoctorSpecialty, setExtDoctorSpecialty] = useState('');
  const [extNotes, setExtNotes] = useState('');

  // AI-drafted referral letter
  const [draftLetter, setDraftLetter] = useState('');
  const [isDrafting, setIsDrafting] = useState(false);

  useEffect(() => {
    if (patientId) {
      supabase.from('profiles').select('full_name').eq('id', patientId).single()
        .then(({ data }) => { if (data) setPatientName(data.full_name || ''); });
    }
  }, [patientId]);

  const searchDoctors = async () => {
    if (!doctorSearch.trim()) return;
    setIsSearching(true);
    try {
      const { data, error } = await supabase
        .from('doctor_profiles')
        .select(`
          id,
          user_id,
          specialization,
          clinic_name,
          is_verified,
          profiles!user_id(full_name)
        `)
        .eq('is_verified', true)
        .ilike('profiles.full_name', `%${doctorSearch}%`)
        .limit(10);

      if (error) throw error;
      
      setSearchResults((data || []).map((d: any) => ({
        id: d.id,
        user_id: d.user_id,
        full_name: d.profiles?.full_name || 'Unknown',
        specialization: d.specialization || [],
        clinic_name: d.clinic_name,
        is_verified: d.is_verified,
      })));
    } catch (err) {
      console.error('Error searching doctors:', err);
    } finally {
      setIsSearching(false);
    }
  };

  const handleMediknoReferral = async () => {
    if (!selectedDoctor || !patientId || !gpProfile) return;
    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('referrals').insert({
        gp_id: gpProfile.id,
        patient_id: patientId,
        referral_destination: selectedDoctor.user_id,
        referral_type: 'outgoing',
        referral_source: reportId ? `${reportType || 'report'}:${reportId}` : null,
        referred_specialty: selectedDoctor.specialization?.[0] || 'Dermatology',
        referral_notes: referralNotes,
        status: 'pending',
        referral_date: new Date().toISOString().split('T')[0],
        ai_draft_letter: draftLetter || null,
      });

      if (error) throw error;

      toast({ title: 'Referral Sent', description: `Patient referred to Dr. ${selectedDoctor.full_name}` });
      navigate('/gp');
    } catch (err) {
      console.error('Error creating referral:', err);
      toast({ title: 'Error', description: 'Failed to create referral', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExternalReferral = async () => {
    if (!extDoctorName.trim() || !patientId || !gpProfile) return;
    setIsSubmitting(true);
    try {
      // Save referral record
      const { error } = await supabase.from('referrals').insert({
        gp_id: gpProfile.id,
        patient_id: patientId,
        referral_type: 'outgoing',
        referral_source: reportId ? `${reportType || 'report'}:${reportId}` : null,
        referred_specialty: extDoctorSpecialty || 'General',
        referral_notes: extNotes,
        status: 'pending',
        referral_date: new Date().toISOString().split('T')[0],
        external_doctor_name: extDoctorName,
        external_doctor_phone: extDoctorPhone,
        external_doctor_specialty: extDoctorSpecialty,
        ai_draft_letter: draftLetter || null,
      });

      if (error) throw error;

      // Generate referral text and share
      const referralText = ReferralDocumentGenerator.generateText({
        gpName: gpProfile.full_name,
        gpLicense: gpProfile.medical_license_number || '',
        gpPhone: gpProfile.phone || '',
        patientName,
        referralDate: new Date().toLocaleDateString(),
        specialty: extDoctorSpecialty,
        notes: extNotes,
        externalDoctorName: extDoctorName,
      });

      await shareReport({
        title: `Medikno Referral - ${patientName}`,
        summary: referralText,
      });

      toast({ title: 'Referral Shared', description: 'Referral document shared successfully' });
      navigate('/gp');
    } catch (err) {
      console.error('Error creating external referral:', err);
      toast({ title: 'Error', description: 'Failed to create referral', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const buildDraftContext = (specialty: string, notes: string, doctorName?: string) => ({
    gpName: gpProfile?.full_name || '',
    gpLicense: gpProfile?.medical_license_number || '',
    gpPhone: gpProfile?.phone || '',
    patientName,
    specialty: specialty || 'Dermatology',
    referringToDoctorName: doctorName || '',
    referralReason: notes,
    clinicalNotes: notes,
    reportType: reportType || undefined,
    referralDate: new Date().toISOString().slice(0, 10),
  });

  const handleDraftLetter = async () => {
    if (!patientId) return;
    setIsDrafting(true);
    try {
      const context = activeTab === 'medikno'
        ? buildDraftContext(selectedDoctor?.specialization?.[0] || 'Dermatology', referralNotes, selectedDoctor?.full_name)
        : buildDraftContext(extDoctorSpecialty, extNotes, extDoctorName);

      const { data, error } = await supabase.functions.invoke('generate-referral-letter', { body: context });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      setDraftLetter(data?.letter || '');
      if (!data?.letter) {
        toast({ title: 'No draft generated', description: 'The AI did not return a letter. Try again.', variant: 'destructive' });
      }
    } catch (err: any) {
      console.error('Error drafting referral letter:', err);
      toast({ title: 'Could not draft letter', description: err?.message || 'Please try again.', variant: 'destructive' });
    } finally {
      setIsDrafting(false);
    }
  };


  const handleCopyDraft = async () => {
    if (!draftLetter) return;
    try {
      await navigator.clipboard.writeText(draftLetter);
      toast({ title: 'Copied', description: 'Referral letter copied to clipboard' });
    } catch {
      toast({ title: 'Copy failed', description: 'Could not access clipboard', variant: 'destructive' });
    }
  };



  return (
    <div className="w-full bg-background">
      {/* Header */}
      <div className="sticky top-0 z-nav bg-card border-b border-border px-4 py-3">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-4 h-4 mr-1" />
            Back
          </Button>
          <MediKnoLogo size="xs" animated={false} />
          <div className="w-16" />
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Patient Info */}
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Referring Patient</p>
            <p className="font-semibold text-lg">{patientName || 'Loading...'}</p>
          </CardContent>
        </Card>

        {/* Referral Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="w-full">
            <TabsTrigger value="medikno" className="flex-1">Medikno Doctor</TabsTrigger>
            <TabsTrigger value="external" className="flex-1">External Doctor</TabsTrigger>
          </TabsList>

          {/* Tab 1: Medikno Doctor */}
          <TabsContent value="medikno" className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Search Registered Doctors</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex gap-2">
                  <Input
                    placeholder="Search by doctor name..."
                    value={doctorSearch}
                    onChange={(e) => setDoctorSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && searchDoctors()}
                  />
                  <Button onClick={searchDoctors} disabled={isSearching} size="sm">
                    {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  </Button>
                </div>

                {searchResults.length > 0 && (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {searchResults.map((doc) => (
                      <button
                        key={doc.id}
                        className={`w-full flex items-center gap-3 p-3 rounded-lg border text-left transition-colors ${
                          selectedDoctor?.id === doc.id
                            ? 'border-primary bg-primary/5'
                            : 'border-border hover:border-primary/50'
                        }`}
                        onClick={() => setSelectedDoctor(selectedDoctor?.id === doc.id ? null : doc)}
                      >
                        <UserCheck className="w-5 h-5 text-primary flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm">Dr. {doc.full_name}</p>
                          <p className="text-xs text-muted-foreground">
                            {doc.specialization?.join(', ') || 'General'}
                            {doc.clinic_name ? ` • ${doc.clinic_name}` : ''}
                          </p>
                        </div>
                        {doc.is_verified && (
                          <Badge variant="outline" className="text-xs text-scoring-excellent border-scoring-excellent">Verified</Badge>
                        )}
                      </button>
                    ))}
                  </div>
                )}

                <div>
                  <Label>Referral Notes</Label>
                  <Textarea
                    placeholder="Reason for referral, clinical observations..."
                    value={referralNotes}
                    onChange={(e) => setReferralNotes(e.target.value)}
                    rows={3}
                  />
                </div>


                <div className="space-y-2 pt-1 border-t border-border">
                  <div className="flex items-center justify-between pt-2">
                    <Label className="mb-0">AI-drafted referral letter</Label>
                    <Button type="button" size="sm" variant="outline" onClick={handleDraftLetter} disabled={isDrafting}>
                      {isDrafting ? (
                        <><Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />Drafting...</>
                      ) : (
                        <><Sparkles className="w-3.5 h-3.5 mr-1.5" />Draft letter with AI</>
                      )}
                    </Button>
                  </div>
                  {draftLetter && (
                    <div className="space-y-2">
                      <Textarea
                        value={draftLetter}
                        onChange={(e) => setDraftLetter(e.target.value)}
                        rows={8}
                        className="text-xs font-mono"
                      />
                      <Button type="button" size="sm" variant="secondary" onClick={handleCopyDraft} className="w-full">
                        <Copy className="w-3.5 h-3.5 mr-1.5" />Copy letter
                      </Button>
                    </div>
                  )}
                </div>

                <Button
                  className="w-full"
                  disabled={!selectedDoctor || isSubmitting}
                  onClick={handleMediknoReferral}
                >
                  {isSubmitting ? (
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Sending...</>
                  ) : (
                    <><Send className="w-4 h-4 mr-2" />Send Referral</>
                  )}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab 2: External Doctor */}
          <TabsContent value="external" className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">External Doctor Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label>Doctor Name *</Label>
                  <Input
                    placeholder="Dr. Name"
                    value={extDoctorName}
                    onChange={(e) => setExtDoctorName(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Phone Number</Label>
                  <Input
                    placeholder="+91..."
                    value={extDoctorPhone}
                    onChange={(e) => setExtDoctorPhone(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Specialty</Label>
                  <Input
                    placeholder="Dermatology, Trichology..."
                    value={extDoctorSpecialty}
                    onChange={(e) => setExtDoctorSpecialty(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Clinical Notes</Label>
                  <Textarea
                    placeholder="Reason for referral, findings..."
                    value={extNotes}
                    onChange={(e) => setExtNotes(e.target.value)}
                    rows={3}
                  />
                </div>


                <div className="space-y-2 pt-1 border-t border-border">
                  <div className="flex items-center justify-between pt-2">
                    <Label className="mb-0">AI-drafted referral letter</Label>
                    <Button type="button" size="sm" variant="outline" onClick={handleDraftLetter} disabled={isDrafting}>
                      {isDrafting ? (
                        <><Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />Drafting...</>
                      ) : (
                        <><Sparkles className="w-3.5 h-3.5 mr-1.5" />Draft letter with AI</>
                      )}
                    </Button>
                  </div>
                  {draftLetter && (
                    <div className="space-y-2">
                      <Textarea
                        value={draftLetter}
                        onChange={(e) => setDraftLetter(e.target.value)}
                        rows={8}
                        className="text-xs font-mono"
                      />
                      <Button type="button" size="sm" variant="secondary" onClick={handleCopyDraft} className="w-full">
                        <Copy className="w-3.5 h-3.5 mr-1.5" />Copy letter
                      </Button>
                    </div>
                  )}
                </div>

                <Button
                  className="w-full"
                  disabled={!extDoctorName.trim() || isSubmitting}
                  onClick={handleExternalReferral}
                >
                  {isSubmitting ? (
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Generating...</>
                  ) : (
                    <><Share2 className="w-4 h-4 mr-2" />Generate & Share Referral</>
                  )}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default GPReferralPage;
