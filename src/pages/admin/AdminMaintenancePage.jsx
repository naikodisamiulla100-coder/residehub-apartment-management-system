import { useEffect, useState, useCallback } from 'react';
import { Search, Wrench, Paperclip, History, Trash2 } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  fetchMaintenanceRequests,
  fetchStaffProfiles,
  updateMaintenanceStatus,
  deleteMaintenanceRequest
} from '../../services/api';
import {
  MAINTENANCE_CATEGORIES,
  MAINTENANCE_STATUSES,
  MAINTENANCE_WORKFLOW_STATUSES,
  formatDateTime,
  formatDate,
  formatLabel
} from '../../utils/validators';

export default function AdminMaintenancePage() {
  const { profile } = useAuth();
  const { addToast } = useToast();

  const [requests, setRequests] = useState([]);
  const [staffMembers, setStaffMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [selectedReq, setSelectedReq] = useState(null);
  const [manageOpen, setManageOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [updateForm, setUpdateForm] = useState({
    status: 'submitted',
    assigned_staff_id: '',
    assigned_staff: '',
    deadline_at: '',
    resolution_notes: ''
  });
  const [submitting, setSubmitting] = useState(false);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const [data, staffList] = await Promise.all([
        fetchMaintenanceRequests({ isAdmin: true, userId: profile.id }),
        fetchStaffProfiles().catch(() => [])
      ]);
      setRequests(data);
      setStaffMembers(staffList);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [profile.id, addToast]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const openManageModal = (req) => {
    setSelectedReq(req);
    setUpdateForm({
      status: req.status,
      assigned_staff_id: req.assigned_staff_id || '',
      assigned_staff: req.assigned_staff || '',
      deadline_at: req.deadline_at ? req.deadline_at.slice(0, 10) : '',
      resolution_notes: req.resolution_notes || ''
    });
    setManageOpen(true);
  };

  const openHistoryModal = (req) => {
    setSelectedReq(req);
    setHistoryOpen(true);
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!selectedReq) return;
    setSubmitting(true);
    try {
      await updateMaintenanceStatus({
        requestId: selectedReq.id,
        previousStatus: selectedReq.status,
        newStatus: updateForm.status,
        assignedStaff: updateForm.assigned_staff,
        assignedStaffId: updateForm.assigned_staff_id || null,
        deadlineAt: updateForm.deadline_at ? `${updateForm.deadline_at}T18:00:00Z` : null,
        resolutionNotes: updateForm.resolution_notes,
        updatedBy: profile.id
      });
      addToast('Maintenance ticket updated and notified.', 'success');
      setManageOpen(false);
      await loadRequests();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (req) => {
    if (!window.confirm(`Delete maintenance request "${req.title}"?`)) return;
    try {
      await deleteMaintenanceRequest(req.id);
      addToast('Maintenance request deleted.', 'success');
      await loadRequests();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const filtered = requests.filter((r) => {
    const q = search.toLowerCase();
    const matchesSearch =
      r.title.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q) ||
      (r.profile?.full_name || '').toLowerCase().includes(q) ||
      (r.apartment?.unit_number || '').toLowerCase().includes(q);
    const matchesCategory = categoryFilter === 'all' || r.category === categoryFilter;
    const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
    return matchesSearch && matchesCategory && matchesStatus;
  });

  return (
    <DashboardLayout
      title="Maintenance Management"
      subtitle="Review resident complaints, assign maintenance staff, and track resolution history"
    >
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search issue, unit, resident..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="input-field w-auto"
        >
          <option value="all">All Categories</option>
          {MAINTENANCE_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-field w-auto"
        >
          <option value="all">All Statuses</option>
          {MAINTENANCE_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading maintenance requests...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Wrench className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="font-semibold text-slate-800">No maintenance requests found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Complaint</th>
                  <th className="px-4 py-3">Resident / Unit</th>
                  <th className="px-4 py-3">Priority &amp; Status</th>
                  <th className="px-4 py-3">Assigned Staff</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 max-w-xs">
                      <p className="font-semibold text-slate-900">{r.title}</p>
                      <p className="text-xs text-tealaccent-700 font-medium">{formatLabel(r.category)}</p>
                      <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">{r.description}</p>
                      {r.attachment_url && (
                        <a
                          href={r.attachment_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline mt-1"
                        >
                          <Paperclip className="w-3 h-3" />
                          View Attachment
                        </a>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{r.profile?.full_name || 'Resident'}</p>
                      <p className="text-xs text-slate-500">{r.apartment?.unit_number || 'Unassigned'}</p>
                    </td>
                    <td className="px-4 py-3 space-y-1">
                      <div>
                        <StatusBadge status={r.priority} />
                      </div>
                      <div>
                        <StatusBadge status={r.status} />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {r.assigned_staff || <span className="text-slate-400">Unassigned</span>}
                      {r.deadline_at && (
                        <p className="text-slate-500 mt-0.5">Due: {formatDate(r.deadline_at)}</p>
                      )}
                      {r.resolution_notes && (
                        <p className="text-slate-500 mt-1 line-clamp-2">{r.resolution_notes}</p>
                      )}
                      {r.satisfaction_rating && (
                        <p className="text-amber-700 font-semibold mt-1">
                          Feedback: {r.satisfaction_rating}/5
                          {r.resident_feedback ? ` — "${r.resident_feedback}"` : ''}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(r.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openManageModal(r)}
                          className="btn-primary py-1.5 px-3 text-xs"
                        >
                          Update
                        </button>
                        <button
                          type="button"
                          onClick={() => openHistoryModal(r)}
                          className="btn-secondary py-1.5 px-2.5 text-xs"
                          title="View update history"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(r)}
                          className="btn-danger py-1.5 px-2.5 text-xs"
                          title="Delete request"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Update Status Modal */}
      <Modal
        isOpen={manageOpen}
        onClose={() => setManageOpen(false)}
        title="Update Maintenance Request"
      >
        {selectedReq && (
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-sm">
              <p className="font-bold text-slate-900">{selectedReq.title}</p>
              <p className="text-xs text-slate-600 mt-1">{selectedReq.description}</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                className="input-field"
                value={updateForm.status}
                onChange={(e) => setUpdateForm({ ...updateForm, status: e.target.value })}
              >
                {MAINTENANCE_WORKFLOW_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
                {!MAINTENANCE_WORKFLOW_STATUSES.some((s) => s.value === updateForm.status) && (
                  <option value={updateForm.status}>{formatLabel(updateForm.status)}</option>
                )}
              </select>
            </div>

            {staffMembers.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assign Registered Staff Account
                </label>
                <select
                  className="input-field"
                  value={updateForm.assigned_staff_id}
                  onChange={(e) => {
                    const staffId = e.target.value;
                    const chosen = staffMembers.find((s) => s.id === staffId);
                    const autoStatus =
                      staffId && ['submitted', 'pending', 'under_review'].includes(updateForm.status)
                        ? 'assigned'
                        : updateForm.status;
                    setUpdateForm({
                      ...updateForm,
                      assigned_staff_id: staffId,
                      assigned_staff: chosen ? chosen.full_name : updateForm.assigned_staff,
                      status: autoStatus
                    });
                  }}
                >
                  <option value="">-- Select Registered Staff (Optional) --</option>
                  {staffMembers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.email})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Staff Display Name / Technician
                </label>
                <input
                  type="text"
                  className="input-field"
                  value={updateForm.assigned_staff}
                  onChange={(e) => setUpdateForm({ ...updateForm, assigned_staff: e.target.value })}
                  placeholder="e.g., Ramesh (Plumber)"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Deadline (Optional)
                </label>
                <input
                  type="date"
                  className="input-field"
                  value={updateForm.deadline_at}
                  onChange={(e) => setUpdateForm({ ...updateForm, deadline_at: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Resolution / Work Notes
              </label>
              <textarea
                rows={3}
                className="input-field"
                value={updateForm.resolution_notes}
                onChange={(e) => setUpdateForm({ ...updateForm, resolution_notes: e.target.value })}
                placeholder="Add inspection findings, scheduled visit time, or resolution details..."
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setManageOpen(false)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="btn-primary">
                {submitting ? 'Updating...' : 'Save Update'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Request History Modal */}
      <Modal
        isOpen={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Request Status History"
      >
        {selectedReq && (
          <div className="space-y-4">
            <p className="text-sm font-bold text-slate-900">{selectedReq.title}</p>
            {(selectedReq.updates || []).length === 0 ? (
              <p className="text-sm text-slate-500">No update history recorded yet.</p>
            ) : (
              <ol className="space-y-3 border-l-2 border-slate-200 pl-4">
                {[...selectedReq.updates]
                  .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
                  .map((u) => (
                    <li key={u.id} className="text-sm">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={u.new_status} />
                        <span className="text-xs text-slate-400">{formatDateTime(u.created_at)}</span>
                      </div>
                      {u.assigned_staff && (
                        <p className="text-xs text-slate-600 mt-1">Staff: {u.assigned_staff}</p>
                      )}
                      {u.notes && <p className="text-xs text-slate-700 mt-1">{u.notes}</p>}
                    </li>
                  ))}
              </ol>
            )}
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
