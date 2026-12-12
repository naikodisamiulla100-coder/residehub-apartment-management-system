import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, CalendarPlus } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { fetchFacilityBookings, updateFacilityBooking } from '../../services/api';
import { BOOKING_STATUSES, formatDate, formatTime } from '../../utils/validators';

export default function ResidentBookingsPage() {
  const { profile } = useAuth();
  const { addToast } = useToast();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchFacilityBookings({ isAdmin: false, userId: profile.id });
      setBookings(data);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [profile.id, addToast]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleCancel = async (booking) => {
    if (!window.confirm(`Cancel reservation for ${booking.facility?.name} on ${booking.booking_date}?`)) {
      return;
    }
    try {
      await updateFacilityBooking(booking.id, { status: 'cancelled' });
      addToast('Booking cancelled.', 'success');
      await loadBookings();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const filtered = bookings.filter((b) => {
    const matchesDate = !dateFilter || b.booking_date === dateFilter;
    const matchesStatus = statusFilter === 'all' || b.status === statusFilter;
    return matchesDate && matchesStatus;
  });

  return (
    <DashboardLayout
      title="My Facility Bookings"
      subtitle="Track approval status and manage your upcoming amenity reservations"
      actions={
        <Link to="/resident/facilities" className="btn-teal">
          <CalendarPlus className="w-4 h-4" />
          Book Facility
        </Link>
      }
    >
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="input-field w-auto"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-field w-auto"
        >
          <option value="all">All Statuses</option>
          {BOOKING_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        {dateFilter && (
          <button type="button" onClick={() => setDateFilter('')} className="btn-secondary py-2 text-xs">
            Clear Date
          </button>
        )}
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading your bookings...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <CalendarCheck className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="font-semibold text-slate-800">No bookings found</p>
            <Link to="/resident/facilities" className="btn-teal mt-4 inline-flex">
              Browse Facilities
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Facility</th>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Purpose &amp; Guests</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Remarks</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{b.facility?.name}</p>
                      <p className="text-xs text-slate-500">{b.facility?.location}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{formatDate(b.booking_date)}</p>
                      <p className="text-xs text-slate-500">
                        {formatTime(b.start_time)} – {formatTime(b.end_time)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-slate-700">{b.purpose}</p>
                      <p className="text-xs text-slate-500">{b.guests_count} guest(s)</p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{b.admin_remarks || '—'}</td>
                    <td className="px-4 py-3 text-right">
                      {['pending', 'approved'].includes(b.status) ? (
                        <button
                          type="button"
                          onClick={() => handleCancel(b)}
                          className="btn-danger py-1 px-2.5 text-xs"
                        >
                          Cancel
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
