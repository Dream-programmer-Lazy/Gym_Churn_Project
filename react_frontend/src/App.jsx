import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { LazyMotion, MotionConfig } from 'motion/react';
import { homeFor, useAuth } from './lib/auth';
import { TrialProvider } from './lib/trial';
import ErrorBoundary from './components/ErrorBoundary';
import PageLoader from './components/PageLoader';
import AppLayout from './layout/AppLayout';
import NotFound, { AdminOnly } from './pages/NotFound';

/*
 * Tách code theo trang (React.lazy): trình duyệt chỉ tải phần code của trang đang mở.
 * Trang chủ công khai không phải tải thư viện biểu đồ của trang Tổng quan, nên mở nhanh hơn.
 */
const Start = lazy(() => import('./pages/Start'));
const TryForm = lazy(() => import('./pages/TryForm'));
const Landing = lazy(() => import('./pages/Landing'));
const Login = lazy(() => import('./pages/Login'));
const Overview = lazy(() => import('./pages/Overview'));
const Outreach = lazy(() => import('./pages/Outreach'));
const Members = lazy(() => import('./pages/Members'));
const MemberDetail = lazy(() => import('./pages/MemberDetail'));
const ImportData = lazy(() => import('./pages/ImportData'));
const SettingsPage = lazy(() => import('./pages/Settings'));
const loadMotion = () => import('./lib/motionFeatures').then((r) => r.default);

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
  const location = useLocation();
  return (
    // reducedMotion="user": tôn trọng cài đặt "giảm chuyển động" của hệ điều hành
    <MotionConfig reducedMotion="user">
      <LazyMotion features={loadMotion} strict>
      <Toaster position="bottom-right" toastOptions={TOAST_OPTIONS} />
      {/* Kết quả dùng thử (trang chủ + Nhập liệu thủ công) giữ trong bộ nhớ khi chuyển giữa hai trang */}
      <TrialProvider>
        <ErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<PageLoader full />}>
            <Routes>
              <Route path="/" element={<Start />} />
              <Route path="/du-bao" element={<TryForm />} />
              <Route path="/nhap-thu-cong" element={<Navigate to="/du-bao" replace />} />
              <Route path="/gioi-thieu" element={<Landing />} />
              <Route path="/login" element={<Login />} />
              <Route path="/app" element={<RequireAuth><AppLayout /></RequireAuth>}>
                <Route index element={<AppHome />} />
                <Route path="outreach" element={<Outreach />} />
                <Route path="members" element={<Members />} />
                <Route path="members/:id" element={<MemberDetail />} />
                {/* Trang Ưu đãi đã bỏ (B1-07 cách 1): link cũ về Danh sách ưu tiên chăm sóc */}
                <Route path="offers" element={<Navigate to="/app/outreach" replace />} />
                <Route path="du-bao" element={<TryForm inApp />} />
                <Route path="overview" element={<RequireAdmin><Overview /></RequireAdmin>} />
                <Route path="import" element={<RequireAdmin><ImportData /></RequireAdmin>} />
                <Route path="settings" element={<RequireAdmin><SettingsPage /></RequireAdmin>} />
                <Route path="*" element={<NotFound />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </TrialProvider>
      </LazyMotion>
    </MotionConfig>
  );
}
