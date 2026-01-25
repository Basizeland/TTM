import { useApp } from '../context/AppContext';
import { formatDate } from '../utils/ttm';

interface SpeciesStats {
  species: string;
  totalQuarantined: number;
  totalDied: number;
  survivalRate: number;
  sessions: number;
}

export function Statistics() {
  const { state } = useApp();

  // Calculate statistics by species
  const speciesStats: Record<string, SpeciesStats> = {};

  // Count fish that have been in sessions (current + completed)
  state.sessions.forEach((session) => {
    session.fishIds.forEach((fishId) => {
      const fish = state.fish.find((f) => f.id === fishId);
      if (fish) {
        if (!speciesStats[fish.species]) {
          speciesStats[fish.species] = {
            species: fish.species,
            totalQuarantined: 0,
            totalDied: 0,
            survivalRate: 100,
            sessions: 0,
          };
        }
        speciesStats[fish.species].totalQuarantined += fish.quantity;
        speciesStats[fish.species].sessions += 1;
      }
    });
  });

  // Add mortality data
  state.mortalityLog.forEach((log) => {
    if (!speciesStats[log.species]) {
      speciesStats[log.species] = {
        species: log.species,
        totalQuarantined: log.quantity,
        totalDied: 0,
        survivalRate: 100,
        sessions: 1,
      };
    }
    speciesStats[log.species].totalDied += log.quantity;
  });

  // Calculate survival rates
  Object.values(speciesStats).forEach((stats) => {
    if (stats.totalQuarantined > 0) {
      stats.survivalRate = Math.round(
        ((stats.totalQuarantined - stats.totalDied) / stats.totalQuarantined) * 100
      );
    }
  });

  const sortedStats = Object.values(speciesStats).sort(
    (a, b) => b.totalQuarantined - a.totalQuarantined
  );

  // Overall stats
  const totalFishQuarantined = sortedStats.reduce((sum, s) => sum + s.totalQuarantined, 0);
  const totalDeaths = sortedStats.reduce((sum, s) => sum + s.totalDied, 0);
  const overallSurvivalRate = totalFishQuarantined > 0
    ? Math.round(((totalFishQuarantined - totalDeaths) / totalFishQuarantined) * 100)
    : 100;
  const totalSessions = state.sessions.length;
  const completedSessions = state.sessions.filter((s) => s.status === 'completed').length;

  return (
    <div className="max-w-4xl mx-auto px-2 sm:px-4 py-4 sm:py-6">
      <div className="mb-4 sm:mb-6">
        <h2 className="text-xl sm:text-2xl font-bold text-gray-800">Statistics</h2>
        <p className="text-gray-500 text-sm sm:text-base">Quarantine history and survival rates</p>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <div className="bg-white rounded-lg shadow p-3 sm:p-4">
          <div className="text-gray-500 text-xs sm:text-sm">Total Sessions</div>
          <div className="text-2xl sm:text-3xl font-bold text-blue-600">{totalSessions}</div>
          <div className="text-xs text-gray-400">{completedSessions} completed</div>
        </div>
        <div className="bg-white rounded-lg shadow p-3 sm:p-4">
          <div className="text-gray-500 text-xs sm:text-sm">Fish Quarantined</div>
          <div className="text-2xl sm:text-3xl font-bold text-purple-600">{totalFishQuarantined}</div>
          <div className="text-xs text-gray-400">all time</div>
        </div>
        <div className="bg-white rounded-lg shadow p-3 sm:p-4">
          <div className="text-gray-500 text-xs sm:text-sm">Total Deaths</div>
          <div className="text-2xl sm:text-3xl font-bold text-red-600">{totalDeaths}</div>
          <div className="text-xs text-gray-400">during quarantine</div>
        </div>
        <div className="bg-white rounded-lg shadow p-3 sm:p-4">
          <div className="text-gray-500 text-xs sm:text-sm">Survival Rate</div>
          <div className={`text-2xl sm:text-3xl font-bold ${
            overallSurvivalRate >= 90 ? 'text-green-600' :
            overallSurvivalRate >= 70 ? 'text-yellow-600' : 'text-red-600'
          }`}>
            {overallSurvivalRate}%
          </div>
          <div className="text-xs text-gray-400">overall</div>
        </div>
      </div>

      {/* Species Stats Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden mb-6">
        <div className="px-4 py-3 bg-gray-50 border-b">
          <h3 className="font-semibold text-gray-800">By Species</h3>
        </div>
        {sortedStats.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No quarantine data yet. Complete some sessions to see statistics.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-4 py-2 font-medium text-gray-600">Species</th>
                  <th className="text-center px-4 py-2 font-medium text-gray-600">Quarantined</th>
                  <th className="text-center px-4 py-2 font-medium text-gray-600">Deaths</th>
                  <th className="text-center px-4 py-2 font-medium text-gray-600">Survival</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {sortedStats.map((stats) => (
                  <tr key={stats.species} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium">{stats.species}</td>
                    <td className="px-4 py-3 text-center">{stats.totalQuarantined}</td>
                    <td className="px-4 py-3 text-center">
                      {stats.totalDied > 0 ? (
                        <span className="text-red-600">{stats.totalDied}</span>
                      ) : (
                        <span className="text-gray-400">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                        stats.survivalRate >= 90 ? 'bg-green-100 text-green-700' :
                        stats.survivalRate >= 70 ? 'bg-yellow-100 text-yellow-700' :
                        'bg-red-100 text-red-700'
                      }`}>
                        {stats.survivalRate}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent Mortality Log */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="px-4 py-3 bg-gray-50 border-b">
          <h3 className="font-semibold text-gray-800">Recent Deaths</h3>
        </div>
        {state.mortalityLog.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No deaths recorded. Good job!
          </div>
        ) : (
          <div className="divide-y max-h-80 overflow-y-auto">
            {[...state.mortalityLog]
              .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
              .slice(0, 20)
              .map((log) => {
                const owner = state.owners.find((o) => o.id === log.ownerId);
                const session = state.sessions.find((s) => s.id === log.sessionId);
                return (
                  <div key={log.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: owner?.color || '#ccc' }}
                      />
                      <div className="min-w-0">
                        <div className="font-medium text-sm truncate">
                          {log.species}{log.quantity > 1 && ` x ${log.quantity}`}
                        </div>
                        <div className="text-xs text-gray-500 truncate">
                          {owner?.name} • {session?.name || 'Unknown session'}
                        </div>
                        {log.notes && (
                          <div className="text-xs text-gray-400 truncate">{log.notes}</div>
                        )}
                      </div>
                    </div>
                    <div className="text-xs text-gray-400 shrink-0">
                      {formatDate(new Date(log.date))}
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>
    </div>
  );
}
