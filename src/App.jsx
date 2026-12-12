import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';

// Public Pages
import LandingPage from './pages/public/LandingPage';
import LoginPage from './pages/public/LoginPage';
import RegisterPage from './pages/public/RegisterPage';
import ForgotPasswordPage from './pages/public/ForgotPasswordPage';

// Admin Pages
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminResidentsPage from './pages/admin/AdminResidentsPage';
import AdminApartmentsPage from './pages/admin/AdminApartmentsPage';
import AdminMaintenancePage from './pages/admin/AdminMaintenancePage';
import AdminNoticesPage from './pages/admin/AdminNoticesPage';
import AdminFacilitiesPage from './pages/admin/AdminFacilitiesPage';
import AdminBookingsPage from './pages/admin/AdminBookingsPage';
import AdminReportsPage from './pages/admin/AdminReportsPage';
import AdminSettingsPage from './pages/admin/AdminSettingsPage';
import AdminPredictivePage from './pages/admin/AdminPredictivePage';

// Staff Pages
import StaffDashboardPage from './pages/staff/StaffDashboardPage';

// Resident Pages
import ResidentDashboardPage from './pages/resident/ResidentDashboardPage';
import ResidentApartmentPage from './pages/resident/ResidentApartmentPage';
import ResidentSubmitMaintenancePage from './pages/resident/ResidentSubmitMaintenancePage';
import ResidentMaintenancePage from './pages/resident/ResidentMaintenancePage';
import ResidentNoticesPage from './pages/resident/ResidentNoticesPage';
import ResidentFacilitiesPage from './pages/resident/ResidentFacilitiesPage';
import ResidentBookingsPage from './pages/resident/ResidentBookingsPage';
import ResidentProfilePage from './pages/resident/ResidentProfilePage';

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            {/* Administrator Routes */}
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/residents"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminResidentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/apartments"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminApartmentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/maintenance"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminMaintenancePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/notices"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminNoticesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/facilities"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminFacilitiesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/bookings"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminBookingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminSettingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/predictive"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminPredictivePage />
                </ProtectedRoute>
              }
            />

            {/* Maintenance Staff Routes */}
            <Route
              path="/staff/dashboard"
              element={
                <ProtectedRoute allowedRoles={['staff']}>
                  <StaffDashboardPage />
                </ProtectedRoute>
              }
            />

            {/* Resident Routes */}
            <Route
              path="/resident/dashboard"
              element={
                <ProtectedRoute allowedRoles={['resident']}>
                  <ResidentDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/resident/apartment"
              element={
                <ProtectedRoute allowedRoles={['resident']}>
                  <ResidentApartmentPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/resident/maintenance/new"
              element={
                <ProtectedRoute allowedRoles={['resident']}>
                  <ResidentSubmitMaintenancePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/resident/maintenance"
              element={
                <ProtectedRoute allowedRoles={['resident']}>
                  <ResidentMaintenancePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/resident/notices"
              element={
                <ProtectedRoute allowedRoles={['resident']}>
                  <ResidentNoticesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/resident/facilities"
              element={
                <ProtectedRoute allowedRoles={['resident']}>
                  <ResidentFacilitiesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/resident/bookings"
              element={
                <ProtectedRoute allowedRoles={['resident']}>
                  <ResidentBookingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/resident/profile"
              element={
                <ProtectedRoute allowedRoles={['resident']}>
                  <ResidentProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
