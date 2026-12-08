import { useEffect, useRef, useState } from 'react';
import { Camera, Eye, EyeOff, ImagePlus, Pencil, RefreshCw, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import Modal from './Modal';

const FRAMING_OPTIONS = [
  { value: 'object-center', label: 'Center' },
  { value: 'object-top', label: 'Top (Portraits)' },
  { value: 'object-bottom', label: 'Bottom' },
];

export default function HighlightsAdminSection({ onNotice, onError, onConfirm }) {
  const [highlights, setHighlights] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [replacingId, setReplacingId] = useState(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [altText, setAltText] = useState('');
  const [objectPosition, setObjectPosition] = useState('object-center');
  const addInputRef = useRef(null);

  const [editingItem, setEditingItem] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  async function loadHighlights() {
    setLoading(true);
    try {
      const data = await api.get('/highlights/manage');
      setHighlights(data.highlights || []);
    } catch (err) {
      onError?.(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHighlights();
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleSelectNewFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleUploadNew(e) {
    e.preventDefault();
    if (!selectedFile) {
      onError?.('Please choose an image file (JPEG, PNG, or WebP) to upload.');
      return;
    }

    setUploading(true);
    onError?.('');
    try {
      const params = new URLSearchParams();
      if (altText.trim()) params.set('alt_text', altText.trim());
      params.set('object_position', objectPosition);

      await api.uploadFile(`/highlights?${params.toString()}`, selectedFile);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setSelectedFile(null);
      setPreviewUrl('');
      setAltText('');
      setObjectPosition('object-center');
      if (addInputRef.current) addInputRef.current.value = '';
      onNotice?.('Highlight photo added to the landing slideshow.');
      await loadHighlights();
    } catch (err) {
      onError?.(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleReplaceImage(highlightId, file) {
    if (!file) return;
    setReplacingId(highlightId);
    onError?.('');
    try {
      await api.uploadFile(`/highlights/${highlightId}/image`, file);
      onNotice?.('Slideshow photo replaced.');
      await loadHighlights();
    } catch (err) {
      onError?.(err.message);
    } finally {
      setReplacingId(null);
    }
  }

  async function handleToggleActive(item) {
    onError?.('');
    try {
      await api.patch(`/highlights/${item.id}`, { is_active: !item.is_active });
      onNotice?.(item.is_active ? 'Photo hidden from landing slideshow.' : 'Photo visible on landing slideshow.');
      await loadHighlights();
    } catch (err) {
      onError?.(err.message);
    }
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editingItem) return;
    setSavingEdit(true);
    onError?.('');
    try {
      await api.patch(`/highlights/${editingItem.id}`, {
        alt_text: editingItem.alt_text.trim() || 'WMSU Palaro highlight photo',
        object_position: editingItem.object_position,
        sort_order: Number(editingItem.sort_order) || 0,
        is_active: Boolean(editingItem.is_active),
      });
      setEditingItem(null);
      onNotice?.('Highlight photo details updated.');
      await loadHighlights();
    } catch (err) {
      onError?.(err.message);
    } finally {
      setSavingEdit(false);
    }
  }

  function requestDelete(item) {
    onConfirm?.({
      title: 'Delete highlight photo',
      message: 'Remove this photo from the landing page slideshow permanently?',
      confirmLabel: 'Delete Photo',
      onConfirm: async () => {
        onError?.('');
        try {
          await api.delete(`/highlights/${item.id}`);
          onNotice?.('Highlight photo removed.');
          await loadHighlights();
        } catch (err) {
          onError?.(err.message);
        }
      },
    });
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <form onSubmit={handleUploadNew} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 h-fit">
        <div>
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <ImagePlus className="w-4 h-4 text-crimson-800" /> Add Slideshow Photo
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Upload JPEG, PNG, or WebP images up to 5 MB for the landing page highlights stream.
          </p>
        </div>

        <label className="block">
          <span className="sr-only">Choose highlight image file</span>
          <input
            ref={addInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleSelectNewFile}
            className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-stone-300 file:text-xs file:font-semibold file:bg-stone-50 file:text-slate-700 hover:file:bg-stone-100"
          />
        </label>

        {previewUrl && (
          <div className="aspect-[4/3] rounded-lg overflow-hidden border border-stone-200 bg-stone-100">
            <img src={previewUrl} alt="Upload preview" className={`w-full h-full object-cover ${objectPosition}`} />
          </div>
        )}

        <div>
          <label htmlFor="highlight-alt" className="block text-xs font-medium text-slate-600 mb-1">
            Image Description (for accessibility)
          </label>
          <input
            id="highlight-alt"
            placeholder="e.g. Men’s basketball finals action"
            maxLength={255}
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
          />
        </div>

        <div>
          <label htmlFor="highlight-framing" className="block text-xs font-medium text-slate-600 mb-1">
            Crop Framing
          </label>
          <select
            id="highlight-framing"
            value={objectPosition}
            onChange={(e) => setObjectPosition(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
          >
            {FRAMING_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={uploading || !selectedFile}
          className="w-full py-2.5 rounded-lg bg-crimson-800 text-white text-sm font-semibold hover:bg-crimson-700 disabled:opacity-50 transition"
        >
          {uploading ? 'Uploading...' : 'Upload Slideshow Photo'}
        </button>
      </form>

      <div className="lg:col-span-2 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <Camera className="w-4 h-4 text-crimson-800" />
            Landing Slideshow Photos ({highlights.filter((h) => h.is_active).length} active / {highlights.length} total)
          </h3>
        </div>

        {loading ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            Loading slideshow photos...
          </div>
        ) : highlights.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            No slideshow photos yet. Upload one on the left to display on the landing page.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {highlights.map((item) => (
              <div
                key={item.id}
                className={`bg-white rounded-xl border p-3 space-y-3 ${
                  item.is_active ? 'border-stone-200' : 'border-stone-200 opacity-75'
                }`}
              >
                <div className="relative aspect-[4/3] rounded-lg overflow-hidden bg-stone-100 border border-stone-200">
                  <img
                    src={item.image_url}
                    alt={item.alt_text}
                    className={`w-full h-full object-cover ${item.object_position || 'object-center'}`}
                  />
                  <span
                    className={`absolute top-2 left-2 px-2 py-0.5 rounded text-[11px] font-semibold border ${
                      item.is_active
                        ? 'bg-emerald-50/95 text-emerald-800 border-emerald-200'
                        : 'bg-stone-100/95 text-slate-600 border-stone-300'
                    }`}
                  >
                    {item.is_active ? 'Visible' : 'Hidden'}
                  </span>
                </div>

                <div className="text-xs text-slate-600 truncate" title={item.alt_text}>
                  {item.alt_text}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-stone-100">
                  <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs font-semibold text-slate-700 hover:bg-stone-50 cursor-pointer">
                    <RefreshCw className={`w-3.5 h-3.5 ${replacingId === item.id ? 'animate-spin' : ''}`} />
                    {replacingId === item.id ? 'Replacing...' : 'Change Photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={replacingId === item.id}
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        handleReplaceImage(item.id, file);
                      }}
                    />
                  </label>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(item)}
                      title={item.is_active ? 'Hide from landing page' : 'Show on landing page'}
                      aria-label={item.is_active ? 'Hide photo' : 'Show photo'}
                      className="p-1.5 rounded-lg border border-stone-200 text-slate-600 hover:bg-stone-50"
                    >
                      {item.is_active ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingItem({ ...item })}
                      title="Edit photo details"
                      aria-label="Edit photo details"
                      className="p-1.5 rounded-lg border border-stone-200 text-slate-600 hover:bg-stone-50"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDelete(item)}
                      title="Delete photo"
                      aria-label="Delete photo"
                      className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(editingItem)}
        onClose={() => setEditingItem(null)}
        eyebrow="Slideshow Photo"
        title="Edit Photo Details"
        maxWidth="max-w-md"
      >
        {editingItem && (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="aspect-[4/3] rounded-lg overflow-hidden border border-stone-200 bg-stone-100">
              <img
                src={editingItem.image_url}
                alt={editingItem.alt_text}
                className={`w-full h-full object-cover ${editingItem.object_position || 'object-center'}`}
              />
            </div>

            <div>
              <label htmlFor="edit-highlight-alt" className="block text-xs font-medium text-slate-600 mb-1">
                Image Description
              </label>
              <input
                id="edit-highlight-alt"
                required
                maxLength={255}
                value={editingItem.alt_text}
                onChange={(e) => setEditingItem({ ...editingItem, alt_text: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="edit-highlight-framing" className="block text-xs font-medium text-slate-600 mb-1">
                  Crop Framing
                </label>
                <select
                  id="edit-highlight-framing"
                  value={editingItem.object_position}
                  onChange={(e) => setEditingItem({ ...editingItem, object_position: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                >
                  {FRAMING_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="edit-highlight-order" className="block text-xs font-medium text-slate-600 mb-1">
                  Order
                </label>
                <input
                  id="edit-highlight-order"
                  type="number"
                  min={0}
                  value={editingItem.sort_order}
                  onChange={(e) => setEditingItem({ ...editingItem, sort_order: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(editingItem.is_active)}
                onChange={(e) => setEditingItem({ ...editingItem, is_active: e.target.checked })}
              />
              Visible on landing slideshow
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-4 py-2 text-sm rounded-lg border border-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-4 py-2 text-sm rounded-lg bg-crimson-800 text-white font-semibold disabled:opacity-50"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
