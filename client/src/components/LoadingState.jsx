export function SkeletonGrid({ count = 4, columns = 'grid-cols-1 md:grid-cols-2' }) {
  return (
    <div className={`grid ${columns} gap-4`} role="status" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white rounded-xl border border-stone-200 p-5 space-y-3 animate-pulse">
          <div className="flex items-center justify-between gap-3">
            <div className="h-3 w-28 bg-stone-200 rounded" />
            <div className="h-5 w-16 bg-stone-200 rounded-full" />
          </div>
          <div className="h-5 w-3/4 bg-stone-200 rounded" />
          <div className="h-3 w-1/2 bg-stone-100 rounded" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div role="status" className="bg-white rounded-xl border border-stone-200 px-6 py-12 text-center space-y-2.5">
      {Icon && <Icon className="w-9 h-9 text-stone-300 mx-auto" strokeWidth={1.75} />}
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      {description && <p className="text-sm text-slate-500 max-w-md mx-auto">{description}</p>}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
