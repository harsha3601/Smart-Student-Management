import { useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarCheck,
  CreditCard,
  Grid2x2,
  Home,
  MessageSquareHeart,
  Moon,
  Settings,
  Sun,
  User,
} from 'lucide-react';
import type { PublicUser, UniversityConfig } from '../../server/erpTypes';
import { UniLogo } from './UniLogo';
import { AcademicsView } from './views/AcademicsView';
import { AdminConsole } from './views/AdminConsole';
import { AttendanceView } from './views/AttendanceView';
import { FeedbackGrievanceView } from './views/FeedbackGrievanceView';
import { HomeDashboard, type DeepLinkTarget, type ErpRoute } from './views/HomeDashboard';
import { NotificationsView } from './views/NotificationsView';
import { PaymentsView } from './views/PaymentsView';
import { ProfileView } from './views/ProfileView';
import { ServicesView } from './views/ServicesView';

interface ErpAppProps {
  user: PublicUser;
  config: UniversityConfig;
  darkMode: boolean;
  onToggleDark: () => void;
  onUserUpdated: (user: PublicUser) => void;
  onConfigUpdated: (cfg: UniversityConfig) => void;
  onLogout: () => void;
}

const PRIMARY_TABS: Array<{ id: ErpRoute; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
  { id: 'academics', label: 'Academics', icon: BookOpen },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'profile', label: 'Profile', icon: User },
];

export function ErpApp({
  user,
  config,
  darkMode,
  onToggleDark,
  onUserUpdated,
  onConfigUpdated,
  onLogout,
}: ErpAppProps) {
  const [route, setRoute] = useState<ErpRoute>('home');
  const [subTab, setSubTab] = useState<string | undefined>(undefined);

  const navigate = (target: DeepLinkTarget) => {
    setRoute(target.route);
    setSubTab(target.subTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const sidebarItems: Array<{ id: ErpRoute; label: string; icon: typeof Home }> = [
    ...PRIMARY_TABS,
    { id: 'services', label: 'Campus Services', icon: Grid2x2 },
    { id: 'feedback', label: 'Feedback & Grievance', icon: MessageSquareHeart },
    { id: 'notifications', label: 'Announcements', icon: Bell },
    ...(user.role === 'admin'
      ? [{ id: 'admin' as ErpRoute, label: 'Admin Console', icon: Settings }]
      : []),
  ];

  const isPrimaryActive = (id: ErpRoute) => route === id;

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 sticky top-0 h-screen bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 no-print">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <UniLogo className="w-9 h-9 shrink-0" />
          <div className="min-w-0">
            <p className="font-display font-bold text-sm truncate">{config.shortName}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{config.name}</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="ERP navigation">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const active = isPrimaryActive(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate({ route: item.id })}
                className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 text-sm font-medium rounded-xl transition-colors cursor-pointer ${
                  active
                    ? 'bg-brand-50 dark:bg-blue-950/60 text-brand-700 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold truncate">{user.name}</p>
            <p className="text-[11px] font-mono text-slate-500 capitalize">{user.role}</p>
          </div>
          <button
            type="button"
            onClick={onToggleDark}
            aria-label="Toggle theme"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Sticky Top Bar (56px) */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 lg:px-8 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <UniLogo className="w-7 h-7 lg:hidden shrink-0" />
            <span className="font-display font-bold text-sm sm:text-base truncate">
              {sidebarItems.find((i) => i.id === route)?.label || config.shortName}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate({ route: 'services' })}
              aria-label="Campus services"
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Grid2x2 className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => navigate({ route: 'notifications' })}
              aria-label="Notifications"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Bell className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onToggleDark}
              aria-label="Toggle dark mode"
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Scrollable Content Viewport */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-10">
          {route === 'home' && (
            <HomeDashboard user={user} config={config} onNavigate={navigate} />
          )}
          {route === 'attendance' && <AttendanceView user={user} />}
          {route === 'academics' && (
            <AcademicsView user={user} config={config} initialTab={subTab} />
          )}
          {route === 'payments' && <PaymentsView user={user} config={config} />}
          {route === 'services' && (
            <ServicesView user={user} config={config} initialTab={subTab} />
          )}
          {route === 'feedback' && (
            <FeedbackGrievanceView user={user} config={config} initialTab={subTab} />
          )}
          {route === 'notifications' && <NotificationsView user={user} />}
          {route === 'admin' && user.role === 'admin' && (
            <AdminConsole initialTab={subTab} onConfigUpdated={onConfigUpdated} />
          )}
          {route === 'profile' && (
            <ProfileView
              user={user}
              config={config}
              darkMode={darkMode}
              onToggleDark={onToggleDark}
              onUserUpdated={onUserUpdated}
              onLogout={onLogout}
            />
          )}
        </main>
      </div>

      {/* Fixed Mobile Bottom Navigation Bar (5 exact primary sections) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center no-print"
        aria-label="Primary mobile navigation"
      >
        {PRIMARY_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = isPrimaryActive(tab.id);
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigate({ route: tab.id })}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                active
                  ? 'text-brand-700 dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
              <span className="text-[10px] font-semibold tracking-tight leading-none">
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
