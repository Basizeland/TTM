import { useState } from 'react';
import { AppProvider } from './context/AppContext';
import { Header, Dashboard, OwnerManager, FishManager } from './components';

type Tab = 'dashboard' | 'owners' | 'fish';

function AppContent() {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');

  return (
    <div className="min-h-screen bg-gray-100">
      <Header activeTab={activeTab} onTabChange={setActiveTab} />
      <main>
        {activeTab === 'dashboard' && <Dashboard />}
        {activeTab === 'owners' && <OwnerManager />}
        {activeTab === 'fish' && <FishManager />}
      </main>
    </div>
  );
}

function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

export default App;
