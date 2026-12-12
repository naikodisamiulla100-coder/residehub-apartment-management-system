import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Home,
  Wrench,
  Clock,
  CheckCircle2,
  CalendarCheck,
  PlusCircle,
  Megaphone
} from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  fetchMaintenanceRequests,
  fetchNotices,
  fetchFacilityBookings,
  fetchNotifications
} from '../../services/api';
import { formatDate, formatDateTime, formatTime, formatCurrency, formatLabel } from '../../utils/validators';

export default function ResidentDashboardPage() {
  const { profile, residentRecord } = useAuth();
  const { addToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState([]);
  const [notices, setNotices] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [activity, setActivity] = useState([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [reqs, nots, bks, notifs] = await Promise.all([
        fetchMaintenanceRequests({ isAdmin: false, userId: profile.id }),
        fetchNotices({ onlyPublished: true }),
        fetchFacilityBookings({ isAdmin: false, userId: profile.id }),
        fetchNotifications(profile.id)
      ]);
      setRequests(reqs);
      setNotices(nots);
      setBookings(bks);
      setActivity(notifs);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [profile.id, addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const apt = residentRecord?.apartment;
  const pendingCount = requests.filter((r) => r.status === 'pending').length;
  const resolvedCount = requests.filter((r) => r.status === 'resolved').length;
  const todayStr = new Date().toISOString().slice(0, 10);
  const upcomingBookings = bookings.filter(
    (b) => ['pending', 'approved'].includes(b.status) && b.booking_date >= todayStr
  );

  return (
    <DashboardLayout
      title={`Welcome, ${profile?.full_name?.split(' ')[0] || 'Resident'}`}
      subtitle="Your apartment overview, maintenance updates, and community announcements"
      actions={
        <Link to="/resident/maintenance/new" className="btn-teal">
          <PlusCircle className="w-4 h-4" />
          Submit Request
        </Link>
      }
    >
      {loading ? (
        <div className="card p-10 text-center text-sm text-slate-500">Loading your dashboard...</div>
      ) : (
        <div className="space-y-6">
          {/* KPI Row */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card p-5">
              <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
                <span>My Apartment</span>
                <Home className="w-5 h-5 text-navy-900" />
              </div>
              <p className="text-2xl font-extrabold text-slate-900 mt-2">
                {apt ? apt.unit_number : 'Unassigned'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {apt
                  ? `${apt.block} • Floor ${apt.floor} • Dues ${formatCurrency(apt.monthly_dues)}`
                  : 'Contact admin for unit assignment'}
              </p>
            </div>

            <div className="card p-5">
              <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
                <span>Total Requests</span>
                <Wrench className="w-5 h-5 text-tealaccent-600" />
              </div>
              <p className="text-2xl font-extrabold text-slate-900 mt-2">{requests.length}</p>
              <p className="text-xs text-slate-500 mt-1">
                {pendingCount} Pending • {resolvedCount} Resolved
              </p>
            </div>

            <div className="card p-5">
              <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
                <span>Pending / Active</span>
                <Clock className="w-5 h-5 text-amber-600" />
              </div>
              <p className="text-2xl font-extrabold text-slate-900 mt-2">
                {requests.filter((r) => ['pending', 'approved', 'in_progress'].includes(r.status)).length}
              </p>
              <p className="text-xs text-slate-500 mt-1">Open maintenance tickets</p>
            </div>

            <div className="card p-5">
              <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
                <span>Upcoming Bookings</span>
                <CalendarCheck className="w-5 h-5 text-sky-600" />
              </div>
              <p className="text-2xl font-extrabold text-slate-900 mt-2">{upcomingBookings.length}</p>
              <p className="text-xs text-slate-500 mt-1">Facility reservations</p>
            </div>
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            {/* Recent Community Notices */}
            <div className="card lg:col-span-2 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-tealaccent-600" />
                  Recent Community Notices
                </h2>
                <Link to="/resident/notices" className="text-xs font-semibold text-tealaccent-700 hover:underline">
                  All Notices →
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {notices.slice(0, 4).length === 0 ? (
                  <p className="p-6 text-sm text-slate-500">No notices published yet.</p>
                ) : (
                  notices.slice(0, 4).map((n) => (
                    <div key={n.id} className="p-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-slate-900 text-sm">{n.title}</p>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {n.is_important && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-700">
                              Important
                            </span>
                          )}
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                            {formatLabel(n.category)}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">{n.content}</p>
                      <p className="text-[11px] text-slate-400 mt-1.5">{formatDate(n.publish_date)}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Upcoming Bookings + Quick Actions */}
            <div className="space-y-6">
              <div className="card p-5 bg-navy-900 text-white">
                <h2 className="font-bold text-base">Need Apartment Maintenance?</h2>
                <p className="text-xs text-slate-300 mt-1">
                  Report plumbing, electrical, lift, or security issues directly to the management desk.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link to="/resident/maintenance/new" className="btn-teal py-2 text-xs">
                    + Submit Complaint
                  </Link>
                  <Link
                    to="/resident/facilities"
                    className="inline-flex items-center px-3 py-2 rounded-lg border border-white/25 text-xs font-semibold hover:bg-white/10"
                  >
                    Book Facility
                  </Link>
                </div>
              </div>

              <div className="card overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="font-bold text-sm text-slate-900">Upcoming Bookings</h2>
                  <Link to="/resident/bookings" className="text-xs font-semibold text-tealaccent-700 hover:underline">
                    View All →
                  </Link>
                </div>
                <div className="divide-y divide-slate-100">
                  {upcomingBookings.length === 0 ? (
                    <p className="p-4 text-xs text-slate-500">No upcoming reservations.</p>
                  ) : (
                    upcomingBookings.slice(0, 3).map((b) => (
                      <div key={b.id} className="px-4 py-3 flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{b.facility?.name}</p>
                          <p className="text-xs text-slate-500">
                            {formatDate(b.booking_date)} • {formatTime(b.start_time)}
                          </p>
                        </div>
                        <StatusBadge status={b.status} />
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Recent Account Activity */}
          <div className="card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-bold text-slate-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Recent Account Activity
              </h2>
            </div>
            {activity.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">No recent notifications or account updates.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {activity.slice(0, 5).map((act) => (
                  <div key={act.id} className="px-5 py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{act.title}</p>
                      <p className="text-xs text-slate-600">{act.message}</p>
                    </div>
                    <span className="text-xs text-slate-400 shrink-0">{formatDateTime(act.created_at)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
