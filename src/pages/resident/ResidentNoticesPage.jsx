import { useEffect, useState, useCallback } from 'react';
import { Search, Megaphone, Star, Paperclip } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import { useToast } from '../../context/ToastContext';
import { fetchNotices } from '../../services/api';
import { NOTICE_CATEGORIES, formatDate, formatLabel } from '../../utils/validators';

export default function ResidentNoticesPage() {
  const { addToast } = useToast();
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const loadNotices = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchNotices({ onlyPublished: true });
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

  const filtered = notices.filter((n) => {
    const q = search.toLowerCase();
    const matchesSearch =
      n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q);
    const matchesCategory = categoryFilter === 'all' || n.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  return (
    <DashboardLayout
      title="Community Notices"
      subtitle="Stay updated with official apartment announcements, schedules, and events"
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
          <p className="font-semibold text-slate-800">No announcements available</p>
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
                  {n.is_important && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                      <Star className="w-3 h-3 fill-red-600" />
                      Important
                    </span>
                  )}
                </div>
                <h3 className="font-bold text-slate-900 text-base">{n.title}</h3>
                <p className="text-sm text-slate-600 mt-2 whitespace-pre-line">{n.content}</p>
                {n.attachment_url && (
                  <a
                    href={n.attachment_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-tealaccent-700 hover:underline mt-3"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    {n.attachment_name || 'Download Attachment'}
                  </a>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-400">
                Published {formatDate(n.publish_date)}
                {n.expires_at ? ` • Valid until ${formatDate(n.expires_at)}` : ''}
              </div>
            </article>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
