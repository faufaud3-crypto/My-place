import { Suspense, lazy, useEffect } from 'react';
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom';
import { MODULES } from './modules';
import MenuPage from './modules/menu/MenuPage';
import ComingSoonPage from './modules/menu/ComingSoonPage';
import { BottomNav } from './layout/BottomNav';
import { UpdatePrompt } from './components/UpdatePrompt';
import { WallpaperLayer } from './components/Decor';
import { useApplyTheme } from './core/theme/useApplyTheme';
import { initStorage } from './core/storage';
import { ToastProvider } from './components/Toast';
import { IdeaFab } from './modules/idees/IdeaFab';
import { ProjectsProvider } from './modules/projets/ProjectsProvider';

const RecherchePage = lazy(() => import('./modules/recherche/RecherchePage'));
const CategoriesPage = lazy(() => import('./modules/reglages/CategoriesPage'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function NotFound() {
  return (
    <div className="empty">
      <p>Cette page n'existe pas (ou plus).</p>
    </div>
  );
}

export default function App() {
  useApplyTheme();
  useEffect(() => {
    initStorage();
  }, []);

  return (
    <HashRouter>
      <ToastProvider>
      <ProjectsProvider>
      <ScrollToTop />
      <WallpaperLayer />
      <main className="app">
        <Suspense fallback={null}>
          <Routes>
            {MODULES.map((m) => {
              const Page = m.page;
              return (
                <Route
                  key={m.id}
                  path={m.path === '/' ? '/' : m.id === 'reglages' ? m.path : `${m.path}/*`}
                  element={Page ? <Page /> : <ComingSoonPage module={m} />}
                />
              );
            })}
            <Route path="/menu" element={<MenuPage />} />
            <Route path="/recherche" element={<RecherchePage />} />
            <Route path="/reglages/categories" element={<CategoriesPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <IdeaFab />
      <BottomNav />
      <UpdatePrompt />
      </ProjectsProvider>
      </ToastProvider>
    </HashRouter>
  );
}
