import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { useToast } from './Toast';
import { ModalPortal } from './ModalPortal';
import { createSession, generateId, getAvailableFish, toLocalDateTimeInput } from '../utils/ttm';
import type { Owner } from '../types';
import {
  TRANSFER_INTERVAL_HOURS,
  TOTAL_TRANSFERS,
  DEFAULT_OWNER_COLORS,
  DEFAULT_WATER_LABOUR_COST,
  DEFAULT_MARKUP_PERCENT,
} from '../types';
import { FISH_SPECIES as DEFAULT_FISH_SPECIES } from '../data/fishSpecies';

interface NewSessionModalProps {
  onClose: () => void;
}

const NEW_OWNER_VALUE = '__new__';

export function NewSessionModal({ onClose }: NewSessionModalProps) {
  const { state, dispatch, user } = useApp();
  const { toast } = useToast();
  const isManager = user?.role === 'manager' || user?.role === 'admin';
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState(() => toLocalDateTimeInput(new Date()));
  const [selectedFish, setSelectedFish] = useState<string[]>([]);
  const [intervalHours, setIntervalHours] = useState(TRANSFER_INTERVAL_HOURS);
  const [totalTransfers, setTotalTransfers] = useState(TOTAL_TRANSFERS);

  // Quick-add form
  const [quickSpecies, setQuickSpecies] = useState('');
  const [quickQuantity, setQuickQuantity] = useState(1);
  const [quickOwnerId, setQuickOwnerId] = useState('');
  const [quickOwnerName, setQuickOwnerName] = useState('');

  const availableFish = getAvailableFish(state);

  const speciesSuggestions = useMemo(() => {
    const names = new Set<string>();
    state.fishSpecies.forEach((s) => names.add(s.name));
    DEFAULT_FISH_SPECIES.forEach((s) => names.add(s.name));
    return [...names].sort();
  }, [state.fishSpecies]);

  const quickAddReady = quickSpecies.trim() &&
    (quickOwnerId === NEW_OWNER_VALUE ? quickOwnerName.trim() : quickOwnerId);

  const handleQuickAdd = () => {
    if (!quickAddReady) return;

    // Resolve the owner: an existing one, or a customer created on the spot.
    // The command queue applies dispatches in order, so the owner exists
    // server-side before the fish, and the fish before the session.
    let ownerId = quickOwnerId;
    if (quickOwnerId === NEW_OWNER_VALUE) {
      const existing = state.owners.find(
        (o) => o.name.toLowerCase() === quickOwnerName.trim().toLowerCase()
      );
      if (existing) {
        ownerId = existing.id;
      } else {
        const owner: Owner = {
          id: generateId(),
          name: quickOwnerName.trim(),
          color: DEFAULT_OWNER_COLORS[state.owners.length % DEFAULT_OWNER_COLORS.length],
        };
        dispatch({ type: 'ADD_OWNER', payload: owner });
        ownerId = owner.id;
      }
    }

    // Pull pricing defaults from the species database when the name matches
    const dbSpecies = state.fishSpecies.find(
      (s) => s.name.toLowerCase() === quickSpecies.trim().toLowerCase()
    );
    const fishId = generateId();
    dispatch({
      type: 'ADD_FISH',
      payload: {
        id: fishId,
        species: quickSpecies.trim(),
        quantity: quickQuantity,
        ownerId,
        status: 'alive',
        pricing: {
          retailPrice: dbSpecies?.retailPrice,
          costPrice: dbSpecies?.costPrice,
          waterLabourCost: dbSpecies?.waterLabourCost ?? DEFAULT_WATER_LABOUR_COST,
          markupPercent: dbSpecies?.markupPercent ?? DEFAULT_MARKUP_PERCENT,
        },
        isPaid: false,
        addedDate: new Date(),
      },
    });
    setSelectedFish((prev) => [...prev, fishId]);
    toast(`Added ${quickSpecies.trim()}${quickQuantity > 1 ? ` ×${quickQuantity}` : ''} to the session`);
    setQuickSpecies('');
    setQuickQuantity(1);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const session = createSession(
      name.trim(),
      new Date(startDate),
      selectedFish,
      intervalHours,
      totalTransfers
    );

    dispatch({ type: 'ADD_SESSION', payload: session });
    toast(`Session “${name.trim()}” started`);
    onClose();
  };

  const toggleFish = (fishId: string) => {
    setSelectedFish((prev) =>
      prev.includes(fishId)
        ? prev.filter((id) => id !== fishId)
        : [...prev, fishId]
    );
  };

  // Newly added fish that have not landed in server state yet stay selected;
  // count them so the header is accurate while the round-trip completes.
  const pendingCount = selectedFish.filter(
    (id) => !state.fish.some((fish) => fish.id === id)
  ).length;

  return (
    <ModalPortal>
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel max-w-lg max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 bg-abyss-900 text-white shrink-0 bg-[radial-gradient(400px_80px_at_15%_-20px,rgb(44_188_192/0.35),transparent_70%)]">
          <h2 className="font-display text-xl font-bold">New Quarantine Session</h2>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto">
          <div className="mb-4">
            <label htmlFor="session-name" className="label">Session Name *</label>
            <input
              id="session-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., April 2025 Batch"
              className="input"
              required
              autoFocus
            />
          </div>

          <div className="mb-4">
            <label htmlFor="session-start" className="label">Start Date &amp; Time *</label>
            <input
              id="session-start"
              type="datetime-local"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="input"
              required
            />
            <p className="text-xs text-abyss-900/45 mt-1">
              You can adjust this later from the session details if the real start slips.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label htmlFor="session-interval" className="label">Transfer Interval (hours)</label>
              <input
                id="session-interval"
                type="number"
                value={intervalHours}
                onChange={(e) => setIntervalHours(Number(e.target.value))}
                min={24}
                max={168}
                className="input font-mono"
              />
            </div>
            <div>
              <label htmlFor="session-transfers" className="label">Total Transfers</label>
              <input
                id="session-transfers"
                type="number"
                value={totalTransfers}
                onChange={(e) => setTotalTransfers(Number(e.target.value))}
                min={2}
                max={10}
                className="input font-mono"
              />
            </div>
          </div>

          {/* Quick add fish */}
          <div className="mb-4 border border-lagoon-200 bg-lagoon-50/60 rounded-xl p-3">
            <span className="label">Add new fish to this session</span>
            <div className="grid grid-cols-[1fr_4.5rem] gap-2 mb-2">
              <div>
                <label htmlFor="quick-species" className="sr-only">Species</label>
                <input
                  id="quick-species"
                  type="text"
                  value={quickSpecies}
                  onChange={(e) => setQuickSpecies(e.target.value)}
                  placeholder="Species…"
                  list="quick-species-list"
                  className="input"
                />
                <datalist id="quick-species-list">
                  {speciesSuggestions.map((s) => <option key={s} value={s} />)}
                </datalist>
              </div>
              <div>
                <label htmlFor="quick-quantity" className="sr-only">Quantity</label>
                <input
                  id="quick-quantity"
                  type="number"
                  value={quickQuantity}
                  onChange={(e) => setQuickQuantity(Math.max(1, Number(e.target.value)))}
                  min={1}
                  className="input font-mono"
                  title="Quantity"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <div className="flex-1">
                <label htmlFor="quick-owner" className="sr-only">Owner</label>
                <select
                  id="quick-owner"
                  value={quickOwnerId}
                  onChange={(e) => setQuickOwnerId(e.target.value)}
                  className="input"
                >
                  <option value="">Owner…</option>
                  {state.owners.map((owner) => (
                    <option key={owner.id} value={owner.id}>{owner.name}</option>
                  ))}
                  {isManager && <option value={NEW_OWNER_VALUE}>＋ New customer…</option>}
                </select>
              </div>
              {quickOwnerId === NEW_OWNER_VALUE && (
                <div className="flex-1">
                  <label htmlFor="quick-owner-name" className="sr-only">New customer name</label>
                  <input
                    id="quick-owner-name"
                    type="text"
                    value={quickOwnerName}
                    onChange={(e) => setQuickOwnerName(e.target.value)}
                    placeholder="Customer name…"
                    className="input"
                  />
                </div>
              )}
              <button
                type="button"
                onClick={handleQuickAdd}
                disabled={!quickAddReady}
                className="btn-primary px-3"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                </svg>
                Add
              </button>
            </div>
            <p className="text-[11px] text-abyss-900/45 mt-1.5">
              New fish are created, priced from the species database when the name matches, and
              selected below automatically.{!isManager && ' New customers can only be created by a manager.'}
            </p>
          </div>

          <div className="mb-4">
            <span className="label">Select Fish ({selectedFish.length} selected)</span>
            {availableFish.length === 0 && pendingCount === 0 ? (
              <div className="text-sm text-abyss-900/50 p-3 bg-white rounded-xl border border-abyss-900/10">
                No available fish. Add fish above, or all fish are already in active sessions.
              </div>
            ) : (
              <div className="border border-abyss-900/12 bg-white rounded-xl max-h-48 overflow-y-auto">
                {availableFish.map((fish) => {
                  const owner = state.owners.find((o) => o.id === fish.ownerId);
                  const isSelected = selectedFish.includes(fish.id);
                  return (
                    <label
                      key={fish.id}
                      className={`flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-lagoon-50 border-b border-abyss-900/6 last:border-b-0 transition-colors ${
                        isSelected ? 'bg-lagoon-50' : ''
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleFish(fish.id)}
                        className="w-4 h-4 accent-lagoon-600 rounded"
                      />
                      <div
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: owner?.color || '#ccc' }}
                      />
                      <span className="flex-1 text-sm font-medium text-abyss-900">
                        {fish.species}
                        {fish.quantity > 1 && ` ×${fish.quantity}`}
                      </span>
                      <span className="text-xs text-abyss-900/50">{owner?.name}</span>
                    </label>
                  );
                })}
                {pendingCount > 0 && (
                  <div className="px-3 py-2 text-xs text-abyss-900/45 italic">
                    Saving {pendingCount} new fish…
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="bg-lagoon-50 border border-lagoon-200 rounded-xl p-3 mb-2 text-sm text-lagoon-800">
            <strong className="font-bold">TTM Protocol:</strong> Standard Tank Transfer Method uses 72-hour
            intervals with 4 transfers. H2O2 baths are scheduled for transfers 1 and 3.
          </div>
        </form>

        <div className="px-5 py-4 bg-white/60 border-t border-abyss-900/8 flex justify-end gap-2 shrink-0">
          <button type="button" onClick={onClose} className="btn-ghost">
            Cancel
          </button>
          <button onClick={handleSubmit} className="btn-primary">
            Create Session
          </button>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}
