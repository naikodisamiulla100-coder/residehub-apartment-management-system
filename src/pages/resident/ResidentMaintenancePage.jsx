import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Search, Wrench, Paperclip, History, RotateCcw, Star } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  fetchMaintenanceRequests,
  reopenMaintenanceRequest,
  submitComplaintFeedback
} from '../../services/api';
import {
  MAINTENANCE_CATEGORIES,
  MAINTENANCE_STATUSES,
  formatDateTime,
  formatLabel
} from '../../utils/validators';

export default function ResidentMaintenancePage() {
  const { profile } = useAuth();
  const { addToast } = useToast();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [historyReq, setHistoryReq] = useState(null);
  const [reopenReq, setReopenReq] = useState(null);
  const [reopenReason, setReopenReason] = useState('');
  const [feedbackReq, setFeedbackReq] = useState(null);
  const [rating, setRating] = useState(5);
  const [feedbackText, setFeedbackText] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);

  const handleReopenSubmit = async (e) => {
    e.preventDefault();
    if (!reopenReq || reopenReason.trim().length < 5) {
      addToast('Please provide a short reason (at least 5 characters) for reopening.', 'error');
      return;
    }
    setSubmittingAction(true);
    try {
      await reopenMaintenanceRequest({
        requestId: reopenReq.id,
        previousStatus: reopenReq.status,
        reason: reopenReason,
        updatedBy: profile.id,
        currentReopenedCount: reopenReq.reopened_count || 0
      });
      addToast('Complaint reopened and escalated to administration.', 'success');
      setReopenReq(null);
      setReopenReason('');
      await loadRequests();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    if (!feedbackReq) return;
    setSubmittingAction(true);
    try {
      await submitComplaintFeedback({
        requestId: feedbackReq.id,
        rating,
        feedback: feedbackText,
        updatedBy: profile.id
      });
      addToast('Thank you! Your resolution feedback has been saved.', 'success');
      setFeedbackReq(null);
      setFeedbackText('');
      setRating(5);
      await loadRequests();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmittingAction(false);
    }
  };

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchMaintenanceRequests({ isAdmin: false, userId: profile.id });
      setRequests(data);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [profile.id, addToast]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const filtered = requests.filter((r) => {
    const q = search.toLowerCase();
    const matchesSearch =
      r.title.toLowerCase().includes(q) || r.description.toLowerCase().includes(q);
    const matchesCat = categoryFilter === 'all' || r.category === categoryFilter;
    const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
    return matchesSearch && matchesCat && matchesStatus;
  });

  return (
    <DashboardLayout
      title="My Maintenance Requests"
      subtitle="Track live complaint status, assigned staff, and resolution updates"
      actions={
        <Link to="/resident/maintenance/new" className="btn-teal">
          <PlusCircle className="w-4 h-4" />
          New Request
        </Link>
      }
    >
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search my requests..."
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

      {loading ? (
        <div className="card p-10 text-center text-sm text-slate-500">Loading your requests...</div>
      ) : filtered.length === 0 ? (
        <div className="card p-12 text-center">
          <Wrench className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-800">No maintenance requests found</p>
          <Link to="/resident/maintenance/new" className="btn-teal mt-4 inline-flex">
            Submit Your First Request
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((r) => (
            <div key={r.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-900 text-base">{r.title}</h3>
                    <StatusBadge status={r.priority} />
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {formatLabel(r.category)} • Submitted {formatDateTime(r.created_at)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {r.status === 'resolved' && !r.satisfaction_rating && (
                    <button
                      type="button"
                      onClick={() => {
                        setFeedbackReq(r);
                        setRating(5);
                        setFeedbackText('');
                      }}
                      className="btn-teal py-1.5 px-3 text-xs"
                    >
                      <Star className="w-3.5 h-3.5" />
                      Rate Feedback
                    </button>
                  )}
                  {r.status === 'resolved' && (
                    <button
                      type="button"
                      onClick={() => {
                        setReopenReq(r);
                        setReopenReason('');
                      }}
                      className="btn-secondary py-1.5 px-3 text-xs"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reopen
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setHistoryReq(r)}
                    className="btn-secondary py-1.5 px-3 text-xs"
                  >
                    <History className="w-3.5 h-3.5" />
                    Track History
                  </button>
                </div>
              </div>

              <p className="text-sm text-slate-700 mt-3">{r.description}</p>

              {(r.assigned_staff || r.resolution_notes || r.attachment_url || r.satisfaction_rating) && (
                <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="space-y-1 text-slate-600">
                    {r.assigned_staff && (
                      <p>
                        <strong>Assigned Staff:</strong> {r.assigned_staff}
                      </p>
                    )}
                    {r.resolution_notes && (
                      <p>
                        <strong>Admin / Staff Notes:</strong> {r.resolution_notes}
                      </p>
                    )}
                    {r.satisfaction_rating && (
                      <p className="text-amber-700 font-semibold">
                        Your Feedback: {r.satisfaction_rating}/5
                        {r.resident_feedback ? ` — "${r.resident_feedback}"` : ''}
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
                      View Attached Photo
                    </a>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={Boolean(historyReq)}
        onClose={() => setHistoryReq(null)}
        title="Complaint Status Timeline"
      >
        {historyReq && (
          <div className="space-y-4">
            <p className="font-bold text-slate-900">{historyReq.title}</p>
            {(historyReq.updates || []).length === 0 ? (
              <p className="text-sm text-slate-500">Awaiting initial review from administration.</p>
            ) : (
              <ol className="space-y-3 border-l-2 border-slate-200 pl-4">
                {[...historyReq.updates]
                  .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
                  .map((u) => (
                    <li key={u.id} className="text-sm">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={u.new_status} />
                        <span className="text-xs text-slate-400">{formatDateTime(u.created_at)}</span>
                      </div>
                      {u.assigned_staff && (
                        <p className="text-xs text-slate-600 mt-1">Assigned: {u.assigned_staff}</p>
                      )}
                      {u.notes && <p className="text-xs text-slate-700 mt-1">{u.notes}</p>}
                    </li>
                  ))}
              </ol>
            )}
          </div>
        )}
      </Modal>

      {/* Reopen Complaint Modal */}
      <Modal
        isOpen={Boolean(reopenReq)}
        onClose={() => setReopenReq(null)}
        title="Reopen Resolved Complaint"
      >
        {reopenReq && (
          <form onSubmit={handleReopenSubmit} className="space-y-4">
            <p className="text-sm text-slate-700">
              Reopening <strong>{reopenReq.title}</strong> notifies the administrator to schedule a follow-up check.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Reason for Reopening *
              </label>
              <textarea
                rows={3}
                required
                className="input-field"
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder="Explain what issue still persists..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReopenReq(null)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={submittingAction} className="btn-primary">
                {submittingAction ? 'Reopening...' : 'Confirm Reopen'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Resolution Satisfaction Feedback Modal */}
      <Modal
        isOpen={Boolean(feedbackReq)}
        onClose={() => setFeedbackReq(null)}
        title="Rate Resolution Quality"
      >
        {feedbackReq && (
          <form onSubmit={handleFeedbackSubmit} className="space-y-4">
            <p className="text-sm font-semibold text-slate-900">{feedbackReq.title}</p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Satisfaction Rating *
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setRating(num)}
                    className={`px-3 py-1.5 rounded-lg border text-sm font-semibold transition ${
                      rating === num
                        ? 'bg-tealaccent-600 text-white border-tealaccent-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {num} ★
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Comments (Optional)
              </label>
              <textarea
                rows={3}
                className="input-field"
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                placeholder="Share how well the technician resolved the issue..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setFeedbackReq(null)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={submittingAction} className="btn-teal">
                {submittingAction ? 'Submitting...' : 'Submit Feedback'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </DashboardLayout>
  );
}
