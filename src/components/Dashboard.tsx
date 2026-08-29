import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { SessionCard } from './SessionCard';
import { NewSessionModal } from './NewSessionModal';
import { getNextTransfer, getTimeUntilTransfer } from '../utils/ttm';
import { calculateQTPrice } from '../types';
import { useNow } from '../hooks/useNow';

export function Dashboard() {
  const { state, user } = useApp();
  const [showNewSession, setShowNewSession] = useState(false);
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');
  const now = useNow();
  const canEdit = user?.role !== 'viewer';

  const activeSessions = state.sessions.filter((s) => s.status === 'active');
  const completedSessions = state.sessions.filter((s) => s.status === 'completed');

  const filteredSessions = state.sessions
    .filter((s) => (filter === 'all' ? true : s.status === filter))
    .sort((a, b) => {
      // Active sessions first, then by start date descending
      if (a.status === 'active' && b.status !== 'active') return -1;
      if (b.status === 'active' && a.status !== 'active') return 1;
      return new Date(b.startDate).getTime() - new Date(a.startDate).getTime();
    });

  const fishInQT = activeSessions
    .flatMap((s) => s.fishIds)
    .map((id) => state.fish.find((f) => f.id === id))
    .filter((f) => f && f.status === 'alive')
    .reduce((sum, f) => sum + (f?.quantity || 0), 0);

  const outstanding = state.fish.reduce((sum, f) => {
    if ((f.status !== 'alive' && f.status !== 'pickedUp') || f.isPaid) return sum;
    const qt = f.pricing ? calculateQTPrice(f.pricing) : null;
    return sum + (qt !== null ? qt * f.quantity : 0);
  }, 0);

  const holdingQty = state.fish
    .filter((f) => f.status === 'alive' && f.holdingSince &&
      !activeSessions.some((s) => s.fishIds.includes(f.id)))
    .reduce((sum, f) => sum + f.quantity, 0);

  // Find urgent transfers (within 6 hours or overdue)
  const urgentTransfers = activeSessions
    .map((session) => {
      const nextTransfer = getNextTransfer(session);
      if (!nextTransfer) return null;
      const time = getTimeUntilTransfer(nextTransfer, now);
      if (time.isOverdue || time.hours < 6) {
        return { session, transfer: nextTransfer, time };
      }
      return null;
    })
    .filter(Boolean);

  // Next upcoming transfer across all active sessions
  const nextUp = activeSessions
    .map((session) => {
      const t = getNextTransfer(session);
      return t ? { session, transfer: t, time: getTimeUntilTransfer(t, now) } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a!.transfer.scheduledDate.getTime() - b!.transfer.scheduledDate.getTime())[0];

  const stats = [
    {
      label: 'Active Sessions',
      value: String(activeSessions.length),
      accent: 'text-lagoon-700',
      sub: `${completedSessions.length} completed`,
    },
    {
      label: 'Fish in QT',
      value: String(fishInQT),
      accent: 'text-abyss-800',
      sub: holdingQty > 0
        ? `${holdingQty} in holding tank`
        : `${state.fish.filter((f) => f.status === 'alive').reduce((s, f) => s + f.quantity, 0)} total active`,
    },
    {
      label: 'Next Transfer',
      value: nextUp
        ? nextUp.time.isOverdue
          ? 'Overdue'
          : `${nextUp.time.hours}h ${nextUp.time.minutes}m`
        : '—',
      accent: nextUp?.time.isOverdue ? 'text-coral-600' : 'text-lagoon-700',
      sub: nextUp ? nextUp.session.name : 'no pending transfers',
      mono: true,
    },
    {
      label: 'Outstanding',
      value: `$${outstanding.toFixed(0)}`,
      accent: outstanding > 0 ? 'text-sand-600' : 'text-kelp-600',
      sub: outstanding > 0 ? 'awaiting payment' : 'all paid up',
      mono: true,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
      {/* Stats Overview */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4 mb-5">
        {stats.map((stat, i) => (
          <div key={stat.label} className="card p-3 sm:p-4 animate-rise" style={{ animationDelay: `${i * 40}ms` }}>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-abyss-900/45">{stat.label}</div>
            <div className={`${stat.mono ? 'font-mono' : 'font-display'} text-2xl sm:text-3xl font-bold ${stat.accent} leading-tight mt-0.5`}>
              {stat.value}
            </div>
            <div className="text-xs text-abyss-900/40 truncate">{stat.sub}</div>
          </div>
        ))}
      </div>

      {/* Urgent Alerts */}
      {urgentTransfers.length > 0 && (
        <div className="card border-coral-200 bg-coral-50 p-4 mb-5 animate-rise">
          <h3 className="font-display font-bold text-coral-700 flex items-center gap-2 mb-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            Urgent Transfers
          </h3>
          <div className="space-y-2">
            {urgentTransfers.map((item) => {
              if (!item) return null;
              const { session, time } = item;
              return (
                <div
                  key={session.id}
                  className={`px-3 py-2 rounded-xl text-sm font-medium ${
                    time.isOverdue ? 'bg-coral-100 text-coral-700' : 'bg-sand-100 text-sand-700'
                  }`}
                >
                  <span className="font-bold">{session.name}:</span>{' '}
                  {time.isOverdue ? (
                    <>OVERDUE by <span className="font-mono">{time.hours}h {time.minutes}m</span></>
                  ) : (
                    <>transfer due in <span className="font-mono">{time.hours}h {time.minutes}m</span></>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Actions & Filters */}
      <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
        <div className="flex gap-2">
          {([
            ['all', `All (${state.sessions.length})`],
            ['active', `Active (${activeSessions.length})`],
            ['completed', `Done (${completedSessions.length})`],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`chip ${filter === key ? 'chip-active' : ''}`}
            >
              {label}
            </button>
          ))}
        </div>
        {canEdit && (
          <button onClick={() => setShowNewSession(true)} className="btn-primary">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            New Session
          </button>
        )}
      </div>

      {/* Sessions Grid */}
      {filteredSessions.length === 0 ? (
        <div className="text-center py-12 card border-dashed animate-rise">
          <svg className="w-14 h-14 mx-auto text-abyss-900/15 mb-3" viewBox="0 0 24 24" fill="currentColor">
            <path d="M4.5 12c2.2-3.4 5.6-5.3 9-5.3 2.3 0 4.2.8 5.7 2.3l-1.9 3 1.9 3c-1.5 1.5-3.4 2.3-5.7 2.3-3.4 0-6.8-1.9-9-5.3z" />
            <path d="M4.5 12 2 9v6l2.5-3z" />
          </svg>
          <h3 className="font-display text-lg font-bold text-abyss-800 mb-1">No Sessions Found</h3>
          <p className="text-abyss-900/50 mb-4 text-sm">
            {filter === 'all'
              ? 'Create your first quarantine session to get started.'
              : `No ${filter} sessions.`}
          </p>
          {filter === 'all' && canEdit && (
            <button onClick={() => setShowNewSession(true)} className="btn-primary">
              Create First Session
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {filteredSessions.map((session, i) => (
            <div key={session.id} className="animate-rise" style={{ animationDelay: `${Math.min(i, 6) * 50}ms` }}>
              <SessionCard session={session} />
            </div>
          ))}
        </div>
      )}

      {showNewSession && <NewSessionModal onClose={() => setShowNewSession(false)} />}
    </div>
  );
}
