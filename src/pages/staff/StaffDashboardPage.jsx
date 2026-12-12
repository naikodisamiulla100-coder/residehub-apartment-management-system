import { useEffect, useState, useCallback } from 'react';
import { Search, Wrench, Paperclip, History, CheckCircle2, Clock } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { fetchMaintenanceRequests, updateMaintenanceStatus } from '../../services/api';
import { formatDateTime, formatDate, formatLabel } from '../../utils/validators';

const STAFF_ALLOWED_STATUSES = [
  { value: 'assigned', label: 'Assigned' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' }
];

export default function StaffDashboardPage() {
  const { profile } = useAuth();
  const { addToast } = useToast();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [selectedReq, setSelectedReq] = useState(null);
  const [manageOpen, setManageOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [form, setForm] = useState({ status: 'in_progress', resolution_notes: '' });
  const [submitting, setSubmitting] = useState(false);

  const loadAssigned = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchMaintenanceRequests({ role: 'staff', userId: profile.id });
      setRequests(data);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [profile.id, addToast]);

  useEffect(() => {
    loadAssigned();
  }, [loadAssigned]);

  const openUpdate = (req) => {
    setSelectedReq(req);
    setForm({
      status: ['assigned', 'in_progress', 'resolved'].includes(req.status) ? req.status : 'in_progress',
      resolution_notes: req.resolution_notes || ''
    });
    setManageOpen(true);
  };

  const handleSaveStatus = async (e) => {
    e.preventDefault();
    if (!selectedReq) return;
    setSubmitting(true);
    try {
      await updateMaintenanceStatus({
        requestId: selectedReq.id,
        previousStatus: selectedReq.status,
        newStatus: form.status,
        assignedStaff: selectedReq.assigned_staff || profile.full_name,
        assignedStaffId: profile.id,
        resolutionNotes: form.resolution_notes,
        updatedBy: profile.id
      });
      addToast('Complaint status updated.', 'success');
      setManageOpen(false);
      await loadAssigned();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = requests.filter((r) => {
    const q = search.toLowerCase();
    const matchesSearch =
      r.title.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q) ||
      (r.apartment?.unit_number || '').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const activeCount = requests.filter((r) => r.status !== 'resolved').length;
  const resolvedCount = requests.filter((r) => r.status === 'resolved').length;

  return (
    <DashboardLayout
      title="Staff Maintenance Portal"
      subtitle="View complaints assigned to you and record inspection or repair updates"
    >
      <div className="grid sm:grid-cols-3 gap-4 mb-6">
        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Assigned Complaints</span>
            <Wrench className="w-5 h-5 text-navy-900" />
          </div>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">{requests.length}</p>
          <p className="text-xs text-slate-500 mt-1">Total assigned tasks</p>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Open Tasks</span>
            <Clock className="w-5 h-5 text-amber-600" />
          </div>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">{activeCount}</p>
          <p className="text-xs text-slate-500 mt-1">Assigned or in progress</p>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Resolved by You</span>
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          </div>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">{resolvedCount}</p>
          <p className="text-xs text-slate-500 mt-1">Completed assignments</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-6">
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search assigned unit or title..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-field w-auto"
        >
          <option value="all">All Statuses</option>
          {STAFF_ALLOWED_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="card p-10 text-center text-sm text-slate-500">Loading assigned tasks...</div>
      ) : filtered.length === 0 ? (
        <div className="card p-12 text-center">
          <Wrench className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-800">No assigned complaints found</p>
          <p className="text-sm text-slate-500 mt-1">
            When an administrator assigns a maintenance ticket to your account, it appears here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((r) => (
            <div key={r.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-slate-900">{r.title}</h3>
                    <StatusBadge status={r.priority} />
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {formatLabel(r.category)} •{' '}
                    {r.apartment ? `Unit ${r.apartment.unit_number} (${r.apartment.block})` : 'Common Area'} •
                    Submitted {formatDateTime(r.created_at)}
                    {r.deadline_at ? ` • Due ${formatDate(r.deadline_at)}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openUpdate(r)}
                    className="btn-primary py-1.5 px-3 text-xs"
                  >
                    Update Status
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedReq(r);
                      setHistoryOpen(true);
                    }}
                    className="btn-secondary py-1.5 px-3 text-xs"
                  >
                    <History className="w-3.5 h-3.5" />
                    History
                  </button>
                </div>
              </div>

              <p className="text-sm text-slate-700 mt-3">{r.description}</p>

              {(r.resolution_notes || r.attachment_url) && (
                <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="text-slate-600">
                    {r.resolution_notes && (
                      <p>
                        <strong>Latest Work Notes:</strong> {r.resolution_notes}
                      </p>
                    )}
                  </div>
                  {r.attachment_url && (
                    <a
                      href={r.attachment_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-tealaccent-700 hover:underline"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                      View Photo
                    </a>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={manageOpen}
        onClose={() => setManageOpen(false)}
        title="Update Assigned Complaint"
      >
        {selectedReq && (
          <form onSubmit={handleSaveStatus} className="space-y-4">
            <p className="font-bold text-slate-900 text-sm">{selectedReq.title}</p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                className="input-field"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {STAFF_ALLOWED_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Work / Resolution Notes
              </label>
              <textarea
                rows={3}
                className="input-field"
                value={form.resolution_notes}
                onChange={(e) => setForm({ ...form, resolution_notes: e.target.value })}
                placeholder="Describe inspection findings or repair completed..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setManageOpen(false)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="btn-primary">
                {submitting ? 'Saving...' : 'Save Update'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        isOpen={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Complaint Update History"
      >
        {selectedReq && (
          <div className="space-y-3">
            <p className="text-sm font-bold text-slate-900">{selectedReq.title}</p>
            <ol className="space-y-3 border-l-2 border-slate-200 pl-4">
              {[...(selectedReq.updates || [])]
                .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
                .map((u) => (
                  <li key={u.id} className="text-sm">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={u.new_status} />
                      <span className="text-xs text-slate-400">{formatDateTime(u.created_at)}</span>
                    </div>
                    {u.notes && <p className="text-xs text-slate-700 mt-1">{u.notes}</p>}
                  </li>
                ))}
            </ol>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
