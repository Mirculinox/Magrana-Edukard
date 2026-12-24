import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useMagranaI18n } from '@magrana/ui';
import { AuthProvider, useAuth } from './context/AuthContext';

const HomeJoin = lazy(() => import('./pages/HomeJoin'));
const TeacherDashboard = lazy(() => import('./pages/TeacherDashboard'));
const StudentRoom = lazy(() => import('./pages/StudentRoom'));

function FullscreenFallback() {
  const { t } = useMagranaI18n();
  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">
      {t('app.loading')}
    </div>
  );
}

function RootRoute() {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return <FullscreenFallback />;
  }
  if (user && (user.role === 'teacher' || user.role === 'admin')) {
    return <TeacherDashboard />;
  }
  return <HomeJoin />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<FullscreenFallback />}>
          <Routes>
            <Route path="/" element={<RootRoute />} />
            <Route path="/play/:code" element={<StudentRoom />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}
