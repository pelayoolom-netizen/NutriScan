import React from 'react';
import { WifiOff } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BottomTabBar, DesktopSidebar } from './navigation/BottomTabBar';
import { MealDetailSheet } from './components/MealDetailSheet';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { HomeScreen } from './screens/HomeScreen';
import { ScannerScreen } from './screens/ScannerScreen';
import { DiaryScreen } from './screens/DiaryScreen';
import { StatsScreen } from './screens/StatsScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { ManualLogScreen } from './screens/ManualLogScreen';
import { HydrationScreen } from './screens/HydrationScreen';
import { AssistantScreen } from './screens/AssistantScreen';
import { t } from './utils/i18n';

const AppShell: React.FC = () => {
  const {
    profile,
    activeTab,
    setActiveTab,
    subView,
    setSubView,
    editingMeal,
    setEditingMeal,
    saveMeal,
    deleteMeal,
    isOnline,
    toast,
    showToast,
  } = useApp();

  if (!profile.onboardingCompleted) {
    return <OnboardingScreen />;
  }

  const copy = t(profile.language);

  const renderContent = () => {
    if (subView === 'manual-log') return <ManualLogScreen />;
    if (subView === 'hydration') return <HydrationScreen />;
    if (subView === 'assistant') return <AssistantScreen />;

    switch (activeTab) {
      case 'home':
        return <HomeScreen />;
      case 'diary':
        return <DiaryScreen />;
      case 'scan':
        return <ScannerScreen />;
      case 'stats':
        return <StatsScreen />;
      case 'profile':
        return <ProfileScreen />;
      default:
        return <HomeScreen />;
    }
  };

  return (
    <div className="min-h-[100dvh] overflow-x-hidden bg-[#F7F7F5] dark:bg-[#0D0D0F] text-[#111113] dark:text-[#F4F4F6] flex">
      <DesktopSidebar
        activeTab={activeTab}
        subView={subView}
        onSelectTab={setActiveTab}
        onSelectSubView={setSubView}
        language={profile.language}
        displayName={profile.displayName}
      />

      <main className="flex-1 min-w-0">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 pt-safe pt-5">
          {!isOnline && (
            <div
              role="status"
              className="mb-4 rounded-2xl bg-[#D48A3B]/15 text-[#9C5C18] dark:text-[#F0B870] px-4 py-2.5 text-xs font-medium flex items-center gap-2"
            >
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>{copy.common.offlineBanner}</span>
            </div>
          )}

          {renderContent()}
        </div>
      </main>

      <BottomTabBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setSubView(null);
          setActiveTab(tab);
        }}
        language={profile.language}
      />

      <MealDetailSheet
        meal={editingMeal}
        language={profile.language}
        onClose={() => setEditingMeal(null)}
        onSave={async (updated) => {
          await saveMeal(updated);
          showToast(
            profile.language === 'en' ? 'Meal updated' : 'Comida actualizada',
            'success'
          );
        }}
        onDelete={async (id) => {
          await deleteMeal(id);
          showToast(
            profile.language === 'en' ? 'Meal deleted' : 'Comida eliminada',
            'default'
          );
        }}
      />

      {toast && (
        <div
          role="status"
          className={`fixed top-5 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-2xl text-xs font-semibold shadow-lg pointer-events-none animate-fade-up whitespace-nowrap ${
            toast.tone === 'error'
              ? 'bg-[#D95E50] text-white'
              : toast.tone === 'success'
                ? 'bg-[#4D8C6D] text-white'
                : 'bg-[#111113] dark:bg-white text-white dark:text-[#111113]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
