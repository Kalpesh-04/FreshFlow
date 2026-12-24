import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  Plus,
  Bell,
  Calendar,
  ThermometerSnowflake,
  ShieldCheck,
  HeartHandshake,
  Tag,
  Package,
  Mail,
  Check,
  Trash,
  ChevronLeft,
  ChevronRight,
  Gift,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import api, { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useRealtime } from '../context/RealtimeContext';
import { useToast } from '../context/ToastContext';
import { ROLE_API_DASHBOARD, ROLE_DASHBOARD_TITLE } from '../utils/routeAccess';
import SeoHead from '../components/SeoHead';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import { formatLabel } from '../components/StatusBadge';

function RadialRing({ percent = 0, color = '#10d9a0', size = 76, stroke = 6 }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const dash = (clamped / 100) * circ;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute text-sm font-extrabold">{Math.round(clamped)}%</span>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { unreadCount } = useRealtime();
  const toast = useToast();
  const outlet = useOutletContext() || {};
  const darkMode = outlet.darkMode !== undefined ? outlet.darkMode : true;

  const [data, setData] = useState(null);
  const [contactMessages, setContactMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const endpoint = ROLE_API_DASHBOARD[user?.role] || '/dashboard/summary';
      const reqs = [api.get(endpoint)];
      if (user?.role === 'admin') reqs.push(api.get('/contact'));
      const [summaryRes, contactRes] = await Promise.all(reqs);
      setData(summaryRes.data.data);
      if (contactRes) setContactMessages(contactRes.data.data.items || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    load();
  }, [load]);

  const updateMsgStatus = async (id, status) => {
    try {
      await api.patch(`/contact/${id}/status`, { status });
      setContactMessages((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
      toast.success(`Inquiry marked as ${status}`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const deleteMsg = async (id) => {
    try {
      await api.delete(`/contact/${id}`);
      setContactMessages((prev) => prev.filter((m) => m.id !== id));
      toast.success('Contact message deleted');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const kpis = data?.kpis || {};
  const totalStock = Number(kpis.total_stock_kg || 0);
  const totalBatches = Number(kpis.total_batches || 0);
  const tempAlerts = data?.temperature_alerts || [];
  const warehouseReport = data?.warehouse_report || [];
  const productReport = data?.product_report || [];
  const recentActivities = data?.recent_activities || [];

  const riskMap = useMemo(() => {
    const map = { safe: { count: 0, kg: 0 }, monitor: { count: 0, kg: 0 }, near_expiry: { count: 0, kg: 0 }, high_risk: { count: 0, kg: 0 } };
    (data?.risk_breakdown || []).forEach((r) => {
      if (map[r.risk_level]) map[r.risk_level] = { count: Number(r.count || 0), kg: Number(r.quantity_kg || 0) };
    });
    return map;
  }, [data?.risk_breakdown]);

  const safePct = totalStock > 0 ? Math.round((riskMap.safe.kg / totalStock) * 100) : 0;
  const urgentPct = totalStock > 0 ? Math.round(((riskMap.near_expiry.kg + riskMap.high_risk.kg) / totalStock) * 100) : 0;

  // Week calendar strip around today
  const weekDays = useMemo(() => {
    const today = new Date();
    const dayOfWeek = (today.getDay() + 6) % 7; // Mon=0..Sun=6
    const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    return labels.map((label, idx) => {
      const d = new Date(today);
      d.setDate(today.getDate() - dayOfWeek + idx);
      return { label, date: d.getDate(), isToday: idx === dayOfWeek };
    });
  }, []);

  const currentMonthLabel = new Date().toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const dashboardTitle = ROLE_DASHBOARD_TITLE[user?.role] || 'Dashboard';
  const firstName = user?.full_name?.split(' ')[0] || 'User';

  const cardCls = darkMode
    ? 'ff-spec-glass text-[#F5F5F7]'
    : 'rounded-[18px] border border-white/75 bg-[linear-gradient(145deg,rgba(255,255,255,0.70)_0%,rgba(244,245,255,0.56)_100%)] backdrop-blur-xl text-gray-900 shadow-[0_10px_30px_rgba(74,59,232,0.08),inset_0_1px_0_rgba(255,255,255,0.9)]';

  const innerCardCls = darkMode
    ? 'rounded-xl ff-spec-inner'
    : 'rounded-xl border border-white/80 bg-white/60 backdrop-blur-md';

  const mutedText = darkMode ? 'text-[#A0A0AC]' : 'text-gray-500';

  const filteredProducts = useMemo(() => {
    if (priorityFilter === 'high') return productReport.filter((p) => Number(p.avg_risk) >= 60);
    if (priorityFilter === 'safe') return productReport.filter((p) => Number(p.avg_risk) < 60);
    return productReport;
  }, [productReport, priorityFilter]);

  const latestInquiry = contactMessages[0];

  if (loading) {
    return (
      <div className="py-20">
        <LoadingSpinner label="Loading FreshFlow dashboard..." />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <SeoHead
        title={dashboardTitle}
        description={`FreshFlow ${dashboardTitle} — cold-chain monitoring, spoilage alerts, and redistribution.`}
      />

      <ErrorBanner message={error} onRetry={load} />

      {/* ROW 1: Greeting + 4 Quick Action Glossy Tiles (compact height so full grid fits!) */}
      <div className="grid gap-3 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-4">
          <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl flex items-center gap-2">
            Hi, {firstName}! <Sparkles className="h-[18px] w-[18px] text-amber-300" />
          </h1>
          <p className={`mt-0.5 text-xs font-semibold ${darkMode ? 'text-white/85' : 'text-gray-700'}`}>
            What are your cold-chain plans for today?
          </p>
          <p className={`mt-0.5 text-[11px] ${mutedText}`}>
            {dashboardTitle} • {totalBatches} batches • {Math.round(totalStock).toLocaleString()} kg active stock
          </p>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:col-span-8 lg:grid-cols-4">
          <Link
            to={['supplier', 'admin'].includes(user?.role) ? '/batches/new' : '/products'}
            className={`group flex h-[62px] items-center justify-center rounded-2xl transition hover:scale-[1.02] ${
              darkMode
                ? 'ff-spec-gold-dashed'
                : 'border border-dashed border-indigo-300 bg-indigo-50/75 hover:bg-indigo-100'
            }`}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#6b5eff] to-[#4a3be8] text-white shadow-[0_0_22px_rgba(93,79,248,0.65)] transition group-hover:scale-110">
              <Plus className="h-4 w-4" />
            </span>
          </Link>

          <Link
            to="/compliance"
            className={`flex h-[62px] items-center gap-2.5 rounded-2xl px-3.5 transition hover:scale-[1.02] ${
              darkMode
                ? 'ff-spec-gold-tile'
                : 'border border-amber-200 bg-amber-50/75 hover:bg-amber-50'
            }`}
          >
            <ShieldCheck className="h-[18px] w-[18px] shrink-0 text-amber-300" />
            <div className="min-w-0">
              <div className="truncate text-xs font-bold">Stay compliant</div>
              <div className={`truncate text-[10px] ${mutedText}`}>FSSAI &amp; FEFO checks</div>
            </div>
          </Link>

          <Link
            to="/temperature"
            className={`flex h-[62px] items-center gap-2.5 rounded-2xl px-3.5 transition hover:scale-[1.02] ${
              darkMode
                ? 'ff-spec-gold-tile'
                : 'border border-emerald-200 bg-emerald-50/75 hover:bg-emerald-50'
            }`}
          >
            <ThermometerSnowflake className="h-[18px] w-[18px] shrink-0 text-emerald-400" />
            <div className="min-w-0">
              <div className="truncate text-xs font-bold">Sync sensors</div>
              <div className={`truncate text-[10px] ${mutedText}`}>{tempAlerts.length} active alerts</div>
            </div>
          </Link>

          <Link
            to={user?.role === 'retailer' ? '/discounts' : '/donations'}
            className={`flex h-[62px] items-center gap-2.5 rounded-2xl px-3.5 transition hover:scale-[1.02] ${
              darkMode
                ? 'ff-spec-gold-tile'
                : 'border border-violet-200 bg-violet-50/75 hover:bg-violet-50'
            }`}
          >
            <HeartHandshake className="h-[18px] w-[18px] shrink-0 text-violet-400" />
            <div className="min-w-0">
              <div className="truncate text-xs font-bold">Redistribute</div>
              <div className={`truncate text-[10px] ${mutedText}`}>Discounts &amp; NGO aid</div>
            </div>
          </Link>
        </div>
      </div>

      {/* MAIN 3-COLUMN EQUAL-HEIGHT BENTO GRID (Fits cleanly on 1 laptop screen!) */}
      <div className="grid gap-3 lg:grid-cols-12 lg:items-stretch">
        {/* === COLUMN 1 (Left, 4 cols): Notifications + Cold-Hub Progress Bars === */}
        <div className="flex flex-col gap-3 lg:col-span-4">
          {/* Notifications Card */}
          <div className={`${cardCls} p-3.5`}>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide">
                <Bell className="h-3.5 w-3.5 text-[#818cf8]" /> Notifications
              </h2>
              <Link to="/notifications" className={`text-[11px] font-semibold hover:underline ${mutedText}`}>
                View all ({unreadCount})
              </Link>
            </div>
            {tempAlerts.length === 0 ? (
              <EmptyState title="No alerts right now" description="All cold-chain readings are within safe limits." />
            ) : (
              <div className="space-y-2">
                {tempAlerts.slice(0, 2).map((alert) => (
                  <Link
                    key={alert.id}
                    to="/temperature"
                    className={`block p-2.5 transition hover:border-amber-300/45 ${innerCardCls}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          <span className="truncate">{alert.product_name || alert.warehouse_name || 'Temperature Breach'}</span>
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                        </div>
                        <p className={`mt-0.5 text-[10px] ${mutedText}`}>
                          Recorded {alert.temperature_c}°C • Safe {alert.safe_min_c}°C–{alert.safe_max_c}°C
                        </p>
                      </div>
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                    </div>
                    <div className={`mt-1.5 flex flex-wrap gap-1.5 text-[9.5px] ${mutedText}`}>
                      <span className={`rounded-full border px-2 py-[1px] ${darkMode ? 'border-white/15 bg-white/[0.05]' : 'border-gray-200 bg-white/70'}`}>
                        {alert.warehouse_name || 'Cold Hub'}
                      </span>
                      <span className={`rounded-full border px-2 py-[1px] ${darkMode ? 'border-white/15 bg-white/[0.05]' : 'border-gray-200 bg-white/70'}`}>
                        Live Sensor
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Cold-Hub Utilization */}
          <div className={`${cardCls} flex-1 p-3.5`}>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide">
                <Package className="h-3.5 w-3.5 text-amber-300" /> Cold-Hub Utilization
              </h2>
              <div className="flex items-center gap-1.5">
                <div className="flex -space-x-1.5">
                  {warehouseReport.slice(0, 2).map((w, idx) => (
                    <span
                      key={w.id}
                      className={`flex h-[18px] w-[18px] items-center justify-center rounded-full border text-[8.5px] font-bold ${
                        darkMode ? 'border-[#11121a]' : 'border-white'
                      } ${idx === 0 ? 'bg-emerald-500 text-white' : 'bg-sky-500 text-white'}`}
                    >
                      {(w.name || 'H').charAt(0).toUpperCase()}
                    </span>
                  ))}
                  {warehouseReport.length > 0 && (
                    <span className={`flex h-[18px] w-[18px] items-center justify-center rounded-full border bg-[#5d4ff8] text-[8.5px] font-bold text-white ${darkMode ? 'border-[#11121a]' : 'border-white'}`}>
                      +{warehouseReport.length}
                    </span>
                  )}
                </div>
                <Link to="/warehouses" className={`text-[11px] font-semibold hover:underline ${mutedText}`}>Manage</Link>
              </div>
            </div>
            <div className="space-y-2">
              {(warehouseReport.length ? warehouseReport.slice(0, 3) : []).map((w, idx) => {
                const cap = Math.max(1, Number(w.capacity_kg || 1000));
                const pct = Math.min(100, Math.round((Number(w.stock_kg || 0) / cap) * 100));
                const barColor =
                  idx === 0
                    ? 'bg-[#00e5c3] shadow-[0_0_12px_rgba(0,229,195,0.55)]'
                    : idx === 1
                    ? 'bg-[#4c82fb] shadow-[0_0_12px_rgba(76,130,251,0.55)]'
                    : 'bg-[#f59e0b] shadow-[0_0_12px_rgba(245,158,11,0.5)]';
                return (
                  <div key={w.id} className={`p-2.5 ${innerCardCls}`}>
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="truncate">{w.name}</span>
                      <span className={`shrink-0 rounded-md border px-1.5 py-[1px] text-[10px] font-bold ${darkMode ? 'border-white/15 bg-white/[0.08] text-white' : 'border-indigo-200 bg-indigo-50 text-indigo-800'}`}>
                        {w.current_temp_c}°C
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className={`h-1.5 flex-1 overflow-hidden rounded-full ${darkMode ? 'bg-white/12' : 'bg-gray-200'}`}>
                        <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${Math.max(8, pct)}%` }} />
                      </div>
                      <span className="text-[10.5px] font-extrabold">{pct}%</span>
                    </div>
                    <div className={`mt-1 flex items-center justify-between text-[10px] ${mutedText}`}>
                      <span>{Number(w.stock_kg).toLocaleString()} kg stored</span>
                      <span>Cap {cap.toLocaleString()} kg</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* === COLUMN 2 (Center, 4 cols): Priority Batches + Indigo Feature Card === */}
        <div className="flex flex-col gap-3 lg:col-span-4">
          <div className={`${cardCls} flex flex-1 flex-col p-3.5`}>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide">
                <Tag className="h-3.5 w-3.5 text-sky-400" /> Priority Batches
              </h2>
              <Link to="/spoilage-risk" className={`text-[11px] font-semibold hover:underline ${mutedText}`}>
                View all
              </Link>
            </div>

            {/* Filter Pills */}
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {[
                { key: 'high', label: 'High Risk' },
                { key: 'safe', label: 'Safe' },
                { key: 'all', label: 'All' },
              ].map((f) => (
                <button
                  key={f.key}
                  onClick={() => setPriorityFilter(f.key)}
                  className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold transition ${
                    priorityFilter === f.key
                      ? 'bg-gradient-to-r from-[#6d5eff] to-[#4c3ce8] text-white shadow-[0_0_14px_rgba(93,79,248,0.45)]'
                      : darkMode
                      ? 'border border-white/15 bg-white/[0.05] text-white/75 hover:bg-white/[0.10] hover:text-white'
                      : 'border border-gray-200 bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              {filteredProducts.slice(0, 2).map((p) => {
                const risk = Number(p.avg_risk || 0);
                const badgeCls =
                  risk >= 75
                    ? 'bg-rose-500/25 text-rose-200 ring-rose-400/40'
                    : risk >= 45
                    ? 'bg-amber-500/25 text-amber-200 ring-amber-400/40'
                    : 'bg-emerald-500/25 text-emerald-200 ring-emerald-400/40';
                const tagLabel = risk >= 75 ? 'HIGH' : risk >= 45 ? 'MONITOR' : 'SAFE';
                return (
                  <Link
                    key={p.name}
                    to="/products"
                    className={`block p-2.5 transition hover:border-amber-300/45 ${innerCardCls}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold">{p.name}</span>
                      <span className={`rounded-md px-2 py-0.5 text-[9px] font-extrabold tracking-wider ring-1 ring-inset ${badgeCls}`}>
                        {tagLabel}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[10.5px]">
                      <span className="rounded-md bg-emerald-500/18 px-2 py-0.5 font-semibold text-emerald-300">
                        {formatLabel(p.category)}
                      </span>
                      <span className={mutedText}>{Math.round(Number(p.stock_kg || 0))} kg • {risk}% risk</span>
                    </div>
                  </Link>
                );
              })}
            </div>

            <Link
              to={['supplier', 'admin'].includes(user?.role) ? '/batches/new' : '/products'}
              className={`mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed py-2 text-xs font-semibold transition ${
                darkMode
                  ? 'border-white/25 bg-white/[0.03] text-white/80 hover:border-[#6b5eff] hover:bg-white/[0.07] hover:text-white'
                  : 'border-indigo-200 text-indigo-700 hover:bg-indigo-50'
              }`}
            >
              <Plus className="h-3.5 w-3.5" /> Add new batch
            </Link>
          </div>

          {/* Vibrant Liquid-Indigo Glossy Feature CTA Card — ALWAYS fully visible! */}
          <div className="ff-spec-cta relative shrink-0 overflow-hidden rounded-[16px] p-4 text-center text-white">
            <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-white/18 shadow-inner">
              <Gift className="h-5 w-5 text-amber-300" />
            </div>
            <h3 className="text-base font-extrabold">Zero-Waste Redistribution</h3>
            <p className="mx-auto mt-0.5 max-w-[260px] text-[11px] text-indigo-100/90">
              {Number(kpis.total_donated_kg || 0).toLocaleString()} kg donated via NGOs • {Number(kpis.total_wasted_kg || 0).toLocaleString()} kg disposed
            </p>
            <Link
              to="/compliance"
              className="mt-3 inline-flex items-center justify-center rounded-xl bg-[#0e0f14] px-4 py-1.5 text-xs font-bold text-white shadow-lg transition hover:bg-black hover:scale-105"
            >
              Open Compliance
            </Link>
          </div>
        </div>

        {/* === COLUMN 3 (Right, 4 cols): Week Calendar + Dual Radial Gauges + Highlight === */}
        <div className="flex flex-col gap-3 lg:col-span-4">
          {/* Calendar Strip Card */}
          <div className={`${cardCls} p-3.5`}>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide">
                <Calendar className="h-3.5 w-3.5 text-[#818cf8]" /> {currentMonthLabel}
              </h2>
              <div className={`flex items-center gap-1 ${mutedText}`}>
                <ChevronLeft className="h-3.5 w-3.5" />
                <ChevronRight className="h-3.5 w-3.5" />
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[10px]">
              {weekDays.map((d) => (
                <div key={d.label} className="flex flex-col items-center gap-1">
                  <span className={mutedText}>{d.label}</span>
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold transition ${
                      d.isToday
                        ? 'bg-[#5d4ff8] text-white shadow-[0_0_16px_rgba(93,79,248,0.75)]'
                        : darkMode
                        ? 'text-white/85 hover:bg-white/10'
                        : 'text-gray-700 hover:bg-indigo-50'
                    }`}
                  >
                    {d.date}
                  </span>
                </div>
              ))}
            </div>

            {/* Dashed timeline axis framing the live event card */}
            <div className="mt-2.5 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className={`shrink-0 text-[9px] font-bold uppercase tracking-wider ${mutedText}`}>Recent Activity</span>
                <div className={`flex-1 border-t border-dashed ${darkMode ? 'border-white/20' : 'border-gray-300'}`} />
              </div>
              {recentActivities.slice(0, 1).map((act) => (
                <div key={act.id} className={`flex items-center justify-between gap-2 p-2 text-xs ${innerCardCls}`}>
                  <div className="flex min-w-0 items-center gap-2">
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${darkMode ? 'border-white/15 bg-white/[0.06] text-[#818cf8]' : 'border-indigo-100 bg-indigo-50 text-indigo-600'}`}>
                      <Calendar className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[11px] font-bold">{formatLabel(act.action)}</div>
                      <div className={`truncate text-[9.5px] ${mutedText}`}>
                        {act.user_name || 'System'} • {new Date(act.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                  <span className={`text-[11px] ${mutedText}`}>•••</span>
                </div>
              ))}
            </div>
          </div>

          {/* Dual Radial Gauge Card */}
          <div className={`${cardCls} grid grid-cols-2 divide-x ${darkMode ? 'divide-white/[0.12]' : 'divide-indigo-100'}`}>
            <div className="flex flex-col items-center p-3 text-center">
              <RadialRing percent={safePct} color="#10d9a0" size={58} stroke={5} />
              <div className={`mt-1.5 text-[9px] font-bold uppercase tracking-widest ${mutedText}`}>Fresh Stock</div>
              <div className="text-[11px] font-bold">Safe Lots</div>
              <div className={`text-[10px] ${mutedText}`}>{riskMap.safe.count} batches safe</div>
            </div>

            <div className="flex flex-col items-center p-3 text-center">
              <RadialRing percent={urgentPct} color="#f43f7a" size={58} stroke={5} />
              <div className={`mt-1.5 text-[9px] font-bold uppercase tracking-widest ${mutedText}`}>Spoilage Risk</div>
              <div className="text-[11px] font-bold">Urgent Lots</div>
              <div className={`text-[10px] ${mutedText}`}>{riskMap.near_expiry.count + riskMap.high_risk.count} left</div>
              <Link
                to="/spoilage-risk"
                className="mt-1.5 inline-flex rounded-full bg-gradient-to-r from-[#6d5eff] to-[#4c3ce8] px-3 py-0.5 text-[9.5px] font-bold text-white shadow-[0_0_14px_rgba(93,79,248,0.5)] transition hover:brightness-110"
              >
                Check
              </Link>
            </div>
          </div>

          {/* Bottom Highlight Card — ALWAYS fully visible with action buttons! */}
          <div className={`${cardCls} flex flex-1 flex-col justify-between p-3.5`}>
            <div>
              <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide">
                <Mail className="h-3.5 w-3.5 text-[#818cf8]" />
                {user?.role === 'admin' ? 'Latest Inquiry' : 'Latest Update'}
              </h2>
              {user?.role === 'admin' && latestInquiry ? (
                <>
                  <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#9d94ff]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#5d4ff8]" />
                    {latestInquiry.name} • {new Date(latestInquiry.created_at).toLocaleDateString()}
                  </p>
                  <p className={`mt-1 line-clamp-2 text-[11px] leading-relaxed ${mutedText}`}>
                    {latestInquiry.subject}: {latestInquiry.message}
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#9d94ff]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#5d4ff8]" />
                    Cold-Chain Summary
                  </p>
                  <p className={`mt-1 text-[11px] leading-relaxed ${mutedText}`}>
                    {Number(kpis.near_expiry_stock_kg || 0).toLocaleString()} kg near expiry and {Number(kpis.high_risk_stock_kg || 0).toLocaleString()} kg high-risk stock ready for action.
                  </p>
                </>
              )}
            </div>
            <div className="mt-2.5 flex items-center justify-end gap-2">
              <Link to="/reports" className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${darkMode ? 'text-white/80 hover:bg-white/10' : 'text-gray-700 hover:bg-gray-100'}`}>
                Reports
              </Link>
              <Link
                to={user?.role === 'admin' ? '/contact' : '/donations'}
                className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#6d5eff] to-[#4c3ce8] px-3 py-1 text-[11px] font-bold text-white shadow-[0_0_16px_rgba(93,79,248,0.45)] transition hover:brightness-110"
              >
                {user?.role === 'admin' ? 'Open Contact' : 'Donations'}
                <Check className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Admin Contact Messages Full Panel */}
      {user?.role === 'admin' && (
        <div className={`${cardCls} overflow-hidden`}>
          <div className={`flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4 ${darkMode ? 'border-white/[0.08]' : 'border-gray-200'}`}>
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <Mail className="h-4 w-4 text-[#6b5eff]" /> Contact Messages
              {contactMessages.filter((m) => m.status === 'new').length > 0 && (
                <span className="rounded-full bg-emerald-400 px-2 py-0.5 text-[10px] font-black text-[#0a2d20]">
                  {contactMessages.filter((m) => m.status === 'new').length} NEW
                </span>
              )}
            </h3>
            <Link to="/contact" className="text-xs font-semibold text-[#8f85ff] hover:underline">
              Open Contact Page
            </Link>
          </div>

          {contactMessages.length === 0 ? (
            <div className="p-6"><EmptyState title="No contact inquiries yet" /></div>
          ) : (
            <div className={`divide-y ${darkMode ? 'divide-white/[0.08]' : 'divide-gray-100'}`}>
              {contactMessages.map((msg) => (
                <div key={msg.id} className="flex flex-col justify-between gap-3 p-4 transition hover:bg-white/[0.035] sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold">{msg.subject}</span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                          msg.status === 'new'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : msg.status === 'replied'
                            ? 'bg-sky-500/20 text-sky-300'
                            : 'bg-white/10 text-white/60'
                        }`}
                      >
                        {msg.status}
                      </span>
                    </div>
                    <p className={`mt-1 text-xs ${mutedText}`}>
                      From <strong>{msg.name}</strong> ({msg.email}) • {new Date(msg.created_at).toLocaleString()}
                    </p>
                    <p className={`mt-2 text-sm leading-relaxed ${darkMode ? 'text-white/80' : 'text-gray-700'}`}>{msg.message}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {msg.status === 'new' && (
                      <button
                        onClick={() => updateMsgStatus(msg.id, 'read')}
                        className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold ${darkMode ? 'border-white/15 bg-white/5 hover:bg-white/15' : 'border-gray-200 hover:bg-gray-50'}`}
                      >
                        <Check className="h-3.5 w-3.5" /> Read
                      </button>
                    )}
                    {msg.status !== 'replied' && (
                      <button
                        onClick={() => updateMsgStatus(msg.id, 'replied')}
                        className="rounded-xl bg-gradient-to-r from-[#6d5eff] to-[#4c3ce8] px-3 py-1.5 text-xs font-bold text-white shadow-[0_0_16px_rgba(93,79,248,0.4)] transition hover:brightness-110"
                      >
                        Replied
                      </button>
                    )}
                    <button
                      onClick={() => deleteMsg(msg.id)}
                      className="rounded-xl border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/20"
                      title="Delete message"
                    >
                      <Trash className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
