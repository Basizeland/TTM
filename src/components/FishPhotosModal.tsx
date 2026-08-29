import { useRef, useState } from 'react';
import type { Fish } from '../types';
import { useApp } from '../context/AppContext';
import { useToast } from './Toast';
import { ModalPortal } from './ModalPortal';
import { apiClient } from '../api/client';
import { preparePhotoForUpload } from '../utils/photos';
import { formatDate } from '../utils/ttm';

interface FishPhotosModalProps {
  fish: Fish;
  onClose: () => void;
}

export function FishPhotosModal({ fish, onClose }: FishPhotosModalProps) {
  const { state, dispatch, user } = useApp();
  const { toast } = useToast();
  const canEdit = user?.role !== 'viewer';
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Re-read from state so newly attached photos appear as the queue lands
  const current = state.fish.find((candidate) => candidate.id === fish.id) ?? fish;
  const photos = current.photos ?? [];
  const owner = state.owners.find((o) => o.id === current.ownerId);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files).slice(0, 12 - photos.length)) {
        const { blob, contentType } = await preparePhotoForUpload(file);
        const photoId = await apiClient.uploadPhoto(blob, contentType);
        dispatch({
          type: 'ADD_FISH_PHOTO',
          payload: { fishId: current.id, photo: { id: photoId, addedDate: new Date() } },
        });
      }
      toast(`Photo${files.length > 1 ? 's' : ''} added to ${current.species}`);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Photo upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (photoId: string) => {
    if (!confirm('Remove this photo?')) return;
    dispatch({ type: 'REMOVE_FISH_PHOTO', payload: { fishId: current.id, photoId } });
    // The file itself can only be deleted once the reference is gone; give the
    // command queue a moment, then clean up best-effort.
    setTimeout(() => {
      apiClient.deletePhoto(photoId).catch(() => {});
    }, 1500);
    toast('Photo removed', 'info');
  };

  return (
    <ModalPortal>
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel max-w-2xl max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 bg-abyss-900 text-white shrink-0 bg-[radial-gradient(400px_80px_at_15%_-20px,rgb(44_188_192/0.35),transparent_70%)]">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-display text-lg font-bold truncate">
                Photos — {current.species}
                {current.quantity > 1 && ` ×${current.quantity}`}
              </h3>
              <p className="text-sm text-lagoon-100/70">{owner?.name || 'Unknown owner'}</p>
            </div>
            <button onClick={onClose} aria-label="Close photos" className="text-white/70 hover:text-white p-1 cursor-pointer shrink-0">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          {photos.length === 0 ? (
            <div className="text-center py-10 text-abyss-900/50 text-sm border border-dashed border-abyss-900/15 rounded-xl">
              No photos yet. Add an intake or condition photo below.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {photos.map((photo) => (
                <figure key={photo.id} className="relative group rounded-xl overflow-hidden border border-abyss-900/10 bg-abyss-900/4">
                  <button
                    onClick={() => setPreview(photo.id)}
                    className="block w-full cursor-zoom-in"
                    title="View full size"
                  >
                    <img
                      src={apiClient.photoUrl(photo.id)}
                      alt={`${current.species} photo`}
                      loading="lazy"
                      className="w-full h-36 object-cover"
                    />
                  </button>
                  <figcaption className="px-2 py-1 text-[11px] text-abyss-900/50 flex items-center justify-between gap-1 bg-white">
                    {formatDate(new Date(photo.addedDate))}
                    {canEdit && (
                      <button
                        onClick={() => handleDelete(photo.id)}
                        className="text-abyss-900/40 hover:text-coral-600 cursor-pointer p-0.5"
                        title="Remove photo"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </div>

        <div className="px-5 py-4 bg-white/60 border-t border-abyss-900/8 flex justify-between items-center shrink-0">
          <span className="text-xs text-abyss-900/45">{photos.length}/12 photos · resized before upload</span>
          <div className="flex gap-2">
            <button onClick={onClose} className="btn-ghost">Close</button>
            {canEdit && (
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading || photos.length >= 12}
                className="btn-primary"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h1.28a2 2 0 001.7-.95l.87-1.4A2 2 0 0110.55 4h2.9a2 2 0 011.7.95l.87 1.4a2 2 0 001.7.95H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <circle cx="12" cy="13" r="3.2" />
                </svg>
                {uploading ? 'Uploading…' : 'Add Photo'}
              </button>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            className="hidden"
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* Full-size preview */}
      {preview && (
        <div
          className="modal-backdrop z-80 bg-abyss-950/85"
          onClick={(e) => { e.stopPropagation(); setPreview(null); }}
        >
          <img
            src={apiClient.photoUrl(preview)}
            alt={`${current.species} full size`}
            className="max-w-full max-h-[90vh] rounded-xl shadow-lift"
          />
        </div>
      )}
    </div>
    </ModalPortal>
  );
}
