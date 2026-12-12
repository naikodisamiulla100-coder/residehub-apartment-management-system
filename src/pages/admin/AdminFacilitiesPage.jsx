import { useEffect, useState, useCallback } from 'react';
import { Plus, Dumbbell, Edit2, Trash2, Clock, Users, MapPin } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';
import {
  fetchFacilities,
  createFacility,
  updateFacility,
  deleteFacility
} from '../../services/api';
import { formatTime, formatCurrency } from '../../utils/validators';

const INITIAL_FORM = {
  name: '',
  description: '',
  location: '',
  capacity: 20,
  open_time: '06:00',
  close_time: '22:00',
  booking_fee: 0,
  status: 'available'
};

export default function AdminFacilitiesPage() {
  const { addToast } = useToast();
  const [facilities, setFacilities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);

  const loadFacilities = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchFacilities();
      setFacilities(data);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadFacilities();
  }, [loadFacilities]);

  const openAdd = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    setModalOpen(true);
  };

  const openEdit = (fac) => {
    setEditing(fac);
    setForm({
      name: fac.name,
      description: fac.description,
      location: fac.location,
      capacity: fac.capacity,
      open_time: String(fac.open_time).slice(0, 5),
      close_time: String(fac.close_time).slice(0, 5),
      booking_fee: fac.booking_fee,
      status: fac.status
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (form.close_time <= form.open_time) {
      addToast('Closing time must be after opening time.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        location: form.location.trim(),
        capacity: Number(form.capacity),
        open_time: form.open_time,
        close_time: form.close_time,
        booking_fee: Number(form.booking_fee),
        status: form.status
      };

      if (editing) {
        await updateFacility(editing.id, payload);
        addToast('Facility updated.', 'success');
      } else {
        await createFacility(payload);
        addToast('Facility added.', 'success');
      }
      setModalOpen(false);
      await loadFacilities();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (fac) => {
    if (!window.confirm(`Delete "${fac.name}" and its bookings?`)) return;
    try {
      await deleteFacility(fac.id);
      addToast(`${fac.name} deleted.`, 'success');
      await loadFacilities();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <DashboardLayout
      title="Facility Management"
      subtitle="Configure shared community amenities, operating hours, capacity, and availability"
      actions={
        <button type="button" onClick={openAdd} className="btn-teal">
          <Plus className="w-4 h-4" />
          Add Facility
        </button>
      }
    >
      {loading ? (
        <div className="card p-10 text-center text-sm text-slate-500">Loading facilities...</div>
      ) : facilities.length === 0 ? (
        <div className="card p-12 text-center">
          <Dumbbell className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-800">No facilities configured</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {facilities.map((f) => (
            <div key={f.id} className="card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-slate-900 text-lg">{f.name}</h3>
                  <StatusBadge status={f.status} />
                </div>
                <p className="text-sm text-slate-600 mt-2">{f.description}</p>

                <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                  <p className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {f.location}
                  </p>
                  <p className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    {formatTime(f.open_time)} – {formatTime(f.close_time)}
                  </p>
                  <p className="flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    Capacity: {f.capacity} guests • Fee:{' '}
                    {Number(f.booking_fee) > 0 ? formatCurrency(f.booking_fee) : 'Free'}
                  </p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button type="button" onClick={() => openEdit(f)} className="btn-secondary py-1.5 px-3 text-xs">
                  <Edit2 className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button type="button" onClick={() => handleDelete(f)} className="btn-danger py-1.5 px-3 text-xs">
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Add Shared Facility'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Facility Name *</label>
            <input
              type="text"
              required
              className="input-field"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Clubhouse Hall"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Location *</label>
            <input
              type="text"
              required
              className="input-field"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="e.g., Ground Floor, Block A"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description *</label>
            <textarea
              rows={3}
              required
              className="input-field"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Open Time *</label>
              <input
                type="time"
                required
                className="input-field"
                value={form.open_time}
                onChange={(e) => setForm({ ...form, open_time: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Close Time *</label>
              <input
                type="time"
                required
                className="input-field"
                value={form.close_time}
                onChange={(e) => setForm({ ...form, close_time: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Capacity *</label>
              <input
                type="number"
                min={1}
                required
                className="input-field"
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fee ($)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                className="input-field"
                value={form.booking_fee}
                onChange={(e) => setForm({ ...form, booking_fee: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Availability</label>
              <select
                className="input-field"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="available">Available</option>
                <option value="maintenance">Maintenance</option>
                <option value="closed">Closed</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Saving...' : editing ? 'Save Changes' : 'Add Facility'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
