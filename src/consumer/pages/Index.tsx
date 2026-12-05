
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useUserRoles } from "@/hooks/useUserRoles";
import { getRoleHomeRoute } from "@/lib/auth/roleHome";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { MobileAppController } from "@/components/mobile/MobileAppController";
import { BrandHeader } from "@/components/landing/BrandHeader";
import { HeroSection } from "@/components/landing/HeroSection";
import { IndiaInnovationSection } from "@/components/landing/IndiaInnovationSection";
import { DeviceShowcaseSection } from "@/components/landing/DeviceShowcaseSection";
import { EcosystemDiagram } from "@/components/landing/EcosystemDiagram";
import { SectionDivider } from "@/components/landing/SectionDivider";
import { ClinicIntegrationSection } from "@/components/landing/ClinicIntegrationSection";
import { ProviderResultsDemo } from "@/components/landing/ProviderResultsDemo";
import { WhyThisMatters } from "@/components/landing/WhyThisMatters";
import { ConsumerResultsDemo } from "@/components/landing/ConsumerResultsDemo";

import { PromoVideoSection } from "@/components/landing/PromoVideoSection";
import { MobilePromoSection } from "@/components/landing/MobilePromoSection";

import { StatsSection } from "@/components/landing/StatsSection";
import { TestimonialsSection } from "@/components/landing/TestimonialsSection";
import { ComparisonTable } from "@/components/landing/ComparisonTable";
import { FaqSection } from "@/components/landing/FaqSection";
import { CtaSection } from "@/components/landing/CtaSection";
import { RegionProvider } from "@/contexts/RegionContext";
import { RegionSwitcher } from "@/components/landing/RegionSwitcher";
import { SEOHead } from "@/components/seo/SEOHead";
import { MedicalEntitySchema } from "@/components/seo/MedicalEntitySchema";
import { FAQSchema, defaultMediknoFAQs } from "@/components/seo/FAQSchema";
import { motion, type Variants } from "framer-motion";
import { useEffect, useState } from "react";
import { isNativeApp } from "@/lib/platform";
import { Stethoscope, Users } from "lucide-react";

const LandingRedirect = ({ loading, user, navigate }: {
  loading: boolean;
  user: ReturnType<typeof useAuth>["user"];
  navigate: ReturnType<typeof useNavigate>;
}) => {
  const roles = useUserRoles();

  useEffect(() => {
    if (isNativeApp()) return;
    if (loading || !user || roles.loading) return;
    const userType = user.user_metadata?.user_type as string | undefined;
    navigate(getRoleHomeRoute(roles.primaryRole, userType), { replace: true });
  }, [user?.id, loading, roles.loading, roles.primaryRole, navigate]);

  return null;
};

