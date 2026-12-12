import { useEffect, useState, useCallback } from 'react';
import { CalendarCheck, Check, X, CheckCheck } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { fetchFacilityBookings, updateFacilityBooking } from '../../services/api';
import { BOOKING_STATUSES, formatDate, formatTime } from '../../utils/validators';

export default function AdminBookingsPage() {
  const { profile } = useAuth();
  const { addToast } = useToast();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchFacilityBookings({ isAdmin: true, userId: profile.id });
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

  const handleStatusChange = async (booking, nextStatus) => {
    let remarks = booking.admin_remarks || '';
    if (nextStatus === 'rejected') {
      const input = window.prompt('Optional reason for rejecting this booking:', '');
      if (input === null) return;
      remarks = input.trim();
    }

    try {
      await updateFacilityBooking(booking.id, { status: nextStatus, admin_remarks: remarks || null });
      addToast(`Booking ${nextStatus} and resident notified.`, 'success');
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
      title="Facility Booking Management"
      subtitle="Approve, reject, or complete resident amenity reservations"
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
          <div className="p-10 text-center text-sm text-slate-500">Loading facility bookings...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <CalendarCheck className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="font-semibold text-slate-800">No bookings match your filter</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Facility</th>
                  <th className="px-4 py-3">Resident</th>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Purpose &amp; Guests</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{b.facility?.name || 'Facility'}</p>
                      <p className="text-xs text-slate-500">{b.facility?.location}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{b.profile?.full_name || 'Resident'}</p>
                      <p className="text-xs text-slate-500">{b.profile?.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{formatDate(b.booking_date)}</p>
                      <p className="text-xs text-slate-500">
                        {formatTime(b.start_time)} – {formatTime(b.end_time)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-slate-700">{b.purpose}</p>
                      <p className="text-xs text-slate-500">{b.guests_count} guests</p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {b.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(b, 'approved')}
                              className="btn-teal py-1 px-2.5 text-xs"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(b, 'rejected')}
                              className="btn-danger py-1 px-2.5 text-xs"
                            >
                              <X className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          </>
                        )}
                        {b.status === 'approved' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(b, 'completed')}
                              className="btn-secondary py-1 px-2.5 text-xs"
                            >
                              <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                              Complete
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(b, 'cancelled')}
                              className="btn-danger py-1 px-2.5 text-xs"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </div>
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
