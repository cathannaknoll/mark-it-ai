import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { HealthProvider } from './lib/health';
import { Home } from './pages/Home';
import { Workspace } from './pages/Workspace';
import { NotFound } from './pages/NotFound';

const BrandGuide = lazy(() => import('./pages/BrandGuide'));
const Account = lazy(() => import('./pages/Account'));
const Privacy = lazy(() => import('./pages/Privacy'));
const Admin = lazy(() => import('./pages/admin/Admin'));

export function App() {
  return (
    <HealthProvider>
      <Suspense fallback={<div className="mk-page-loading" aria-busy="true" />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/app" element={<Workspace />} />
          <Route path="/app/:id" element={<Workspace />} />
          <Route path="/account" element={<Account />} />
          <Route path="/brand-guidelines" element={<BrandGuide />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </HealthProvider>
  );
}
