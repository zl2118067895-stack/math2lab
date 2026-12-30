import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { Layout } from './components/Layout';
import { StudyTimerProvider } from './contexts/StudyTimerContext';
import { UiModeProvider } from './contexts/UiModeContext';
import { DashboardPage } from './pages/DashboardPage';
import { VideosPage } from './pages/VideosPage';
import { FormulasPage } from './pages/FormulasPage';
import { PracticePage } from './pages/PracticePage';
import { ImportCenterPage } from './pages/ImportCenterPage';
import { SettingsPage } from './pages/SettingsPage';

export const preloadVisualLab = () =>
  import('./pages/VisualLabPage').then((m) => ({ default: m.VisualLabPage }));

// Lazy-load Visual Lab (contains Plotly gl3d chunk) & warm-preload silently during idle
const VisualLabPage = lazy(preloadVisualLab);

const LabLoadingFallback: React.FC = () => (
  <div className="py-20 flex flex-col items-center justify-center gap-3 text-sm text-[#8e8e93]">
    <Loader2 className="w-6 h-6 animate-spin text-[#007aff]" />
    <span>正在加载动态图像可视化引擎...</span>
  </div>
);

export const App: React.FC = () => {
  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(() => {
        void preloadVisualLab();
      }, { timeout: 900 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => {
      void preloadVisualLab();
    }, 650);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <UiModeProvider>
        <StudyTimerProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<DashboardPage />} />
              <Route path="videos" element={<VideosPage />} />
              <Route path="formulas" element={<FormulasPage />} />
              <Route path="practice" element={<PracticePage />} />
              <Route
                path="visual-lab"
                element={
                  <Suspense fallback={<LabLoadingFallback />}>
                    <VisualLabPage />
                  </Suspense>
                }
              />
              <Route path="import" element={<ImportCenterPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </StudyTimerProvider>
      </UiModeProvider>
    </BrowserRouter>
  );
};

export default App;
