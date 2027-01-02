import './App.css'
import { Toaster } from "@/components/ui/toaster"
import ClientProjectView from '@/pages/ClientProjectView'
import FailedImports from '@/pages/FailedImports'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import GlobalActionsBar from '@/components/GlobalActionsBar'
import { pagesConfig } from './pages.config'
import { useEffect } from 'react';
import { BrowserRouter, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import Login from '@/pages/Login';
import { isDemo } from '@/api/supabaseClient';

// The demo opens inside another page, so it keeps its address to itself.
const Router = isDemo ? MemoryRouter : BrowserRouter;

const { Pages, Layout, mainPage } = pagesConfig;
const mainPageKey = mainPage ?? Object.keys(Pages)[0];
const MainPage = mainPageKey ? Pages[mainPageKey] : <></>;

const LayoutWrapper = ({ children, currentPageName }) => Layout ?
  <Layout currentPageName={currentPageName}>{children}</Layout>
  : <>{children}</>;

const ScrollToTop = () => {
  const { pathname, search } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname, search]);
  return null;
};

const Notice = ({ title, text, action, onAction }) => (
  <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
    <h1 className="text-2xl font-bold text-[#1e3a5f]">{title}</h1>
    <p className="text-gray-600 max-w-sm">{text}</p>
    <button onClick={onAction} className="h-11 px-5 rounded-lg bg-[#1e3a5f] text-white">{action}</button>
  </div>
);

const AuthenticatedApp = () => {
  const { user, isLoadingAuth, authError, isRecovery, endRecovery, reload, logout } = useAuth();

  if (isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }
  if (isRecovery) return <Login recovery onRecovered={endRecovery} />;
  if (authError) return <Notice title="Δεν φόρτωσε" text={authError.message} action="Δοκίμασε ξανά" onAction={reload} />;
  if (!user) return <Login />;
  if (user.role === 'pending') {
    return <Notice title="Περιμένεις έγκριση" text="Ο λογαριασμός σου δημιουργήθηκε. Ο διαχειριστής πρέπει να σου δώσει πρόσβαση." action="Αποσύνδεση" onAction={logout} />;
  }

  // Render the main app
  return (
    <>
    <Routes>
      <Route path="/ClientProjectView" element={
        <LayoutWrapper currentPageName="ClientProjectView">
          <ClientProjectView />
        </LayoutWrapper>
      } />
      <Route path="/FailedImports" element={
        <LayoutWrapper currentPageName="FailedImports">
          <FailedImports />
        </LayoutWrapper>
      } />
      <Route path="/" element={
        <LayoutWrapper currentPageName={mainPageKey}>
          <MainPage />
        </LayoutWrapper>
      } />
      {Object.entries(Pages).map(([path, Page]) => (
        <Route
          key={path}
          path={`/${path}`}
          element={
            <LayoutWrapper currentPageName={path}>
              <Page />
            </LayoutWrapper>
          }
        />
      ))}
      <Route path="*" element={<PageNotFound />} />
    </Routes>
    <GlobalActionsBar />
    </>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App