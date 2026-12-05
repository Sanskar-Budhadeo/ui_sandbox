import React, { Suspense, lazy, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { PatientHeader } from './PatientHeader';
import { PatientTabBar, type PatientTab, type PatientTabCluster } from './PatientTabBar';
import { PatientAIFab } from './PatientAIFab';
import { usePatientProfileData } from '@/hooks/usePatientProfileData';
import { useClinicAdminAuth } from '@/shared/hooks/useClinicAdminAuth';
import { useDoctorHeaderActions } from '@/doctor/components/layout/DoctorLayout';
import { Loader2, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  LayoutDashboard, CalendarDays, FileText, ScanLine, Pill, Image,
  Receipt, CreditCard, Package, Crown, Wallet,
  Gift, Tag, Star, ShoppingBag, Users, Bell, AlarmClock,
  AlertCircle, BarChart3, UserCircle, FlaskConical, ClipboardCheck, FolderOpen,
  Stethoscope, BookOpen, Apple,
} from 'lucide-react';

// Lazy loaded tabs
const OverviewTab = lazy(() => import('./tabs/OverviewTab'));
const DemographicsTab = lazy(() => import('./tabs/DemographicsTab'));
const AppointmentsTab = lazy(() => import('./tabs/AppointmentsTab'));
const JourneyTab = lazy(() => import('./tabs/JourneyTab'));
const PrescriptionsTab = lazy(() => import('./tabs/PrescriptionsTab'));
const LabsTab = lazy(() => import('./tabs/LabsTab'));
const ScansTab = lazy(() => import('./tabs/ScansTab'));
const GalleryTab = lazy(() => import('./tabs/GalleryTab'));
const TreatmentPlansTab = lazy(() => import('./tabs/TreatmentPlansTab'));
const BusinessInsightsTab = lazy(() => import('./tabs/BusinessInsightsTab'));
const OneSheetTab = lazy(() => import('@/shared/components/patients/PatientOneSheet').then(m => ({ default: m.PatientOneSheet as any })));
const ProceduresTab = lazy(() => import('./tabs/ProceduresTab'));
const ConsentFormsTab = lazy(() => import('./tabs/ConsentFormsTab'));
const FormsTab = lazy(() => import('./tabs/FormsTab'));
const NotesTab = lazy(() => import('./tabs/NotesTab'));
const InvoicesTab = lazy(() => import('./tabs/InvoicesTab'));
const PaymentsTab = lazy(() => import('./tabs/PaymentsTab'));
const PackagesTab = lazy(() => import('./tabs/PackagesTab'));
const MembershipsTab = lazy(() => import('./tabs/MembershipsTab'));
const WalletTab = lazy(() => import('./tabs/WalletTab'));
const GiftCardsTab = lazy(() => import('./tabs/GiftCardsTab'));
const VouchersTab = lazy(() => import('./tabs/VouchersTab'));
const FamilyMembersTab = lazy(() => import('./tabs/FamilyMembersTab'));
const CouponsTab = lazy(() => import('./tabs/CouponsTab'));
const PointsTab = lazy(() => import('./tabs/PointsTab'));
const ProductsTab = lazy(() => import('./tabs/ProductsTab'));
const ReferralsTab = lazy(() => import('./tabs/ReferralsTab'));
const NotificationsTab = lazy(() => import('./tabs/NotificationsTab'));
const RemindersTab = lazy(() => import('./tabs/RemindersTab'));
const IssuesTab = lazy(() => import('./tabs/IssuesTab'));
const PatientDashboardTab = lazy(() => import('./tabs/PatientDashboardTab'));
const DermaSheetsTab = lazy(() => import('./tabs/DermaSheetsTab'));
const HandbookTab = lazy(() => import('./tabs/HandbookTab'));
const NutritionTab = lazy(() => import('./tabs/NutritionTab'));
const DocumentsTab = lazy(() => import('./tabs/DocumentsTab'));

const TabLoader = () => (
  <div className="flex items-center justify-center h-64">
    <Loader2 className="h-8 w-8 animate-spin text-primary" />
  </div>
);

const TABS: PatientTab[] = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'handbook', label: 'Handbook', icon: BookOpen },
  { key: 'journey', label: 'History', icon: FileText },
  { key: 'dermasheets', label: 'DermaSheet', icon: Stethoscope },
  { key: 'documents', label: 'Documents & History', icon: FolderOpen },
  { key: 'appointments', label: 'Appointments', icon: CalendarDays },
  { key: 'prescriptions', label: 'Medications', icon: Pill },
  { key: 'labs', label: 'Labs', icon: FlaskConical },
  { key: 'nutrition', label: 'Nutrition', icon: Apple },
  { key: 'scans', label: 'AI Scans', icon: ScanLine },
  { key: 'gallery', label: 'Gallery', icon: Image },
  { key: 'treatmentplans', label: 'Treatment Plans', icon: ClipboardCheck },
  { key: 'procedures', label: 'Procedures', icon: ClipboardCheck },
  { key: 'consents', label: 'Consents', icon: FolderOpen },
  { key: 'forms', label: 'Forms', icon: FolderOpen },
  { key: 'notes', label: 'Notes', icon: FileText },
  { key: 'invoices', label: 'Invoices', icon: Receipt },
  { key: 'payments', label: 'Payments', icon: CreditCard },
  { key: 'wallet', label: 'Wallet', icon: Wallet },
  { key: 'memberships', label: 'Memberships', icon: Crown },
  { key: 'packages', label: 'Packages', icon: Package },
  { key: 'vouchers', label: 'Vouchers', icon: Gift },
  { key: 'family', label: 'Family', icon: Users },
  { key: 'giftcards', label: 'Gift Cards', icon: Gift },
  { key: 'coupons', label: 'Coupons', icon: Tag },
  { key: 'points', label: 'Points', icon: Star },
  { key: 'products', label: 'Products', icon: ShoppingBag },
  { key: 'referrals', label: 'Referrals', icon: Users },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'reminders', label: 'Reminders', icon: AlarmClock },
  { key: 'issues', label: 'Issues', icon: AlertCircle },
  { key: 'demographics', label: 'Demographics', icon: UserCircle },
  { key: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { key: 'business', label: 'Business Insights', icon: BarChart3 },
  { key: 'onesheet', label: 'One Sheet', icon: BarChart3 },
];

