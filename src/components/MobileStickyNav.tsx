import React from 'react';
import { LayoutDashboard, Camera, BookOpen } from 'lucide-react';

export type ActiveTab = 'overview' | 'logger' | 'diary';

interface MobileStickyNavProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  loggedCount: number;
}

export const MobileStickyNav: React.FC<MobileStickyNavProps> = ({ activeTab, onChangeTab, loggedCount }) => {
  const tabs = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'logger', label: 'Add Food', icon: Camera },
    { id: 'diary', label: `Diary (${loggedCount})`, icon: BookOpen }
  ] as const;

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-lg"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="grid grid-cols-3">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`flex flex-col items-center justify-center py-2 text-[0.7rem] font-bold transition-colors cursor-pointer ${
                isActive ? 'text-blue-600' : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <Icon className={`w-6 h-6 mb-0.5 ${isActive ? 'stroke-[2.5]' : 'stroke-2'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
