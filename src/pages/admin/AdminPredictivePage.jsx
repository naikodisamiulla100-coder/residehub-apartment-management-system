import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  Brain,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  History,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wrench,
  XCircle
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell
} from 'recharts';
import DashboardLayout from '../../components/DashboardLayout';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  fetchMaintenanceRequests,
  fetchEquipmentRecords,
  createEquipmentRecord,
  updateEquipmentRecord,
  deleteEquipmentRecord,
  fetchEquipmentServiceLogs,
  logEquipmentService,
  fetchMaintenanceRecommendations,
  saveMaintenanceRecommendations,
  updateRecommendationStatus
} from '../../services/api';
import {
  analyzeRecurringPatterns,
  scoreEquipmentRisk,
  summarizeRiskDistribution,
  generateRecommendations,
  RISK_SCORE_DISCLAIMER
} from '../../utils/intelligenceEngine';
import {
  MAINTENANCE_CATEGORIES,
  EQUIPMENT_STATUSES,
  formatDate,
  formatDateTime,
  formatLabel
} from '../../utils/validators';

const INITIAL_EQUIP_FORM = {
  name: '',
  category: 'lift',
  block: 'Block A',
  location: '',
  last_serviced_at: '',
  service_interval_days: 90,
  breakdown_count: 0,
  status: 'operational',
  notes: ''
};

