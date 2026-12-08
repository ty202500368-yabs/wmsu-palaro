import { useId, useRef, useState } from 'react';
import { CheckCircle2, ExternalLink, FileText, Upload } from 'lucide-react';
import { api } from '../api/client';
import StatusBadge from './StatusBadge';

const ALLOWED_COR_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
const MAX_COR_BYTES = 5 * 1024 * 1024;

function isViewableCorPath(corUrl) {
  return typeof corUrl === 'string' && (corUrl.startsWith('/api/uploads/') || /^https?:\/\//i.test(corUrl));
}

export default function CorUploader({ corUrl, corVerified, onUploaded, className = '' }) {
  const inputId = useId();
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setNotice('');

    if (!ALLOWED_COR_TYPES.has(file.type)) {
      setError('Unsupported file format. Please upload a PDF, JPG, PNG, or WebP file.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_COR_BYTES) {
      setError('COR file size must be 5 MB or less.');
      e.target.value = '';
      return;
    }

    setUploading(true);
    try {
      const res = await api.uploadFile('/auth/cor', file);
      onUploaded?.(res.cor);
      setNotice('COR file uploaded and submitted for College Admin verification.');
    } catch (err) {
      setError(err.message || 'Failed to upload COR file.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className={`space-y-3 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
          <FileText className="w-4 h-4 text-crimson-800" /> Certificate of Registration (COR)
        </div>
        {corVerified ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5" /> Verified
          </span>
        ) : corUrl ? (
          <StatusBadge status="pending" />
        ) : (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-stone-100 text-slate-600 border border-stone-200">
            Not Submitted
          </span>
        )}
      </div>

      {error && (
        <div role="alert" className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs">
          {notice}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-600 space-y-0.5">
          {corUrl ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-slate-700">Current COR on file</span>
              {isViewableCorPath(corUrl) && (
                <a
                  href={corUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-crimson-800 hover:text-crimson-700 underline-offset-2 hover:underline"
                >
                  View COR <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          ) : (
            <span>No COR uploaded yet.</span>
          )}
          <div className="text-[11px] text-slate-500">Accepted formats: PDF, JPG, PNG, or WebP (max 5 MB).</div>
        </div>

        <div>
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept=".pdf,application/pdf,image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            disabled={uploading}
            className="sr-only"
          />
          <label
            htmlFor={inputId}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition cursor-pointer ${
              uploading
                ? 'bg-stone-300 text-slate-600 cursor-not-allowed'
                : 'bg-crimson-800 text-white hover:bg-crimson-700'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            {uploading ? 'Uploading...' : corUrl ? 'Replace COR File' : 'Upload COR File'}
          </label>
        </div>
      </div>
    </div>
  );
}
