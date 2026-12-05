import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { ProtectedRoute } from './components/ProtectedRoute';
import { PageLoader } from './components/ui/primitives';
import LoginPage from './pages/LoginPage';
import { ForgotPasswordPage, RegisterPage, ResetPasswordPage } from './pages/AuthPages';

const L = (f: () => Promise<{ default: React.ComponentType }>) => lazy(f);
const DashboardPage = L(() => import('./pages/DashboardPage'));
const CallsPage = L(() => import('./pages/CallsPage'));
const CallDetailPage = L(() => import('./pages/CallDetailPage'));
const UploadPage = L(() => import('./pages/UploadPage'));
const McpSetupPage = L(() => import('./pages/McpSetupPage'));
const TemplatesPage = L(() => import('./pages/TemplatesPage'));
const SettingsPage = L(() => import('./pages/SettingsPage'));
const IntegrationPage = L(() => import('./pages/IntegrationPage'));
const QueuePage = L(() => import('./pages/QueuePage'));
const AdminDashboardPage = L(() => import('./pages/AdminDashboardPage'));
const UsersPage = L(() => import('./pages/UsersPage'));
const UserEditPage = L(() => import('./pages/UserEditPage'));
const UserGroupsPage = L(() => import('./pages/UserGroupsPage'));
const PrivilegesPage = L(() => import('./pages/PrivilegesPage'));
const BillingPage = L(() => import('./pages/BillingPage'));
const OrgProfilePage = L(() => import('./pages/OrgProfilePage'));
const ProfilePage = L(() => import('./pages/ProfilePage'));

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/calls" element={<CallsPage />} />
            <Route path="/calls/:id" element={<CallDetailPage />} />
            <Route path="/upload" element={<UploadPage />} />
            <Route path="/integrations/mcp" element={<McpSetupPage />} />
            <Route path="/admin/core/templates" element={<TemplatesPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route element={<ProtectedRoute admin />}>
              <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
              <Route path="/admin/settings" element={<SettingsPage />} />
              <Route path="/integration" element={<IntegrationPage />} />
              <Route path="/admin/queue" element={<QueuePage />} />
              <Route path="/admin/users" element={<UsersPage />} />
              <Route path="/admin/users/:id" element={<UserEditPage />} />
              <Route path="/admin/user-groups" element={<UserGroupsPage />} />
              <Route path="/admin/privileges" element={<PrivilegesPage />} />
              <Route path="/admin/privileges/:id" element={<PrivilegesPage />} />
              <Route path="/billing" element={<BillingPage />} />
              <Route path="/org-profile" element={<OrgProfilePage />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Suspense>
  );
}
