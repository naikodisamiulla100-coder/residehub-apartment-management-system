import { useEffect, useState, useCallback } from 'react';
import { Plus, Search, Building2, Edit2, Trash2, LayoutGrid, List } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';
import {
  fetchApartments,
  createApartment,
  updateApartment,
  deleteApartment
} from '../../services/api';
import { formatCurrency } from '../../utils/validators';

const INITIAL_FORM = {
  unit_number: '',
  block: 'Block A',
  floor: 1,
  bedrooms: 2,
  area_sqft: 1150,
  monthly_dues: 180,
  status: 'vacant'
};

export default function AdminApartmentsPage() {
  const { addToast } = useToast();
  const [apartments, setApartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState('grid');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);

  const loadApartments = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchApartments();
      setApartments(data);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadApartments();
  }, [loadApartments]);

  const openAdd = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    setModalOpen(true);
  };

  const openEdit = (apt) => {
    setEditing(apt);
    setForm({
      unit_number: apt.unit_number,
      block: apt.block,
      floor: apt.floor,
      bedrooms: apt.bedrooms,
      area_sqft: apt.area_sqft,
      monthly_dues: apt.monthly_dues,
      status: apt.status
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.unit_number.trim() || !form.block.trim()) {
      addToast('Apartment number and block are required.', 'error');
      return;
    }

    const duplicate = apartments.find(
      (a) =>
        a.unit_number.toLowerCase() === form.unit_number.trim().toLowerCase() &&
        a.id !== editing?.id
    );
    if (duplicate) {
      addToast(`Apartment ${form.unit_number.trim()} already exists.`, 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        unit_number: form.unit_number.trim(),
        block: form.block.trim(),
        floor: Number(form.floor),
        bedrooms: Number(form.bedrooms),
        area_sqft: Number(form.area_sqft),
        monthly_dues: Number(form.monthly_dues),
        status: form.status
      };

      if (editing) {
        await updateApartment(editing.id, payload);
        addToast(`Apartment ${payload.unit_number} updated.`, 'success');
      } else {
        await createApartment(payload);
        addToast(`Apartment ${payload.unit_number} added.`, 'success');
      }
      setModalOpen(false);
      await loadApartments();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (apt) => {
    const activeResident = (apt.residents || []).find((r) => r.status === 'active');
    if (activeResident) {
      addToast(
        `Cannot delete ${apt.unit_number}: currently assigned to ${activeResident.full_name}. Reassign or deactivate the resident first.`,
        'error',
        5500
      );
      return;
    }
    if (!window.confirm(`Delete apartment ${apt.unit_number}? This action cannot be undone.`)) return;

    try {
      await deleteApartment(apt.id);
      addToast(`Apartment ${apt.unit_number} deleted.`, 'success');
      await loadApartments();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const filtered = apartments.filter((a) => {
    const matchesSearch =
      a.unit_number.toLowerCase().includes(search.toLowerCase()) ||
      a.block.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || a.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <DashboardLayout
      title="Apartment Management"
      subtitle="Manage units, blocks, square footage, and occupancy status"
      actions={
        <button type="button" onClick={openAdd} className="btn-teal">
          <Plus className="w-4 h-4" />
          Add Apartment
        </button>
      }
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search unit or block..."
              className="input-field pl-9"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field w-auto"
          >
            <option value="all">All Occupancy ({apartments.length})</option>
            <option value="occupied">
              Occupied ({apartments.filter((a) => a.status === 'occupied').length})
            </option>
            <option value="vacant">
              Vacant ({apartments.filter((a) => a.status === 'vacant').length})
            </option>
            <option value="maintenance">
              Maintenance ({apartments.filter((a) => a.status === 'maintenance').length})
            </option>
          </select>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`p-1.5 rounded-md ${viewMode === 'grid' ? 'bg-navy-900 text-white' : 'text-slate-500'}`}
            title="Visual Grid View"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`p-1.5 rounded-md ${viewMode === 'table' ? 'bg-navy-900 text-white' : 'text-slate-500'}`}
            title="Table View"
          >
            <List className="w-4 h-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="card p-10 text-center text-sm text-slate-500">Loading apartments...</div>
      ) : filtered.length === 0 ? (
        <div className="card p-12 text-center">
          <Building2 className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-800">No apartments match your filter</p>
          <p className="text-sm text-slate-500 mt-1">Try adjusting search terms or add a new unit.</p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((a) => {
            const activeResident = (a.residents || []).find((r) => r.status === 'active');
            const borderAccent =
              a.status === 'occupied'
                ? 'border-t-4 border-t-emerald-500'
                : a.status === 'vacant'
                ? 'border-t-4 border-t-sky-500'
                : 'border-t-4 border-t-amber-500';
            return (
              <div key={a.id} className={`card p-5 flex flex-col justify-between ${borderAccent}`}>
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">{a.unit_number}</h3>
                      <p className="text-xs text-slate-500">
                        {a.block} • Floor {a.floor}
                      </p>
                    </div>
                    <StatusBadge status={a.status} />
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 text-center bg-slate-50 rounded-lg p-2.5 text-xs">
                    <div>
                      <p className="text-slate-400">Beds</p>
                      <p className="font-bold text-slate-800">{a.bedrooms} BHK</p>
                    </div>
                    <div>
                      <p className="text-slate-400">Area</p>
                      <p className="font-bold text-slate-800">{a.area_sqft} sq.ft</p>
                    </div>
                    <div>
                      <p className="text-slate-400">Dues</p>
                      <p className="font-bold text-slate-800">{formatCurrency(a.monthly_dues)}</p>
                    </div>
                  </div>

                  <div className="mt-3 text-xs text-slate-600">
                    <span className="font-semibold text-slate-700">Assigned Resident: </span>
                    {activeResident ? (
                      <span>
                        {activeResident.full_name} ({activeResident.occupancy_type})
                      </span>
                    ) : (
                      <span className="text-slate-400 italic">None</span>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                  <button type="button" onClick={() => openEdit(a)} className="btn-secondary py-1.5 px-3 text-xs">
                    <Edit2 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button type="button" onClick={() => handleDelete(a)} className="btn-danger py-1.5 px-3 text-xs">
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Unit</th>
                  <th className="px-4 py-3">Block &amp; Floor</th>
                  <th className="px-4 py-3">Specs</th>
                  <th className="px-4 py-3">Assigned Resident</th>
                  <th className="px-4 py-3">Dues</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((a) => {
                  const activeResident = (a.residents || []).find((r) => r.status === 'active');
                  return (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-bold text-slate-900">{a.unit_number}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {a.block} • Floor {a.floor}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {a.bedrooms} BHK • {a.area_sqft} sq.ft
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {activeResident ? activeResident.full_name : '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{formatCurrency(a.monthly_dues)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={a.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-2">
                          <button type="button" onClick={() => openEdit(a)} className="btn-secondary py-1 px-2.5 text-xs">
                            Edit
                          </button>
                          <button type="button" onClick={() => handleDelete(a)} className="btn-danger py-1 px-2.5 text-xs">
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Apartment ${editing.unit_number}` : 'Add New Apartment'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Apartment Number *</label>
              <input
                type="text"
                required
                className="input-field"
                value={form.unit_number}
                onChange={(e) => setForm({ ...form, unit_number: e.target.value })}
                placeholder="e.g., A-302"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Building / Block *</label>
              <input
                type="text"
                required
                className="input-field"
                value={form.block}
                onChange={(e) => setForm({ ...form, block: e.target.value })}
                placeholder="e.g., Block A"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Floor Number *</label>
              <input
                type="number"
                min={0}
                required
                className="input-field"
                value={form.floor}
                onChange={(e) => setForm({ ...form, floor: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Bedrooms *</label>
              <input
                type="number"
                min={1}
                required
                className="input-field"
                value={form.bedrooms}
                onChange={(e) => setForm({ ...form, bedrooms: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Area (sq.ft) *</label>
              <input
                type="number"
                min={100}
                required
                className="input-field"
                value={form.area_sqft}
                onChange={(e) => setForm({ ...form, area_sqft: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Monthly Dues ($) *</label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                className="input-field"
                value={form.monthly_dues}
                onChange={(e) => setForm({ ...form, monthly_dues: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Occupancy Status</label>
            <select
              className="input-field"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="vacant">Vacant</option>
              <option value="occupied">Occupied</option>
              <option value="maintenance">Under Maintenance</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Saving...' : editing ? 'Save Changes' : 'Create Apartment'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
