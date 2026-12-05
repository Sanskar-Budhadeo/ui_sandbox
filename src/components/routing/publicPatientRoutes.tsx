import { Route } from 'react-router-dom';
import { PUBLIC_PATIENT_PATHS } from '@/lib/publicPatientPaths';
import PreVisitQuestionnaire from '@/pages/PreVisitQuestionnaire';
import CompleteProfile from '@/pages/CompleteProfile';
import PublicEnquiryForm from '@/pages/PublicEnquiryForm';
import PublicPatientRegistration from '@/pages/PublicPatientRegistration';
import ConsentSignPage from '@/pages/ConsentSignPage';
import PublicCareResponse from '@/pages/PublicCareResponse';
import PublicPackageConsent from '@/pages/PublicPackageConsent';

const forms = [
  PreVisitQuestionnaire,
  CompleteProfile,
  PublicEnquiryForm,
  PublicPatientRegistration,
  ConsentSignPage,
  ConsentSignPage,
  PublicCareResponse,
  PublicPackageConsent,
] as const;

// Call directly inside Routes: React Router only accepts Route/Fragment children.
export function publicPatientRoutes() {
  return PUBLIC_PATIENT_PATHS.map((path, index) => {
    const Form = forms[index];
    return Form ? <Route key={path} path={path} element={<Form />} /> : null;
  });
}