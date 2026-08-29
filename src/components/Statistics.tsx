import { useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { formatDate } from '../utils/ttm';
import { calculateQuarantineStatistics } from '../utils/statistics';
import { calculateQTPrice } from '../types';

export function Statistics() {
  const { state } = useApp();
  const {
    species: sortedStats,
    totalFishQuarantined,
    totalDeaths,
    overallSurvivalRate,
  } = calculateQuarantineStatistics(state);
  const totalSessions = state.sessions.length;
  const completedSessions = state.sessions.filter((s) => s.status === 'completed').length;

  // Money stats
  const money = useMemo(() => {
    let outstanding = 0;
    let collected = 0;
    let soldRevenue = 0;
    let soldProfit = 0;
    state.fish.forEach((f) => {
      const qt = f.pricing ? calculateQTPrice(f.pricing) : null;
      if ((f.status === 'alive' || f.status === 'pickedUp') && qt !== null) {
        if (f.isPaid) collected += qt * f.quantity;
        else outstanding += qt * f.quantity;
      }
      if (f.status === 'sold') {
        const price = f.soldPrice ?? qt ?? 0;
        soldRevenue += price * f.quantity;
        if (f.pricing?.costPrice !== undefined) {
          soldProfit += (price - f.pricing.costPrice) * f.quantity;
        }
      }
    });
    return { outstanding, collected, soldRevenue, soldProfit };
  }, [state.fish]);

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
      <div className="mb-4 animate-rise">
        <h2 className="text-2xl font-bold text-abyss-900 tracking-tight">Statistics</h2>
        <p className="text-abyss-900/50 text-sm">Quarantine outcomes, survival rates and revenue</p>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4 mb-4 animate-rise" style={{ animationDelay: '40ms' }}>
        <div className="card p-3 sm:p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-abyss-900/45">Total Sessions</div>
          <div className="font-display text-2xl sm:text-3xl font-bold text-lagoon-700">{totalSessions}</div>
          <div className="text-xs text-abyss-900/40">{completedSessions} completed</div>
        </div>
        <div className="card p-3 sm:p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-abyss-900/45">Fish Quarantined</div>
          <div className="font-display text-2xl sm:text-3xl font-bold text-abyss-800">{totalFishQuarantined}</div>
          <div className="text-xs text-abyss-900/40">all time</div>
        </div>
        <div className="card p-3 sm:p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-abyss-900/45">Total Losses</div>
          <div className="font-display text-2xl sm:text-3xl font-bold text-coral-600">{totalDeaths}</div>
          <div className="text-xs text-abyss-900/40">during quarantine</div>
        </div>
        <div className="card p-3 sm:p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-abyss-900/45">Survival Rate</div>
          <div className={`font-display text-2xl sm:text-3xl font-bold ${
            overallSurvivalRate >= 90 ? 'text-kelp-600' :
            overallSurvivalRate >= 70 ? 'text-sand-600' : 'text-coral-600'
          }`}>
            {overallSurvivalRate}%
          </div>
          <div className="text-xs text-abyss-900/40">overall</div>
        </div>
      </div>

      {/* Revenue */}
      <div className="card overflow-hidden mb-4 animate-rise" style={{ animationDelay: '80ms' }}>
        <div className="px-4 py-3 bg-abyss-900 text-white flex items-center justify-between bg-[radial-gradient(400px_70px_at_15%_-20px,rgb(44_188_192/0.3),transparent_70%)]">
          <h3 className="font-display font-bold">Revenue</h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-abyss-900/6">
          <div className="p-3 sm:p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-abyss-900/45">Outstanding</div>
            <div className="font-mono text-lg sm:text-xl font-bold text-sand-600">${money.outstanding.toFixed(2)}</div>
          </div>
          <div className="p-3 sm:p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-abyss-900/45">Collected</div>
            <div className="font-mono text-lg sm:text-xl font-bold text-kelp-600">${money.collected.toFixed(2)}</div>
          </div>
          <div className="p-3 sm:p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-abyss-900/45">Sold Revenue</div>
            <div className="font-mono text-lg sm:text-xl font-bold text-lagoon-700">${money.soldRevenue.toFixed(2)}</div>
          </div>
          <div className="p-3 sm:p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-abyss-900/45">Sold Margin</div>
            <div className={`font-mono text-lg sm:text-xl font-bold ${money.soldProfit >= 0 ? 'text-kelp-600' : 'text-coral-600'}`}>
              ${money.soldProfit.toFixed(2)}
            </div>
          </div>
        </div>
      </div>

      {/* Species Stats Table */}
      <div className="card overflow-hidden mb-4 animate-rise" style={{ animationDelay: '120ms' }}>
        <div className="px-4 py-3 bg-abyss-900/3 border-b border-abyss-900/8">
          <h3 className="font-display font-bold text-abyss-900">By Species</h3>
        </div>
        {sortedStats.length === 0 ? (
          <div className="p-8 text-center text-abyss-900/50 text-sm">
            No quarantine data yet. Complete some sessions to see statistics.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-abyss-900/3">
                <tr className="text-xs uppercase tracking-wider text-abyss-900/50">
                  <th className="text-left px-4 py-2 font-semibold">Species</th>
                  <th className="text-center px-4 py-2 font-semibold">Quarantined</th>
                  <th className="text-center px-4 py-2 font-semibold">Losses</th>
                  <th className="text-center px-4 py-2 font-semibold">Survival</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-abyss-900/6">
                {sortedStats.map((stats) => (
                  <tr key={stats.species} className="hover:bg-lagoon-50/50 transition-colors">
                    <td className="px-4 py-3 font-semibold text-abyss-900">{stats.species}</td>
                    <td className="px-4 py-3 text-center font-mono">{stats.totalQuarantined}</td>
                    <td className="px-4 py-3 text-center font-mono">
                      {stats.totalDied > 0 ? (
                        <span className="text-coral-600">{stats.totalDied}</span>
                      ) : (
                        <span className="text-abyss-900/30">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`badge ${
                        stats.survivalRate >= 90 ? 'bg-kelp-100 text-kelp-700' :
                        stats.survivalRate >= 70 ? 'bg-sand-100 text-sand-700' :
                        'bg-coral-100 text-coral-600'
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
      <div className="card overflow-hidden animate-rise" style={{ animationDelay: '160ms' }}>
        <div className="px-4 py-3 bg-abyss-900/3 border-b border-abyss-900/8">
          <h3 className="font-display font-bold text-abyss-900">Recent Losses</h3>
        </div>
        {state.mortalityLog.length === 0 ? (
          <div className="p-8 text-center text-abyss-900/50 text-sm">
            No losses recorded. Good job!
          </div>
        ) : (
          <div className="divide-y divide-abyss-900/6 max-h-80 overflow-y-auto">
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
                        <div className="font-semibold text-sm truncate text-abyss-900">
                          {log.species}{log.quantity > 1 && ` ×${log.quantity}`}
                        </div>
                        <div className="text-xs text-abyss-900/50 truncate">
                          {owner?.name} · {session?.name || 'Unknown session'}
                        </div>
                        {log.notes && (
                          <div className="text-xs text-abyss-900/40 truncate">{log.notes}</div>
                        )}
                      </div>
                    </div>
                    <div className="text-xs text-abyss-900/40 shrink-0 font-mono">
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