const Index = () => {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const { isMobile } = useMobileDetection();
  const [isCapacitor, setIsCapacitor] = useState(isNativeApp());
  const [showPromoVideo, setShowPromoVideo] = useState(false);

  useEffect(() => {
    setIsCapacitor(isNativeApp());
    // On native shell, MobileAppController owns the splash + onboarding +
    // post-onboarding navigation. Do NOT redirect here, or splash/onboarding
    // will be skipped on app open.
  }, []);

  // Capacitor native app: show in-app splash + onboarding flow.
  // Mobile/desktop browsers: show the marketing landing page below.
  if (isCapacitor) {
    return <MobileAppController />;
  }

  // Web browsers: render landing synchronously — never block on auth state,
  // never redirect to /login or /dashboard. Logged-in users can still
  // navigate to their dashboard via the header CTA.

  const sectionVariants: Variants = {
    hidden: { opacity: 0, y: 30 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.8,
        ease: [0.25, 0.46, 0.45, 0.94]
      }
    }
  };

  return (
    <RegionProvider>
    <>
      <SEOHead 
        title="Medikno - AI-Powered Dermatology Scanner & Health Analysis"
        description="Revolutionary AI dermatology scanner for clinics and consumers. Scan medicines, cosmetics, analyze skin & hair health with clinical-grade accuracy. HIPAA compliant."
        keywords={[
          'AI dermatology scanner', 'skin analysis device', 'medical imaging AI', 'cosmetic safety',
          'ingredient checker', 'health scanner', 'clinical dermatology', 'medical AI platform',
          'HIPAA compliant scanner', 'dermatology practice', 'skin health analysis', 'hair analysis'
        ]}
        canonicalUrl="/"
        ogType="website"
      />
      <MedicalEntitySchema 
        type="MedicalWebPage"
        medicalSpecialty={['Dermatology', 'Pharmacology', 'Toxicology', 'Cosmetic Chemistry']}
        healthCondition={['Skin Health', 'Hair Health', 'Allergic Reactions', 'Drug Interactions', 'Cosmetic Safety']}
        audience="General"
      />
      <FAQSchema faqs={defaultMediknoFAQs} />
      {user && <LandingRedirect loading={loading} user={user} navigate={navigate} />}
      
      <main className="landing-theme min-h-screen overflow-hidden bg-background">
        {/* Subtle ambient background */}
        <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
          <div className="absolute inset-0 bg-gradient-to-br from-background via-background to-muted/20" />
        </div>
        
        <div className="relative z-10 pt-14 md:pt-16">
          {/* Brand Header - Fixed */}
          <BrandHeader />

          {/* Region pill — transparent personalization (sits below the fixed header so it never overlaps the Login CTA) */}
          <div className="fixed top-[60px] right-3 md:top-20 md:right-6 z-40 scale-90 md:scale-100 origin-top-right">
            <RegionSwitcher />
          </div>
          
          
          {/* ============================================ */}
          {/* SECTION 1: BRAND STORY (MediKno Essence)    */}
          {/* ============================================ */}
          
          {/* Hero Section - Split layout with device */}
          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={sectionVariants}
          >
            <HeroSection onWatchDemo={() => setShowPromoVideo(true)} />
          </motion.section>
          
          {/* Promo Video Dialog - Desktop */}
          <div className="hidden md:block">
            <PromoVideoSection isOpen={showPromoVideo} onClose={() => setShowPromoVideo(false)} />
          </div>
          {/* Promo Video Dialog - Mobile */}
          <div className="md:hidden">
            <MobilePromoSection isOpen={showPromoVideo} onClose={() => setShowPromoVideo(false)} />
          </div>

          {/* India Innovation - Desktop only */}
          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={sectionVariants}
            className="hidden md:block"
          >
            <IndiaInnovationSection />
          </motion.section>
          
          {/* Device Showcase - Desktop only */}
          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={sectionVariants}
            className="hidden md:block"
          >
            <DeviceShowcaseSection />
          </motion.section>
          
          {/* ============================================ */}
          {/* SECTION 2: ECOSYSTEM DIAGRAM - Desktop only */}
          {/* ============================================ */}
          
          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={sectionVariants}
            className="hidden md:block"
          >
            <EcosystemDiagram />
          </motion.section>
          
          {/* ============================================ */}
          {/* SECTION 3: PROVIDER ZONE - Desktop only     */}
          {/* ============================================ */}
          
          <div className="hidden md:block">
            <SectionDivider 
              id="provider-section"
              title="For Healthcare Providers"
              subtitle="Transform your practice with AI-powered diagnostics"
              icon={Stethoscope}
              variant="provider"
            />
            
            {/* Clinic Integration - For B2B */}
            <motion.section
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
              variants={sectionVariants}
            >
              <ClinicIntegrationSection />
            </motion.section>
            
            {/* Provider Results Demo */}
            <motion.section
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
              variants={sectionVariants}
            >
              <ProviderResultsDemo />
            </motion.section>
          </div>
          
          {/* ============================================ */}
          {/* SECTION 4: CONSUMER ZONE                    */}
          {/* ============================================ */}
          
          <SectionDivider 
            id="consumer-section"
            title="For You & Your Family"
            subtitle="Know what's really in your products"
            icon={Users}
            variant="consumer"
          />
          
          {/* Why This Matters */}
          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={sectionVariants}
          >
            <WhyThisMatters />
          </motion.section>
          
          {/* Consumer Results Demo */}
          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={sectionVariants}
          >
            <ConsumerResultsDemo />
          </motion.section>
          
          
          
          {/* ============================================ */}
          {/* SECTION 5: SHARED TRUST                     */}
          {/* ============================================ */}
          
          {/* Stats Section */}
          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={sectionVariants}
          >
            <StatsSection />
          </motion.section>
          
          {/* Testimonials - Desktop only */}
          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={sectionVariants}
            className="hidden md:block"
          >
            <TestimonialsSection />
          </motion.section>
          
          {/* Comparison Table - Desktop only */}
          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={sectionVariants}
            className="hidden md:block"
          >
            <ComparisonTable />
          </motion.section>
          
          {/* FAQ Section */}
          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={sectionVariants}
          >
            <FaqSection />
          </motion.section>
          
          {/* Premium CTA with Footer */}
          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={sectionVariants}
          >
            <CtaSection />
          </motion.section>
        </div>
      </main>
    </>
    </RegionProvider>
  );
};

export default Index;
