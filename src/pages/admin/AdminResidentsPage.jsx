import { useEffect, useState, useCallback } from 'react';
import { Plus, Search, Users, Edit2, Trash2, UserX, UserCheck, Eye } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';
import {
  fetchResidents,
  fetchApartments,
  createResident,
  updateResident,
  deleteResident
} from '../../services/api';
import { formatDate, getInitials, isValidEmail, isValidPhone } from '../../utils/validators';

const INITIAL_FORM = {
  full_name: '',
  email: '',
  phone: '',
  apartment_id: '',
  occupancy_type: 'tenant',
  move_in_date: '',
  emergency_contact: '',
  status: 'active',
  initial_password: ''
};

export default function AdminResidentsPage() {
  const { addToast } = useToast();
  const [residents, setResidents] = useState([]);
  const [apartments, setApartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [apartmentFilter, setApartmentFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [resList, aptList] = await Promise.all([fetchResidents(), fetchApartments()]);
      setResidents(resList);
      setApartments(aptList);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openAdd = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    setModalOpen(true);
  };

  const openEdit = (res) => {
    setEditing(res);
    setForm({
      full_name: res.full_name,
      email: res.email,
      phone: res.phone || '',
      apartment_id: res.apartment_id || '',
      occupancy_type: res.occupancy_type || 'tenant',
      move_in_date: res.move_in_date || '',
      emergency_contact: res.emergency_contact || '',
      status: res.status || 'active',
      initial_password: ''
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (form.full_name.trim().length < 2) {
      addToast('Full name must be at least 2 characters.', 'error');
      return;
    }
    if (!isValidEmail(form.email)) {
      addToast('Please enter a valid email address.', 'error');
      return;
    }
    if (!isValidPhone(form.phone)) {
      addToast('Please enter a valid phone number.', 'error');
      return;
    }
    if (!editing && form.initial_password && form.initial_password.length < 6) {
      addToast('Initial password must be at least 6 characters.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      if (editing) {
        await updateResident(editing.id, {
          full_name: form.full_name.trim(),
          phone: form.phone.trim() || null,
          apartment_id: form.apartment_id || null,
          occupancy_type: form.occupancy_type,
          move_in_date: form.move_in_date || null,
          emergency_contact: form.emergency_contact.trim() || null,
          status: form.status
        });
        addToast('Resident record updated.', 'success');
      } else {
        await createResident(form);
        addToast('Resident added successfully.', 'success');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (res) => {
    const nextStatus = res.status === 'active' ? 'inactive' : 'active';
    try {
      await updateResident(res.id, { status: nextStatus });
      addToast(`${res.full_name} marked ${nextStatus}.`, 'success');
      await loadData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDelete = async (res) => {
    if (!window.confirm(`Permanently delete resident record for ${res.full_name}?`)) return;
    try {
      await deleteResident(res.id);
      addToast(`${res.full_name} deleted.`, 'success');
      await loadData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const filtered = residents.filter((r) => {
    const q = search.toLowerCase();
    const matchesSearch =
      r.full_name.toLowerCase().includes(q) ||
      r.email.toLowerCase().includes(q) ||
      (r.phone || '').toLowerCase().includes(q);
    const matchesApt = apartmentFilter === 'all' || r.apartment_id === apartmentFilter;
    const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
    return matchesSearch && matchesApt && matchesStatus;
  });

  return (
    <DashboardLayout
      title="Resident Management"
      subtitle="Manage owners, tenants, apartment assignments, and contact records"
      actions={
        <button type="button" onClick={openAdd} className="btn-teal">
          <Plus className="w-4 h-4" />
          Add Resident
        </button>
      }
    >
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, or phone..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={apartmentFilter}
          onChange={(e) => setApartmentFilter(e.target.value)}
          className="input-field w-auto"
        >
          <option value="all">All Apartments</option>
          {apartments.map((a) => (
            <option key={a.id} value={a.id}>
              {a.unit_number} ({a.block})
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-field w-auto"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading residents...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="font-semibold text-slate-800">No residents found</p>
            <p className="text-sm text-slate-500 mt-1">Add a resident or adjust your search filters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Resident</th>
                  <th className="px-4 py-3">Apartment</th>
                  <th className="px-4 py-3">Occupancy</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Move-In</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-navy-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                          {getInitials(r.full_name)}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">{r.full_name}</p>
                          <p className="text-xs text-slate-500">{r.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {r.apartment ? (
                        <div>
                          <span className="font-semibold text-slate-900">{r.apartment.unit_number}</span>
                          <p className="text-xs text-slate-500">{r.apartment.block}</p>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-xs">Unassigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.occupancy_type} />
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-slate-700">{r.phone || '—'}</p>
                      <p className="text-xs text-slate-400">Emerg: {r.emergency_contact || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(r.move_in_date)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewing(r)}
                          className="btn-secondary py-1 px-2.5 text-xs"
                          title="View resident profile"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(r)}
                          className="btn-secondary py-1 px-2.5 text-xs"
                          title="Edit resident"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(r)}
                          className="btn-secondary py-1 px-2.5 text-xs"
                          title={r.status === 'active' ? 'Deactivate' : 'Activate'}
                        >
                          {r.status === 'active' ? (
                            <UserX className="w-3.5 h-3.5 text-amber-600" />
                          ) : (
                            <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(r)}
                          className="btn-danger py-1 px-2.5 text-xs"
                          title="Delete resident"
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

      {/* Add / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Resident: ${editing.full_name}` : 'Add New Resident'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                className="input-field"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder="e.g., Saksham Verma"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                required
                disabled={Boolean(editing)}
                className="input-field disabled:bg-slate-100"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="resident@example.com"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
              <input
                type="tel"
                className="input-field"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91-9876543210"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Apartment</label>
              <select
                className="input-field"
                value={form.apartment_id}
                onChange={(e) => setForm({ ...form, apartment_id: e.target.value })}
              >
                <option value="">— Unassigned —</option>
                {apartments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.unit_number} ({a.block} • {a.status})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Occupancy Type</label>
              <select
                className="input-field"
                value={form.occupancy_type}
                onChange={(e) => setForm({ ...form, occupancy_type: e.target.value })}
              >
                <option value="owner">Owner</option>
                <option value="tenant">Tenant</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Move-In Date</label>
              <input
                type="date"
                className="input-field"
                value={form.move_in_date}
                onChange={(e) => setForm({ ...form, move_in_date: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Account Status</label>
              <select
                className="input-field"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Emergency Contact</label>
            <input
              type="text"
              className="input-field"
              value={form.emergency_contact}
              onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })}
              placeholder="Contact Name (+Phone)"
            />
          </div>

          {!editing && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Initial Login Password (optional)
              </label>
              <input
                type="password"
                minLength={6}
                className="input-field"
                value={form.initial_password}
                onChange={(e) => setForm({ ...form, initial_password: e.target.value })}
                placeholder="Leave blank if resident will register themselves"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Saving...' : editing ? 'Save Changes' : 'Add Resident'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Individual Resident Profile Modal */}
      <Modal
        isOpen={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing ? `Resident Profile: ${viewing.full_name}` : 'Resident Profile'}
      >
        {viewing && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-navy-900 text-white font-bold flex items-center justify-center">
                  {getInitials(viewing.full_name)}
                </div>
                <div>
                  <p className="font-bold text-slate-900 text-base">{viewing.full_name}</p>
                  <p className="text-xs text-slate-500">{viewing.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={viewing.occupancy_type} />
                <StatusBadge status={viewing.status} />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-lg border border-slate-200">
                <p className="text-xs font-semibold uppercase text-slate-500">Assigned Apartment</p>
                <p className="font-semibold text-slate-900 mt-1">
                  {viewing.apartment
                    ? `Unit ${viewing.apartment.unit_number} (${viewing.apartment.block})`
                    : 'Not Assigned'}
                </p>
                {viewing.apartment && (
                  <p className="text-xs text-slate-500 mt-0.5">Floor {viewing.apartment.floor}</p>
                )}
              </div>

              <div className="p-3 rounded-lg border border-slate-200">
                <p className="text-xs font-semibold uppercase text-slate-500">Phone Number</p>
                <p className="font-semibold text-slate-900 mt-1">{viewing.phone || 'Not provided'}</p>
              </div>

              <div className="p-3 rounded-lg border border-slate-200">
                <p className="text-xs font-semibold uppercase text-slate-500">Move-In Date</p>
                <p className="font-semibold text-slate-900 mt-1">{formatDate(viewing.move_in_date)}</p>
              </div>

              <div className="p-3 rounded-lg border border-slate-200">
                <p className="text-xs font-semibold uppercase text-slate-500">Emergency Contact</p>
                <p className="font-semibold text-slate-900 mt-1">
                  {viewing.emergency_contact || 'Not provided'}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const target = viewing;
                  setViewing(null);
                  openEdit(target);
                }}
                className="btn-primary"
              >
                Edit Resident
              </button>
              <button type="button" onClick={() => setViewing(null)} className="btn-secondary">
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
