import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { createSession } from '../utils/ttm';
import { TRANSFER_INTERVAL_HOURS, TOTAL_TRANSFERS } from '../types';

interface NewSessionModalProps {
  onClose: () => void;
}

export function NewSessionModal({ onClose }: NewSessionModalProps) {
  const { state, dispatch } = useApp();
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState(() => {
    const now = new Date();
    return now.toISOString().slice(0, 16);
  });
  const [selectedFish, setSelectedFish] = useState<string[]>([]);
  const [intervalHours, setIntervalHours] = useState(TRANSFER_INTERVAL_HOURS);
  const [totalTransfers, setTotalTransfers] = useState(TOTAL_TRANSFERS);

  const availableFish = state.fish.filter(
    (fish) => !state.sessions.some(
      (s) => s.status === 'active' && s.fishIds.includes(fish.id)
    )
  );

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
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-lg w-full max-h-[90vh] overflow-hidden">
        <div className="px-6 py-4 bg-blue-600 text-white">
          <h2 className="text-xl font-semibold">New Quarantine Session</h2>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
          {/* Session Name */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Session Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., April 2025 Batch"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>

          {/* Start Date */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Start Date & Time *
            </label>
            <input
              type="datetime-local"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>

          {/* Transfer Settings */}
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Transfer Interval (hours)
              </label>
              <input
                type="number"
                value={intervalHours}
                onChange={(e) => setIntervalHours(Number(e.target.value))}
                min={24}
                max={168}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Total Transfers
              </label>
              <input
                type="number"
                value={totalTransfers}
                onChange={(e) => setTotalTransfers(Number(e.target.value))}
                min={2}
                max={10}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Fish Selection */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Select Fish
            </label>
            {availableFish.length === 0 ? (
              <div className="text-sm text-gray-500 p-3 bg-gray-50 rounded-lg">
                No available fish. Add fish in the Fish tab first, or all fish
                are already in active sessions.
              </div>
            ) : (
              <div className="border border-gray-300 rounded-lg max-h-48 overflow-y-auto">
                {availableFish.map((fish) => {
                  const owner = state.owners.find((o) => o.id === fish.ownerId);
                  const isSelected = selectedFish.includes(fish.id);
                  return (
                    <label
                      key={fish.id}
                      className={`flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-gray-50 border-b last:border-b-0 ${
                        isSelected ? 'bg-blue-50' : ''
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleFish(fish.id)}
                        className="w-4 h-4 text-blue-600 rounded"
                      />
                      <div
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: owner?.color || '#ccc' }}
                      />
                      <span className="flex-1">
                        {fish.species}
                        {fish.quantity > 1 && ` x ${fish.quantity}`}
                      </span>
                      <span className="text-sm text-gray-500">{owner?.name}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Info Box */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4 text-sm text-blue-800">
            <strong>TTM Protocol:</strong> Standard Tank Transfer Method uses 72-hour
            intervals with 4 transfers. H2O2 baths are scheduled for transfers 1 and 3.
          </div>
        </form>

        {/* Footer */}
        <div className="px-6 py-4 bg-gray-50 flex justify-end gap-3 border-t">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-gray-700 hover:bg-gray-200 rounded-lg"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Create Session
          </button>
        </div>
      </div>
    </div>
  );
}
