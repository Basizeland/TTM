import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { useToast } from './Toast';
import { apiClient, type ActivityEntry } from '../api/client';
import type { AppState, TTMSession } from '../types';
import { formatDate, formatTime, getSessionProgress } from '../utils/ttm';
import { buildBackup, downloadFile } from '../utils/csv';

type FilterKey = 'all' | 'fish' | 'money' | 'sessions' | 'losses' | 'admin';

const FILTERS: { id: FilterKey; label: string; actions: string[] | null }[] = [
  { id: 'all', label: 'All', actions: null },
  { id: 'fish', label: 'Fish', actions: ['ADD_FISH', 'UPDATE_FISH', 'DELETE_FISH', 'IMPORT_FISH', 'ADD_FISH_TO_SESSION', 'REMOVE_FISH_FROM_SESSION', 'ASSIGN_FISH_TO_TUB', 'ADD_FISH_PHOTO', 'REMOVE_FISH_PHOTO'] },
  { id: 'money', label: 'Sales & Pickups', actions: ['MARK_FISH_SOLD', 'UNMARK_FISH_SOLD', 'MARK_FISH_PICKED_UP', 'UNMARK_FISH_PICKED_UP', 'TOGGLE_FISH_PAID'] },
  { id: 'sessions', label: 'Sessions', actions: ['ADD_SESSION', 'RESCHEDULE_SESSION', 'CANCEL_SESSION', 'DELETE_SESSION', 'COMPLETE_TRANSFER', 'ADD_SESSION_NOTE'] },
  { id: 'losses', label: 'Losses', actions: ['RECORD_MORTALITY', 'DELETE_MORTALITY_LOG'] },
  { id: 'admin', label: 'Admin', actions: ['ADD_OWNER', 'UPDATE_OWNER', 'DELETE_OWNER', 'ADD_FISH_SPECIES', 'UPDATE_FISH_SPECIES', 'DELETE_FISH_SPECIES', 'CREATE_USER'] },
];

