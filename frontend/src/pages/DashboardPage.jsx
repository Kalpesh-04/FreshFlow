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
    ? 'rounded-[20px] border border-white/[0.11] bg-[linear-gradient(145deg,rgba(28,30,44,0.56)_0%,rgba(18,19,30,0.46)_100%)] backdrop-blur-xl text-white shadow-[0_14px_36px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.12)]'
    : 'rounded-[20px] border border-white/75 bg-[linear-gradient(145deg,rgba(255,255,255,0.70)_0%,rgba(244,245,255,0.56)_100%)] backdrop-blur-xl text-gray-900 shadow-[0_10px_30px_rgba(74,59,232,0.08),inset_0_1px_0_rgba(255,255,255,0.9)]';

  const innerCardCls = darkMode
    ? 'rounded-xl border border-white/[0.08] bg-[#1e2030]/50 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
    : 'rounded-xl border border-white/80 bg-white/60 backdrop-blur-md';

  const mutedText = darkMode ? 'text-white/55' : 'text-gray-500';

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
    <div className="space-y-5">
      <SeoHead
        title={dashboardTitle}
        description={`FreshFlow ${dashboardTitle} — cold-chain monitoring, spoilage alerts, and redistribution.`}
      />

      <ErrorBanner message={error} onRetry={load} />

      {/* ROW 1: Greeting + 4 Quick Action Cards (exact match to reference!) */}
      <div className="grid gap-4 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-4">
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl flex items-center gap-2">
            Hi, {firstName}! <Sparkles className="h-5 w-5 text-amber-300" />
          </h1>
          <p className={`mt-1 text-sm font-medium ${darkMode ? 'text-white/80' : 'text-gray-700'}`}>
            What are your cold-chain plans for today?
          </p>
          <p className={`mt-0.5 text-xs ${mutedText}`}>
            {dashboardTitle} • {totalBatches} batches • {Math.round(totalStock).toLocaleString()} kg active stock
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-8 lg:grid-cols-4">
          <Link
            to={['supplier', 'admin'].includes(user?.role) ? '/batches/new' : '/products'}
            className={`group flex h-[78px] items-center justify-center rounded-2xl border backdrop-blur-md transition hover:scale-[1.02] ${
              darkMode
                ? 'border-amber-300/40 bg-gradient-to-br from-[#2a2117]/72 to-[#181722]/64 hover:border-amber-300/70'
                : 'border-indigo-200 bg-indigo-50/80 hover:bg-indigo-100'
            }`}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#6b5eff] to-[#4a3be8] text-white shadow-[0_0_20px_rgba(93,79,248,0.5)] transition group-hover:scale-110">
              <Plus className="h-5 w-5" />
            </span>
          </Link>

          <Link
            to="/compliance"
            className={`flex h-[78px] items-center gap-3 rounded-2xl border px-4 backdrop-blur-md transition hover:scale-[1.02] ${
              darkMode
                ? 'border-amber-300/35 bg-[#181924]/58 hover:border-amber-300/65'
                : 'border-amber-200 bg-amber-50/75 hover:bg-amber-50'
            }`}
          >
            <ShieldCheck className="h-5 w-5 shrink-0 text-amber-300" />
            <div className="min-w-0">
              <div className="truncate text-xs font-bold">Stay compliant</div>
              <div className={`truncate text-[11px] ${mutedText}`}>FSSAI &amp; FEFO checks</div>
            </div>
          </Link>

          <Link
            to="/temperature"
            className={`flex h-[78px] items-center gap-3 rounded-2xl border px-4 backdrop-blur-md transition hover:scale-[1.02] ${
              darkMode
                ? 'border-amber-200/30 bg-[#181924]/58 hover:border-emerald-400/55'
                : 'border-emerald-200 bg-emerald-50/75 hover:bg-emerald-50'
            }`}
          >
            <ThermometerSnowflake className="h-5 w-5 shrink-0 text-emerald-400" />
            <div className="min-w-0">
              <div className="truncate text-xs font-bold">Sync sensors</div>
              <div className={`truncate text-[11px] ${mutedText}`}>{tempAlerts.length} active alerts</div>
            </div>
          </Link>

          <Link
            to={user?.role === 'retailer' ? '/discounts' : '/donations'}
            className={`flex h-[78px] items-center gap-3 rounded-2xl border px-4 backdrop-blur-md transition hover:scale-[1.02] ${
              darkMode
                ? 'border-amber-200/30 bg-[#181924]/58 hover:border-violet-400/60'
                : 'border-violet-200 bg-violet-50/75 hover:bg-violet-50'
            }`}
          >
            <HeartHandshake className="h-5 w-5 shrink-0 text-violet-400" />
            <div className="min-w-0">
              <div className="truncate text-xs font-bold">Redistribute</div>
              <div className={`truncate text-[11px] ${mutedText}`}>Discounts &amp; NGO aid</div>
            </div>
          </Link>
        </div>
      </div>

      {/* MAIN 3-COLUMN BENTO GRID (Matches reference layout exactly!) */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* === COLUMN 1 (Left, 4 cols): Notifications + Active Progress Bars === */}
        <div className="space-y-4 lg:col-span-4">
          {/* Notifications Card */}
          <div className={`${cardCls} p-4`}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Bell className="h-4 w-4 text-[#6b5eff]" /> Notifications
              </h2>
              <Link to="/notifications" className={`text-xs font-semibold hover:underline ${mutedText}`}>
                View all ({unreadCount})
              </Link>
            </div>
            {tempAlerts.length === 0 ? (
              <EmptyState title="No alerts right now" description="All cold-chain readings are within safe limits." />
            ) : (
              <div className="space-y-2.5">
                {tempAlerts.slice(0, 3).map((alert) => (
                  <Link
                    key={alert.id}
                    to="/temperature"
                    className={`block p-3 transition hover:border-[#5d4ff8]/50 ${innerCardCls}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          <span className="truncate">{alert.product_name || alert.warehouse_name || 'Temperature Breach'}</span>
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                        </div>
                        <p className={`mt-0.5 text-[11px] ${mutedText}`}>
                          Recorded {alert.temperature_c}°C (safe {alert.safe_min_c}°C–{alert.safe_max_c}°C)
                        </p>
                      </div>
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Cold-Hub Progress Bars ("Today tasks" equivalent!) */}
          <div className={`${cardCls} p-4`}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Package className="h-4 w-4 text-amber-300" /> Cold-Hub Utilization
              </h2>
              <Link to="/warehouses" className={`text-xs font-semibold hover:underline ${mutedText}`}>Manage</Link>
            </div>
            <div className="space-y-3">
              {(warehouseReport.length ? warehouseReport : []).map((w, idx) => {
                const cap = Math.max(1, Number(w.capacity_kg || 1000));
                const pct = Math.min(100, Math.round((Number(w.stock_kg || 0) / cap) * 100));
                const barColor =
                  idx === 0
                    ? 'bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.45)]'
                    : idx === 1
                    ? 'bg-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.45)]'
                    : 'bg-amber-400';
                return (
                  <div key={w.id} className={`p-3 ${innerCardCls}`}>
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>{w.name}</span>
                      <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${darkMode ? 'bg-white/[0.08]' : 'bg-indigo-100 text-indigo-800'}`}>
                        {w.current_temp_c}°C
                      </span>
                    </div>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${Math.max(8, pct)}%` }} />
                    </div>
                    <div className={`mt-1.5 flex items-center justify-between text-[11px] ${mutedText}`}>
                      <span>{Number(w.stock_kg).toLocaleString()} kg / {cap.toLocaleString()} kg</span>
                      <span className="font-bold text-white/90">{pct}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* === COLUMN 2 (Center, 4 cols): Priority Batches + Indigo Feature Card === */}
        <div className="flex flex-col gap-4 lg:col-span-4">
          <div className={`${cardCls} flex-1 p-4`}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Tag className="h-4 w-4 text-sky-400" /> Priority Batches
              </h2>
              <Link to="/spoilage-risk" className={`text-xs font-semibold hover:underline ${mutedText}`}>
                View all
              </Link>
            </div>

            {/* Filter Pills */}
            <div className="mb-3 flex flex-wrap gap-1.5">
              {[
                { key: 'high', label: 'High Risk' },
                { key: 'safe', label: 'Safe' },
                { key: 'all', label: 'All' },
              ].map((f) => (
                <button
                  key={f.key}
                  onClick={() => setPriorityFilter(f.key)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                    priorityFilter === f.key
                      ? 'bg-[#5d4ff8] text-white shadow'
                      : darkMode
                      ? 'border border-white/10 bg-white/[0.04] text-white/65 hover:text-white'
                      : 'border border-gray-200 bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="space-y-2.5">
              {filteredProducts.slice(0, 4).map((p) => {
                const risk = Number(p.avg_risk || 0);
                const badgeCls =
                  risk >= 75
                    ? 'bg-rose-500/20 text-rose-300 ring-rose-500/30'
                    : risk >= 45
                    ? 'bg-amber-500/20 text-amber-300 ring-amber-500/30'
                    : 'bg-emerald-500/20 text-emerald-300 ring-emerald-500/30';
                const tagLabel = risk >= 75 ? 'HIGH' : risk >= 45 ? 'MONITOR' : 'SAFE';
                return (
                  <Link
                    key={p.name}
                    to="/products"
                    className={`block p-3 transition hover:border-[#5d4ff8]/50 ${innerCardCls}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold">{p.name}</span>
                      <span className={`rounded-md px-2 py-0.5 text-[9px] font-extrabold tracking-wider ring-1 ring-inset ${badgeCls}`}>
                        {tagLabel}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px]">
                      <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-300">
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
              className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed py-2.5 text-xs font-semibold transition ${
                darkMode
                  ? 'border-white/20 text-white/75 hover:border-[#5d4ff8] hover:text-white'
                  : 'border-indigo-200 text-indigo-700 hover:bg-indigo-50'
              }`}
            >
              <Plus className="h-3.5 w-3.5" /> Add new batch
            </Link>
          </div>

          {/* Vibrant Indigo Feature CTA Card ("Go premium!" equivalent!) */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#6355ff] via-[#5142f2] to-[#3f31d4] p-6 text-center text-white shadow-[0_14px_40px_rgba(81,66,242,0.42)]">
            <div className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
              <Gift className="h-6 w-6 text-amber-300" />
            </div>
            <h3 className="text-lg font-extrabold">Zero-Waste Redistribution</h3>
            <p className="mx-auto mt-1 max-w-[260px] text-xs text-indigo-100/90">
              {Number(kpis.total_donated_kg || 0).toLocaleString()} kg donated via NGOs • {Number(kpis.total_wasted_kg || 0).toLocaleString()} kg disposed
            </p>
            <Link
              to="/compliance"
              className="mt-4 inline-flex items-center justify-center rounded-xl bg-[#0e0f14] px-5 py-2 text-xs font-bold text-white shadow-lg transition hover:bg-black hover:scale-105"
            >
              Open Compliance
            </Link>
          </div>
        </div>

        {/* === COLUMN 3 (Right, 4 cols): Week Calendar + Dual Radial Gauges + Highlight === */}
        <div className="space-y-4 lg:col-span-4">
          {/* Calendar Strip Card */}
          <div className={`${cardCls} p-4`}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Calendar className="h-4 w-4 text-[#6b5eff]" /> {currentMonthLabel}
              </h2>
              <div className={`flex items-center gap-1 ${mutedText}`}>
                <ChevronLeft className="h-4 w-4" />
                <ChevronRight className="h-4 w-4" />
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px]">
              {weekDays.map((d) => (
                <div key={d.label} className="flex flex-col items-center gap-1.5">
                  <span className={mutedText}>{d.label}</span>
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition ${
                      d.isToday
                        ? 'bg-[#5d4ff8] text-white shadow-[0_0_16px_rgba(93,79,248,0.6)]'
                        : darkMode
                        ? 'text-white/80 hover:bg-white/10'
                        : 'text-gray-700 hover:bg-indigo-50'
                    }`}
                  >
                    {d.date}
                  </span>
                </div>
              ))}
            </div>

            <div className={`mt-4 space-y-2 border-t pt-3 ${darkMode ? 'border-white/[0.08]' : 'border-gray-100'}`}>
              {recentActivities.slice(0, 2).map((act) => (
                <div key={act.id} className={`flex items-center justify-between p-2.5 text-xs ${innerCardCls}`}>
                  <div className="min-w-0">
                    <div className="truncate font-bold">{formatLabel(act.action)}</div>
                    <div className={`truncate text-[10px] ${mutedText}`}>
                      {act.user_name || 'System'} • {new Date(act.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                  <span className="ml-2 h-2 w-2 shrink-0 rounded-full bg-[#5d4ff8]" />
                </div>
              ))}
            </div>
          </div>

          {/* 2 Side-by-Side Radial Gauge Cards (Exact match to 90% / 65% rings!) */}
          <div className="grid grid-cols-2 gap-3">
            <div className={`${cardCls} flex flex-col items-center p-4 text-center`}>
              <RadialRing percent={safePct} color="#10d9a0" />
              <div className={`mt-2.5 text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>Fresh Stock</div>
              <div className="mt-0.5 text-xs font-bold">Safe Lots</div>
              <div className={`mt-0.5 text-[11px] ${mutedText}`}>{riskMap.safe.count} batches safe</div>
            </div>

            <div className={`${cardCls} flex flex-col items-center p-4 text-center`}>
              <RadialRing percent={urgentPct} color="#f43f7a" />
              <div className={`mt-2.5 text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>Spoilage Risk</div>
              <div className="mt-0.5 text-xs font-bold">Urgent Lots</div>
              <Link
                to="/spoilage-risk"
                className="mt-2 inline-flex rounded-full bg-[#5d4ff8] px-3.5 py-1 text-[10px] font-bold text-white shadow transition hover:bg-[#6b5eff]"
              >
                Check
              </Link>
            </div>
          </div>

          {/* Bottom Highlight Card ("Board meeting" equivalent!) */}
          <div className={`${cardCls} flex flex-col justify-between p-4`}>
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Mail className="h-4 w-4 text-sky-400" />
                {user?.role === 'admin' ? 'Latest Inquiry' : 'Latest Update'}
              </h2>
              {user?.role === 'admin' && latestInquiry ? (
                <>
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-[#8f85ff]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#5d4ff8]" />
                    {latestInquiry.name} • {new Date(latestInquiry.created_at).toLocaleDateString()}
                  </p>
                  <p className={`mt-1.5 line-clamp-2 text-xs leading-relaxed ${mutedText}`}>
                    {latestInquiry.subject}: {latestInquiry.message}
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-[#8f85ff]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#5d4ff8]" />
                    Cold-Chain Summary
                  </p>
                  <p className={`mt-1.5 text-xs leading-relaxed ${mutedText}`}>
                    {Number(kpis.near_expiry_stock_kg || 0).toLocaleString()} kg near expiry and {Number(kpis.high_risk_stock_kg || 0).toLocaleString()} kg high-risk stock ready for action.
                  </p>
                </>
              )}
            </div>
            <div className="mt-4 flex items-center justify-end gap-2">
              <Link to="/reports" className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${darkMode ? 'text-white/75 hover:bg-white/10' : 'text-gray-700 hover:bg-gray-100'}`}>
                Reports
              </Link>
              <Link
                to={user?.role === 'admin' ? '/contact' : '/donations'}
                className="rounded-xl bg-[#5d4ff8] px-3.5 py-1.5 text-xs font-bold text-white shadow transition hover:bg-[#6b5eff]"
              >
                {user?.role === 'admin' ? 'Open Contact' : 'Donations'}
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
                <div key={msg.id} className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-start">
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
                        className="rounded-xl bg-[#5d4ff8] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#6b5eff]"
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
