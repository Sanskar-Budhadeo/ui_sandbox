import { PushOptInCard } from '@/components/notifications/PushOptInCard';
/* eslint-disable no-restricted-syntax -- standalone screen with no portal header; its own title is intentional */
import { cn } from "@/lib/utils";
import { ProfileForm } from "@/components/profile/ProfileForm";

import { ProfilePhotoUpload } from "@/components/profile/ProfilePhotoUpload";
import { ProfileStats } from "@/components/profile/ProfileStats";
import { SkinAssessmentSection } from "@/components/profile/SkinAssessmentSection";
import { EmailPreferencesSection } from "@/components/profile/EmailPreferencesSection";
import { DeleteAccountSection } from "@/components/profile/DeleteAccountSection";

import { PricingCard } from "@/components/subscription/PricingCard";
import { PaymentHandler } from "@/components/subscription/PaymentHandler";
import { UserSubscriptionStatus } from "@/components/subscription/UserSubscriptionStatus";
import { HairAssessmentSection } from '@/components/profile/HairAssessmentSection';
import { SkinHairTab } from '@/consumer/components/profile/SkinHairTab';
import { PlansBillingTab } from '@/consumer/components/profile/PlansBillingTab';
import { SecurityTab } from '@/consumer/components/profile/SecurityTab';
import LegalSupportTab from '@/consumer/components/profile/LegalSupportTab';
import SupportTab from '@/consumer/components/profile/SupportTab';
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "../hooks/useAuth";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { motion } from "framer-motion";
import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ProfileFormValues } from "@/components/profile/ProfileForm";
import { PasswordChangeForm } from "@/components/profile/PasswordChangeForm";

import { LanguageSettingsCard } from "@/consumer/components/profile/LanguageSettingsCard";
import { Settings, Activity, Shield, CreditCard, User, Sparkles, FileText, LogOut, ChevronRight, LifeBuoy, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Card } from "@/components/ui/card";
import type { Profile } from "@/integrations/supabase/types/profile-types";
import { MobilePageTemplate } from "@/components/mobile/MobilePageTemplate";
import { MobileCard, MobileCardRow, MobileList } from "@/components/ui/mobile-card";
import { ProfileHubCard } from "@/consumer/components/profile/ProfileHubCard";
import { ProfileIdentityHeader } from "@/consumer/components/profile/ProfileIdentityHeader";
import { ProfileSectionShell } from "@/consumer/components/profile/ProfileSectionShell";

