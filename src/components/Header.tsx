type HeaderTab = 'dashboard' | 'owners' | 'fish' | 'database' | 'stats' | 'users';

interface HeaderProps {
  activeTab: HeaderTab;
  onTabChange: (tab: HeaderTab) => void;
  showUsers?: boolean;
}

export function Header({ activeTab, onTabChange, showUsers = false }: HeaderProps) {
  const tabs = [
    { id: 'dashboard' as const, label: 'Dashboard', shortLabel: 'Home' },
    { id: 'owners' as const, label: 'Owners', shortLabel: 'Owners' },
    { id: 'fish' as const, label: 'Fish', shortLabel: 'Fish' },
    { id: 'database' as const, label: 'Fish Database', shortLabel: 'DB' },
    { id: 'stats' as const, label: 'Statistics', shortLabel: 'Stats' },
    ...(showUsers ? [{ id: 'users' as const, label: 'Staff', shortLabel: 'Staff' }] : []),
  ];

  return (
    <header className="bg-blue-600 text-white shadow-lg">
      <div className="max-w-7xl mx-auto px-2 sm:px-4 py-3 sm:py-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2 sm:gap-3">
            <svg
              className="w-6 h-6 sm:w-8 sm:h-8 shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
              />
            </svg>
            <div>
              <h1 className="text-lg sm:text-xl font-bold">TTM Tracker</h1>
              <p className="text-blue-200 text-xs sm:text-sm hidden sm:block">Tank Transfer Method</p>
            </div>
          </div>

          <nav aria-label="Primary navigation" className="flex gap-1 overflow-x-auto pb-1 sm:pb-0">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => onTabChange(tab.id)}
                aria-current={activeTab === tab.id ? 'page' : undefined}
                className={`px-2 sm:px-4 py-1.5 sm:py-2 rounded-lg font-medium transition-colors text-sm sm:text-base whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-white text-blue-600'
                    : 'text-blue-100 hover:bg-blue-500'
                }`}
              >
                <span className="sm:hidden">{tab.shortLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            ))}
          </nav>
        </div>
      </div>
    </header>
  );
}
