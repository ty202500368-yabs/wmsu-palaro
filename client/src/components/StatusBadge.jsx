const STYLES = {
  scheduled: 'bg-sky-50 text-sky-800 border-sky-200',
  ongoing: 'bg-amber-50 text-amber-900 border-amber-300',
  completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  upcoming: 'bg-stone-100 text-slate-700 border-stone-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-800 border-rose-200',
  inactive: 'bg-stone-100 text-slate-600 border-stone-300',
  maintenance: 'bg-amber-50 text-amber-800 border-amber-200',
  draft: 'bg-stone-100 text-slate-600 border-stone-200',
  published: 'bg-sky-50 text-sky-800 border-sky-200',
  open: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  closed: 'bg-stone-100 text-slate-700 border-stone-300',
  cancelled: 'bg-rose-50 text-rose-800 border-rose-200',
  approved_for_tryout: 'bg-sky-50 text-sky-800 border-sky-200',
  withdrawn: 'bg-stone-100 text-slate-500 border-stone-200',
  attended: 'bg-sky-50 text-sky-800 border-sky-200',
  absent: 'bg-rose-50 text-rose-700 border-rose-200',
  selected: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  not_selected: 'bg-rose-50 text-rose-800 border-rose-200',
};

export default function StatusBadge({ status }) {
  const style = STYLES[status] || 'bg-stone-100 text-slate-700 border-stone-200';
  const label = String(status || '').replace(/_/g, ' ');
  const isLive = status === 'ongoing';

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold border capitalize tracking-wide ${style}`}>
      {isLive && <span className="w-1.5 h-1.5 rounded-full bg-amber-600 shrink-0" aria-hidden="true" />}
      {label}
    </span>
  );
}
