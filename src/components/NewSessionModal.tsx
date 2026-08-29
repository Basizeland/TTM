import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useToast } from './Toast';
import { ModalPortal } from './ModalPortal';
import { createSession, getAvailableFish, toLocalDateTimeInput } from '../utils/ttm';
import { TRANSFER_INTERVAL_HOURS, TOTAL_TRANSFERS } from '../types';

interface NewSessionModalProps {
  onClose: () => void;
}

export function NewSessionModal({ onClose }: NewSessionModalProps) {
  const { state, dispatch } = useApp();
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState(() => toLocalDateTimeInput(new Date()));
  const [selectedFish, setSelectedFish] = useState<string[]>([]);
  const [intervalHours, setIntervalHours] = useState(TRANSFER_INTERVAL_HOURS);
  const [totalTransfers, setTotalTransfers] = useState(TOTAL_TRANSFERS);

  const availableFish = getAvailableFish(state);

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

          <div className="mb-4">
            <span className="label">Select Fish ({selectedFish.length} selected)</span>
            {availableFish.length === 0 ? (
              <div className="text-sm text-abyss-900/50 p-3 bg-white rounded-xl border border-abyss-900/10">
                No available fish. Add fish in the Fish tab first, or all fish
                are already in active sessions.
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
