import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UploadCloud } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { createMaintenanceRequest } from '../../services/api';
import { MAINTENANCE_CATEGORIES } from '../../utils/validators';

export default function ResidentSubmitMaintenancePage() {
  const { profile, residentRecord } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: '',
    category: 'plumbing',
    priority: 'medium',
    description: ''
  });
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.title.trim().length < 3) {
      setError('Please enter a short descriptive complaint title (at least 3 characters).');
      return;
    }
    if (form.description.trim().length < 10) {
      setError('Please describe the issue in detail (at least 10 characters).');
      return;
    }

    setSubmitting(true);
    try {
      await createMaintenanceRequest({
        profile_id: profile.id,
        resident_id: residentRecord?.id || null,
        apartment_id: residentRecord?.apartment_id || null,
        title: form.title,
        category: form.category,
        priority: form.priority,
        description: form.description,
        attachmentFile
      });
      addToast('Maintenance request submitted successfully!', 'success');
      navigate('/resident/maintenance');
    } catch (err) {
      setError(err.message || 'Failed to submit maintenance request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="Submit Maintenance Request"
      subtitle="Report plumbing, electrical, lift, security, or common-area issues"
    >
      <div className="card p-6 sm:p-8 max-w-2xl">
        {residentRecord?.apartment && (
          <div className="mb-5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
            Submitting for{' '}
            <strong>
              Unit {residentRecord.apartment.unit_number} ({residentRecord.apartment.block})
            </strong>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Complaint Title *
            </label>
            <input
              type="text"
              required
              className="input-field"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Kitchen sink pipe leaking"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Category *</label>
              <select
                className="input-field"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {MAINTENANCE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Priority *</label>
              <select
                className="input-field"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Detailed Description *
            </label>
            <textarea
              rows={4}
              required
              className="input-field"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe the location, symptoms, and convenient technician visit times..."
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Optional Photo / Image Attachment
            </label>
            <label className="flex items-center gap-3 p-3.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer">
              <UploadCloud className="w-5 h-5 text-tealaccent-600 shrink-0" />
              <span className="text-xs text-slate-600">
                {attachmentFile ? attachmentFile.name : 'Choose an image file (PNG, JPG, WebP)'}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/resident/maintenance')}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-teal">
              {submitting ? 'Submitting...' : 'Submit Maintenance Request'}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
