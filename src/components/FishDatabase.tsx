import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useToast } from './Toast';
import { ModalPortal } from './ModalPortal';
import type { FishSpecies, FishDifficulty } from '../types';
import { calculateQTPrice, DEFAULT_WATER_LABOUR_COST, DEFAULT_MARKUP_PERCENT } from '../types';
import { generateId } from '../utils/ttm';
import { FISH_SPECIES as DEFAULT_SPECIES, FISH_CATEGORIES } from '../data/fishSpecies';

const DIFFICULTY_OPTIONS: FishDifficulty[] = ['easy', 'moderate', 'difficult', 'expert'];

export function FishDatabase() {
  const { state, dispatch, user } = useApp();
  const { toast } = useToast();
  const isManager = user?.role === 'manager' || user?.role === 'admin';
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
      toast(`Updated ${speciesData.name}`);
    } else {
      dispatch({ type: 'ADD_FISH_SPECIES', payload: speciesData });
      toast(`Added ${speciesData.name} to database`);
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = (species: FishSpecies) => {
    if (confirm(`Delete "${species.name}" from the database?`)) {
      dispatch({ type: 'DELETE_FISH_SPECIES', payload: species.id });
      toast(`Deleted ${species.name}`, 'info');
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

    toast(`Importing ${imported} new species (${speciesToImport.length - imported} already in database)`);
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

  const difficultyBadge = (d: FishDifficulty) =>
    d === 'easy' ? 'bg-kelp-100 text-kelp-700' :
    d === 'moderate' ? 'bg-sand-100 text-sand-700' :
    d === 'difficult' ? 'bg-coral-100 text-coral-600' :
    'bg-coral-200 text-coral-700';

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4 animate-rise">
        <div>
          <h2 className="text-2xl font-bold text-abyss-900 tracking-tight">Species Database</h2>
          <p className="text-abyss-900/50 text-sm">
            Species with default pricing · {state.fishSpecies.length} species
          </p>
        </div>
        {isManager && (
          <div className="flex gap-2">
            <button onClick={() => setShowImportModal(true)} className="btn-outline">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              Import Defaults
            </button>
            <button
              onClick={() => {
                resetForm();
                setShowForm(true);
              }}
              className="btn-primary"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              Add Species
            </button>
          </div>
        )}
      </div>

      {!isManager && (
        <div className="card border-sand-200 bg-sand-50 p-3 mb-4 text-sm text-sand-700">
          The species database can only be changed by a manager or administrator.
        </div>
      )}

      {/* Search and Filter */}
      <div className="card p-3 mb-4 animate-rise" style={{ animationDelay: '40ms' }}>
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <svg
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-abyss-900/35"
              fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search species…"
              className="input pl-9"
            />
          </div>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="input sm:w-48"
          >
            <option value="">All Categories</option>
            {userCategories.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Add/Edit Form */}
      {showForm && (
        <div className="card p-4 sm:p-6 mb-4 animate-rise">
          <h3 className="font-display text-lg font-bold mb-4 text-abyss-900">
            {editingSpecies ? 'Edit Species' : 'Add New Species'}
          </h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="species-name" className="label">Species Name *</label>
                <input
                  id="species-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Blue Tang"
                  className="input"
                  required
                />
              </div>

              <div>
                <label htmlFor="species-difficulty" className="label">Difficulty</label>
                <select
                  id="species-difficulty"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as FishDifficulty)}
                  className="input"
                >
                  {DIFFICULTY_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      {d.charAt(0).toUpperCase() + d.slice(1)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="species-category" className="label">Category *</label>
                <select
                  id="species-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="input"
                  required
                >
                  <option value="">Select category…</option>
                  {allCategories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                  <option value="__custom__">+ Custom category</option>
                </select>
              </div>

              {category === '__custom__' && (
                <div>
                  <label htmlFor="species-custom-category" className="label">Custom Category *</label>
                  <input
                    id="species-custom-category"
                    type="text"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    placeholder="Enter new category"
                    className="input"
                    required
                  />
                </div>
              )}
            </div>

            <div>
              <label htmlFor="species-notes" className="label">Notes / Care Requirements</label>
              <textarea
                id="species-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Special care notes, feeding requirements, etc…"
                rows={2}
                className="input"
              />
            </div>

            {/* Pricing */}
            <div className="border-t border-abyss-900/8 pt-4">
              <h4 className="text-sm font-bold text-abyss-800 mb-3">Default Pricing</h4>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="species-retail" className="label">Retail Price ($)</label>
                  <input id="species-retail" type="number" value={retailPrice} onChange={(e) => setRetailPrice(e.target.value)}
                    placeholder="0.00" step="0.01" min="0" className="input" />
                </div>
                <div>
                  <label htmlFor="species-cost" className="label">Our Cost ($)</label>
                  <input id="species-cost" type="number" value={costPrice} onChange={(e) => setCostPrice(e.target.value)}
                    placeholder="0.00" step="0.01" min="0" className="input" />
                </div>
                <div>
                  <label htmlFor="species-labour" className="label">Water &amp; Labour ($)</label>
                  <input id="species-labour" type="number" value={waterLabourCost} onChange={(e) => setWaterLabourCost(e.target.value)}
                    placeholder={DEFAULT_WATER_LABOUR_COST.toString()} step="0.01" min="0" className="input" />
                  <p className="text-xs text-abyss-900/40 mt-0.5">Default: ${DEFAULT_WATER_LABOUR_COST}</p>
                </div>
                <div>
                  <label htmlFor="species-markup" className="label">Markup (%)</label>
                  <input id="species-markup" type="number" value={markupPercent} onChange={(e) => setMarkupPercent(e.target.value)}
                    placeholder={DEFAULT_MARKUP_PERCENT.toString()} step="0.1" min="0" className="input" />
                  <p className="text-xs text-abyss-900/40 mt-0.5">Default: {DEFAULT_MARKUP_PERCENT}%</p>
                </div>
              </div>

              {retailPrice && (
                <div className="mt-3 p-3 bg-lagoon-50 border border-lagoon-200 rounded-xl">
                  <div className="text-xs font-semibold uppercase tracking-wider text-lagoon-700/70">
                    QT'd Price (with ${getEffectiveLabour()} labour + {getEffectiveMarkup()}% markup)
                  </div>
                  <div className="font-mono text-xl font-bold text-lagoon-700">
                    ${calculatePreviewPrice()?.toFixed(2)}
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <button type="submit" className="btn-primary">
                {editingSpecies ? 'Save Changes' : 'Add Species'}
              </button>
              <button type="button" onClick={resetForm} className="btn-ghost">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Import Modal */}
      {showImportModal && (
        <ModalPortal>
        <div className="modal-backdrop" onClick={() => setShowImportModal(false)}>
          <div className="modal-panel max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 bg-abyss-900 text-white">
              <h3 className="font-display text-lg font-bold">Import Fish Species</h3>
              <p className="text-sm text-lagoon-100/70">Adds species not already in your database</p>
            </div>
            <div className="p-5 space-y-2">
              <button
                onClick={() => handleImportSpecies(DEFAULT_SPECIES)}
                className="w-full text-left px-4 py-3 border border-abyss-900/12 bg-white rounded-xl hover:border-lagoon-500 transition-colors cursor-pointer"
              >
                <div className="font-semibold text-abyss-900">Import All ({DEFAULT_SPECIES.length} species)</div>
                <div className="text-sm text-abyss-900/50">All saltwater fish species</div>
              </button>
              {FISH_CATEGORIES.slice(0, 5).map((cat) => {
                const catSpecies = DEFAULT_SPECIES.filter((s) => s.category === cat);
                return (
                  <button
                    key={cat}
                    onClick={() => handleImportSpecies(catSpecies)}
                    className="w-full text-left px-4 py-2 border border-abyss-900/12 bg-white rounded-xl hover:border-lagoon-500 transition-colors text-sm cursor-pointer"
                  >
                    Import {cat} ({catSpecies.length} species)
                  </button>
                );
              })}
            </div>
            <div className="px-5 py-4 bg-white/60 border-t border-abyss-900/8 flex justify-end">
              <button onClick={() => setShowImportModal(false)} className="btn-ghost">
                Cancel
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* Species List */}
      {state.fishSpecies.length === 0 ? (
        <div className="text-center py-10 sm:py-12 card border-dashed animate-rise">
          <svg className="w-14 h-14 mx-auto text-abyss-900/15 mb-3" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
            />
          </svg>
          <h3 className="font-display text-lg font-bold text-abyss-800 mb-1">No Species in Database</h3>
          <p className="text-abyss-900/50 mb-4 text-sm px-4">
            Add species manually or import from the default list.
          </p>
          {isManager && (
            <div className="flex justify-center gap-2">
              <button onClick={() => setShowImportModal(true)} className="btn-outline">
                Import Default Species
              </button>
              <button onClick={() => setShowForm(true)} className="btn-primary">
                Add Manually
              </button>
            </div>
          )}
        </div>
      ) : filteredSpecies.length === 0 ? (
        <div className="text-center py-8 card border-dashed">
          <p className="text-abyss-900/50 text-sm">No species match your search.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(speciesByCategory)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([cat, species]) => (
              <div key={cat} className="card overflow-hidden animate-rise">
                <div className="px-4 py-2 bg-abyss-900/3 border-b border-abyss-900/8 flex items-baseline gap-2">
                  <span className="font-display font-bold text-abyss-900">{cat}</span>
                  <span className="text-abyss-900/40 text-xs font-mono">({species.length})</span>
                </div>
                <div className="divide-y divide-abyss-900/6">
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
                        <div key={s.id} className="px-4 py-3 flex items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-abyss-900">{s.name}</span>
                              <span className={`badge ${difficultyBadge(s.difficulty)}`}>
                                {s.difficulty}
                              </span>
                              {hasCustomPricing && (
                                <span className="badge bg-lagoon-100 text-lagoon-700">Custom</span>
                              )}
                            </div>
                            {s.notes && (
                              <div className="text-xs text-abyss-900/50 truncate">{s.notes}</div>
                            )}
                            {s.retailPrice && (
                              <div className="text-xs text-abyss-900/50 mt-0.5 flex flex-wrap gap-x-3">
                                <span>Retail <span className="font-mono">${s.retailPrice.toFixed(2)}</span></span>
                                {qtPrice && (
                                  <span>QT'd <span className="font-mono font-semibold text-kelp-600">${qtPrice.toFixed(2)}</span></span>
                                )}
                                {s.costPrice && (
                                  <span>Cost <span className="font-mono">${s.costPrice.toFixed(2)}</span></span>
                                )}
                                {hasCustomPricing && (
                                  <span className="text-lagoon-600">(${effectiveLabour} + {effectiveMarkup}%)</span>
                                )}
                              </div>
                            )}
                          </div>
                          {isManager && (
                            <div className="flex gap-1 shrink-0">
                              <button
                                onClick={() => handleEdit(s)}
                                className="icon-btn hover:text-lagoon-700 hover:bg-lagoon-50"
                                title="Edit"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => handleDelete(s)}
                                className="icon-btn hover:text-coral-600 hover:bg-coral-50"
                                title="Delete"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          )}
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
