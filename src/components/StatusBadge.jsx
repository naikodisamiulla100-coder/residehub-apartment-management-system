import { formatLabel } from '../utils/validators';

const BADGE_MAP = {
  occupied: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  completed: 'bg-teal-50 text-teal-700 border-teal-200',
  accepted: 'bg-teal-50 text-teal-700 border-teal-200',
  operational: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  owner: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  tenant: 'bg-sky-50 text-sky-700 border-sky-200',
  staff: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  submitted: 'bg-slate-100 text-slate-700 border-slate-300',
  under_review: 'bg-amber-50 text-amber-700 border-amber-200',
  assigned: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  reopened: 'bg-purple-50 text-purple-700 border-purple-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  maintenance: 'bg-amber-50 text-amber-700 border-amber-200',
  needs_inspection: 'bg-orange-50 text-orange-700 border-orange-200',
  under_maintenance: 'bg-blue-50 text-blue-700 border-blue-200',
  out_of_service: 'bg-red-50 text-red-700 border-red-200',
  rule_based: 'bg-slate-100 text-slate-700 border-slate-200',
  ai: 'bg-teal-50 text-teal-700 border-teal-200',
  medium: 'bg-amber-50 text-amber-700 border-amber-200',
  in_progress: 'bg-blue-50 text-blue-700 border-blue-200',
  vacant: 'bg-sky-50 text-sky-700 border-sky-200',
  low: 'bg-slate-100 text-slate-700 border-slate-200',
  high: 'bg-orange-50 text-orange-700 border-orange-200',
  urgent: 'bg-red-50 text-red-700 border-red-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
  cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
  closed: 'bg-red-50 text-red-700 border-red-200',
  inactive: 'bg-slate-100 text-slate-600 border-slate-200'
};

export default function StatusBadge({ status }) {
  const key = String(status || '').toLowerCase();
  const classes = BADGE_MAP[key] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${classes}`}>
      {formatLabel(status)}
    </span>
  );
}
