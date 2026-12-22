import React, { useEffect, useState, useCallback } from 'react';
import {
  ShieldCheck,
  ClipboardCheck,
  FileBarChart2,
  ThermometerSnowflake,
  AlertTriangle,
  Download,
  Printer,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Snowflake,
  Trash2,
} from 'lucide-react';
import api, { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge, { ComplianceBadge, formatLabel } from '../components/StatusBadge';
import StatCard from '../components/StatCard';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import Modal from '../components/Modal';
import SeoHead from '../components/SeoHead';

const HYGIENE_ITEMS = [
  { key: 'storage_area_clean', label: 'Storage area clean' },
  { key: 'food_above_floor', label: 'Food placed above floor level' },
  { key: 'separated_from_chemicals', label: 'Food separated from chemicals' },
  { key: 'raw_processed_separated', label: 'Raw and processed food separated' },
  { key: 'rejected_returned_separated', label: 'Rejected and returned food separated' },
  { key: 'packaging_intact', label: 'Packaging is intact' },
  { key: 'pest_control_completed', label: 'Pest-control check completed' },
  { key: 'cleaning_completed', label: 'Cleaning completed' },
  { key: 'staff_hygiene_completed', label: 'Staff hygiene check completed' },
];

const COMPLIANCE_REPORTS = [
  { key: 'temperature-compliance', label: 'Temperature Compliance' },
  { key: 'cold-chain-violations', label: 'Cold-Chain Violations' },
  { key: 'hygiene-history', label: 'Hygiene History' },
  { key: 'expired-disposed', label: 'Expired & Disposed' },
  { key: 'fefo-priority', label: 'FEFO Priority' },
  { key: 'warehouse-compliance', label: 'Warehouse Compliance' },
  { key: 'transport-compliance', label: 'Transport Compliance' },
  { key: 'fssai-summary', label: 'FSSAI Summary' },
];

function TempGauge({ current, min, max, isFrozen }) {
  if (current === null || current === undefined) return <span className="text-xs text-gray-400">No reading</span>;
  const t = Number(current);
  const lo = Number(min);
  const hi = Number(isFrozen ? Math.min(Number(max), -18) : max);
  const ok = t >= lo && t <= hi;
  const span = Math.max(4, hi - lo);
  const pct = Math.max(0, Math.min(100, ((t - (lo - span * 0.5)) / (span * 2)) * 100));

  return (
    <div className="min-w-[140px]">
      <div className="flex items-center justify-between text-xs">
        <span className={`font-bold ${ok ? 'text-emerald-700' : 'text-red-600'}`}>{t}°C</span>
        <span className="text-[11px] text-gray-400">
          {isFrozen ? `≤ -18°C` : `${lo}–${hi}°C`}
        </span>
      </div>
      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-gray-200">
        <div
          className={`h-full rounded-full transition-all ${ok ? 'bg-emerald-500' : 'bg-red-500'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function CompliancePage() {
  const { user } = useAuth();
  const toast = useToast();
  const isStaff = ['admin', 'warehouse_manager'].includes(user?.role);

  const [tab, setTab] = useState(isStaff ? 'dashboard' : 'fefo');
  const [dashboard, setDashboard] = useState(null);
  const [fefo, setFefo] = useState([]);
  const [hygiene, setHygiene] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [activeReport, setActiveReport] = useState('fssai-summary');
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Hygiene checklist form
  const [checklist, setChecklist] = useState({
    warehouse_id: '',
    notes: '',
    storage_area_clean: true,
    food_above_floor: true,
    separated_from_chemicals: true,
    raw_processed_separated: true,
    rejected_returned_separated: true,
    packaging_intact: true,
    pest_control_completed: true,
    cleaning_completed: true,
    staff_hygiene_completed: true,
  });

  // Admin override / disposal modals
  const [overrideModal, setOverrideModal] = useState(null);
  const [overrideForm, setOverrideForm] = useState({ compliance_status: 'compliant', reason: '', clear_thaw_flag: false });
  const [disposeModal, setDisposeModal] = useState(null);
  const [disposeReason, setDisposeReason] = useState('');

  const loadTab = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'dashboard' && isStaff) {
        const { data } = await api.get('/compliance/dashboard');
        setDashboard(data.data);
      } else if (tab === 'fefo') {
        const { data } = await api.get('/compliance/fefo');
        setFefo(data.data || []);
      } else if (tab === 'hygiene' && isStaff) {
        const [hRes, wRes] = await Promise.all([api.get('/compliance/hygiene'), api.get('/warehouses')]);
        setHygiene(hRes.data.data || []);
        const whs = wRes.data.data || [];
        setWarehouses(whs);
        if (whs.length && !checklist.warehouse_id) {
          setChecklist((p) => ({ ...p, warehouse_id: String(whs[0].id) }));
        }
      } else if (tab === 'reports' && isStaff) {
        const { data } = await api.get(`/compliance/reports/${activeReport}`);
        setReportData(data.data);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [tab, isStaff, activeReport]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  const handleRecalcFefo = async () => {
    try {
      const { data } = await api.post('/compliance/fefo/recalculate');
      toast.success(data.message);
      loadTab();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleHygieneSubmit = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/compliance/hygiene', {
        ...checklist,
        warehouse_id: Number(checklist.warehouse_id),
      });
      toast[data.data.overall_status === 'passed' ? 'success' : 'warning'](data.message);
      loadTab();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleOverride = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.patch(`/compliance/batches/${overrideModal.id}/override`, overrideForm);
      toast.success(data.message);
      setOverrideModal(null);
      loadTab();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleDispose = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.patch(`/compliance/batches/${disposeModal.id}/dispose`, { reason: disposeReason });
      toast.success(data.message);
      setDisposeModal(null);
      setDisposeReason('');
      loadTab();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const exportCsv = async () => {
    try {
      const res = await api.get(`/compliance/reports/${activeReport}?format=csv`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `freshflow-fssai-${activeReport}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const kpis = dashboard?.kpis || {};
  const reportRows = reportData?.rows || [];
  const reportHeaders = reportRows.length ? Object.keys(reportRows[0]) : [];

  return (
    <div className="space-y-6">
      <SeoHead
        title="FSSAI Food Safety & Cold-Chain Compliance"
        description="Internal monitoring and compliance-support module for product-specific temperature ranges, FEFO priority, hygiene checklists, and reports."
      />

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
            <ShieldCheck className="h-6 w-6 text-forest-800" /> FSSAI-Aligned Food Safety &amp; Compliance
          </h2>
          <p className="text-sm text-gray-500">
            Internal monitoring and compliance-support system • Product-specific temperature rules • FEFO inventory control
          </p>
        </div>
        {isStaff && (
          <button onClick={handleRecalcFefo} className="btn-secondary no-print">
            <RefreshCw className="h-4 w-4" /> Refresh FEFO Priority
          </button>
        )}
      </div>

      {/* Academic Disclaimer */}
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong>Academic Note:</strong> FreshFlow is an academic software project and does not replace official FSSAI certification, inspection or legal advice.
        </span>
        <div className="flex flex-wrap gap-3 font-semibold text-forest-900">
          <a href="https://www.fssai.gov.in/food-law/regulations" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">
            FSSAI Regulations <ExternalLink className="h-3 w-3" />
          </a>
          <a href="https://fssai.gov.in/upload/advisories/2024/07/669a5e5daca83direction%20merged.pdf" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">
            Direction PDF <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 no-print">
        {isStaff && (
          <button onClick={() => setTab('dashboard')} className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${tab === 'dashboard' ? 'bg-forest-800 text-white' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}`}>
            Compliance Dashboard
          </button>
        )}
        <button onClick={() => setTab('fefo')} className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${tab === 'fefo' ? 'bg-forest-800 text-white' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}`}>
          FEFO Inventory
        </button>
        {isStaff && (
          <>
            <button onClick={() => setTab('hygiene')} className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${tab === 'hygiene' ? 'bg-forest-800 text-white' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}`}>
              <ClipboardCheck className="mr-1 inline h-3.5 w-3.5" /> Hygiene Checklist
            </button>
            <button onClick={() => setTab('reports')} className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${tab === 'reports' ? 'bg-forest-800 text-white' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}`}>
              <FileBarChart2 className="mr-1 inline h-3.5 w-3.5" /> Compliance Reports
            </button>
          </>
        )}
      </div>

      <ErrorBanner message={error} onRetry={loadTab} />

      {loading ? (
        <LoadingSpinner label="Loading compliance data..." />
      ) : (
        <>
          {/* TAB 1: DASHBOARD */}
          {tab === 'dashboard' && isStaff && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <StatCard title="Compliant Batches" value={kpis.compliant_batches || 0} icon={ShieldCheck} tone="emerald" />
                <StatCard title="Temp Violations" value={kpis.total_temp_violations || 0} icon={ThermometerSnowflake} tone="red" />
                <StatCard title="Expired Batches" value={kpis.expired_batches || 0} icon={AlertTriangle} tone="red" />
                <StatCard title="Pending Hygiene" value={kpis.pending_hygiene_checks || 0} icon={ClipboardCheck} tone="orange" />
                <StatCard title="Disposal Required" value={kpis.disposal_required_batches || 0} icon={Trash2} tone="red" />
                <StatCard title="Rejected Batches" value={kpis.rejected_batches || 0} icon={XCircle} tone="red" />
                <StatCard title="Frozen ≤ -18°C" value={kpis.frozen_below_minus_18 || 0} subtitle={`${kpis.frozen_above_minus_18 || 0} breached`} icon={Snowflake} tone="blue" />
                <StatCard title="Temp Warning" value={kpis.temp_warning_batches || 0} icon={AlertTriangle} tone="yellow" />
                <StatCard title="Non-Compliant" value={kpis.non_compliant_batches || 0} icon={XCircle} tone="red" />
                <StatCard title="FEFO Urgent (≤3d)" value={kpis.fefo_urgent_count || 0} icon={CheckCircle2} tone="orange" />
              </div>

              {/* Status Legend */}
              <div className="card p-4">
                <div className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-500">Compliance Status Legend</div>
                <div className="flex flex-wrap gap-2">
                  {['compliant', 'temperature_warning', 'hygiene_pending', 'non_compliant', 'expired', 'rejected', 'disposal_required'].map((s) => (
                    <ComplianceBadge key={s} status={s} />
                  ))}
                </div>
              </div>

              {/* Warehouse-wise & Transport-wise Compliance */}
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="card overflow-hidden">
                  <div className="border-b border-gray-200 px-5 py-3.5 text-sm font-bold text-gray-900">Warehouse-wise Compliance</div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200 text-xs">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="table-th">Warehouse</th>
                          <th className="table-th">Compliant</th>
                          <th className="table-th">Warnings</th>
                          <th className="table-th">Critical</th>
                          <th className="table-th">Hygiene</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {(dashboard?.warehouse_compliance || []).map((w) => (
                          <tr key={w.id}>
                            <td className="table-td font-semibold">{w.name}</td>
                            <td className="table-td text-emerald-700 font-bold">{w.compliant_count}</td>
                            <td className="table-td text-orange-600 font-bold">{w.warning_count}</td>
                            <td className="table-td text-red-600 font-bold">{w.critical_count}</td>
                            <td className="table-td"><StatusBadge status={w.latest_hygiene_status || 'pending'} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="card overflow-hidden">
                  <div className="border-b border-gray-200 px-5 py-3.5 text-sm font-bold text-gray-900">Transport-wise Compliance</div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200 text-xs">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="table-th">Order / Product</th>
                          <th className="table-th">Temp Gauge</th>
                          <th className="table-th">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {(dashboard?.transport_compliance || []).map((t) => (
                          <tr key={t.order_code}>
                            <td className="table-td">
                              <div className="font-semibold">{t.order_code} — {t.product_name}</div>
                              <div className="text-[11px] text-gray-400">{t.transporter_name || 'Unassigned'}</div>
                            </td>
                            <td className="table-td">
                              <TempGauge current={t.current_temp_c} min={t.required_min_temp_c} max={t.required_max_temp_c} isFrozen={t.is_frozen} />
                            </td>
                            <td className="table-td"><ComplianceBadge status={t.transport_compliance} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: FEFO INVENTORY */}
          {tab === 'fefo' && (
            <div className="card overflow-hidden">
              <div className="border-b border-gray-200 px-5 py-4">
                <h3 className="text-sm font-bold text-gray-900">FEFO (First Expire, First Out) Inventory Priority</h3>
                <p className="text-xs text-gray-500">Batches are sorted by nearest expiry date. Priority #1 safe batch must be dispatched or listed first.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="table-th">FEFO</th>
                      <th className="table-th">Product / Batch</th>
                      <th className="table-th">Expiry</th>
                      <th className="table-th">Product-Specific Temp</th>
                      <th className="table-th">Avail / Rem</th>
                      <th className="table-th">Compliance</th>
                      {user?.role === 'admin' && <th className="table-th text-right">Admin Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 bg-white">
                    {fefo.map((b) => (
                      <tr key={b.id} className={b.fefo_priority === 1 ? 'bg-emerald-50/50' : 'hover:bg-gray-50'}>
                        <td className="table-td">
                          {b.fefo_priority ? (
                            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-extrabold ${b.fefo_priority === 1 ? 'bg-emerald-600 text-white' : 'bg-forest-100 text-forest-800'}`}>
                              #{b.fefo_priority} {b.fefo_priority === 1 ? '• Use First' : ''}
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400">—</span>
                          )}
                        </td>
                        <td className="table-td">
                          <div className="flex items-center gap-1.5 font-semibold text-gray-900">
                            {Boolean(b.is_frozen) && <Snowflake className="h-3.5 w-3.5 text-sky-600" title="Frozen product (≤ -18°C)" />}
                            {b.product_name}
                          </div>
                          <div className="text-xs text-gray-500">{b.batch_code} • {b.fssai_category}</div>
                          {Boolean(b.thaw_detected) && <span className="text-[11px] font-bold text-red-600">⚠ Thaw Detected — Review Required</span>}
                        </td>
                        <td className="table-td text-xs">
                          <div>{String(b.expiry_date).slice(0, 10)}</div>
                          <div className={Number(b.days_to_expiry) <= 2 ? 'font-bold text-red-600' : 'text-gray-500'}>
                            {Number(b.days_to_expiry) < 0 ? 'Expired' : Number(b.days_to_expiry) === 0 ? 'Today' : `${b.days_to_expiry}d left`}
                          </div>
                        </td>
                        <td className="table-td">
                          <TempGauge current={b.current_temp_c} min={b.required_min_temp_c} max={b.required_max_temp_c} isFrozen={b.is_frozen} />
                        </td>
                        <td className="table-td text-xs">
                          <strong>{b.available_qty_kg ?? b.remaining_qty_kg}</strong> / {b.remaining_qty_kg} kg
                        </td>
                        <td className="table-td">
                          <ComplianceBadge status={b.compliance_status} />
                        </td>
                        {user?.role === 'admin' && (
                          <td className="table-td text-right space-x-1.5">
                            <button
                              onClick={() => {
                                setOverrideModal(b);
                                setOverrideForm({ compliance_status: b.compliance_status, reason: '', clear_thaw_flag: Boolean(b.thaw_detected) });
                              }}
                              className="btn-secondary px-2.5 py-1 text-xs"
                            >
                              Override
                            </button>
                            {b.batch_status !== 'disposed' && (
                              <button
                                onClick={() => setDisposeModal(b)}
                                className="btn-danger px-2.5 py-1 text-xs"
                              >
                                Dispose
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: HYGIENE CHECKLIST */}
          {tab === 'hygiene' && isStaff && (
            <div className="grid gap-6 lg:grid-cols-5">
              <form onSubmit={handleHygieneSubmit} className="card space-y-4 p-6 lg:col-span-2">
                <h3 className="text-base font-bold text-gray-900">Submit 9-Point Warehouse Hygiene Checklist</h3>
                <div>
                  <label className="label">Warehouse *</label>
                  <select
                    required
                    value={checklist.warehouse_id}
                    onChange={(e) => setChecklist({ ...checklist, warehouse_id: e.target.value })}
                    className="input-field"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  {HYGIENE_ITEMS.map((item) => (
                    <label key={item.key} className="flex cursor-pointer items-center gap-3 rounded-lg border border-gray-200 px-3 py-2 text-sm hover:bg-forest-50/50">
                      <input
                        type="checkbox"
                        checked={checklist[item.key]}
                        onChange={(e) => setChecklist({ ...checklist, [item.key]: e.target.checked })}
                        className="h-4 w-4 rounded border-gray-300 text-forest-700 focus:ring-forest-600"
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>

                <div>
                  <label className="label">Inspector Notes</label>
                  <textarea
                    rows={2}
                    value={checklist.notes}
                    onChange={(e) => setChecklist({ ...checklist, notes: e.target.value })}
                    className="input-field"
                    placeholder="Observations or corrective actions..."
                  />
                </div>
                <button type="submit" className="btn-primary w-full">Submit Hygiene Checklist</button>
              </form>

              <div className="card overflow-hidden lg:col-span-3">
                <div className="border-b border-gray-200 px-5 py-4 text-sm font-bold text-gray-900">
                  Hygiene Checklist History ({hygiene.length})
                </div>
                <div className="divide-y divide-gray-100 max-h-[560px] overflow-y-auto">
                  {hygiene.map((h) => (
                    <div key={h.id} className="p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-sm text-gray-900">{h.warehouse_name} ({h.warehouse_code})</div>
                          <div className="text-xs text-gray-500">By {h.submitted_by_name} • {new Date(h.submitted_at).toLocaleString()}</div>
                        </div>
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${h.overall_status === 'passed' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                          {h.overall_status}
                        </span>
                      </div>
                      {h.notes && <p className="mt-2 text-xs text-gray-600">{h.notes}</p>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: 8 COMPLIANCE REPORTS */}
          {tab === 'reports' && isStaff && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 no-print">
                <div className="flex flex-wrap gap-1.5">
                  {COMPLIANCE_REPORTS.map((r) => (
                    <button
                      key={r.key}
                      onClick={() => setActiveReport(r.key)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${activeReport === r.key ? 'bg-forest-800 text-white' : 'bg-white border text-gray-700 hover:bg-gray-50'}`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button onClick={exportCsv} className="btn-accent px-3 py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> CSV</button>
                  <button onClick={() => window.print()} className="btn-secondary px-3 py-1.5 text-xs"><Printer className="h-3.5 w-3.5" /> Print</button>
                </div>
              </div>

              <div className="card overflow-hidden">
                <div className="border-b border-gray-200 bg-forest-50/50 px-5 py-3.5">
                  <h3 className="text-base font-bold text-gray-900">{reportData?.title}</h3>
                  <p className="text-xs text-gray-500">Total records: {reportData?.total_records ?? 0}</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200 text-xs">
                    <thead className="bg-gray-50">
                      <tr>
                        {reportHeaders.map((h) => <th key={h} className="table-th">{formatLabel(h)}</th>)}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {reportRows.map((row, idx) => (
                        <tr key={idx}>
                          {reportHeaders.map((h) => (
                            <td key={h} className="table-td">
                              {row[h] === null || row[h] === undefined ? '—' : String(row[h]).slice(0, 24)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Admin Override Modal */}
      <Modal open={Boolean(overrideModal)} onClose={() => setOverrideModal(null)} title={`Manual Compliance Override — ${overrideModal?.batch_code}`}>
        <form onSubmit={handleOverride} className="space-y-4">
          <div>
            <label className="label">New Compliance Status</label>
            <select value={overrideForm.compliance_status} onChange={(e) => setOverrideForm({ ...overrideForm, compliance_status: e.target.value })} className="input-field">
              {['compliant', 'temperature_warning', 'hygiene_pending', 'non_compliant', 'expired', 'rejected', 'disposal_required'].map((s) => (
                <option key={s} value={s}>{formatLabel(s)}</option>
              ))}
            </select>
          </div>
          {Boolean(overrideModal?.thaw_detected) && (
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={overrideForm.clear_thaw_flag} onChange={(e) => setOverrideForm({ ...overrideForm, clear_thaw_flag: e.target.checked })} />
              Clear thaw-review flag after authorized inspection
            </label>
          )}
          <div>
            <label className="label">Audit Reason (Required) *</label>
            <textarea required minLength={5} rows={3} value={overrideForm.reason} onChange={(e) => setOverrideForm({ ...overrideForm, reason: e.target.value })} className="input-field" placeholder="Explain authorized inspection & reason..." />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOverrideModal(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Confirm Override</button>
          </div>
        </form>
      </Modal>

      {/* Admin Final Disposal Modal */}
      <Modal open={Boolean(disposeModal)} onClose={() => setDisposeModal(null)} title={`Approve Final Disposal — ${disposeModal?.batch_code}`}>
        <form onSubmit={handleDispose} className="space-y-4">
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
            This will mark {disposeModal?.remaining_qty_kg} kg as wasted/disposed and permanently block sales and donations.
          </p>
          <div>
            <label className="label">Disposal Reason (Required) *</label>
            <textarea required minLength={5} rows={3} value={disposeReason} onChange={(e) => setDisposeReason(e.target.value)} className="input-field" placeholder="Inspection failure, spoilage, expired..." />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDisposeModal(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-danger">Approve Disposal</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
