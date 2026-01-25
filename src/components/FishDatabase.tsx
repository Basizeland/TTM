import { useState } from 'react';
import { useApp } from '../context/AppContext';
import type { FishSpecies, FishDifficulty } from '../types';
import { calculateQTPrice, DEFAULT_WATER_LABOUR_COST, DEFAULT_MARKUP_PERCENT } from '../types';
import { generateId } from '../utils/ttm';
import { FISH_SPECIES as DEFAULT_SPECIES, FISH_CATEGORIES } from '../data/fishSpecies';

const DIFFICULTY_OPTIONS: FishDifficulty[] = ['easy', 'moderate', 'difficult', 'expert'];

export function FishDatabase() {
  const { state, dispatch } = useApp();
  const [showForm, setShowForm] = useState(false);
  const [editingSpecies, setEditingSpecies] = useState<FishSpecies | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('');

  // Form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [difficulty, setDifficulty] = useState<FishDifficulty>('moderate');
  const [notes, setNotes] = useState('');
  const [retailPrice, setRetailPrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [waterLabourCost, setWaterLabourCost] = useState('');
  const [markupPercent, setMarkupPercent] = useState('');

  // Get unique categories from user's database
  const userCategories = [...new Set(state.fishSpecies.map((s) => s.category))].sort();
  const allCategories = [...new Set([...FISH_CATEGORIES, ...userCategories])].sort();

  const resetForm = () => {
    setName('');
    setCategory('');
    setCustomCategory('');
    setDifficulty('moderate');
    setNotes('');
    setRetailPrice('');
    setCostPrice('');
    setWaterLabourCost('');
    setMarkupPercent('');
    setEditingSpecies(null);
    setShowForm(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const finalCategory = category === '__custom__' ? customCategory.trim() : category;
    if (!finalCategory) return;

    const speciesData: FishSpecies = {
      id: editingSpecies?.id || generateId(),
      name: name.trim(),
      category: finalCategory,
      difficulty,
      notes: notes.trim() || undefined,
      retailPrice: retailPrice ? parseFloat(retailPrice) : undefined,
      costPrice: costPrice ? parseFloat(costPrice) : undefined,
      waterLabourCost: waterLabourCost ? parseFloat(waterLabourCost) : undefined,
      markupPercent: markupPercent ? parseFloat(markupPercent) : undefined,
    };

    if (editingSpecies) {
      dispatch({ type: 'UPDATE_FISH_SPECIES', payload: speciesData });
    } else {
      dispatch({ type: 'ADD_FISH_SPECIES', payload: speciesData });
    }
    resetForm();
  };

  const handleEdit = (species: FishSpecies) => {
    setEditingSpecies(species);
    setName(species.name);
    setCategory(allCategories.includes(species.category) ? species.category : '__custom__');
    setCustomCategory(allCategories.includes(species.category) ? '' : species.category);
    setDifficulty(species.difficulty);
    setNotes(species.notes || '');
    setRetailPrice(species.retailPrice?.toString() || '');
    setCostPrice(species.costPrice?.toString() || '');
    setWaterLabourCost(species.waterLabourCost?.toString() || '');
    setMarkupPercent(species.markupPercent?.toString() || '');
    setShowForm(true);
  };

  const handleDelete = (species: FishSpecies) => {
    if (confirm(`Delete "${species.name}" from the database?`)) {
      dispatch({ type: 'DELETE_FISH_SPECIES', payload: species.id });
    }
  };

  const handleImportSpecies = (speciesToImport: typeof DEFAULT_SPECIES) => {
    const existingNames = new Set(state.fishSpecies.map((s) => s.name.toLowerCase()));
    let imported = 0;

    speciesToImport.forEach((species) => {
      if (!existingNames.has(species.name.toLowerCase())) {
        dispatch({
          type: 'ADD_FISH_SPECIES',
          payload: {
            id: generateId(),
            name: species.name,
            category: species.category,
            difficulty: species.difficulty,
            notes: species.notes,
            retailPrice: undefined,
            costPrice: undefined,
          },
        });
        imported++;
      }
    });

    alert(`Imported ${imported} new species. ${speciesToImport.length - imported} were already in your database.`);
    setShowImportModal(false);
  };

  // Filter species
  const filteredSpecies = state.fishSpecies.filter((species) => {
    const matchesSearch = species.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      species.category.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !filterCategory || species.category === filterCategory;
    return matchesSearch && matchesCategory;
  });

  // Group by category
  const speciesByCategory = filteredSpecies.reduce((acc, species) => {
    if (!acc[species.category]) {
      acc[species.category] = [];
    }
    acc[species.category].push(species);
    return acc;
  }, {} as Record<string, FishSpecies[]>);

  const calculatePreviewPrice = () => {
    if (!retailPrice) return null;
    const labour = waterLabourCost ? parseFloat(waterLabourCost) : DEFAULT_WATER_LABOUR_COST;
    const markup = markupPercent ? parseFloat(markupPercent) : DEFAULT_MARKUP_PERCENT;
    return calculateQTPrice({
      retailPrice: parseFloat(retailPrice),
      costPrice: costPrice ? parseFloat(costPrice) : undefined,
      waterLabourCost: labour,
      markupPercent: markup,
    });
  };

  const getEffectiveLabour = () => waterLabourCost ? parseFloat(waterLabourCost) : DEFAULT_WATER_LABOUR_COST;
  const getEffectiveMarkup = () => markupPercent ? parseFloat(markupPercent) : DEFAULT_MARKUP_PERCENT;

  return (
    <div className="max-w-4xl mx-auto px-2 sm:px-4 py-4 sm:py-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4 sm:mb-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-800">Fish Database</h2>
          <p className="text-gray-500 text-sm sm:text-base">
            Manage species with default pricing ({state.fishSpecies.length} species)
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowImportModal(true)}
            className="bg-gray-100 text-gray-700 px-3 py-2 rounded-lg font-medium hover:bg-gray-200 flex items-center gap-2 text-sm"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            Import
          </button>
          <button
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="bg-green-600 text-white px-3 sm:px-4 py-2 rounded-lg font-medium hover:bg-green-700 flex items-center gap-2 text-sm sm:text-base"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add Species
          </button>
        </div>
      </div>

      {/* Search and Filter */}
      <div className="bg-white rounded-lg shadow p-3 sm:p-4 mb-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search species..."
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="sm:w-48">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Categories</option>
              {userCategories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Add/Edit Form */}
      {showForm && (
        <div className="bg-white rounded-lg shadow-lg p-4 sm:p-6 mb-4">
          <h3 className="text-lg font-semibold mb-4">
            {editingSpecies ? 'Edit Species' : 'Add New Species'}
          </h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Species Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Blue Tang"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Difficulty
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as FishDifficulty)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {DIFFICULTY_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      {d.charAt(0).toUpperCase() + d.slice(1)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Category *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">Select category...</option>
                  {allCategories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                  <option value="__custom__">+ Custom category</option>
                </select>
              </div>

              {category === '__custom__' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Custom Category *
                  </label>
                  <input
                    type="text"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    placeholder="Enter new category"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Notes / Care Requirements
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Special care notes, feeding requirements, etc..."
                rows={2}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              />
            </div>

            {/* Pricing */}
            <div className="border-t pt-4">
              <h4 className="text-sm font-semibold text-gray-700 mb-3">Default Pricing</h4>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Retail Price ($)
                  </label>
                  <input
                    type="number"
                    value={retailPrice}
                    onChange={(e) => setRetailPrice(e.target.value)}
                    placeholder="0.00"
                    step="0.01"
                    min="0"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Our Cost ($)
                  </label>
                  <input
                    type="number"
                    value={costPrice}
                    onChange={(e) => setCostPrice(e.target.value)}
                    placeholder="0.00"
                    step="0.01"
                    min="0"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Water & Labour ($)
                  </label>
                  <input
                    type="number"
                    value={waterLabourCost}
                    onChange={(e) => setWaterLabourCost(e.target.value)}
                    placeholder={DEFAULT_WATER_LABOUR_COST.toString()}
                    step="0.01"
                    min="0"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-xs text-gray-400 mt-0.5">Default: ${DEFAULT_WATER_LABOUR_COST}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Markup (%)
                  </label>
                  <input
                    type="number"
                    value={markupPercent}
                    onChange={(e) => setMarkupPercent(e.target.value)}
                    placeholder={DEFAULT_MARKUP_PERCENT.toString()}
                    step="0.1"
                    min="0"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-xs text-gray-400 mt-0.5">Default: {DEFAULT_MARKUP_PERCENT}%</p>
                </div>
              </div>

              {/* Price Preview */}
              {retailPrice && (
                <div className="mt-3 p-3 bg-blue-50 rounded-lg">
                  <div className="text-sm text-gray-600">
                    QT'd Price (with ${getEffectiveLabour()} labour + {getEffectiveMarkup()}% markup):
                  </div>
                  <div className="text-xl font-bold text-blue-700">
                    ${calculatePreviewPrice()?.toFixed(2)}
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm sm:text-base"
              >
                {editingSpecies ? 'Save Changes' : 'Add Species'}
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

      {/* Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold mb-4">Import Fish Species</h3>
            <p className="text-gray-600 text-sm mb-4">
              Import species from the default database. This will add any species not already in your database.
            </p>
            <div className="space-y-2 mb-4">
              <button
                onClick={() => handleImportSpecies(DEFAULT_SPECIES)}
                className="w-full text-left px-4 py-3 border rounded-lg hover:bg-gray-50"
              >
                <div className="font-medium">Import All ({DEFAULT_SPECIES.length} species)</div>
                <div className="text-sm text-gray-500">All saltwater fish species</div>
              </button>
              {FISH_CATEGORIES.slice(0, 5).map((cat) => {
                const catSpecies = DEFAULT_SPECIES.filter((s) => s.category === cat);
                return (
                  <button
                    key={cat}
                    onClick={() => handleImportSpecies(catSpecies)}
                    className="w-full text-left px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm"
                  >
                    Import {cat} ({catSpecies.length} species)
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => setShowImportModal(false)}
              className="w-full px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Species List */}
      {state.fishSpecies.length === 0 ? (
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
              d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
            />
          </svg>
          <h3 className="text-base sm:text-lg font-medium text-gray-600 mb-2">No Species in Database</h3>
          <p className="text-gray-500 mb-4 text-sm sm:text-base px-4">
            Add species manually or import from the default list.
          </p>
          <div className="flex justify-center gap-2">
            <button
              onClick={() => setShowImportModal(true)}
              className="bg-gray-100 text-gray-700 px-4 py-2 rounded-lg font-medium hover:bg-gray-200 text-sm"
            >
              Import Default Species
            </button>
            <button
              onClick={() => setShowForm(true)}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-blue-700 text-sm"
            >
              Add Manually
            </button>
          </div>
        </div>
      ) : filteredSpecies.length === 0 ? (
        <div className="text-center py-8 bg-gray-50 rounded-lg">
          <p className="text-gray-500">No species match your search.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(speciesByCategory)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([cat, species]) => (
              <div key={cat} className="bg-white rounded-lg shadow overflow-hidden">
                <div className="px-4 py-2 bg-gray-100 border-b">
                  <span className="font-semibold text-gray-700">{cat}</span>
                  <span className="text-gray-500 text-sm ml-2">({species.length})</span>
                </div>
                <div className="divide-y">
                  {species
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((s) => {
                      const effectiveLabour = s.waterLabourCost ?? DEFAULT_WATER_LABOUR_COST;
                      const effectiveMarkup = s.markupPercent ?? DEFAULT_MARKUP_PERCENT;
                      const qtPrice = s.retailPrice
                        ? calculateQTPrice({
                            retailPrice: s.retailPrice,
                            waterLabourCost: effectiveLabour,
                            markupPercent: effectiveMarkup,
                          })
                        : null;
                      const hasCustomPricing = s.waterLabourCost !== undefined || s.markupPercent !== undefined;
                      return (
                        <div
                          key={s.id}
                          className="px-4 py-3 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-medium text-gray-800">{s.name}</span>
                              <span
                                className={`text-xs px-2 py-0.5 rounded ${
                                  s.difficulty === 'easy'
                                    ? 'bg-green-100 text-green-700'
                                    : s.difficulty === 'moderate'
                                    ? 'bg-yellow-100 text-yellow-700'
                                    : s.difficulty === 'difficult'
                                    ? 'bg-orange-100 text-orange-700'
                                    : 'bg-red-100 text-red-700'
                                }`}
                              >
                                {s.difficulty}
                              </span>
                              {hasCustomPricing && (
                                <span className="text-xs px-1.5 py-0.5 rounded bg-purple-100 text-purple-700">
                                  Custom
                                </span>
                              )}
                            </div>
                            {s.notes && (
                              <div className="text-xs text-gray-500 truncate">{s.notes}</div>
                            )}
                            {s.retailPrice && (
                              <div className="text-xs text-gray-500 mt-0.5">
                                <span className="text-gray-400">Retail:</span> ${s.retailPrice.toFixed(2)}
                                {qtPrice && (
                                  <span className="ml-2">
                                    <span className="text-gray-400">QT'd:</span>{' '}
                                    <span className="font-semibold text-green-600">
                                      ${qtPrice.toFixed(2)}
                                    </span>
                                  </span>
                                )}
                                {s.costPrice && (
                                  <span className="ml-2 text-gray-400">
                                    Cost: ${s.costPrice.toFixed(2)}
                                  </span>
                                )}
                                {hasCustomPricing && (
                                  <span className="ml-2 text-purple-500">
                                    (${effectiveLabour} + {effectiveMarkup}%)
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                          <div className="flex gap-1 shrink-0">
                            <button
                              onClick={() => handleEdit(s)}
                              className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded"
                              title="Edit"
                            >
                              <svg
                                className="w-4 h-4"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                />
                              </svg>
                            </button>
                            <button
                              onClick={() => handleDelete(s)}
                              className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded"
                              title="Delete"
                            >
                              <svg
                                className="w-4 h-4"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                />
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