// 6 clusters covering all 32 tabs
const CLUSTERS: PatientTabCluster[] = [
  { key: 'clinical', label: 'Clinical Chart', icon: Stethoscope,
    tabKeys: ['overview', 'onesheet', 'dermasheets', 'documents', 'journey', 'notes', 'consents', 'forms', 'handbook', 'nutrition'] },
  { key: 'rx', label: 'Rx & Treatments', icon: Pill,
    tabKeys: ['prescriptions', 'procedures', 'treatmentplans', 'labs', 'dashboard'] },
  { key: 'visuals', label: 'Visuals & AI', icon: ScanLine, tabKeys: ['scans', 'gallery'] },
  { key: 'billing', label: 'Billing & Retail', icon: Receipt,
    tabKeys: ['invoices', 'payments', 'packages', 'products', 'business'] },
  { key: 'loyalty', label: 'Wallet & Loyalty', icon: Wallet,
    tabKeys: ['wallet', 'memberships', 'points', 'coupons', 'vouchers', 'giftcards', 'referrals'] },
  { key: 'profile', label: 'Profile & Comms', icon: UserCircle,
    tabKeys: ['appointments', 'demographics', 'family', 'reminders', 'notifications', 'issues'] },
];

const TAB_COMPONENTS: Record<string, React.LazyExoticComponent<React.ComponentType<{ patientId: string; appointmentId?: string | null }>>> = {
  overview: OverviewTab,
  handbook: HandbookTab,
  journey: JourneyTab,
  dermasheets: DermaSheetsTab,
  documents: DocumentsTab,
  appointments: AppointmentsTab,
  prescriptions: PrescriptionsTab,
  labs: LabsTab,
  nutrition: NutritionTab,
  scans: ScansTab,
  gallery: GalleryTab,
  treatmentplans: TreatmentPlansTab,
  procedures: ProceduresTab,
  consents: ConsentFormsTab,
  forms: FormsTab,
  notes: NotesTab,
  invoices: InvoicesTab,
  payments: PaymentsTab,
  wallet: WalletTab,
  memberships: MembershipsTab,
  packages: PackagesTab,
  giftcards: GiftCardsTab,
  vouchers: VouchersTab,
  family: FamilyMembersTab,
  coupons: CouponsTab,
  points: PointsTab,
  products: ProductsTab,
  referrals: ReferralsTab,
  notifications: NotificationsTab,
  reminders: RemindersTab,
  issues: IssuesTab,
  demographics: DemographicsTab,
  dashboard: PatientDashboardTab,
  business: BusinessInsightsTab as any,
  onesheet: OneSheetTab,
};

export const PatientProfileHub: React.FC = () => {
  const { clinicId } = useClinicAdminAuth();
  const navigate = useNavigate();
  const { id: patientId } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const TAB_ALIASES: Record<string, string> = { 'uploaded-docs': 'documents', 'historical-data': 'documents', files: 'documents', dermasheet: 'dermasheets', casesheet: 'dermasheets', 'case-sheet': 'dermasheets', scan: 'scans', invoice: 'invoices', prescription: 'prescriptions' };
  const rawTab = searchParams.get('tab') || 'overview';
  const activeTab = TAB_ALIASES[rawTab] || rawTab;
  const appointmentId = searchParams.get('appointmentId');
  const { setActions, clearActions } = useDoctorHeaderActions();

  const { profile, loading } = usePatientProfileData(patientId || '');

  // Back is merged into the patient avatar (PatientHeader)
  useEffect(() => () => clearActions(), [clearActions]);

  const setActiveTab = (tab: string) => {
    const newParams = new URLSearchParams(searchParams);
    newParams.set('tab', tab);
    setSearchParams(newParams, { replace: true });
  };

  if (!patientId) return <div className="p-8 text-muted-foreground">No patient selected.</div>;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  const ActiveComponent = TAB_COMPONENTS[activeTab] || OverviewTab;

  return (
    <div className="flex flex-col h-full min-h-0 bg-background">
      <PatientHeader profile={profile} patientId={patientId} appointmentId={appointmentId} />
      <PatientTabBar
        tabs={TABS}
        clusters={CLUSTERS}
        activeKey={TAB_COMPONENTS[activeTab] ? activeTab : 'overview'}
        onChange={setActiveTab}
      />

      <div className="flex-1 min-h-0 overflow-auto p-4 md:p-6">
        <Suspense fallback={<TabLoader />}>
          <ActiveComponent key={`${clinicId || 'no-clinic'}:${patientId}`} patientId={patientId} appointmentId={appointmentId} />
        </Suspense>
      </div>

      <PatientAIFab patientId={patientId} />
    </div>
  );
};
