import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { homeFor, useAuth } from './lib/auth';
import AppLayout from './layout/AppLayout';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Overview from './pages/Overview';
import Outreach from './pages/Outreach';
import Members from './pages/Members';
import MemberDetail from './pages/MemberDetail';
import Offers from './pages/Offers';
import ImportData from './pages/ImportData';
import SettingsPage from './pages/Settings';
import NotFound, { AdminOnly } from './pages/NotFound';

function RequireAuth({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

function RequireAdmin({ children }) {
  const { user } = useAuth();
  if (user?.role !== 'Admin') return <AdminOnly />;
  return children;
}

function AppHome() {
  const { user } = useAuth();
  return <Navigate to={homeFor(user)} replace />;
}

const TOAST_OPTIONS = {
  className: 'toast',
  style: {
    background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border-strong)',
    borderRadius: '8px', fontSize: '13px', boxShadow: 'var(--shadow-pop)', maxWidth: 420,
  },
  success: { iconTheme: { primary: 'var(--healthy)', secondary: 'var(--surface)' } },
  error: { iconTheme: { primary: 'var(--high)', secondary: 'var(--surface)' }, duration: 6000 },
};

export default function App() {
  return (
    <>
      <Toaster position="bottom-right" toastOptions={TOAST_OPTIONS} />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/app" element={<RequireAuth><AppLayout /></RequireAuth>}>
          <Route index element={<AppHome />} />
          <Route path="outreach" element={<Outreach />} />
          <Route path="members" element={<Members />} />
          <Route path="members/:id" element={<MemberDetail />} />
          <Route path="offers" element={<Offers />} />
          <Route path="overview" element={<RequireAdmin><Overview /></RequireAdmin>} />
          <Route path="import" element={<RequireAdmin><ImportData /></RequireAdmin>} />
          <Route path="settings" element={<RequireAdmin><SettingsPage /></RequireAdmin>} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
