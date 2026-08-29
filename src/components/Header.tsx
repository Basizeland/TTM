import type { AuthUser } from '../api/client';

export type Tab = 'dashboard' | 'fish' | 'database' | 'history' | 'stats' | 'owners' | 'users';

interface HeaderProps {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
  user: AuthUser;
  onLogout: () => void;
  isSyncing: boolean;
  hasSyncError: boolean;
  onRetrySync: () => void;
}

export function Header({ activeTab, onTabChange, user, onLogout, isSyncing, hasSyncError, onRetrySync }: HeaderProps) {
  const tabs: { id: Tab; label: string; shortLabel: string }[] = [
    { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home' },
    { id: 'fish', label: 'Fish', shortLabel: 'Fish' },
    { id: 'database', label: 'Species DB', shortLabel: 'DB' },
    { id: 'history', label: 'History', shortLabel: 'Log' },
    { id: 'stats', label: 'Statistics', shortLabel: 'Stats' },
    { id: 'owners', label: 'Owners', shortLabel: 'Owners' },
    ...(user.role === 'admin' ? [{ id: 'users' as const, label: 'Staff', shortLabel: 'Staff' }] : []),
  ];

  return (
    <header className="sticky top-0 z-40 bg-abyss-900 text-white shadow-lift bg-[radial-gradient(900px_140px_at_20%_-40px,rgb(44_188_192/0.25),transparent_70%),radial-gradient(700px_120px_at_90%_-30px,rgb(23_92_120/0.6),transparent_70%)]">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-3 pb-2 sm:pt-4 sm:pb-0">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            {/* Brand mark */}
            <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-gradient-to-br from-lagoon-400 to-lagoon-700 flex items-center justify-center shadow-inner">
              <svg className="w-5 h-5 sm:w-6 sm:h-6 text-abyss-950" viewBox="0 0 24 24" fill="currentColor">
                <path d="M4.5 12c2.2-3.4 5.6-5.3 9-5.3 2.3 0 4.2.8 5.7 2.3l-1.9 3 1.9 3c-1.5 1.5-3.4 2.3-5.7 2.3-3.4 0-6.8-1.9-9-5.3z" />
                <circle cx="15.8" cy="10.5" r="1.1" className="text-lagoon-200" fill="currentColor" />
                <path d="M4.5 12 2 9v6l2.5-3z" />
              </svg>
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-bold leading-tight tracking-tight truncate">
                TTM Tracker
              </h1>
              <p className="text-lagoon-200/80 text-[11px] sm:text-xs leading-tight hidden sm:block truncate">
                Tank Transfer Method · quarantine ledger
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Sync status pill */}
            <button
              onClick={hasSyncError ? onRetrySync : undefined}
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide transition-colors ${
                hasSyncError
                  ? 'bg-coral-500/20 text-coral-200 hover:bg-coral-500/30 cursor-pointer'
                  : 'bg-white/8 text-lagoon-100/70 cursor-default'
              }`}
              title={hasSyncError ? 'Sync failed — click to retry' : isSyncing ? 'Saving changes…' : 'All changes saved'}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  hasSyncError ? 'bg-coral-400' : isSyncing ? 'bg-sand-300 animate-pulse' : 'bg-kelp-300'
                }`}
              />
              {hasSyncError ? 'Retry' : isSyncing ? 'Saving' : 'Synced'}
            </button>

            {/* User pill */}
            <div className="flex items-center gap-1.5 rounded-full bg-white/8 pl-2.5 pr-1 py-1 max-w-44">
              <span className="text-[11px] font-semibold text-lagoon-100/80 truncate" title={`${user.username} · ${user.role}`}>
                {user.username}
                <span className="hidden sm:inline text-lagoon-100/50"> · {user.role}</span>
              </span>
              <button
                onClick={onLogout}
                className="p-1 rounded-full text-lagoon-100/60 hover:text-white hover:bg-white/10 cursor-pointer"
                title="Sign out"
                aria-label="Sign out"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        <nav
          aria-label="Primary navigation"
          className="flex gap-1 overflow-x-auto mt-2.5 sm:mt-3 -mx-1 px-1 pb-2 sm:pb-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              aria-current={activeTab === tab.id ? 'page' : undefined}
              className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg font-semibold transition-all text-sm whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white text-abyss-900 shadow-sm'
                  : 'text-lagoon-100/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="sm:hidden">{tab.shortLabel}</span>
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </nav>
      </div>
    </header>
  );
}
