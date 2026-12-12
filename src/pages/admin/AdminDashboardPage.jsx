import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Users,
  Wrench,
  CalendarCheck,
  Plus,
  Megaphone,
  CheckCircle2,
  Clock,
  AlertCircle,
  AlertTriangle,
  ShieldAlert,
  Brain,
  Activity
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid
} from 'recharts';
import DashboardLayout from '../../components/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  fetchApartments,
  fetchResidents,
  fetchMaintenanceRequests,
  fetchNotices,
  fetchFacilityBookings,
  fetchEquipmentRecords,
  fetchMaintenanceRecommendations,
  updateRecommendationStatus
} from '../../services/api';
import {
  analyzeRecurringPatterns,
  scoreEquipmentRisk,
  summarizeRiskDistribution,
  RISK_SCORE_DISCLAIMER
} from '../../utils/intelligenceEngine';
import { formatDate, formatTime, formatLabel } from '../../utils/validators';

const OCCUPANCY_COLORS = ['#0d9488', '#0284c7', '#f59e0b'];

export default function AdminDashboardPage() {
  const { profile } = useAuth();
  const { addToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    apartments: [],
    residents: [],
    requests: [],
    notices: [],
    bookings: [],
    equipment: [],
    recommendations: [],
    migrationRequired: false
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [apartments, residents, requests, notices, bookings, equipRes, recRes] =
        await Promise.all([
          fetchApartments(),
          fetchResidents(),
          fetchMaintenanceRequests({ isAdmin: true, userId: profile.id }),
          fetchNotices({ onlyPublished: false }),
          fetchFacilityBookings({ isAdmin: true, userId: profile.id }),
          fetchEquipmentRecords(),
          fetchMaintenanceRecommendations()
        ]);
      setData({
        apartments,
        residents,
        requests,
        notices,
        bookings,
        equipment: equipRes.records,
        recommendations: recRes.recommendations,
        migrationRequired: equipRes.migrationRequired || recRes.migrationRequired
      });
    } catch (err) {
      addToast(err.message || 'Failed to load dashboard statistics.', 'error');
    } finally {
      setLoading(false);
    }
  }, [profile.id, addToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const totalApts = data.apartments.length;
  const occupiedApts = data.apartments.filter((a) => a.status === 'occupied').length;
  const vacantApts = data.apartments.filter((a) => a.status === 'vacant').length;
  const maintApts = data.apartments.filter((a) => a.status === 'maintenance').length;
  const totalResidents = data.residents.length;

  const pendingReq = data.requests.filter((r) =>
    ['pending', 'submitted', 'under_review', 'reopened'].includes(r.status)
  ).length;
  const approvedReq = data.requests.filter((r) =>
    ['approved', 'assigned'].includes(r.status)
  ).length;
  const inProgressReq = data.requests.filter((r) => r.status === 'in_progress').length;
  const resolvedReq = data.requests.filter((r) => r.status === 'resolved').length;
  const rejectedReq = data.requests.filter((r) => r.status === 'rejected').length;

  const patterns = analyzeRecurringPatterns(data.requests);
  const scoredEquipment = data.equipment
    .map((eq) => scoreEquipmentRisk(eq, data.requests))
    .sort((a, b) => b.riskScore - a.riskScore);
  const riskSummary = summarizeRiskDistribution(scoredEquipment);
  const highRiskAssets = scoredEquipment.filter((e) => e.riskLevel === 'high' || e.needsInspection);
  const activeRecommendations = data.recommendations.filter((r) =>
    ['pending', 'accepted'].includes(r.status)
  );

  const handleQuickRecAction = async (rec, nextStatus) => {
    try {
      await updateRecommendationStatus({
        id: rec.id,
        status: nextStatus,
        reviewed_by: profile.id
      });
      addToast(`Recommendation marked ${nextStatus}.`, 'success');
      await loadAll();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const upcomingBookings = data.bookings.filter(
    (b) => ['pending', 'approved'].includes(b.status) && b.booking_date >= todayStr
  );

  const occupancyChartData = [
    { name: 'Occupied', value: occupiedApts },
    { name: 'Vacant', value: vacantApts },
    { name: 'Maintenance', value: maintApts }
  ].filter((d) => d.value > 0);

  const maintenanceChartData = [
    { status: 'Pending', count: pendingReq },
    { status: 'Approved', count: approvedReq },
    { status: 'In Progress', count: inProgressReq },
    { status: 'Resolved', count: resolvedReq },
    { status: 'Rejected', count: rejectedReq }
  ];

  return (
    <DashboardLayout
      title="Administrator Dashboard"
      subtitle="Live community metrics, occupancy analytics, and operational overview"
      actions={
        <div className="hidden sm:flex items-center gap-2">
          <Link to="/admin/notices" className="btn-secondary py-2">
            <Megaphone className="w-4 h-4" />
            New Notice
          </Link>
          <Link to="/admin/residents" className="btn-teal py-2">
            <Plus className="w-4 h-4" />
            Add Resident
          </Link>
        </div>
      }
    >
      {loading ? (
        <div className="card p-10 text-center text-sm text-slate-500">Loading live database metrics...</div>
      ) : (
        <div className="space-y-6">
          {/* Primary KPI Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card p-5">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                <span>Total Apartments</span>
                <Building2 className="w-5 h-5 text-navy-900" />
              </div>
              <p className="text-3xl font-extrabold text-slate-900 mt-2">{totalApts}</p>
              <p className="text-xs text-slate-500 mt-1">
                {occupiedApts} Occupied • {vacantApts} Vacant
              </p>
            </div>

            <div className="card p-5">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                <span>Registered Residents</span>
                <Users className="w-5 h-5 text-tealaccent-600" />
              </div>
              <p className="text-3xl font-extrabold text-slate-900 mt-2">{totalResidents}</p>
              <p className="text-xs text-slate-500 mt-1">
                {data.residents.filter((r) => r.status === 'active').length} active residents
              </p>
            </div>

            <div className="card p-5">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                <span>Total Complaints</span>
                <Wrench className="w-5 h-5 text-amber-600" />
              </div>
              <p className="text-3xl font-extrabold text-slate-900 mt-2">{data.requests.length}</p>
              <p className="text-xs text-slate-500 mt-1">
                {pendingReq} Open/Pending • {inProgressReq} In Progress • {resolvedReq} Resolved
              </p>
            </div>

            <div className="card p-5">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                <span>Upcoming Bookings</span>
                <CalendarCheck className="w-5 h-5 text-sky-600" />
              </div>
              <p className="text-3xl font-extrabold text-slate-900 mt-2">{upcomingBookings.length}</p>
              <p className="text-xs text-slate-500 mt-1">
                {data.bookings.filter((b) => b.status === 'pending').length} awaiting approval
              </p>
            </div>
          </div>

          {/* Maintenance Status Strip + Quick Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card p-4 flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-amber-50 text-amber-600">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">Pending Complaints</p>
                <p className="text-xl font-bold text-slate-900">{pendingReq}</p>
              </div>
            </div>
            <div className="card p-4 flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-blue-50 text-blue-600">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">In-Progress Work</p>
                <p className="text-xl font-bold text-slate-900">{inProgressReq}</p>
              </div>
            </div>
            <div className="card p-4 flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">Resolved Complaints</p>
                <p className="text-xl font-bold text-slate-900">{resolvedReq}</p>
              </div>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="card p-5">
              <h2 className="text-base font-bold text-slate-900 mb-1">Apartment Occupancy Breakdown</h2>
              <p className="text-xs text-slate-500 mb-4">Real-time unit allocation across all blocks</p>
              {occupancyChartData.length === 0 ? (
                <div className="h-60 flex items-center justify-center text-sm text-slate-400">
                  No apartment records in database yet.
                </div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={occupancyChartData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={90}
                        paddingAngle={3}
                        label
                      >
                        {occupancyChartData.map((entry, idx) => (
                          <Cell key={entry.name} fill={OCCUPANCY_COLORS[idx % OCCUPANCY_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="card p-5">
              <h2 className="text-base font-bold text-slate-900 mb-1">Maintenance Requests by Status</h2>
              <p className="text-xs text-slate-500 mb-4">Live ticket pipeline distribution</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={maintenanceChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="status" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#0f172a" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Recent Activity Lists */}
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Recent Complaints */}
            <div className="card lg:col-span-2 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="font-bold text-slate-900">Recent Maintenance Complaints</h2>
                <Link to="/admin/maintenance" className="text-xs font-semibold text-tealaccent-700 hover:underline">
                  Manage All →
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {data.requests.slice(0, 5).length === 0 ? (
                  <p className="p-6 text-sm text-slate-500 text-center">No maintenance requests found.</p>
                ) : (
                  data.requests.slice(0, 5).map((r) => (
                    <div key={r.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{r.title}</p>
                        <p className="text-xs text-slate-500">
                          {r.profile?.full_name || 'Resident'} • {r.apartment?.unit_number || 'Unassigned'} •{' '}
                          {formatLabel(r.category)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusBadge status={r.priority} />
                        <StatusBadge status={r.status} />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Recent Notices + Upcoming Bookings */}
            <div className="space-y-6">
              <div className="card overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="font-bold text-slate-900">Recent Notices</h2>
                  <Link to="/admin/notices" className="text-xs font-semibold text-tealaccent-700 hover:underline">
                    View All →
                  </Link>
                </div>
                <div className="divide-y divide-slate-100">
                  {data.notices.slice(0, 3).length === 0 ? (
                    <p className="p-5 text-sm text-slate-500">No announcements published yet.</p>
                  ) : (
                    data.notices.slice(0, 3).map((n) => (
                      <div key={n.id} className="px-5 py-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-slate-900 truncate">{n.title}</p>
                          {n.is_important && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-700">
                              Important
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{formatDate(n.publish_date)}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="card overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="font-bold text-slate-900">Upcoming Bookings</h2>
                  <Link to="/admin/bookings" className="text-xs font-semibold text-tealaccent-700 hover:underline">
                    Review →
                  </Link>
                </div>
                <div className="divide-y divide-slate-100">
                  {upcomingBookings.slice(0, 3).length === 0 ? (
                    <p className="p-5 text-sm text-slate-500">No upcoming facility bookings.</p>
                  ) : (
                    upcomingBookings.slice(0, 3).map((b) => (
                      <div key={b.id} className="px-5 py-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {b.facility?.name || 'Facility'}
                          </p>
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

          {/* 5-Feature Predictive & Recurring Intelligence Integration */}
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Most Frequently Reported Issues + Recurring Alerts */}
            <div className="card overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-tealaccent-600" />
                  <h2 className="font-bold text-slate-900 text-sm">Recurring Complaint Alerts</h2>
                </div>
                <Link to="/admin/predictive" className="text-xs font-semibold text-tealaccent-700 hover:underline">
                  Analyze →
                </Link>
              </div>
              <div className="p-5 space-y-4">
                {patterns.categoryBreakdown.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-slate-500 mb-2">
                      Most Reported Issues
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {patterns.categoryBreakdown.slice(0, 4).map((cat) => (
                        <span
                          key={cat.category}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold"
                        >
                          {cat.label} ({cat.total})
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {patterns.alerts.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No recurring complaint clusters (2+ similar issues) detected yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {patterns.alerts.slice(0, 3).map((alert) => (
                      <div key={alert.id} className="p-3 rounded-lg bg-amber-50/70 border border-amber-200">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900">{alert.title}</p>
                            <p className="text-[11px] text-slate-600 mt-0.5">{alert.detail}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Maintenance Risk Distribution & High-Risk Equipment */}
            <div className="card overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-orange-600" />
                  <h2 className="font-bold text-slate-900 text-sm">Equipment Risk Distribution</h2>
                </div>
                <Link to="/admin/predictive" className="text-xs font-semibold text-tealaccent-700 hover:underline">
                  Manage →
                </Link>
              </div>
              <div className="p-5 space-y-3">
                {data.migrationRequired ? (
                  <p className="text-xs text-amber-700">
                    Run <code className="px-1 bg-amber-50 rounded">002_five_features.sql</code> to track equipment risk scores.
                  </p>
                ) : scoredEquipment.length === 0 ? (
                  <p className="text-xs text-slate-500">No equipment records added yet.</p>
                ) : (
                  <>
                    <div className="h-36">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={riskSummary.chartData}>
                          <XAxis dataKey="level" tick={{ fontSize: 11 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                            {riskSummary.chartData.map((entry) => (
                              <Cell key={entry.level} fill={entry.fill} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase text-slate-500">
                        Priority Inspection ({highRiskAssets.length})
                      </p>
                      {highRiskAssets.slice(0, 2).map((eq) => (
                        <div key={eq.id} className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-50 border border-slate-200">
                          <span className="font-semibold text-slate-900 truncate pr-2">{eq.name}</span>
                          <StatusBadge status={eq.riskLevel} />
                        </div>
                      ))}
                    </div>
                    <p className="text-[10px] text-slate-400 leading-tight">{RISK_SCORE_DISCLAIMER}</p>
                  </>
                )}
              </div>
            </div>

            {/* Preventive Maintenance Recommendations */}
            <div className="card overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Brain className="w-4 h-4 text-navy-900" />
                  <h2 className="font-bold text-slate-900 text-sm">Preventive Recommendations</h2>
                </div>
                <Link to="/admin/predictive" className="text-xs font-semibold text-tealaccent-700 hover:underline">
                  View All →
                </Link>
              </div>
              <div className="p-5 space-y-3">
                {data.migrationRequired ? (
                  <p className="text-xs text-amber-700">
                    Run <code className="px-1 bg-amber-50 rounded">002_five_features.sql</code> to save &amp; manage preventive recommendations.
                  </p>
                ) : activeRecommendations.length === 0 ? (
                  <div className="space-y-2 text-xs text-slate-500">
                    <p>No active preventive maintenance recommendations queued.</p>
                    <Link to="/admin/predictive" className="btn-secondary py-1.5 px-3 inline-flex text-xs">
                      Open Recommendation Engine
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {activeRecommendations.slice(0, 2).map((rec) => (
                      <div key={rec.id} className="p-3 rounded-lg border border-slate-200 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-bold text-slate-900">{rec.title}</p>
                          <StatusBadge status={rec.risk_level} />
                        </div>
                        <p className="text-[11px] text-slate-600 line-clamp-2">{rec.reason}</p>
                        <div className="flex items-center gap-2 pt-1">
                          {rec.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => handleQuickRecAction(rec, 'accepted')}
                              className="btn-teal py-1 px-2 text-[11px]"
                            >
                              Accept
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleQuickRecAction(rec, 'completed')}
                            className="btn-secondary py-1 px-2 text-[11px]"
                          >
                            Complete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