const ACTION_DOTS: Record<string, string> = {
  ADD_FISH: 'bg-lagoon-400',
  UPDATE_FISH: 'bg-lagoon-300',
  DELETE_FISH: 'bg-abyss-600',
  IMPORT_FISH: 'bg-lagoon-500',
  MARK_FISH_SOLD: 'bg-kelp-400',
  UNMARK_FISH_SOLD: 'bg-sand-400',
  MARK_FISH_PICKED_UP: 'bg-kelp-500',
  UNMARK_FISH_PICKED_UP: 'bg-sand-400',
  TOGGLE_FISH_PAID: 'bg-kelp-400',
  ADD_SESSION: 'bg-lagoon-500',
  RESCHEDULE_SESSION: 'bg-sand-400',
  CANCEL_SESSION: 'bg-abyss-600',
  ADD_SESSION_NOTE: 'bg-lagoon-300',
  ADD_FISH_PHOTO: 'bg-lagoon-300',
  REMOVE_FISH_PHOTO: 'bg-abyss-600',
  DELETE_SESSION: 'bg-abyss-600',
  COMPLETE_TRANSFER: 'bg-lagoon-400',
  RECORD_MORTALITY: 'bg-coral-400',
  DELETE_MORTALITY_LOG: 'bg-coral-300',
  CREATE_USER: 'bg-sand-400',
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function humanize(action: string): string {
  const words = action.toLowerCase().split('_').join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// Build a friendly one-line description from the audit entry plus current state.
function describeEntry(entry: ActivityEntry, state: AppState): string {
  const details = asRecord(entry.details);
  const fishById = (id: unknown) => state.fish.find((f) => f.id === id);
  const ownerName = (id: unknown) => state.owners.find((o) => o.id === id)?.name;
  const sessionById = (id: unknown) => state.sessions.find((s) => s.id === id);
  const withQty = (species: unknown, quantity: unknown) =>
    typeof quantity === 'number' && quantity > 1 ? `${species} ×${quantity}` : String(species ?? 'fish');

  switch (entry.action) {
    case 'ADD_FISH':
      return `Added ${withQty(details?.species, details?.quantity)}${ownerName(details?.ownerId) ? ` for ${ownerName(details?.ownerId)}` : ''}`;
    case 'UPDATE_FISH':
      return `Updated ${details?.species ?? 'a fish record'}`;
    case 'DELETE_FISH':
      return 'Deleted a fish record';
    case 'IMPORT_FISH': {
      const fishCount = Array.isArray(details?.fish) ? details.fish.length : 0;
      const ownerCount = Array.isArray(details?.owners) ? details.owners.length : 0;
      return `Imported ${fishCount} fish entries from CSV${ownerCount ? `, creating ${ownerCount} new owner${ownerCount > 1 ? 's' : ''}` : ''}`;
    }
    case 'MARK_FISH_SOLD': {
      const fish = fishById(details?.fishId);
      const price = typeof details?.soldPrice === 'number' && fish
        ? ` for $${(details.soldPrice * fish.quantity).toFixed(2)}`
        : typeof details?.soldPrice === 'number' ? ` at $${details.soldPrice.toFixed(2)} each` : '';
      return `Sold ${fish ? withQty(fish.species, fish.quantity) : 'a fish'}${price}`;
    }
    case 'UNMARK_FISH_SOLD': {
      const fish = fishById(entry.entityId);
      return `Moved ${fish?.species ?? 'a fish'} back to active stock`;
    }
    case 'MARK_FISH_PICKED_UP': {
      const fish = fishById(details?.fishId);
      return `${fish ? withQty(fish.species, fish.quantity) : 'A fish'} picked up by ${ownerName(fish?.ownerId) ?? 'its owner'}`;
    }
    case 'UNMARK_FISH_PICKED_UP': {
      const fish = fishById(entry.entityId);
      return `Reversed pickup of ${fish?.species ?? 'a fish'}`;
    }
    case 'TOGGLE_FISH_PAID': {
      const fish = fishById(entry.entityId);
      return fish
        ? `Toggled payment for ${fish.species} — now ${fish.isPaid ? 'paid' : 'unpaid'}`
        : 'Toggled a payment status';
    }
    case 'ADD_SESSION': {
      const fishCount = Array.isArray(details?.fishIds) ? details.fishIds.length : 0;
      return `Started session “${details?.name ?? 'unnamed'}” with ${fishCount} fish entries`;
    }
    case 'RESCHEDULE_SESSION': {
      const session = sessionById(details?.sessionId);
      const when = typeof details?.startDate === 'string' ? new Date(details.startDate) : null;
      return `Rescheduled ${session ? `“${session.name}”` : 'a session'}${when && !Number.isNaN(when.getTime()) ? ` to start ${formatDate(when)}` : ''}`;
    }
    case 'CANCEL_SESSION': {
      const session = sessionById(entry.entityId);
      return `Cancelled ${session ? `“${session.name}”` : 'a session'}`;
    }
    case 'ADD_SESSION_NOTE': {
      const session = sessionById(details?.sessionId);
      const note = asRecord(details?.note);
      const snippet = typeof note?.text === 'string'
        ? `: “${note.text.length > 80 ? `${note.text.slice(0, 80)}…` : note.text}”`
        : '';
      return `Noted on ${session ? `“${session.name}”` : 'a session'}${snippet}`;
    }
    case 'ADD_FISH_PHOTO': {
      const fish = fishById(details?.fishId);
      return `Added a photo of ${fish?.species ?? 'a fish'}`;
    }
    case 'REMOVE_FISH_PHOTO': {
      const fish = fishById(details?.fishId);
      return `Removed a photo of ${fish?.species ?? 'a fish'}`;
    }
    case 'DELETE_SESSION':
      return 'Deleted a session';
    case 'COMPLETE_TRANSFER': {
      const session = sessionById(details?.sessionId);
      const outcomes = Array.isArray(details?.outcomes) ? details.outcomes as { outcome?: string }[] : null;
      if (outcomes) {
        const picked = outcomes.filter((o) => o.outcome === 'pickedUp').length;
        const holding = outcomes.filter((o) => o.outcome === 'holding').length;
        const summary = [picked && `${picked} picked up`, holding && `${holding} to holding tank`]
          .filter(Boolean).join(', ');
        return `Finished quarantine${session ? ` for “${session.name}”` : ''}${summary ? ` — ${summary}` : ''}`;
      }
      if (!session) return 'Completed a transfer';
      const index = session.transfers.findIndex((t) => t.id === entry.entityId);
      const position = index >= 0 ? `${index + 1} of ${session.transfers.length} ` : '';
      return `Completed transfer ${position}in “${session.name}”`;
    }
    case 'RECORD_MORTALITY':
      return `Recorded loss of ${withQty(details?.species, details?.quantity)}${ownerName(details?.ownerId) ? ` (${ownerName(details?.ownerId)})` : ''}`;
    case 'DELETE_MORTALITY_LOG':
      return 'Removed a mortality log entry';
    case 'ADD_OWNER':
      return `Added owner ${details?.name ?? ''}`.trim();
    case 'UPDATE_OWNER':
      return `Updated owner ${details?.name ?? ''}`.trim();
    case 'DELETE_OWNER':
      return 'Deleted an owner';
    case 'ADD_FISH_TO_SESSION': {
      const fish = fishById(details?.fishId);
      const session = sessionById(details?.sessionId);
      return `Added ${fish?.species ?? 'a fish'} to ${session ? `“${session.name}”` : 'a session'}`;
    }
    case 'REMOVE_FISH_FROM_SESSION': {
      const fish = fishById(details?.fishId);
      const session = sessionById(details?.sessionId);
      return `Removed ${fish?.species ?? 'a fish'} from ${session ? `“${session.name}”` : 'a session'}`;
    }
    case 'ASSIGN_FISH_TO_TUB': {
      const fish = fishById(details?.fishId);
      const session = sessionById(details?.sessionId);
      const tub = session?.tubs.find((t) => t.id === details?.tubId);
      return details?.tubId
        ? `Moved ${fish?.species ?? 'a fish'} to ${tub?.name ?? 'a tub'}`
        : `Took ${fish?.species ?? 'a fish'} out of its tub`;
    }
    case 'ADD_FISH_SPECIES':
      return `Added ${details?.name ?? 'a species'} to the species database`;
    case 'UPDATE_FISH_SPECIES':
      return `Updated species ${details?.name ?? ''}`.trim();
    case 'DELETE_FISH_SPECIES':
      return 'Deleted a species from the database';
    case 'CREATE_USER':
      return `Created staff account ${details?.username ?? ''}${details?.role ? ` (${details.role})` : ''}`.trim();
    default:
      return humanize(entry.action);
  }
}

export function History() {
  const { state } = useApp();
  const { toast } = useToast();
  const [filter, setFilter] = useState<FilterKey>('all');
  const [entries, setEntries] = useState<ActivityEntry[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(50);

  const loadActivity = useCallback(async () => {
    try {
      const result = await apiClient.listActivity(500);
      setEntries(result);
      setLoadError(null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Failed to load activity');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    apiClient.listActivity(500)
      .then((result) => {
        if (cancelled) return;
        setEntries(result);
        setLoadError(null);
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(error instanceof Error ? error.message : 'Failed to load activity');
      });
    return () => { cancelled = true; };
  }, []);

  const filtered = useMemo(() => {
    if (!entries) return [];
    const activeFilter = FILTERS.find((f) => f.id === filter)!;
    return entries.filter((entry) => !activeFilter.actions || activeFilter.actions.includes(entry.action));
  }, [entries, filter]);

  const visible = filtered.slice(0, visibleCount);

  // Group by calendar day (entries arrive newest-first)
  const grouped = useMemo(() => {
    const groups: { day: string; entries: ActivityEntry[] }[] = [];
    visible.forEach((entry) => {
      const day = formatDate(new Date(entry.createdAt));
      const last = groups[groups.length - 1];
      if (last && last.day === day) {
        last.entries.push(entry);
      } else {
        groups.push({ day, entries: [entry] });
      }
    });
    return groups;
  }, [visible]);

  const pastSessions = useMemo(
    () =>
      state.sessions
        .filter((s) => s.status !== 'active')
        .sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime()),
    [state.sessions]
  );

  const handleExportBackup = () => {
    downloadFile(
      `ttm-backup-${new Date().toISOString().slice(0, 10)}.json`,
      buildBackup(state),
      'application/json'
    );
    toast('Data snapshot downloaded');
  };

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4 animate-rise">
        <div>
          <h2 className="text-2xl font-bold text-abyss-900 tracking-tight">History</h2>
          <p className="text-abyss-900/50 text-sm">Every change, recorded on the server with who made it</p>
        </div>
        <div className="flex gap-2">
          <button onClick={loadActivity} className="btn-ghost" title="Refresh activity">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h5M20 20v-5h-5M5.07 14.93A8 8 0 0019.07 9.5M18.93 9.07A8 8 0 004.93 14.5" />
            </svg>
            Refresh
          </button>
          <button onClick={handleExportBackup} className="btn-outline">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1M12 16V4m0 12l-4-4m4 4l4-4" />
            </svg>
            Export JSON
          </button>
        </div>
      </div>

      {/* Filter chips */}
      <div className="flex gap-2 overflow-x-auto pb-1 mb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden animate-rise" style={{ animationDelay: '40ms' }}>
        {FILTERS.map((f) => {
          const count = entries
            ? f.actions
              ? entries.filter((e) => f.actions!.includes(e.action)).length
              : entries.length
            : 0;
          return (
            <button
              key={f.id}
              onClick={() => { setFilter(f.id); setVisibleCount(50); }}
              className={`chip whitespace-nowrap ${filter === f.id ? 'chip-active' : ''}`}
            >
              {f.label}
              <span className={`font-mono text-xs ${filter === f.id ? 'text-lagoon-300' : 'text-abyss-900/40'}`}>{count}</span>
            </button>
          );
        })}
      </div>

      {/* Timeline */}
      {loadError ? (
        <div className="card border-coral-200 bg-coral-50 p-4 mb-6 text-sm text-coral-700 flex items-center justify-between gap-3">
          <span>Could not load the activity log: {loadError}</span>
          <button onClick={loadActivity} className="btn-danger px-3 py-1.5 text-xs">Retry</button>
        </div>
      ) : entries === null ? (
        <div className="card border-dashed text-center py-12 mb-6 animate-rise">
          <p className="text-sm text-abyss-900/50">Loading activity…</p>
        </div>
      ) : grouped.length === 0 ? (
        <div className="card border-dashed text-center py-12 mb-6 animate-rise">
          <p className="font-display font-bold text-abyss-800 mb-1">Nothing here yet</p>
          <p className="text-sm text-abyss-900/50 px-4">
            Activity is recorded as you add fish, run sessions, log payments and record losses.
          </p>
        </div>
      ) : (
        <div className="space-y-5 mb-6">
          {grouped.map((group) => (
            <div key={group.day} className="animate-rise">
              <div className="flex items-center gap-3 mb-2">
                <span className="text-xs font-bold uppercase tracking-[0.1em] text-abyss-900/45">{group.day}</span>
                <div className="flex-1 h-px bg-abyss-900/10" />
              </div>
              <div className="card overflow-hidden divide-y divide-abyss-900/6">
                {group.entries.map((entry) => (
                  <div key={entry.id} className="px-3 sm:px-4 py-2.5 flex items-start gap-3">
                    <div className="flex flex-col items-center pt-1.5 shrink-0">
                      <span className={`w-2.5 h-2.5 rounded-full ${ACTION_DOTS[entry.action] || 'bg-abyss-600'}`} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-abyss-900">{describeEntry(entry, state)}</p>
                      {entry.actorUsername && (
                        <p className="text-[11px] text-abyss-900/40">by {entry.actorUsername}</p>
                      )}
                    </div>
                    <div className="text-xs text-abyss-900/40 font-mono shrink-0 pt-0.5">
                      {formatTime(new Date(entry.createdAt))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {filtered.length > visibleCount && (
            <div className="text-center">
              <button onClick={() => setVisibleCount((c) => c + 50)} className="btn-ghost">
                Show more ({filtered.length - visibleCount} older)
              </button>
            </div>
          )}
        </div>
      )}

      {/* Past sessions archive */}
      <div className="mb-2 flex items-center gap-3 animate-rise">
        <h3 className="font-display text-lg font-bold text-abyss-900">Past Sessions</h3>
        <div className="flex-1 h-px bg-abyss-900/10" />
      </div>
      {pastSessions.length === 0 ? (
        <p className="text-sm text-abyss-900/50 py-4">No completed sessions yet.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {pastSessions.map((session) => (
            <PastSessionCard key={session.id} session={session} />
          ))}
        </div>
      )}
    </div>
  );
}

function PastSessionCard({ session }: { session: TTMSession }) {
  const { state } = useApp();
  const progress = getSessionProgress(session);
  const deaths = state.mortalityLog
    .filter((l) => l.sessionId === session.id)
    .reduce((s, l) => s + l.quantity, 0);
  const fishCount = session.fishIds.length;
  const lastTransfer = session.transfers[session.transfers.length - 1];
  const endDate = lastTransfer?.completedDate || lastTransfer?.scheduledDate;

  return (
    <div className="card p-4 animate-rise">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="font-display font-bold text-abyss-900 truncate">{session.name}</span>
        <span className={`badge ${session.status === 'completed' ? 'bg-kelp-100 text-kelp-700' : 'bg-abyss-900/8 text-abyss-700'}`}>
          {session.status}
        </span>
      </div>
      <div className="text-xs text-abyss-900/50 space-y-0.5">
        <p>
          {formatDate(new Date(session.startDate))}
          {endDate && <> → {formatDate(new Date(endDate))}</>}
        </p>
        <p>
          {progress.completed}/{progress.total} transfers · {fishCount} fish entries
          {deaths > 0
            ? <span className="text-coral-600"> · {deaths} lost</span>
            : <span className="text-kelp-600"> · no losses</span>}
        </p>
      </div>
    </div>
  );
}
