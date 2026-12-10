import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/**
 * Accessible dialog wrapper with Escape dismissal, backdrop click, and focus return.
 */
export default function Modal({ open, onClose, title, subtitle, eyebrow, maxWidth = 'max-w-lg', children }) {
  const closeRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const prevActive = document.activeElement;
    closeRef.current?.focus();

    function handleKeyDown(e) {
      if (e.key === 'Escape') onCloseRef.current?.();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (prevActive instanceof HTMLElement) prevActive.focus();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-4 z-50"
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Dialog'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCloseRef.current?.();
      }}
    >
      <div className={`bg-white rounded-xl border border-stone-200 ${maxWidth} w-full p-6 sm:p-7 shadow-xl max-h-[88vh] overflow-y-auto space-y-4`}>
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            {eyebrow && (
              <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-crimson-800">
                {eyebrow}
              </div>
            )}
            {title && (
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
                {title}
              </h2>
            )}
            {subtitle && <div className="text-xs text-slate-500">{subtitle}</div>}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={() => onCloseRef.current?.()}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-stone-100 transition shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}
