import React from 'react';
import {
  Home,
  BookOpen,
  ScanLine,
  BarChart3,
  User,
  Droplets,
  MessageCircle,
  Plus,
} from 'lucide-react';
import type { AppTab, Language, SubView } from '../models/types';
import { t } from '../utils/i18n';

interface BottomTabBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  language: Language;
}

export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  activeTab,
  onSelectTab,
  language,
}) => {
  const labels = t(language).nav;

  const items: Array<{ id: AppTab; label: string; icon: React.ElementType }> = [
    { id: 'home', label: labels.home, icon: Home },
    { id: 'diary', label: labels.diary, icon: BookOpen },
    { id: 'scan', label: labels.scan, icon: ScanLine },
    { id: 'stats', label: labels.stats, icon: BarChart3 },
    { id: 'profile', label: labels.profile, icon: User },
  ];

  return (
    <nav
      aria-label="Primary navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/90 dark:bg-[#141418]/90 backdrop-blur-xl border-t border-black/[0.06] dark:border-white/[0.07] pb-safe"
    >
      <div className="max-w-lg mx-auto grid grid-cols-5 items-end px-2 pt-1.5 pb-1">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          if (item.id === 'scan') {
            return (
              <div key={item.id} className="flex flex-col items-center justify-end -mt-4">
                <button
                  onClick={() => onSelectTab('scan')}
                  aria-label={item.label}
                  className={`w-14 h-14 rounded-full flex items-center justify-center shadow-lg transition-transform active:scale-95 ${
                    isActive
                      ? 'bg-[#4D8C6D] text-white shadow-[#4D8C6D]/30'
                      : 'bg-[#111113] dark:bg-white text-white dark:text-[#111113] shadow-black/20'
                  }`}
                >
                  <Icon className="w-6 h-6" strokeWidth={2} />
                </button>
                <span
                  className={`text-[10px] mt-1 leading-none whitespace-nowrap ${
                    isActive
                      ? 'text-[#111113] dark:text-white font-semibold'
                      : 'text-[#8A8A94] dark:text-[#71717A] font-medium'
                  }`}
                >
                  {item.label}
                </span>
              </div>
            );
          }

          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className="min-h-[48px] flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform"
            >
              <Icon
                className={`w-[22px] h-[22px] transition-colors ${
                  isActive
                    ? 'text-[#111113] dark:text-white'
                    : 'text-[#8A8A94] dark:text-[#71717A]'
                }`}
                strokeWidth={isActive ? 2.2 : 1.7}
              />
              <span
                className={`text-[10px] leading-none whitespace-nowrap ${
                  isActive
                    ? 'text-[#111113] dark:text-white font-semibold'
                    : 'text-[#8A8A94] dark:text-[#71717A] font-medium'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

interface DesktopSidebarProps {
  activeTab: AppTab;
  subView: SubView;
  onSelectTab: (tab: AppTab) => void;
  onSelectSubView: (view: SubView) => void;
  language: Language;
  displayName: string;
}

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  activeTab,
  subView,
  onSelectTab,
  onSelectSubView,
  language,
  displayName,
}) => {
  const labels = t(language).nav;
  const homeLabels = t(language).home;

  const navItems: Array<{ id: AppTab; label: string; icon: React.ElementType }> = [
    { id: 'home', label: labels.home, icon: Home },
    { id: 'diary', label: labels.diary, icon: BookOpen },
    { id: 'stats', label: labels.stats, icon: BarChart3 },
    { id: 'profile', label: labels.profile, icon: User },
  ];

  return (
    <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 sticky top-0 h-screen px-5 py-7 border-r border-black/[0.06] dark:border-white/[0.07] bg-white/70 dark:bg-[#121216]/70 backdrop-blur-md">
      <button
        onClick={() => {
          onSelectSubView(null);
          onSelectTab('home');
        }}
        className="flex items-center gap-3 text-left px-2 mb-8"
      >
        <img
          src="/pwa-192x192.png"
          alt="NUTRISCAN"
          className="w-9 h-9 rounded-xl object-cover shrink-0"
          referrerPolicy="no-referrer"
        />
        <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap">
          NUTRISCAN
        </span>
      </button>

      <button
        onClick={() => {
          onSelectSubView(null);
          onSelectTab('scan');
        }}
        className="w-full h-12 rounded-2xl bg-[#111113] dark:bg-white text-white dark:text-[#111113] text-sm font-semibold flex items-center justify-center gap-2 mb-6 shadow-sm active:scale-[0.98] transition-transform"
      >
        <ScanLine className="w-4 h-4" strokeWidth={2} />
        {homeLabels.scanMeal}
      </button>

      <nav className="space-y-1 flex-1" aria-label="Sidebar navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = !subView && activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onSelectSubView(null);
                onSelectTab(item.id);
              }}
              className={`w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm transition-colors ${
                active
                  ? 'bg-[#EFEEEA] dark:bg-[#222228] text-[#111113] dark:text-white font-semibold'
                  : 'text-[#5E5E66] dark:text-[#A1A1AA] hover:bg-[#EFEEEA]/60 dark:hover:bg-[#222228]/60 font-medium'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.2 : 1.75} />
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}

        <div className="pt-5 mt-5 border-t border-black/[0.06] dark:border-white/[0.07] space-y-1">
          <button
            onClick={() => onSelectSubView('manual-log')}
            className={`w-full min-h-[42px] px-3 rounded-xl flex items-center gap-3 text-sm transition-colors ${
              subView === 'manual-log'
                ? 'bg-[#EFEEEA] dark:bg-[#222228] text-[#111113] dark:text-white font-semibold'
                : 'text-[#5E5E66] dark:text-[#A1A1AA] hover:bg-[#EFEEEA]/60 dark:hover:bg-[#222228]/60 font-medium'
            }`}
          >
            <Plus className="w-[18px] h-[18px]" strokeWidth={1.8} />
            <span className="whitespace-nowrap">{homeLabels.addManual}</span>
          </button>
          <button
            onClick={() => onSelectSubView('hydration')}
            className={`w-full min-h-[42px] px-3 rounded-xl flex items-center gap-3 text-sm transition-colors ${
              subView === 'hydration'
                ? 'bg-[#EFEEEA] dark:bg-[#222228] text-[#111113] dark:text-white font-semibold'
                : 'text-[#5E5E66] dark:text-[#A1A1AA] hover:bg-[#EFEEEA]/60 dark:hover:bg-[#222228]/60 font-medium'
            }`}
          >
            <Droplets className="w-[18px] h-[18px]" strokeWidth={1.8} />
            <span className="whitespace-nowrap">{homeLabels.water}</span>
          </button>
          <button
            onClick={() => onSelectSubView('assistant')}
            className={`w-full min-h-[42px] px-3 rounded-xl flex items-center gap-3 text-sm transition-colors ${
              subView === 'assistant'
                ? 'bg-[#EFEEEA] dark:bg-[#222228] text-[#111113] dark:text-white font-semibold'
                : 'text-[#5E5E66] dark:text-[#A1A1AA] hover:bg-[#EFEEEA]/60 dark:hover:bg-[#222228]/60 font-medium'
            }`}
          >
            <MessageCircle className="w-[18px] h-[18px]" strokeWidth={1.8} />
            <span className="whitespace-nowrap">{homeLabels.assistant}</span>
          </button>
        </div>
      </nav>

      {displayName && (
        <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.07] px-2">
          <p className="text-xs text-[#8A8A94] dark:text-[#71717A] truncate">
            {displayName}
          </p>
        </div>
      )}
    </aside>
  );
};
