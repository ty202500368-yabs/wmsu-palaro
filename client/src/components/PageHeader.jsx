/**
 * Institutional page masthead used across subpages for consistent hierarchy.
 */
export default function PageHeader({ eyebrow, title, description, actions, children }) {
  return (
    <header className="bg-white rounded-xl border border-stone-200 border-l-4 border-l-crimson-800 px-5 py-5 sm:px-7 sm:py-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          {eyebrow && (
            <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-crimson-800">
              {eyebrow}
            </div>
          )}
          <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {title}
          </h1>
          {description && (
            <p className="text-sm text-slate-600 leading-relaxed">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
      </div>
      {children && <div className="mt-4 pt-4 border-t border-stone-100">{children}</div>}
    </header>
  );
}
