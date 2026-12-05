import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { EmptyState, PageLoader } from './ui/primitives';

/** UI convenience only. The server enforces every permission; hiding a route is never authorization. */
export function ProtectedRoute({ privilege, admin }: { privilege?: string; admin?: boolean }) {
  const { me, loading, can } = useAuth(); const loc = useLocation();
  if (loading) return <PageLoader />;
  if (!me) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if ((admin && me.user.role !== 'admin') || (privilege && !can(privilege))) return <EmptyState title="Access denied" hint="You do not have permission to view this page." />;
  return <Outlet />;
}
