import { useState, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import type { Fish } from '../types';
import { generateId } from '../utils/ttm';
import { FISH_SPECIES, FISH_CATEGORIES, searchFishSpecies, type FishSpeciesInfo } from '../data/fishSpecies';

export function FishManager() {
  const { state, dispatch } = useApp();
  const [showForm, setShowForm] = useState(false);
  const [editingFish, setEditingFish] = useState<Fish | null>(null);
  const [species, setSpecies] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [ownerId, setOwnerId] = useState('');
  const [notes, setNotes] = useState('');

  // Species search
  const [showSpeciesDropdown, setShowSpeciesDropdown] = useState(false);
  const [speciesResults, setSpeciesResults] = useState<FishSpeciesInfo[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const speciesInputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowSpeciesDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Search species when typing
  useEffect(() => {
    if (species.length > 0) {
      const results = searchFishSpecies(species);
      setSpeciesResults(results.slice(0, 10));
    } else if (selectedCategory) {
      const results = FISH_SPECIES.filter((f) => f.category === selectedCategory);
      setSpeciesResults(results);
    } else {
      setSpeciesResults(FISH_SPECIES.slice(0, 10));
    }
  }, [species, selectedCategory]);

  const resetForm = () => {
    setSpecies('');
    setQuantity(1);
    setOwnerId(state.owners[0]?.id || '');
    setNotes('');
    setEditingFish(null);
    setShowForm(false);
    setSelectedCategory('');
  };

  const handleSpeciesSelect = (fishInfo: FishSpeciesInfo) => {
    setSpecies(fishInfo.name);
    if (fishInfo.notes && !notes) {
      setNotes(fishInfo.notes);
    }
    setShowSpeciesDropdown(false);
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
    <div className="max-w-4xl mx-auto px-2 sm:px-4 py-4 sm:py-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4 sm:mb-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-800">Fish</h2>
          <p className="text-gray-500 text-sm sm:text-base">Manage fish for quarantine</p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setOwnerId(state.owners[0]?.id || '');
            setShowForm(true);
          }}
          disabled={state.owners.length === 0}
          className="bg-green-600 text-white px-3 sm:px-4 py-2 rounded-lg font-medium hover:bg-green-700 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Add Fish
        </button>
      </div>

      {state.owners.length === 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4 sm:mb-6">
          <p className="text-yellow-800 text-sm sm:text-base">
            Please add at least one owner before adding fish.
          </p>
        </div>
      )}

      {/* Add/Edit Form */}
      {showForm && (
        <div className="bg-white rounded-lg shadow-lg p-4 sm:p-6 mb-4 sm:mb-6">
          <h3 className="text-lg font-semibold mb-4">
            {editingFish ? 'Edit Fish' : 'Add New Fish'}
          </h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Species Search */}
            <div className="relative" ref={dropdownRef}>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Species *
              </label>
              <div className="flex gap-2">
                <div className="flex-1 relative">
                  <input
                    ref={speciesInputRef}
                    type="text"
                    value={species}
                    onChange={(e) => {
                      setSpecies(e.target.value);
                      setShowSpeciesDropdown(true);
                    }}
                    onFocus={() => setShowSpeciesDropdown(true)}
                    placeholder="Type to search or select from list..."
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                  {showSpeciesDropdown && (
                    <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-64 overflow-y-auto">
                      {/* Category filter */}
                      <div className="p-2 border-b bg-gray-50 sticky top-0">
                        <select
                          value={selectedCategory}
                          onChange={(e) => {
                            setSelectedCategory(e.target.value);
                            setSpecies('');
                          }}
                          className="w-full text-sm border rounded px-2 py-1"
                        >
                          <option value="">All Categories</option>
                          {FISH_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                        </select>
                      </div>
                      {speciesResults.length === 0 ? (
                        <div className="p-3 text-gray-500 text-sm">
                          No matches. Type custom name or select a category.
                        </div>
                      ) : (
                        speciesResults.map((fishInfo) => (
                          <button
                            key={fishInfo.name}
                            type="button"
                            onClick={() => handleSpeciesSelect(fishInfo)}
                            className="w-full text-left px-3 py-2 hover:bg-blue-50 flex justify-between items-center gap-2"
                          >
                            <div>
                              <div className="font-medium text-sm">{fishInfo.name}</div>
                              <div className="text-xs text-gray-500">{fishInfo.category}</div>
                            </div>
                            <span className={`text-xs px-2 py-0.5 rounded ${
                              fishInfo.difficulty === 'easy' ? 'bg-green-100 text-green-700' :
                              fishInfo.difficulty === 'moderate' ? 'bg-yellow-100 text-yellow-700' :
                              fishInfo.difficulty === 'difficult' ? 'bg-orange-100 text-orange-700' :
                              'bg-red-100 text-red-700'
                            }`}>
                              {fishInfo.difficulty}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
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
                  <option value="">Select...</option>
                  {state.owners.map((owner) => (
                    <option key={owner.id} value={owner.id}>
                      {owner.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Notes / Special Handling
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any special requirements, feeding notes, etc..."
                rows={2}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm sm:text-base"
              >
                {editingFish ? 'Save Changes' : 'Add Fish'}
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg text-sm sm:text-base"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Fish List */}
      {aliveFish.length === 0 ? (
        <div className="text-center py-8 sm:py-12 bg-gray-50 rounded-lg">
          <svg
            className="w-12 h-12 sm:w-16 sm:h-16 mx-auto text-gray-300 mb-4"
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
          <h3 className="text-base sm:text-lg font-medium text-gray-600 mb-2">No Fish Yet</h3>
          <p className="text-gray-500 mb-4 text-sm sm:text-base px-4">
            Add fish to start tracking them in quarantine sessions.
          </p>
          {state.owners.length > 0 && (
            <button
              onClick={() => {
                setOwnerId(state.owners[0].id);
                setShowForm(true);
              }}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-blue-700 text-sm sm:text-base"
            >
              Add First Fish
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4 sm:space-y-6">
          {Object.entries(fishByOwner).map(([key, { owner, fish }]) => (
            <div key={key} className="bg-white rounded-lg shadow overflow-hidden">
              <div
                className="px-3 sm:px-4 py-2 sm:py-3 flex items-center gap-2 sm:gap-3"
                style={{ backgroundColor: owner?.color || '#ccc' }}
              >
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/20 flex items-center justify-center text-white font-bold text-sm sm:text-base">
                  {owner?.name.charAt(0).toUpperCase() || '?'}
                </div>
                <span className="font-semibold text-white text-sm sm:text-base">
                  {owner?.name || 'Unknown Owner'}
                </span>
                <span className="text-white/80 text-xs sm:text-sm">
                  ({fish.length} fish)
                </span>
              </div>
              <div className="divide-y">
                {fish.map((f) => {
                  const status = getSessionStatus(f.id);
                  return (
                    <div
                      key={f.id}
                      className="px-3 sm:px-4 py-2 sm:py-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-gray-800 text-sm sm:text-base truncate">
                          {f.species}
                          {f.quantity > 1 && (
                            <span className="ml-2 text-gray-500">
                              x {f.quantity}
                            </span>
                          )}
                        </div>
                        {f.notes && (
                          <div className="text-xs sm:text-sm text-gray-500 truncate">{f.notes}</div>
                        )}
                        {status.inSession && (
                          <div className="text-xs sm:text-sm text-blue-600 truncate">
                            In: {status.sessionName}
                          </div>
                        )}
                      </div>
                      <div className="flex gap-1 sm:gap-2 shrink-0">
                        <button
                          onClick={() => handleEdit(f)}
                          className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded"
                          title="Edit"
                        >
                          <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleDelete(f)}
                          className="p-1.5 sm:p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded"
                          title="Delete"
                          disabled={status.inSession}
                        >
                          <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
