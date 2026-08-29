import { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ToastProvider } from './components/Toast';
import { Header, Dashboard, OwnerManager, FishManager, FishDatabase, Statistics, History } from './components';
import type { Tab } from './components/Header';
import { LoginScreen } from './components/LoginScreen';
import { UserManager } from './components/UserManager';

function AppContent() {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const { isLoading, isSyncing, lastSyncError, refresh, loadStatus, user, login, logout } = useApp();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center animate-rise">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-abyss-900 flex items-center justify-center shadow-lift">
            <svg className="w-8 h-8 text-lagoon-300 animate-pulse" viewBox="0 0 24 24" fill="currentColor">
              <path d="M4.5 12c2.2-3.4 5.6-5.3 9-5.3 2.3 0 4.2.8 5.7 2.3l-1.9 3 1.9 3c-1.5 1.5-3.4 2.3-5.7 2.3-3.4 0-6.8-1.9-9-5.3z" />
              <path d="M4.5 12 2 9v6l2.5-3z" />
            </svg>
          </div>
          <p className="font-display font-semibold text-abyss-800">Filling the tubs…</p>
          <p className="text-sm text-abyss-900/50 mt-1">Loading quarantine data</p>
        </div>
      </div>
    );
  }

  if (loadStatus === 'failed') {
    return (
      <main className="min-h-screen flex items-center justify-center p-4">
        <div className="card p-6 max-w-md text-center animate-rise">
          <h1 className="font-display text-xl font-bold text-coral-600 mb-2">Data could not be loaded</h1>
          <p className="text-abyss-900/60 text-sm mb-4">
            The tracker is read-only until a valid server snapshot loads. No empty data will be saved.
          </p>
          {lastSyncError && <p role="alert" className="text-sm text-coral-600 mb-4">{lastSyncError}</p>}
          <button onClick={refresh} className="btn-primary">Retry loading</button>
        </div>
      </main>
    );
  }

  if (loadStatus === 'unauthenticated' || !user) {
    return <LoginScreen login={login} />;
  }

  return (
    <div className="min-h-screen">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        user={user}
        onLogout={logout}
        isSyncing={isSyncing}
        hasSyncError={!!lastSyncError}
        onRetrySync={refresh}
      />

      {user.role === 'viewer' && (
        <div className="bg-sand-50 border-b border-sand-200 text-sand-700 px-4 py-2 text-sm text-center font-medium">
          Read-only account: operational changes are disabled.
        </div>
      )}

      {lastSyncError && (
        <div
          role="alert"
          aria-live="assertive"
          className="bg-coral-50 border-b border-coral-200 px-4 py-2 text-sm flex items-center justify-center gap-3 text-coral-700"
        >
          <span className="font-medium">Sync error: {lastSyncError}</span>
          <button
            onClick={refresh}
            className="px-2.5 py-1 bg-coral-600 text-white hover:bg-coral-500 rounded-lg text-xs font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      <main>
        {activeTab === 'dashboard' && <Dashboard />}
        {activeTab === 'owners' && <OwnerManager />}
        {activeTab === 'fish' && <FishManager />}
        {activeTab === 'database' && <FishDatabase />}
        {activeTab === 'history' && <History />}
        {activeTab === 'stats' && <Statistics />}
        {activeTab === 'users' && user.role === 'admin' && <UserManager />}
      </main>
    </div>
  );
}

function App() {
  return (
    <AppProvider>
      <ToastProvider>
        <AppContent />
      </ToastProvider>
    </AppProvider>
  );
}

export default App;
