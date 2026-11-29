const STYLES = {
  scheduled: 'bg-sky-100 text-sky-800 border-sky-200',
  ongoing: 'bg-amber-100 text-amber-800 border-amber-200 animate-pulse',
  completed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  upcoming: 'bg-slate-100 text-slate-700 border-slate-200',
  pending: 'bg-amber-100 text-amber-800 border-amber-200',
  approved: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  active: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  rejected: 'bg-rose-100 text-rose-800 border-rose-200',
  inactive: 'bg-slate-200 text-slate-700 border-slate-300',
  maintenance: 'bg-amber-100 text-amber-800 border-amber-200',
  draft: 'bg-slate-100 text-slate-600 border-slate-200',
  published: 'bg-sky-100 text-sky-800 border-sky-200',
  open: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  closed: 'bg-slate-200 text-slate-700 border-slate-300',
  cancelled: 'bg-rose-100 text-rose-800 border-rose-200',
  approved_for_tryout: 'bg-sky-100 text-sky-800 border-sky-200',
  withdrawn: 'bg-slate-100 text-slate-500 border-slate-200',
  attended: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  absent: 'bg-rose-100 text-rose-700 border-rose-200',
  selected: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  not_selected: 'bg-rose-100 text-rose-800 border-rose-200',
};

export default function StatusBadge({ status }) {
  const style = STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${style}`}>
      {status}
    </span>
  );
}
