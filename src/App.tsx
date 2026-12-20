import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { FirstVisitLanguageBanner } from './components/FirstVisitLanguageBanner';
import { AuthModal } from './components/AuthModal';
import { HomePage } from './components/HomePage';
import { HouseholdMarketplacePage } from './components/HouseholdMarketplacePage';
import { AgriMarketplacePage } from './components/AgriMarketplacePage';
import { ReuseTutorialsPage } from './components/ReuseTutorialsPage';
import { PickupsPage } from './components/PickupsPage';
import { AiIdentifierPage } from './components/AiIdentifierPage';
import { CentresMapPage } from './components/CentresMapPage';
import { ChallengesPage } from './components/ChallengesPage';
import { BiomedicalPage } from './components/BiomedicalPage';
import { GreenDashboardPage } from './components/GreenDashboardPage';
import { AdminDashboardPage } from './components/AdminDashboardPage';
import { MitraAssistant } from './components/MitraAssistant';
import { Footer } from './components/Footer';

const ToastOverlay: React.FC = () => {
  const { toasts } = useApp();
  if (toasts.length === 0) return null;
  return (
    <div className="fixed top-20 right-4 z-50 space-y-2 max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`px-4 py-3 rounded-xl border shadow-md text-xs sm:text-sm font-medium ${
            t.type === 'error'
              ? 'bg-red-50 border-red-300 text-red-900'
              : t.type === 'success'
              ? 'bg-[#EEF2ED] border-[#15803D] text-[#14532D]'
              : 'bg-white border-[#DDE3DC] text-slate-800'
          }`}
        >
          {t.text}
        </div>
      ))}
    </div>
  );
};

const MainRouter: React.FC = () => {
  const { route } = useApp();

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F6F2]">
      <Navbar />
      <FirstVisitLanguageBanner />
      <ToastOverlay />

      <div className="flex-1">
        {route === 'home' && <HomePage />}
        {route === 'marketplace' && <HouseholdMarketplacePage />}
        {route === 'agri-marketplace' && <AgriMarketplacePage />}
        {route === 'reuse' && <ReuseTutorialsPage />}
        {route === 'pickups' && <PickupsPage />}
        {route === 'ai-identify' && <AiIdentifierPage />}
        {route === 'centres' && <CentresMapPage />}
        {route === 'challenges' && <ChallengesPage />}
        {route === 'biomedical' && <BiomedicalPage />}
        {route === 'dashboard' && <GreenDashboardPage />}
        {route === 'admin' && <AdminDashboardPage />}
      </div>

      <Footer />
      <AuthModal />
      <MitraAssistant />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainRouter />
    </AppProvider>
  );
}
