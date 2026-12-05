import { Routes, Route, Navigate } from 'react-router-dom';
import AcademyLayout from './components/AcademyLayout';
import AcademyProtectedRoute from './components/AcademyProtectedRoute';
import InstructorDashboard from './pages/InstructorDashboard';
import StudentDashboard from './pages/StudentDashboard';
import CourseManagement from './pages/CourseManagement';
import PlaceholderPage from './pages/PlaceholderPage';

export const AcademyRoutes = () => {
  return (
    <Routes>
      {/* Instructor routes */}
      <Route element={
        <AcademyProtectedRoute requiredRole="academy_instructor">
          <AcademyLayout />
        </AcademyProtectedRoute>
      }>
        <Route path="instructor/dashboard" element={<InstructorDashboard />} />
        <Route path="instructor/courses" element={<CourseManagement />} />
        <Route path="instructor/courses/:courseId/modules" element={<PlaceholderPage />} />
        <Route path="instructor/exams" element={<PlaceholderPage />} />
        <Route path="instructor/virtual-patients" element={<PlaceholderPage />} />
        <Route path="instructor/students" element={<PlaceholderPage />} />
        <Route path="instructor/case-studies" element={<PlaceholderPage />} />
        <Route path="instructor/reference-library" element={<PlaceholderPage />} />
        <Route path="instructor/videos" element={<PlaceholderPage />} />
        <Route path="instructor/certificates" element={<PlaceholderPage />} />
        <Route path="instructor/sessions" element={<PlaceholderPage />} />
      </Route>

      {/* Student routes */}
      <Route element={
        <AcademyProtectedRoute requiredRole="academy_student">
          <AcademyLayout />
        </AcademyProtectedRoute>
      }>
        <Route path="student/dashboard" element={<StudentDashboard />} />
        <Route path="student/courses" element={<PlaceholderPage />} />
        <Route path="student/courses/:courseId" element={<PlaceholderPage />} />
        <Route path="student/exams/:examId" element={<PlaceholderPage />} />
        <Route path="student/virtual-patient/:vpId" element={<PlaceholderPage />} />
        <Route path="student/certificates" element={<PlaceholderPage />} />
        <Route path="student/attendance" element={<PlaceholderPage />} />
      </Route>

      {/* Default redirect */}
      <Route path="" element={<Navigate to="instructor/dashboard" replace />} />
      <Route path="*" element={<Navigate to="instructor/dashboard" replace />} />
    </Routes>
  );
};