const Profile = () => {
  const { user, signOut, loading: authLoading } = useAuth();
  const { isMobile } = useMobileDetection();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [profileData, setProfileData] = useState<ProfileFormValues | null>(null);
  const [fullProfile, setFullProfile] = useState<Profile | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  type SectionId = 'personal' | 'skinhair' | 'plans' | 'security' | 'support' | 'legal';
  const [activeSection, setActiveSection] = useState<SectionId>('personal');
  // Mobile-only: null means we're on the hub grid; a value means a detail section is open.
  const [mobileSection, setMobileSection] = useState<SectionId | null>(null);
  const [analysisStats, setAnalysisStats] = useState({
    totalScans: 0,
    recentScans: 0,
    completionRate: 0
  });
  const [subscriptionPlans, setSubscriptionPlans] = useState<any[]>([]);
  const [currentPlanId, setCurrentPlanId] = useState<string | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [{ data: plansData }, subRes] = await Promise.all([
        supabase
          .from('subscription_plans')
          .select('*')
          .eq('is_active', true)
          .order('sort_order'),
        user
          ? supabase
              .from('user_subscriptions')
              .select('plan_code, status')
              .eq('user_id', user.id)
              .maybeSingle()
          : Promise.resolve({ data: null } as any),
      ]);
      if (cancelled) return;
      const mapped = (plansData || []).map((p: any) => ({
        id: p.code,
        name: p.name,
        price: Number(p.price_inr) || 0,
        period: p.is_free ? '' : `/${p.billing_interval}`,
        description: p.description || '',
        features: Array.isArray(p.features) ? p.features : [],
        limits: {
          medicine: p.scan_limit ?? -1,
          cosmetic: p.scan_limit ?? -1,
          hair: p.scan_limit ?? -1,
          skin: p.scan_limit ?? -1,
        },
        color: p.code === 'pro' ? 'cosmetic' : p.code === 'unlimited' ? 'skin' : 'medicine',
        popular: p.code === 'pro',
        buttonText: p.is_free ? 'Included' : 'Subscribe Now',
      }));
      setSubscriptionPlans(mapped);
      const code = (subRes as any)?.data?.plan_code;
      const status = (subRes as any)?.data?.status;
      if (code && status !== 'canceled') setCurrentPlanId(code);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Redirect to login if user is not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/login");
    }
  }, [user, authLoading, navigate]);
  
  const userId = user?.id;
  const userEmail = user?.email || '';
  useEffect(() => {
    if (!userId) {
      setIsInitializing(false);
      return;
    }
    let cancelled = false;
    // Safety net: never keep the spinner longer than 8s on slow phone networks.
    const safety = setTimeout(() => {
      if (cancelled) return;
      setFullProfile(prev => prev ?? ({ id: userId } as any));
      setProfileData(prev => prev ?? ({
        full_name: '', email: /@phone\.medikno\.in$/i.test(userEmail) ? '' : userEmail, age: '', weight: '', height: '',
        medical_conditions: '', allergies: '', phone: '', gender: '', birth_date: '', address_line1: '',
        address_line2: '', city: '', state: '', postal_code: '', country: 'India',
      } as any));
      setIsInitializing(false);
    }, 8000);

    const fetchProfile = async () => {
      try {
        const { data } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle();
        if (cancelled) return;
        const d: any = data || { id: userId };
        setFullProfile(d as Profile);
        setProfileData({
          full_name: d.full_name || '',
          email: /@phone\.medikno\.in$/i.test(userEmail) ? '' : userEmail,
          age: d.age?.toString() || '',
          weight: d.weight?.toString() || '',
          height: d.height?.toString() || '',
          medical_conditions: Array.isArray(d.medical_conditions) ? d.medical_conditions.join(', ') : d.medical_conditions || '',
          allergies: Array.isArray(d.allergies) ? d.allergies.join(', ') : d.allergies || '',
          phone: d.phone || '',
          gender: d.gender || '',
          birth_date: d.birth_date || '',
          address_line1: d.address_line1 || '',
          address_line2: d.address_line2 || '',
          city: d.city || '',
          state: d.state || '',
          postal_code: d.postal_code || '',
          country: d.country || 'India',
        });
      } catch (error) {
        console.error('Error fetching profile:', error);
      } finally {
        if (!cancelled) setIsInitializing(false);
      }
    };

    const fetchAnalysisStats = async () => {
      try {
        const since = new Date(Date.now() - 30 * 86400000).toISOString();
        const count = (t: string, recent: boolean, active: boolean) => {
          let q: any = supabase.from(t as any).select('id', { count: 'exact', head: true }).eq('user_id', userId);
          if (active) q = q.eq('is_active', true);
          if (recent) q = q.gte('created_at', since);
          return q.then((r: any) => r.count || 0);
        };
        const [p, s, h, pr, sr, hr, pDone] = await Promise.all([
          count('scans', false, false), count('skin_analysis', false, true), count('hair_analysis', false, true),
          count('scans', true, false), count('skin_analysis', true, true), count('hair_analysis', true, true),
          supabase.from('scans').select('id, reports!inner(id)', { count: 'exact', head: true }).eq('user_id', userId).then((r: any) => r.count || 0),
        ]);
        if (cancelled) return;
        const totalScans = p + s + h;
        const completed = Math.min(pDone, p) + s + h;
        setAnalysisStats({
          totalScans,
          recentScans: pr + sr + hr,
          completionRate: totalScans > 0 ? Math.round((completed / totalScans) * 100) : 0,
        });
      } catch (error) {
        console.error('Error fetching analysis stats:', error);
      }
    };

    fetchProfile();
    fetchAnalysisStats();
    return () => { cancelled = true; clearTimeout(safety); };
  }, [userId, userEmail]);

  const handleFormSubmit = async (values: ProfileFormValues) => {
    console.log('Form submission started with values:', values);
    
    try {
      setLoading(true);
      if (!user) {
        console.error('No user found');
        return;
      }

      // Transform the form values to match database schema
      const profileUpdateData = {
        full_name: values.full_name,
        age: values.age ? parseInt(values.age) : null,
        weight: values.weight ? parseFloat(values.weight) : null,
        height: values.height ? parseFloat(values.height) : null,
        medical_conditions: values.medical_conditions 
          ? values.medical_conditions.split(',').map(s => s.trim()).filter(Boolean)
          : [],
        allergies: values.allergies 
          ? values.allergies.split(',').map(s => s.trim()).filter(Boolean)
          : [],
        phone: values.phone || null,
        gender: values.gender || null,
        birth_date: values.birth_date || null,
        address_line1: values.address_line1 || null,
        address_line2: values.address_line2 || null,
        city: values.city || null,
        state: values.state || null,
        postal_code: values.postal_code || null,
        country: values.country || 'India',
        profile_completed: true,
        updated_at: new Date().toISOString(),
        ...(values.email ? { email: values.email.trim() } : {}),
      } as any;

      console.log('Updating profile with data:', profileUpdateData);

      const { error } = await supabase
        .from('profiles')
        .update(profileUpdateData)
        .eq('id', user.id);

      if (error) {
        console.error('Supabase update error:', error);
        // KAN-71: translate database errors into something a patient can act on.
        const raw = `${error.message || ''} ${(error as any).details || ''}`;
        if ((error as any).code === '23505' && /email/i.test(raw)) {
          throw new Error('This email is already used by another Medikno account. Please use a different email.');
        }
        if (/phone/i.test(raw)) {
          throw new Error('This mobile number is already linked to another account.');
        }
        throw error;
      }

      // Replace the internal phone placeholder login email with the real one.
      const typedEmail = (values.email || '').trim();
      if (typedEmail && typedEmail.toLowerCase() !== (user.email || '').toLowerCase()) {
        const { error: emailErr } = await supabase.auth.updateUser({ email: typedEmail });
        if (emailErr) console.warn('Could not update login email:', emailErr.message);
      }
      console.log('Profile updated successfully');
      setProfileData(values);
      
      // Update full profile as well
      if (fullProfile) {
        setFullProfile({
          ...fullProfile,
          ...profileUpdateData
        });
      }
      
      toast({
        title: "Profile Updated",
        description: "Your profile has been successfully updated.",
      });
    } catch (error: any) {
      console.error('Profile update error:', error);
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to update profile",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSkinDataChange = async (skinData: Partial<Profile>) => {
    if (!user || !fullProfile) return;
    
    setLoading(true);
    try {
      const updates = {
        ...skinData,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', user.id);

      if (error) throw error;

      setFullProfile({ ...fullProfile, ...updates });
      
      if (skinData.skin_scan_completed) {
        toast({
          title: "Skin assessment completed!",
          description: "Your cosmetic analysis will now be personalized.",
        });
      }
    } catch (error: any) {
      console.error('Error updating skin data:', error);
      toast({
        title: "Error updating skin assessment",
        description: error.message || "Failed to save skin data. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Show loading only during the initial auth check or first profile fetch.
  // Never wait forever on a missing profile row or a failed request.
  if (authLoading || (user && isInitializing)) {
    return <MobilePageTemplate loading={true}><div /></MobilePageTemplate>;
  }

  // If no user and not loading, redirect will handle this via useEffect
  if (!user) {
    return null;
  }

  const profileCompleteness = () => {
    if (!profileData || !fullProfile) return 0;
    
    // Check the essential fields that are actually collected in ProfileSetup
    const essentialFields = [
      profileData.full_name,
      profileData.phone,
      profileData.gender,
      profileData.birth_date || profileData.age, // Either birth_date or age
    ];
    
    // Include skin assessment fields
    const skinFields = [
      fullProfile.skin_type,
      fullProfile.skin_tone,
      fullProfile.sensitivity_level,
    ];
    
    const completedEssential = essentialFields.filter(field => 
      field && field.toString().trim() !== ''
    ).length;
    
    const completedSkin = skinFields.filter(field => 
      field && field.toString().trim() !== ''
    ).length;

    // Hair assessment fields
    const hairFields = [
      fullProfile.hair_type,
      fullProfile.hair_density,
      fullProfile.hair_porosity,
      fullProfile.scalp_condition
    ];
    
    const completedHair = hairFields.filter(field => 
      field && field.toString().trim() !== ''
    ).length;
    
    const totalFields = essentialFields.length + skinFields.length + hairFields.length;
    const totalCompleted = completedEssential + completedSkin + completedHair;
    
    return Math.round((totalCompleted / totalFields) * 100);
  };


  const sectionNav = [
    { id: 'personal' as const, label: 'Personal Info', icon: User, desc: 'Your details & contact' },
    { id: 'skinhair' as const, label: 'Skin & Hair', icon: Sparkles, desc: 'Assessment profile' },
    { id: 'plans' as const, label: 'Plans & Billing', icon: CreditCard, desc: 'Subscription' },
    { id: 'security' as const, label: 'Security', icon: Shield, desc: 'Password & email' },
    { id: 'support' as const, label: 'Support', icon: LifeBuoy, desc: 'Help & contact' },
    { id: 'legal' as const, label: 'Legal', icon: FileText, desc: 'Policies & about' },
  ];

  const planLabel = subscriptionPlans.find((p) => p.id === currentPlanId)?.name || 'Free';

  return (
    <>
      {/* ===================== MOBILE ===================== */}
      <div className={cn("bg-muted/30 lg:hidden", mobileSection === null ? "min-h-0 overflow-y-auto pb-24" : "w-full pb-24")}>
        <div>
          <div className="px-4 py-2 sm:px-5 sm:py-3">

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="space-y-3"
            >

              {mobileSection === null ? (
                <>
                  {/* Identity card with embedded stats */}
                  <ProfileIdentityHeader
                    user={user}
                    profile={fullProfile}
                    fullName={profileData?.full_name || ''}
                    completeness={profileCompleteness()}
                    onCompleteProfile={() => setMobileSection('personal')}
                    onOpenSettings={() => setMobileSection('security')}
                    stats={{
                      totalScans: analysisStats.totalScans,
                      recentScans: analysisStats.recentScans,
                      completionRate: analysisStats.completionRate,
                      improvement: (() => {
                        if (analysisStats.totalScans === 0) return '0%';
                        const base = Math.min(analysisStats.completionRate / 10, 15);
                        const bonus = Math.min(analysisStats.recentScans * 2, 10);
                        return `${Math.round(base + bonus)}%`;
                      })(),
                    }}
                    onPhotoUpdate={() => {
                      if (user) {
                        supabase
                          .from('profiles')
                          .select('*')
                          .eq('id', user.id)
                          .single()
                          .then(({ data }) => {
                            if (data) setFullProfile(data as Profile);
                          });
                      }
                    }}
                  />

                  {/* Hub grid — 6 tiles, 2 cols x 3 rows */}
                  <div className="grid grid-cols-2 gap-2.5">

                    <ProfileHubCard
                      icon={User}
                      label="Personal Info"
                      description="Manage account"
                      accentClass="bg-foreground"
                      iconTextClass="text-background"
                      onClick={() => setMobileSection('personal')}
                    />
                    <ProfileHubCard
                      icon={Sparkles}
                      label="Skin & Hair"
                      description="Diagnostics"
                      accentClass="bg-scoring-excellent"
                      iconTextClass="text-white"
                      onClick={() => setMobileSection('skinhair')}
                    />
                    <ProfileHubCard
                      icon={Wallet}
                      label="Billing & Wallet"
                      description="Journeys, invoices"
                      accentClass="bg-scoring-poor"
                      iconTextClass="text-white"
                      onClick={() => setMobileSection('plans')}
                    />
                    <ProfileHubCard
                      icon={CreditCard}
                      label="Subscription"
                      description="Membership plans"
                      accentClass="bg-foreground"
                      iconTextClass="text-background"
                      onClick={() => navigate('/subscription')}
                    />


                    <ProfileHubCard
                      icon={Shield}
                      label="Security"
                      description="Protection"
                      accentClass="bg-category-cosmetic"
                      iconTextClass="text-white"
                      onClick={() => setMobileSection('security')}
                    />
                    <ProfileHubCard
                      icon={LifeBuoy}
                      label="Support"
                      description="Help center"
                      accentClass="bg-primary"
                      iconTextClass="text-primary-foreground"
                      highlight
                      onClick={() => setMobileSection('support')}
                    />
                    <ProfileHubCard
                      icon={FileText}
                      label="Legal"
                      description="Policies"
                      accentClass="bg-muted-foreground"
                      iconTextClass="text-background"
                      onClick={() => setMobileSection('legal')}
                    />
                  </div>

                  <div className="mt-4 space-y-3"><LanguageSettingsCard /><PushOptInCard variant="toggle" /></div>

                  {/* Sign out */}
                  <button
                    onClick={() => setConfirmLogout(true)}
                    className="mb-28 w-full flex items-center justify-center gap-2 h-12 text-sm font-semibold text-destructive border border-destructive/30 bg-destructive/5 hover:bg-destructive/10 rounded-xl transition-colors"
                  >
                    <LogOut className="h-4 w-4" />
                    Log out
                  </button>
                  <AlertDialog open={confirmLogout} onOpenChange={setConfirmLogout}>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Log out of MediKno?</AlertDialogTitle>
                        <AlertDialogDescription>You'll need to sign in again to see your reports.</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => signOut()} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Log out</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </>
              ) : (
                <ProfileSectionShell
                  title={
                    sectionNav.find((s) => s.id === mobileSection)?.label || ''
                  }
                  onBack={() => setMobileSection(null)}
                >
                  {mobileSection === 'personal' && (
                    <MobileCard>
                      <ProfileForm
                        defaultValues={profileData}
                        onSubmit={handleFormSubmit}
                        loading={loading}
                      />
                    </MobileCard>
                  )}

                  {mobileSection === 'skinhair' && (
                    <div className="grid grid-cols-1 gap-3">
                      <SkinAssessmentSection
                        profile={fullProfile}
                        onSkinDataChange={handleSkinDataChange}
                        isLoading={loading}
                      />
                      <HairAssessmentSection
                        profile={fullProfile}
                        onHairDataChange={handleSkinDataChange}
                        isLoading={loading}
                      />
                    </div>
                  )}

                  {mobileSection === 'plans' && (
                    <PlansBillingTab subscriptionPlans={subscriptionPlans} currentPlanId={currentPlanId} />
                  )}

                  {mobileSection === 'security' && <SecurityTab user={user} compact />}

                  {mobileSection === 'support' && <SupportTab user={user} />}

                  {mobileSection === 'legal' && <LegalSupportTab />}
                </ProfileSectionShell>
              )}
            </motion.div>
          </div>
        </div>
      </div>


      <div className="hidden lg:block w-full bg-gradient-to-b from-muted/30 to-background pb-16">
        <div className="pt-3">
          <div className="container mx-auto max-w-7xl px-6 pb-10">
            {/* HERO BAND */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-category-cosmetic-light via-background to-category-skin-light p-8 mb-6 shadow-sm"
            >
              <div className="absolute -top-24 -right-24 h-64 w-64 rounded-full bg-category-cosmetic/10 blur-3xl pointer-events-none" />
              <div className="absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-category-skin/10 blur-3xl pointer-events-none" />

              <div className="relative flex items-start gap-6">
                {/* Avatar */}
                <div className="shrink-0">
                  <ProfilePhotoUpload
                    userId={user.id}
                    currentPhotoUrl={fullProfile?.avatar_url}
                    userName={profileData?.full_name || user.email || 'User'}
                    onPhotoUploaded={() => {
                      if (user) {
                        supabase.from('profiles').select('*').eq('id', user.id).single()
                          .then(({ data }) => { if (data) setFullProfile(data as Profile); });
                      }
                    }}
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h1 className="sr-only">My Profile</h1>
                      <h2 className="text-3xl font-bold tracking-tight truncate">
                        {profileData?.full_name || 'Welcome'}
                      </h2>
                      <p className="text-sm text-muted-foreground mt-1 truncate">{/@phone\.medikno\.in$/i.test(user.email || '') ? '' : user.email}</p>
                      <div className="flex flex-wrap items-center gap-2 mt-3">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-scoring-excellent/10 text-scoring-excellent text-xs font-semibold">
                          <span className="h-1.5 w-1.5 rounded-full bg-scoring-excellent" />
                          Profile {profileCompleteness()}% complete
                        </span>
                        <span className="inline-flex items-center px-3 py-1 rounded-full bg-card border border-border text-xs font-medium">
                          {analysisStats.totalScans} total scans
                        </span>
                        <span className="inline-flex items-center px-3 py-1 rounded-full bg-card border border-border text-xs font-medium">
                          {analysisStats.recentScans} in last 30d
                        </span>
                      </div>
                    </div>

                    <Button variant="outline" size="sm" onClick={signOut} className="shrink-0">
                      <LogOut className="h-4 w-4 mr-2" />
                      Sign out
                    </Button>
                  </div>

                  {/* KPI strip */}
                  <div className="grid grid-cols-3 gap-3 mt-6">
                    <div className="rounded-xl bg-card/80 backdrop-blur border border-border p-4">
                      <div className="text-xs text-muted-foreground">Total scans</div>
                      <div className="text-2xl font-bold mt-1">{analysisStats.totalScans}</div>
                    </div>
                    <div className="rounded-xl bg-card/80 backdrop-blur border border-border p-4">
                      <div className="text-xs text-muted-foreground">Last 30 days</div>
                      <div className="text-2xl font-bold mt-1 text-category-cosmetic">{analysisStats.recentScans}</div>
                    </div>
                    <div className="rounded-xl bg-card/80 backdrop-blur border border-border p-4">
                      <div className="text-xs text-muted-foreground">Completion rate</div>
                      <div className="text-2xl font-bold mt-1 text-scoring-excellent">{analysisStats.completionRate}%</div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* SIDEBAR + MAIN */}
            <div className="grid grid-cols-12 gap-6">
              {/* Section nav */}
              <aside className="col-span-3">
                <Card className="p-2 sticky top-24">
                  {sectionNav.map((item) => {
                    const Icon = item.icon;
                    const active = activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => setActiveSection(item.id)}
                        className={`w-full text-left flex items-center gap-3 px-3 py-3 rounded-xl transition-all ${
                          active
                            ? 'bg-foreground text-background shadow-sm'
                            : 'hover:bg-muted/60 text-foreground'
                        }`}
                      >
                        <div className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
                          active ? 'bg-background/15' : 'bg-muted'
                        }`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold truncate">{item.label}</div>
                          <div className={`text-xs truncate ${active ? 'text-background/70' : 'text-muted-foreground'}`}>
                            {item.desc}
                          </div>
                        </div>
                        {!active && <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />}
                      </button>
                    );
                  })}
                </Card>
              </aside>

              {/* Main panel */}
              <main className="col-span-9">
                <motion.div
                  key={activeSection}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-6"
                >
                  {activeSection === 'personal' && <PushOptInCard variant="toggle" />}
                  {activeSection === 'personal' && <LanguageSettingsCard />}
                  {activeSection === 'personal' && (
                    <Card className="p-6">
                      <div className="flex items-center gap-2 mb-5">
                        <User className="h-5 w-5 text-primary" />
                        <h2 className="text-lg font-semibold">Personal Information</h2>
                      </div>
                      <ProfileForm
                        defaultValues={profileData}
                        onSubmit={handleFormSubmit}
                        loading={loading}
                      />
                    </Card>
                  )}

                  {activeSection === 'skinhair' && (
                    <SkinHairTab
                      profile={fullProfile}
                      onChange={handleSkinDataChange}
                      loading={loading}
                    />
                  )}

                  {activeSection === 'plans' && (
                    <PlansBillingTab subscriptionPlans={subscriptionPlans} currentPlanId={currentPlanId} />
                  )}

                  {activeSection === 'security' && (
                    <SecurityTab user={user} />
                  )}

                  {activeSection === 'support' && (
                    <SupportTab user={user} />
                  )}

                  {activeSection === 'legal' && (
                    <LegalSupportTab />
                  )}
                </motion.div>
              </main>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation handled by AppLayout */}
    </>
  );
};

export default Profile;