export default function AdminPredictivePage() {
  const { profile } = useAuth();
  const { addToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [migrationRequired, setMigrationRequired] = useState(false);
  const [requests, setRequests] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [recFilter, setRecFilter] = useState('all');
  const [engineInfo, setEngineInfo] = useState('');
  const [generating, setGenerating] = useState(false);

  // Feature 3 filters
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    category: 'all',
    block: 'all'
  });

  // Equipment CRUD modal
  const [equipModalOpen, setEquipModalOpen] = useState(false);
  const [editingEquip, setEditingEquip] = useState(null);
  const [equipForm, setEquipForm] = useState(INITIAL_EQUIP_FORM);
  const [savingEquip, setSavingEquip] = useState(false);

  // Log servicing modal
  const [serviceEquip, setServiceEquip] = useState(null);
  const [serviceForm, setServiceForm] = useState({
    serviced_at: new Date().toISOString().slice(0, 10),
    service_type: 'preventive',
    performed_by: '',
    summary: ''
  });
  const [savingService, setSavingService] = useState(false);

  // Equipment history modal
  const [historyEquip, setHistoryEquip] = useState(null);
  const [serviceLogs, setServiceLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [reqList, equipRes, recRes] = await Promise.all([
        fetchMaintenanceRequests({ isAdmin: true, userId: profile.id }),
        fetchEquipmentRecords(),
        fetchMaintenanceRecommendations()
      ]);
      setRequests(reqList);
      setEquipment(equipRes.records);
      setRecommendations(recRes.recommendations);
      setMigrationRequired(equipRes.migrationRequired || recRes.migrationRequired);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [profile.id, addToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const patterns = useMemo(() => analyzeRecurringPatterns(requests, filters), [requests, filters]);
  const allPatterns = useMemo(() => analyzeRecurringPatterns(requests, {}), [requests]);

  const scoredEquipment = useMemo(
    () =>
      equipment
        .map((item) => scoreEquipmentRisk(item, requests))
        .sort((a, b) => b.riskScore - a.riskScore),
    [equipment, requests]
  );

  const riskSummary = useMemo(() => summarizeRiskDistribution(scoredEquipment), [scoredEquipment]);

  const handleOpenAddEquip = () => {
    setEditingEquip(null);
    setEquipForm(INITIAL_EQUIP_FORM);
    setEquipModalOpen(true);
  };

  const handleOpenEditEquip = (item) => {
    setEditingEquip(item);
    setEquipForm({
      name: item.name,
      category: item.category,
      block: item.block,
      location: item.location || '',
      last_serviced_at: item.last_serviced_at || '',
      service_interval_days: item.service_interval_days || 90,
      breakdown_count: item.breakdown_count || 0,
      status: item.status || 'operational',
      notes: item.notes || ''
    });
    setEquipModalOpen(true);
  };

  const handleSaveEquip = async (e) => {
    e.preventDefault();
    if (!equipForm.name.trim() || !equipForm.block.trim()) {
      addToast('Equipment name and block are required.', 'error');
      return;
    }
    setSavingEquip(true);
    try {
      if (editingEquip) {
        await updateEquipmentRecord(editingEquip.id, {
          name: equipForm.name.trim(),
          category: equipForm.category,
          block: equipForm.block.trim(),
          location: equipForm.location.trim() || null,
          last_serviced_at: equipForm.last_serviced_at || null,
          service_interval_days: Number(equipForm.service_interval_days || 90),
          breakdown_count: Number(equipForm.breakdown_count || 0),
          status: equipForm.status,
          notes: equipForm.notes.trim() || null
        });
        addToast('Equipment record updated.', 'success');
      } else {
        await createEquipmentRecord(equipForm);
        addToast('Equipment record added.', 'success');
      }
      setEquipModalOpen(false);
      await loadAll();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingEquip(false);
    }
  };

  const handleDeleteEquip = async (item) => {
    if (!window.confirm(`Delete equipment record "${item.name}"?`)) return;
    try {
      await deleteEquipmentRecord(item.id);
      addToast('Equipment record removed.', 'success');
      await loadAll();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleOpenLogs = async (item) => {
    setHistoryEquip(item);
    setLoadingLogs(true);
    try {
      const logs = await fetchEquipmentServiceLogs(item.id);
      setServiceLogs(logs);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoadingLogs(false);
    }
  };

  const handleLogService = async (e) => {
    e.preventDefault();
    if (!serviceEquip || !serviceForm.summary.trim()) {
      addToast('Please describe the maintenance or inspection performed.', 'error');
      return;
    }
    setSavingService(true);
    try {
      await logEquipmentService({
        equipment: serviceEquip,
        serviced_at: serviceForm.serviced_at,
        service_type: serviceForm.service_type,
        performed_by: serviceForm.performed_by,
        summary: serviceForm.summary,
        created_by: profile.id
      });
      addToast('Servicing record logged and risk score refreshed.', 'success');
      setServiceEquip(null);
      setServiceForm({
        serviced_at: new Date().toISOString().slice(0, 10),
        service_type: 'preventive',
        performed_by: '',
        summary: ''
      });
      await loadAll();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingService(false);
    }
  };

  const handleGenerateRecommendations = async () => {
    if (migrationRequired) {
      addToast('Run supabase/migrations/002_five_features.sql in Supabase first.', 'error');
      return;
    }
    setGenerating(true);
    try {
      const { candidates, engineMode, fallbackReason } = await generateRecommendations({
        patterns: allPatterns,
        scoredEquipment
      });

      setEngineInfo(
        engineMode === 'ai'
          ? 'Generated with Gemini AI API grounded in real complaint patterns and equipment history.'
          : fallbackReason || 'Generated via Rule-Based Engine from historical records.'
      );

      if (candidates.length === 0) {
        addToast('No new high-risk equipment or recurring complaint patterns require action right now.', 'info');
        return;
      }

      const saved = await saveMaintenanceRecommendations(candidates);
      if (saved.length === 0) {
        addToast('All detected patterns already have active recommendations.', 'info');
      } else {
        addToast(`Generated ${saved.length} new preventive maintenance recommendation(s).`, 'success');
      }
      await loadAll();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleRecommendationAction = async (rec, nextStatus) => {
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

  const filteredRecs = recommendations.filter((r) => recFilter === 'all' || r.status === recFilter);

  return (
    <DashboardLayout
      title="Predictive Intelligence & Maintenance AI"
      subtitle="Recurring complaint pattern detection, equipment risk scoring estimates, and preventive recommendations"
      actions={
        <button
          type="button"
          onClick={handleGenerateRecommendations}
          disabled={generating || migrationRequired}
          className="btn-teal py-2"
        >
          <Sparkles className="w-4 h-4" />
          {generating ? 'Analyzing...' : 'Generate Recommendations'}
        </button>
      }
    >
      {migrationRequired && (
        <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
          <p className="font-bold">Database Migration Required for Equipment &amp; Recommendations</p>
          <p className="text-xs mt-1">
            Run <code className="px-1.5 py-0.5 bg-amber-100 rounded">supabase/migrations/002_five_features.sql</code>{' '}
            in your Supabase SQL Editor to activate persistent equipment risk records, service history logs, and preventive recommendations.
            Recurring complaint pattern analytics below already run live on your existing complaint data.
          </p>
        </div>
      )}

      {loading ? (
        <div className="card p-10 text-center text-sm text-slate-500">
          Analyzing historical maintenance records...
        </div>
      ) : (
        <div className="space-y-8">
          {/* ============================================================== */}
          {/* FEATURE 3: AI-BASED RECURRING COMPLAINT PATTERN DETECTION       */}
          {/* ============================================================== */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Activity className="w-5 h-5 text-tealaccent-600" />
                  Recurring Complaint Pattern Detection
                </h2>
                <p className="text-xs text-slate-500">
                  Analyzes {patterns.totalAnalyzed} historical complaint record(s) to spot repeated issues across units, blocks, and facilities
                </p>
              </div>
              {(filters.startDate || filters.endDate || filters.category !== 'all' || filters.block !== 'all') && (
                <button
                  type="button"
                  onClick={() => setFilters({ startDate: '', endDate: '', category: 'all', block: 'all' })}
                  className="btn-secondary py-1.5 px-3 text-xs"
                >
                  Reset Filters
                </button>
              )}
            </div>

            {/* Filters */}
            <div className="card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                  From Date
                </label>
                <input
                  type="date"
                  className="input-field"
                  value={filters.startDate}
                  onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                  To Date
                </label>
                <input
                  type="date"
                  className="input-field"
                  value={filters.endDate}
                  onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                  Category
                </label>
                <select
                  className="input-field"
                  value={filters.category}
                  onChange={(e) => setFilters({ ...filters, category: e.target.value })}
                >
                  <option value="all">All Categories</option>
                  {MAINTENANCE_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                  Building / Block
                </label>
                <select
                  className="input-field"
                  value={filters.block}
                  onChange={(e) => setFilters({ ...filters, block: e.target.value })}
                >
                  <option value="all">All Buildings / Blocks</option>
                  {patterns.availableBlocks.map((blk) => (
                    <option key={blk} value={blk}>
                      {blk}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Charts + Recurring Alerts */}
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="card p-5">
                <h3 className="text-sm font-bold text-slate-900 mb-1">Complaint Frequency by Category</h3>
                <p className="text-xs text-slate-500 mb-4">Most frequently reported problem areas</p>
                {patterns.categoryBreakdown.length === 0 ? (
                  <div className="h-56 flex items-center justify-center text-sm text-slate-400">
                    No complaints match selected filters.
                  </div>
                ) : (
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={patterns.categoryBreakdown}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Bar dataKey="total" name="Complaints" fill="#0d9488" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="card p-5">
                <h3 className="text-sm font-bold text-slate-900 mb-1">Complaint Volume Over Time</h3>
                <p className="text-xs text-slate-500 mb-4">Monthly frequency trend from historical records</p>
                {patterns.timelineTrend.length === 0 ? (
                  <div className="h-56 flex items-center justify-center text-sm text-slate-400">
                    Not enough historical data for selected filter window.
                  </div>
                ) : (
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={patterns.timelineTrend}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Bar dataKey="open" name="Open" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="resolved" name="Resolved" fill="#0f172a" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>

            <div className="grid lg:grid-cols-3 gap-6">
              {/* Building Hotspots */}
              <div className="card p-5">
                <h3 className="text-sm font-bold text-slate-900 mb-3">Building / Block Hotspots</h3>
                {patterns.blockHotspots.length === 0 ? (
                  <p className="text-sm text-slate-500">No block records in selected range.</p>
                ) : (
                  <div className="space-y-2.5">
                    {patterns.blockHotspots.map((b) => (
                      <div
                        key={b.block}
                        className={`p-3 rounded-lg border flex items-center justify-between ${
                          b.isElevated ? 'bg-orange-50 border-orange-200' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{b.block}</p>
                          <p className="text-xs text-slate-500">
                            {b.open} open • {b.resolved} resolved
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="text-lg font-extrabold text-slate-900">{b.total}</span>
                          {b.isElevated && (
                            <p className="text-[10px] font-bold uppercase text-orange-700">High Frequency</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recurring Issue Alerts */}
              <div className="card p-5 lg:col-span-2">
                <h3 className="text-sm font-bold text-slate-900 mb-3">
                  Detected Recurring Complaint Patterns ({patterns.alerts.length})
                </h3>
                {patterns.alerts.length === 0 ? (
                  <div className="p-6 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-500 text-center">
                    No repeated complaint clusters (2+ similar complaints) detected under the current filter.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                    {patterns.alerts.map((alert) => (
                      <div
                        key={alert.id}
                        className="p-3.5 rounded-lg border border-slate-200 bg-white flex items-start justify-between gap-3"
                      >
                        <div className="flex items-start gap-2.5">
                          <AlertTriangle
                            className={`w-4 h-4 mt-0.5 shrink-0 ${
                              alert.severity === 'high' ? 'text-red-600' : 'text-amber-600'
                            }`}
                          />
                          <div>
                            <p className="text-sm font-semibold text-slate-900">{alert.title}</p>
                            <p className="text-xs text-slate-600 mt-0.5">{alert.detail}</p>
                            <p className="text-[11px] text-slate-400 mt-1">
                              Scope: {alert.scope} • Latest: {formatDateTime(alert.latestAt)}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0 space-y-1">
                          <StatusBadge status={alert.severity} />
                          <p className="text-xs font-bold text-slate-700">{alert.count} reports</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* ============================================================== */}
          {/* FEATURE 4: PREDICTIVE MAINTENANCE RISK SCORING                 */}
          {/* ============================================================== */}
          <section className="space-y-4 pt-2 border-t border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-amber-600" />
                  Predictive Maintenance Risk Scoring
                </h2>
                <p className="text-xs text-slate-500">
                  Evaluates equipment servicing intervals, breakdown logs, and historical block complaints
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenAddEquip}
                disabled={migrationRequired}
                className="btn-primary py-2 text-xs"
              >
                <Plus className="w-4 h-4" />
                Add Equipment
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-700">
              <strong>Transparency Notice:</strong> {RISK_SCORE_DISCLAIMER}
            </div>

            <div className="grid lg:grid-cols-3 gap-6">
              <div className="card p-5">
                <h3 className="text-sm font-bold text-slate-900 mb-1">Risk Level Distribution</h3>
                <p className="text-xs text-slate-500 mb-3">
                  {riskSummary.needsInspectionCount} asset(s) flagged for inspection
                </p>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={riskSummary.chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="level" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                        {riskSummary.chartData.map((entry) => (
                          <Cell key={entry.level} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="card lg:col-span-2 overflow-hidden">
                {scoredEquipment.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    {migrationRequired
                      ? 'Apply migration 002_five_features.sql to load equipment records.'
                      : 'No equipment records yet. Click "Add Equipment" to track lifts, pumps, generators, and utilities.'}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                        <tr>
                          <th className="px-4 py-3">Equipment / Asset</th>
                          <th className="px-4 py-3">Service &amp; Failures</th>
                          <th className="px-4 py-3">Estimated Risk</th>
                          <th className="px-4 py-3">Score Factors</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {scoredEquipment.map((eq) => (
                          <tr key={eq.id} className="hover:bg-slate-50 align-top">
                            <td className="px-4 py-3">
                              <p className="font-semibold text-slate-900">{eq.name}</p>
                              <p className="text-xs text-slate-500">
                                {eq.block} • {formatLabel(eq.category)}
                              </p>
                              <div className="mt-1">
                                <StatusBadge status={eq.status} />
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600 space-y-1">
                              <p>
                                <strong>Last Service:</strong> {formatDate(eq.last_serviced_at)}
                              </p>
                              <p>
                                <strong>Interval:</strong> Every {eq.service_interval_days} days
                              </p>
                              <p>
                                <strong>Breakdowns:</strong> {eq.breakdown_count} •{' '}
                                <strong>Complaints:</strong> {eq.matchedComplaintsCount}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <span className="text-base font-extrabold text-slate-900">{eq.riskScore}</span>
                                <span className="text-xs text-slate-400">/100</span>
                              </div>
                              <div className="mt-1">
                                <StatusBadge status={eq.riskLevel} />
                              </div>
                              {eq.needsInspection && (
                                <p className="text-[11px] font-semibold text-orange-700 mt-1">
                                  Inspection Recommended
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">
                              <ul className="list-disc pl-4 space-y-0.5">
                                {eq.reasons.map((r, i) => (
                                  <li key={i}>{r}</li>
                                ))}
                              </ul>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex flex-wrap justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setServiceEquip(eq)}
                                  className="btn-teal py-1 px-2.5 text-xs"
                                  title="Log maintenance service"
                                >
                                  <Wrench className="w-3.5 h-3.5" />
                                  Log Service
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenLogs(eq)}
                                  className="btn-secondary py-1 px-2 text-xs"
                                  title="Service history"
                                >
                                  <History className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditEquip(eq)}
                                  className="btn-secondary py-1 px-2 text-xs"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteEquip(eq)}
                                  className="btn-danger py-1 px-2 text-xs"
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
            </div>
          </section>

          {/* ============================================================== */}
          {/* FEATURE 5: AI-POWERED PREVENTIVE MAINTENANCE RECOMMENDATIONS   */}
          {/* ============================================================== */}
          <section className="space-y-4 pt-2 border-t border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Brain className="w-5 h-5 text-navy-900" />
                  Preventive Maintenance Recommendations
                </h2>
                <p className="text-xs text-slate-500">
                  Actionable schedules derived from recurring complaints &amp; equipment risk estimates
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={recFilter}
                  onChange={(e) => setRecFilter(e.target.value)}
                  className="input-field w-auto py-1.5 text-xs"
                >
                  <option value="all">All Recommendations ({recommendations.length})</option>
                  <option value="pending">Pending</option>
                  <option value="accepted">Accepted</option>
                  <option value="completed">Completed</option>
                  <option value="rejected">Rejected</option>
                </select>
                <button
                  type="button"
                  onClick={handleGenerateRecommendations}
                  disabled={generating || migrationRequired}
                  className="btn-secondary py-1.5 px-3 text-xs"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refresh Engine
                </button>
              </div>
            </div>

            {engineInfo && (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center gap-2">
                <Cpu className="w-4 h-4 text-tealaccent-600 shrink-0" />
                <span>{engineInfo}</span>
              </div>
            )}

            {filteredRecs.length === 0 ? (
              <div className="card p-8 text-center text-sm text-slate-500">
                No recommendations in this view. Click <strong>Generate Recommendations</strong> to analyze current complaint patterns and equipment risk scores.
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {filteredRecs.map((rec) => {
                  const actionsList = Array.isArray(rec.corrective_actions) ? rec.corrective_actions : [];
                  return (
                    <div key={rec.id} className="card p-5 flex flex-col justify-between gap-4">
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="font-bold text-slate-900 text-sm">{rec.title}</h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {rec.block || 'Community-wide'} • {formatLabel(rec.category)}
                              {rec.risk_score !== null && ` • Est. Risk ${rec.risk_score}/100`}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge status={rec.risk_level} />
                            <StatusBadge status={rec.status} />
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                              {rec.source_type === 'ai' ? 'AI Generated' : 'Rule-Based Engine'}
                            </span>
                          </div>
                        </div>

                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                          <strong>Why triggered:</strong> {rec.reason}
                        </div>

                        <p className="text-xs text-tealaccent-700 font-semibold">
                          Suggested Schedule: {rec.suggested_schedule}
                        </p>

                        {actionsList.length > 0 && (
                          <div className="text-xs text-slate-600">
                            <p className="font-semibold text-slate-700 mb-1">Recommended Corrective Actions:</p>
                            <ul className="list-disc pl-4 space-y-0.5">
                              {actionsList.map((act, idx) => (
                                <li key={idx}>{act}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-400">
                          Logged {formatDate(rec.created_at)}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {rec.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleRecommendationAction(rec, 'accepted')}
                                className="btn-teal py-1 px-2.5 text-xs"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Accept
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRecommendationAction(rec, 'rejected')}
                                className="btn-danger py-1 px-2.5 text-xs"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                Reject
                              </button>
                            </>
                          )}
                          {(rec.status === 'accepted' || rec.status === 'pending') && (
                            <button
                              type="button"
                              onClick={() => handleRecommendationAction(rec, 'completed')}
                              className="btn-primary py-1 px-2.5 text-xs"
                            >
                              <ClipboardCheck className="w-3.5 h-3.5" />
                              Mark Completed
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Add / Edit Equipment Modal */}
      <Modal
        isOpen={equipModalOpen}
        onClose={() => setEquipModalOpen(false)}
        title={editingEquip ? `Edit Equipment: ${editingEquip.name}` : 'Add Equipment Asset'}
      >
        <form onSubmit={handleSaveEquip} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Equipment Name *</label>
              <input
                type="text"
                required
                className="input-field"
                value={equipForm.name}
                onChange={(e) => setEquipForm({ ...equipForm, name: e.target.value })}
                placeholder="e.g., Passenger Elevator #1"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
              <select
                className="input-field"
                value={equipForm.category}
                onChange={(e) => setEquipForm({ ...equipForm, category: e.target.value })}
              >
                {MAINTENANCE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Building / Block *</label>
              <input
                type="text"
                required
                className="input-field"
                value={equipForm.block}
                onChange={(e) => setEquipForm({ ...equipForm, block: e.target.value })}
                placeholder="e.g., Block A"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
              <input
                type="text"
                className="input-field"
                value={equipForm.location}
                onChange={(e) => setEquipForm({ ...equipForm, location: e.target.value })}
                placeholder="e.g., Lobby / Pump Room"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Last Serviced</label>
              <input
                type="date"
                className="input-field"
                value={equipForm.last_serviced_at}
                onChange={(e) => setEquipForm({ ...equipForm, last_serviced_at: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Interval (Days)</label>
              <input
                type="number"
                min={7}
                className="input-field"
                value={equipForm.service_interval_days}
                onChange={(e) => setEquipForm({ ...equipForm, service_interval_days: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Breakdowns</label>
              <input
                type="number"
                min={0}
                className="input-field"
                value={equipForm.breakdown_count}
                onChange={(e) => setEquipForm({ ...equipForm, breakdown_count: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Operational Status</label>
            <select
              className="input-field"
              value={equipForm.status}
              onChange={(e) => setEquipForm({ ...equipForm, status: e.target.value })}
            >
              {EQUIPMENT_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Maintenance Notes</label>
            <textarea
              rows={2}
              className="input-field"
              value={equipForm.notes}
              onChange={(e) => setEquipForm({ ...equipForm, notes: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEquipModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={savingEquip} className="btn-primary">
              {savingEquip ? 'Saving...' : 'Save Equipment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Log Maintenance Service Modal */}
      <Modal
        isOpen={Boolean(serviceEquip)}
        onClose={() => setServiceEquip(null)}
        title={serviceEquip ? `Log Servicing: ${serviceEquip.name}` : 'Log Servicing'}
      >
        {serviceEquip && (
          <form onSubmit={handleLogService} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Service Date *</label>
                <input
                  type="date"
                  required
                  className="input-field"
                  value={serviceForm.serviced_at}
                  onChange={(e) => setServiceForm({ ...serviceForm, serviced_at: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Service Type</label>
                <select
                  className="input-field"
                  value={serviceForm.service_type}
                  onChange={(e) => setServiceForm({ ...serviceForm, service_type: e.target.value })}
                >
                  <option value="preventive">Preventive Servicing</option>
                  <option value="inspection">Safety Inspection</option>
                  <option value="repair">Breakdown Repair (+1 breakdown count)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Performed By</label>
              <input
                type="text"
                className="input-field"
                value={serviceForm.performed_by}
                onChange={(e) => setServiceForm({ ...serviceForm, performed_by: e.target.value })}
                placeholder="Technician or vendor name"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Work Summary *</label>
              <textarea
                rows={3}
                required
                className="input-field"
                value={serviceForm.summary}
                onChange={(e) => setServiceForm({ ...serviceForm, summary: e.target.value })}
                placeholder="Parts inspected, lubrication, pressure check, or repair performed..."
              />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setServiceEquip(null)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={savingService} className="btn-teal">
                {savingService ? 'Logging...' : 'Save Service Record'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Equipment History Modal */}
      <Modal
        isOpen={Boolean(historyEquip)}
        onClose={() => setHistoryEquip(null)}
        title={historyEquip ? `Service History: ${historyEquip.name}` : 'Service History'}
      >
        {historyEquip && (
          <div className="space-y-3">
            {loadingLogs ? (
              <p className="text-sm text-slate-500">Loading servicing history...</p>
            ) : serviceLogs.length === 0 ? (
              <p className="text-sm text-slate-500">No servicing logs recorded for this asset yet.</p>
            ) : (
              <ol className="space-y-3 border-l-2 border-slate-200 pl-4">
                {serviceLogs.map((log) => (
                  <li key={log.id} className="text-sm">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={log.service_type} />
                      <span className="text-xs font-semibold text-slate-700">{formatDate(log.serviced_at)}</span>
                    </div>
                    {log.performed_by && (
                      <p className="text-xs text-slate-500 mt-1">Performed by: {log.performed_by}</p>
                    )}
                    <p className="text-xs text-slate-700 mt-1">{log.summary}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
