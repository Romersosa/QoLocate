import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import { AuthContext, useAuthProvider } from '@/hooks/useAuth';
import AuthGuard from '@/components/auth/AuthGuard';
import AppLayout from '@/components/layout/AppLayout';
import LandingPage from '@/pages/LandingPage';
import LoginPage from '@/pages/LoginPage';
import DashboardPage from '@/pages/DashboardPage';
import UsersPage from '@/pages/UsersPage';
import UserDetailPage from '@/pages/UserDetailPage';
import CitiesPage from '@/pages/CitiesPage';
import CityEditPage from '@/pages/CityEditPage';
import BarangaysPage from '@/pages/BarangaysPage';
import BarangayEditPage from '@/pages/BarangayEditPage';
import PipelinePage from '@/pages/PipelinePage';
import ActivityLogsPage from '@/pages/ActivityLogsPage';
import CityCommentsPage from '@/pages/CityCommentsPage';
import SubscriptionsPage from '@/pages/SubscriptionsPage';
import PaymentResultPage from '@/pages/PaymentResultPage';

export default function App() {
  const auth = useAuthProvider();

  return (
    <AuthContext.Provider value={auth}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/payment/success" element={<PaymentResultPage result="success" />} />
          <Route path="/payment/cancelled" element={<PaymentResultPage result="cancelled" />} />
          <Route
            element={
              <AuthGuard>
                <AppLayout />
              </AuthGuard>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/users/:userId" element={<UserDetailPage />} />
            <Route path="/cities" element={<CitiesPage />} />
            <Route path="/cities/:cityId" element={<CityEditPage />} />
            <Route path="/barangays" element={<BarangaysPage />} />
            <Route path="/barangays/:barangayId" element={<BarangayEditPage />} />
            <Route path="/pipeline" element={<PipelinePage />} />
            <Route path="/activity-logs" element={<ActivityLogsPage />} />
            <Route path="/feedback" element={<CityCommentsPage />} />
            <Route path="/subscriptions" element={<SubscriptionsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </AuthContext.Provider>
  );
}
