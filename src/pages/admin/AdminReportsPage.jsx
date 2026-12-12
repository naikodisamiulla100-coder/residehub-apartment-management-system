import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts';
import DashboardLayout from '../../components/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  fetchApartments,
  fetchResidents,
  fetchMaintenanceRequests,
  fetchFacilityBookings
} from '../../services/api';
import { formatLabel } from '../../utils/validators';

export default function AdminReportsPage() {
  const { profile } = useAuth();
  const { addToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [raw, setRaw] = useState({
    apartments: [],
    residents: [],
    requests: [],
    bookings: []
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [apartments, residents, requests, bookings] = await Promise.all([
        fetchApartments(),
        fetchResidents(),
        fetchMaintenanceRequests({ isAdmin: true, userId: profile.id }),
        fetchFacilityBookings({ isAdmin: true, userId: profile.id })
      ]);
      setRaw({ apartments, residents, requests, bookings });
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [profile.id, addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredRequests = useMemo(() => {
    return raw.requests.filter((r) => {
      const d = r.created_at.slice(0, 10);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    });
  }, [raw.requests, fromDate, toDate]);

  const filteredBookings = useMemo(() => {
    return raw.bookings.filter((b) => {
      if (fromDate && b.booking_date < fromDate) return false;
      if (toDate && b.booking_date > toDate) return false;
      return true;
    });
  }, [raw.bookings, fromDate, toDate]);

  const occupancyRate =
    raw.apartments.length > 0
      ? Math.round((raw.apartments.filter((a) => a.status === 'occupied').length / raw.apartments.length) * 100)
      : 0;

  const resolvedCount = filteredRequests.filter((r) => r.status === 'resolved').length;
  const resolutionRate =
    filteredRequests.length > 0 ? Math.round((resolvedCount / filteredRequests.length) * 100) : 0;

  const categoryData = useMemo(() => {
    const counts = {};
    filteredRequests.forEach((r) => {
      counts[r.category] = (counts[r.category] || 0) + 1;
    });
    return Object.entries(counts).map(([cat, count]) => ({
      category: formatLabel(cat),
      count
    }));
  }, [filteredRequests]);

  const monthlyTrendData = useMemo(() => {
    const months = {};
    filteredRequests.forEach((r) => {
      const monthKey = r.created_at.slice(0, 7);
      months[monthKey] = (months[monthKey] || 0) + 1;
    });
    return Object.entries(months)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, requests]) => ({ month, requests }));
  }, [filteredRequests]);

  const facilityStats = useMemo(() => {
    const map = {};
    filteredBookings.forEach((b) => {
      const name = b.facility?.name || 'Unknown';
      if (!map[name]) map[name] = { facility: name, total: 0, approved: 0, cancelled: 0 };
      map[name].total += 1;
      if (b.status === 'approved' || b.status === 'completed') map[name].approved += 1;
      if (b.status === 'cancelled' || b.status === 'rejected') map[name].cancelled += 1;
    });
    return Object.values(map);
  }, [filteredBookings]);

  return (
    <DashboardLayout
      title="Reports & Analytics"
      subtitle="Database-backed community occupancy, maintenance resolution, and facility usage reports"
    >
      {/* Date Filter Bar */}
      <div className="card p-4 mb-6 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">From Date</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="input-field w-auto"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">To Date</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="input-field w-auto"
          />
        </div>
        {(fromDate || toDate) && (
          <button
            type="button"
            onClick={() => {
              setFromDate('');
              setToDate('');
            }}
            className="btn-secondary py-2 text-xs"
          >
            Reset Dates
          </button>
        )}
      </div>

      {loading ? (
        <div className="card p-10 text-center text-sm text-slate-500">Generating analytics...</div>
      ) : (
        <div className="space-y-6">
          {/* Summary KPI Row */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card p-5">
              <p className="text-xs font-semibold uppercase text-slate-500">Occupancy Rate</p>
              <p className="text-3xl font-extrabold text-navy-900 mt-2">{occupancyRate}%</p>
              <p className="text-xs text-slate-500 mt-1">
                {raw.apartments.filter((a) => a.status === 'occupied').length} of {raw.apartments.length} apartments
              </p>
            </div>
            <div className="card p-5">
              <p className="text-xs font-semibold uppercase text-slate-500">Total Residents</p>
              <p className="text-3xl font-extrabold text-tealaccent-700 mt-2">{raw.residents.length}</p>
              <p className="text-xs text-slate-500 mt-1">
                {raw.residents.filter((r) => r.occupancy_type === 'owner').length} Owners •{' '}
                {raw.residents.filter((r) => r.occupancy_type === 'tenant').length} Tenants
              </p>
            </div>
            <div className="card p-5">
              <p className="text-xs font-semibold uppercase text-slate-500">Resolution Rate</p>
              <p className="text-3xl font-extrabold text-emerald-700 mt-2">{resolutionRate}%</p>
              <p className="text-xs text-slate-500 mt-1">
                {resolvedCount} of {filteredRequests.length} requests resolved
              </p>
            </div>
            <div className="card p-5">
              <p className="text-xs font-semibold uppercase text-slate-500">Facility Bookings</p>
              <p className="text-3xl font-extrabold text-sky-700 mt-2">{filteredBookings.length}</p>
              <p className="text-xs text-slate-500 mt-1">
                {filteredBookings.filter((b) => b.status === 'approved').length} approved in range
              </p>
            </div>
          </div>

          {/* Charts */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="card p-5">
              <h2 className="font-bold text-slate-900 mb-1">Complaints by Category</h2>
              <p className="text-xs text-slate-500 mb-4">Distribution across maintenance categories</p>
              {categoryData.length === 0 ? (
                <div className="h-60 flex items-center justify-center text-sm text-slate-400">
                  No maintenance requests in selected range.
                </div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={categoryData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#0d9488" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="card p-5">
              <h2 className="font-bold text-slate-900 mb-1">Monthly Maintenance Trends</h2>
              <p className="text-xs text-slate-500 mb-4">Total requests submitted per month</p>
              {monthlyTrendData.length === 0 ? (
                <div className="h-60 flex items-center justify-center text-sm text-slate-400">
                  No monthly trend data in selected range.
                </div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={monthlyTrendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="requests"
                        stroke="#0f172a"
                        strokeWidth={2.5}
                        dot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Facility Usage Summary Table */}
          <div className="card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="font-bold text-slate-900">Facility Booking Statistics</h2>
            </div>
            {facilityStats.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">No facility bookings recorded in this period.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Facility</th>
                      <th className="px-4 py-3">Total Requests</th>
                      <th className="px-4 py-3">Approved / Completed</th>
                      <th className="px-4 py-3">Cancelled / Rejected</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {facilityStats.map((row) => (
                      <tr key={row.facility}>
                        <td className="px-4 py-3 font-semibold text-slate-900">{row.facility}</td>
                        <td className="px-4 py-3">{row.total}</td>
                        <td className="px-4 py-3 text-emerald-700 font-medium">{row.approved}</td>
                        <td className="px-4 py-3 text-slate-500">{row.cancelled}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
