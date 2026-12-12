import { useEffect, useState, useCallback } from 'react';
import { Plus, Search, Megaphone, Edit2, Trash2, Paperclip, Star } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { fetchNotices, createNotice, updateNotice, deleteNotice } from '../../services/api';
import { NOTICE_CATEGORIES, formatDate, formatLabel } from '../../utils/validators';

const INITIAL_FORM = {
  title: '',
  content: '',
  category: 'general',
  is_important: false,
  is_published: true,
  publish_date: new Date().toISOString().slice(0, 10),
  expires_at: ''
};

export default function AdminNoticesPage() {
  const { profile } = useAuth();
  const { addToast } = useToast();

  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const loadNotices = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchNotices({ onlyPublished: false });
      setNotices(data);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadNotices();
  }, [loadNotices]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      ...INITIAL_FORM,
      publish_date: new Date().toISOString().slice(0, 10)
    });
    setAttachmentFile(null);
    setModalOpen(true);
  };

  const openEdit = (notice) => {
    setEditing(notice);
    setForm({
      title: notice.title,
      content: notice.content,
      category: notice.category,
      is_important: Boolean(notice.is_important),
      is_published: Boolean(notice.is_published),
      publish_date: notice.publish_date || new Date().toISOString().slice(0, 10),
      expires_at: notice.expires_at || ''
    });
    setAttachmentFile(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (form.title.trim().length < 3 || form.content.trim().length < 5) {
      addToast('Please provide a valid title and notice content.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: form.title.trim(),
        content: form.content.trim(),
        category: form.category,
        is_important: form.is_important,
        is_published: form.is_published,
        publish_date: form.publish_date,
        expires_at: form.expires_at || null,
        author_id: profile.id
      };

      if (editing) {
        await updateNotice(editing.id, payload, attachmentFile);
        addToast('Announcement updated.', 'success');
      } else {
        await createNotice(payload, attachmentFile);
        addToast(
          payload.is_published ? 'Notice published and residents notified.' : 'Draft notice saved.',
          'success'
        );
      }
      setModalOpen(false);
      await loadNotices();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePublish = async (notice) => {
    try {
      await updateNotice(notice.id, { is_published: !notice.is_published });
      addToast(notice.is_published ? 'Moved to drafts.' : 'Notice published!', 'success');
      await loadNotices();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDelete = async (notice) => {
    if (!window.confirm(`Delete announcement "${notice.title}"?`)) return;
    try {
      await deleteNotice(notice.id);
      addToast('Announcement deleted.', 'success');
      await loadNotices();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const filtered = notices.filter((n) => {
    const q = search.toLowerCase();
    const matchesSearch =
      n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q);
    const matchesCategory = categoryFilter === 'all' || n.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  return (
    <DashboardLayout
      title="Notice & Announcement Management"
      subtitle="Publish community updates, urgent alerts, and supporting documents"
      actions={
        <button type="button" onClick={openAdd} className="btn-teal">
          <Plus className="w-4 h-4" />
          Create Announcement
        </button>
      }
    >
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search announcements..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="input-field w-auto"
        >
          <option value="all">All Categories</option>
          {NOTICE_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="card p-10 text-center text-sm text-slate-500">Loading notices...</div>
      ) : filtered.length === 0 ? (
        <div className="card p-12 text-center">
          <Megaphone className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-800">No announcements found</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((n) => (
            <article
              key={n.id}
              className={`card p-5 flex flex-col justify-between ${
                n.is_important ? 'border-l-4 border-l-red-500' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                    {formatLabel(n.category)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {n.is_important && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                        <Star className="w-3 h-3 fill-red-600" />
                        Important
                      </span>
                    )}
                    <StatusBadge status={n.is_published ? 'active' : 'inactive'} />
                  </div>
                </div>

                <h3 className="font-bold text-slate-900 text-base">{n.title}</h3>
                <p className="text-sm text-slate-600 mt-2 whitespace-pre-line line-clamp-4">{n.content}</p>

                {n.attachment_url && (
                  <a
                    href={n.attachment_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-tealaccent-700 hover:underline mt-3"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    {n.attachment_name || 'View Attachment'}
                  </a>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <span className="text-xs text-slate-400">
                  {formatDate(n.publish_date)}
                  {n.expires_at ? ` • Exp ${formatDate(n.expires_at)}` : ''}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleTogglePublish(n)}
                    className="btn-secondary py-1 px-2 text-xs"
                  >
                    {n.is_published ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(n)}
                    className="btn-secondary py-1 px-2 text-xs"
                    title="Edit"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(n)}
                    className="btn-danger py-1 px-2 text-xs"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Announcement' : 'Create Announcement'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              required
              className="input-field"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Water Supply Maintenance"
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                className="input-field"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {NOTICE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Publish Date *</label>
              <input
                type="date"
                required
                className="input-field"
                value={form.publish_date}
                onChange={(e) => setForm({ ...form, publish_date: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Expires On</label>
              <input
                type="date"
                className="input-field"
                value={form.expires_at}
                onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Announcement Content *</label>
            <textarea
              rows={4}
              required
              className="input-field"
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder="Write clear details for residents..."
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Supporting Image / Document (Supabase Storage)
            </label>
            <input
              type="file"
              accept="image/*,.pdf,.doc,.docx"
              onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:text-slate-700 file:font-semibold hover:file:bg-slate-200"
            />
          </div>

          <div className="flex flex-wrap gap-5 pt-1">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.is_important}
                onChange={(e) => setForm({ ...form, is_important: e.target.checked })}
                className="rounded border-slate-300"
              />
              Mark as Important
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.is_published}
                onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                className="rounded border-slate-300"
              />
              Publish Immediately
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Saving...' : editing ? 'Save Changes' : 'Save Announcement'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
