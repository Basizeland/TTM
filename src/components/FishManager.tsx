import { useState } from 'react';
import { useApp } from '../context/AppContext';
import type { Fish } from '../types';
import { generateId } from '../utils/ttm';

export function FishManager() {
  const { state, dispatch } = useApp();
  const [showForm, setShowForm] = useState(false);
  const [editingFish, setEditingFish] = useState<Fish | null>(null);
  const [species, setSpecies] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [ownerId, setOwnerId] = useState('');
  const [notes, setNotes] = useState('');

  const resetForm = () => {
    setSpecies('');
    setQuantity(1);
    setOwnerId(state.owners[0]?.id || '');
    setNotes('');
    setEditingFish(null);
    setShowForm(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!species.trim() || !ownerId) return;

    if (editingFish) {
      dispatch({
        type: 'UPDATE_FISH',
        payload: {
          ...editingFish,
          species: species.trim(),
          quantity,
          ownerId,
          notes: notes.trim() || undefined,
        },
      });
    } else {
      dispatch({
        type: 'ADD_FISH',
        payload: {
          id: generateId(),
          species: species.trim(),
          quantity,
          ownerId,
          notes: notes.trim() || undefined,
          status: 'alive',
        },
      });
    }
    resetForm();
  };

  const handleEdit = (fish: Fish) => {
    setEditingFish(fish);
    setSpecies(fish.species);
    setQuantity(fish.quantity);
    setOwnerId(fish.ownerId);
    setNotes(fish.notes || '');
    setShowForm(true);
  };

  const handleDelete = (fish: Fish) => {
    const inSession = state.sessions.some(
      (s) => s.status === 'active' && s.fishIds.includes(fish.id)
    );
    if (inSession) {
      alert('Cannot delete fish that is in an active quarantine session.');
      return;
    }
    if (confirm(`Delete "${fish.species}"?`)) {
      dispatch({ type: 'DELETE_FISH', payload: fish.id });
    }
  };

  const getSessionStatus = (fishId: string) => {
    const session = state.sessions.find(
      (s) => s.status === 'active' && s.fishIds.includes(fishId)
    );
    if (session) {
      return { inSession: true, sessionName: session.name };
    }
    return { inSession: false, sessionName: null };
  };

  // Filter to only show alive fish, group by owner
  const aliveFish = state.fish.filter((f) => f.status === 'alive');
  const fishByOwner = aliveFish.reduce((acc, fish) => {
    const owner = state.owners.find((o) => o.id === fish.ownerId);
    const key = owner?.id || 'unknown';
    if (!acc[key]) {
      acc[key] = { owner, fish: [] };
    }
    acc[key].fish.push(fish);
    return acc;
  }, {} as Record<string, { owner: typeof state.owners[0] | undefined; fish: Fish[] }>);

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Fish</h2>
          <p className="text-gray-500">Manage fish for quarantine</p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setOwnerId(state.owners[0]?.id || '');
            setShowForm(true);
          }}
          disabled={state.owners.length === 0}
          className="bg-green-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-green-700 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Add Fish
        </button>
      </div>

      {state.owners.length === 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
          <p className="text-yellow-800">
            Please add at least one owner before adding fish.
          </p>
        </div>
      )}

      {/* Add/Edit Form */}
      {showForm && (
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <h3 className="text-lg font-semibold mb-4">
            {editingFish ? 'Edit Fish' : 'Add New Fish'}
          </h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Species *
                </label>
                <input
                  type="text"
                  value={species}
                  onChange={(e) => setSpecies(e.target.value)}
                  placeholder="e.g., Yellow Tang"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Quantity
                </label>
                <input
                  type="number"
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                  min={1}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Owner *
              </label>
              <select
                value={ownerId}
                onChange={(e) => setOwnerId(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              >
                <option value="">Select owner...</option>
                {state.owners.map((owner) => (
                  <option key={owner.id} value={owner.id}>
                    {owner.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Notes
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any additional notes..."
                rows={2}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
              >
                {editingFish ? 'Save Changes' : 'Add Fish'}
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Fish List */}
      {aliveFish.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-lg">
          <svg
            className="w-16 h-16 mx-auto text-gray-300 mb-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <h3 className="text-lg font-medium text-gray-600 mb-2">No Fish Yet</h3>
          <p className="text-gray-500 mb-4">
            Add fish to start tracking them in quarantine sessions.
          </p>
          {state.owners.length > 0 && (
            <button
              onClick={() => {
                setOwnerId(state.owners[0].id);
                setShowForm(true);
              }}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-blue-700"
            >
              Add First Fish
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(fishByOwner).map(([key, { owner, fish }]) => (
            <div key={key} className="bg-white rounded-lg shadow overflow-hidden">
              <div
                className="px-4 py-3 flex items-center gap-3"
                style={{ backgroundColor: owner?.color || '#ccc' }}
              >
                <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white font-bold">
                  {owner?.name.charAt(0).toUpperCase() || '?'}
                </div>
                <span className="font-semibold text-white">
                  {owner?.name || 'Unknown Owner'}
                </span>
                <span className="text-white/80 text-sm">
                  ({fish.length} fish)
                </span>
              </div>
              <div className="divide-y">
                {fish.map((f) => {
                  const status = getSessionStatus(f.id);
                  return (
                    <div
                      key={f.id}
                      className="px-4 py-3 flex items-center justify-between"
                    >
                      <div>
                        <div className="font-medium text-gray-800">
                          {f.species}
                          {f.quantity > 1 && (
                            <span className="ml-2 text-gray-500">
                              x {f.quantity}
                            </span>
                          )}
                        </div>
                        {f.notes && (
                          <div className="text-sm text-gray-500">{f.notes}</div>
                        )}
                        {status.inSession && (
                          <div className="text-sm text-blue-600">
                            In session: {status.sessionName}
                          </div>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleEdit(f)}
                          className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded"
                          title="Edit"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleDelete(f)}
                          className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded"
                          title="Delete"
                          disabled={status.inSession}
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
