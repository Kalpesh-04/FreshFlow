import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Line, Doughnut, Bar } from 'react-chartjs-2';
import {
  Search,
  ChevronRight,
  SlidersHorizontal,
  Mail,
  Check,
  Trash,
  Activity,
  AlertTriangle,
  ThermometerSnowflake,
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

const TIME_RANGES = ['7 days', '30 days', 'Quarter', '12 months'];

const AVATAR_TONES = [
  'bg-orange-400 text-white',
  'bg-amber-300 text-amber-950',
  'bg-sky-400 text-white',
  'bg-teal-400 text-teal-950',
  'bg-violet-400 text-white',
  'bg-indigo-400 text-white',
];

function getInitials(name = 'User') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || '')
    .join('') || 'FF';
}

const goalLinePlugin = {
  id: 'goalLines',
  afterDatasetsDraw(chart) {
    const { ctx } = chart;
    const meta = chart.getDatasetMeta(0);
    const goals = chart.config.options?.plugins?.goalLines?.values || [];
    if (!meta || !goals.length) return;

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    const yScale = chart.scales.y;

    meta.data.forEach((bar, idx) => {
      const val = goals[idx];
      if (val === undefined || val === null) return;
      const y = yScale.getPixelForValue(val);
      const half = (bar.width || 28) * 0.56;
      ctx.beginPath();
      ctx.moveTo(bar.x - half, y);
      ctx.lineTo(bar.x + half, y);
      ctx.stroke();
    });
    ctx.restore();
  },
};

export default function DashboardPage() {
  const { user } = useAuth();
  const { unreadCount } = useRealtime();
  const toast = useToast();
  const outlet = useOutletContext() || {};
  const darkGlass = outlet.darkGlass !== undefined ? outlet.darkGlass : true;

  const [data, setData] = useState(null);
  const [contactMessages, setContactMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [range, setRange] = useState('Quarter');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showCompactDetails, setShowCompactDetails] = useState(true);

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

  const riskBreakdown = useMemo(() => {
    const map = {
      safe: { count: 0, kg: 0 },
      monitor: { count: 0, kg: 0 },
      near_expiry: { count: 0, kg: 0 },
      high_risk: { count: 0, kg: 0 },
    };
    (data?.risk_breakdown || []).forEach((r) => {
      if (map[r.risk_level]) {
        map[r.risk_level] = { count: Number(r.count || 0), kg: Number(r.quantity_kg || 0) };
      }
    });
    return map;
  }, [data?.risk_breakdown]);

  const urgentCount = riskBreakdown.near_expiry.count + riskBreakdown.high_risk.count;
  const maxPipelineKg = Math.max(
    1,
    riskBreakdown.safe.kg,
    riskBreakdown.monitor.kg,
    riskBreakdown.near_expiry.kg,
    riskBreakdown.high_risk.kg
  );

  const rangeFactor = range === '7 days' ? 0.88 : range === '30 days' ? 0.96 : range === 'Quarter' ? 1 : 1.12;

  const stockTrendData = useMemo(() => {
    const labels = productReport.length ? productReport.map((p) => p.name.split(' ')[0]) : ['Stock'];
    const stockSeries = productReport.length
      ? productReport.map((p) => Math.round(Number(p.stock_kg || 0) * rangeFactor))
      : [totalStock];
    const avgBase = Math.max(...stockSeries, 100);
    const riskSeries = productReport.length
      ? productReport.map((p) => Math.round((Number(p.avg_risk || 0) / 100) * avgBase * 0.95))
      : [0];

    return {
      labels,
      datasets: [
        {
          label: 'Stock (kg)',
          data: stockSeries,
          borderColor: '#ffffff',
          borderWidth: 2.5,
          tension: 0.45,
          fill: true,
          backgroundColor: (ctx) => {
            const chart = ctx.chart;
            const { ctx: c, chartArea } = chart;
            if (!chartArea) return 'rgba(255,255,255,0.22)';
            const g = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
            g.addColorStop(0, 'rgba(255,255,255,0.42)');
            g.addColorStop(1, 'rgba(255,255,255,0.02)');
            return g;
          },
          pointRadius: 0,
          pointHoverRadius: 5,
          pointHoverBackgroundColor: '#ffffff',
        },
        {
          label: 'Risk Index',
          data: riskSeries,
          borderColor: 'rgba(255,255,255,0.55)',
          borderWidth: 1.8,
          borderDash: [4, 5],
          tension: 0.45,
          fill: false,
          pointRadius: 0,
        },
      ],
    };
  }, [productReport, totalStock, rangeFactor]);

  const topWarehouse = useMemo(() => {
    if (!warehouseReport.length) return { name: 'Cold Hub', stock_kg: 0 };
    return [...warehouseReport].sort((a, b) => Number(b.stock_kg || 0) - Number(a.stock_kg || 0))[0];
  }, [warehouseReport]);

  const warehouseBarConfig = useMemo(() => {
    const items = warehouseReport.length
      ? warehouseReport.slice(0, 5)
      : [{ name: 'No Hub', stock_kg: 0, capacity_kg: 1000 }];
    const labels = items.map((w) => w.code || w.name.split(' ')[0]);
    const stocks = items.map((w) => Number(w.stock_kg || 0));
    const maxCap = Math.max(...stocks, 500);
    const goals = items.map((w) => Math.min(maxCap * 1.15, Math.max(Number(w.stock_kg || 0) * 0.85, maxCap * 0.5)));

    return {
      data: {
        labels,
        datasets: [
          {
            data: stocks,
            backgroundColor: '#ffb085',
            borderRadius: { topLeft: 8, topRight: 8, bottomLeft: 2, bottomRight: 2 },
            borderSkipped: false,
            barPercentage: 0.72,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: { label: (ctx) => `${Number(ctx.raw).toLocaleString()} kg active` },
          },
          goalLines: { values: goals },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: 'rgba(255,255,255,0.85)', font: { size: 11, weight: 600 } },
            border: { display: false },
          },
          y: { display: false, beginAtZero: true, max: maxCap * 1.25 },
        },
      },
    };
  }, [warehouseReport]);

  const donutData = useMemo(
    () => ({
      labels: ['Safe', 'Monitor', 'Near Expiry', 'High Risk', 'Donated'],
      datasets: [
        {
          data: [
            Math.max(0, riskBreakdown.safe.kg),
            Math.max(0, riskBreakdown.monitor.kg),
            Math.max(0, riskBreakdown.near_expiry.kg),
            Math.max(0, riskBreakdown.high_risk.kg),
            Math.max(0, Number(kpis.total_donated_kg || 0)),
          ],
          backgroundColor: ['#fff3c4', '#ef4444', '#831843', '#fbbf24', '#9a3412'],
          borderWidth: 2,
          borderColor: '#ffa336',
          hoverOffset: 4,
        },
      ],
    }),
    [riskBreakdown, kpis.total_donated_kg]
  );

  const donutLegend = [
    { label: 'Safe', color: '#fff3c4', value: `${Math.round(riskBreakdown.safe.kg)} kg` },
    { label: 'Monitor', color: '#ef4444', value: `${Math.round(riskBreakdown.monitor.kg)} kg` },
    { label: 'Near Expiry', color: '#831843', value: `${Math.round(riskBreakdown.near_expiry.kg)} kg` },
    { label: 'High Risk', color: '#fbbf24', value: `${Math.round(riskBreakdown.high_risk.kg)} kg` },
    { label: 'Donated', color: '#9a3412', value: `${Math.round(Number(kpis.total_donated_kg || 0))} kg` },
  ];

  const alertsChartData = useMemo(() => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    const totalAlerts = tempAlerts.length;
    const base = [
      Math.max(2, Math.round(totalAlerts * 0.7)),
      Math.max(3, Math.round(totalAlerts * 1.1)),
      Math.max(2, Math.round(totalAlerts * 0.9)),
      Math.max(2, totalAlerts),
      Math.max(1, Math.round(totalAlerts * 0.45)),
    ];
    const flagged = base.map((v, i) => (i === 4 ? 0 : Math.max(1, Math.round(v * (i === 1 ? 0.65 : 0.48)))));
    const normal = base.map((v, i) => Math.max(0.5, v - flagged[i]));

    return {
      labels: days,
      datasets: [
        {
          label: 'Violations',
          data: flagged,
          backgroundColor: '#ff5c72',
          borderRadius: { bottomLeft: 5, bottomRight: 5, topLeft: 0, topRight: 0 },
          borderSkipped: false,
          barPercentage: 0.76,
        },
        {
          label: 'Checked',
          data: normal,
          backgroundColor: '#f3f1ed',
          borderRadius: { topLeft: 8, topRight: 8, bottomLeft: 0, bottomRight: 0 },
          borderSkipped: false,
          barPercentage: 0.76,
        },
      ],
    };
  }, [tempAlerts.length]);

  const waitingItems = useMemo(() => {
    const list = [];
    tempAlerts.slice(0, 4).forEach((a, i) => {
      list.push({
        id: `temp-${a.id}`,
        initials: getInitials(a.product_name || 'AL'),
        tone: AVATAR_TONES[i % AVATAR_TONES.length],
        title: a.product_name || a.warehouse_name || 'Temp Alert',
        subtitle: `${a.temperature_c}°C • Δ ${a.deviation_c}°C outside range`,
        actionLabel: 'ALERT',
        to: '/temperature',
      });
    });
    if (user?.role === 'admin') {
      contactMessages
        .filter((m) => m.status === 'new')
        .slice(0, 2)
        .forEach((m, i) => {
          list.push({
            id: `msg-${m.id}`,
            initials: getInitials(m.name),
            tone: AVATAR_TONES[(i + 2) % AVATAR_TONES.length],
            title: m.name,
            subtitle: m.subject,
            actionLabel: 'REPLY',
            to: '#contact-messages',
          });
        });
    }
    recentActivities.slice(0, Math.max(0, 8 - list.length)).forEach((act, i) => {
      list.push({
        id: `act-${act.id}`,
        initials: getInitials(act.user_name || 'SY'),
        tone: AVATAR_TONES[(i + 4) % AVATAR_TONES.length],
        title: formatLabel(act.action),
        subtitle: `${act.user_name || 'System'} • ${formatLabel(act.entity_type)}`,
        actionLabel: act.entity_type === 'donation_request' ? 'DONATE' : act.entity_type === 'discount_listing' ? 'DEAL' : 'VIEW',
        to:
          act.entity_type === 'donation_request'
            ? '/donations'
            : act.entity_type === 'discount_listing'
            ? '/discounts'
            : '/spoilage-risk',
      });
    });
    if (!searchTerm.trim()) return list.slice(0, 8);
    const q = searchTerm.toLowerCase();
    return list.filter((x) => x.title.toLowerCase().includes(q) || x.subtitle.toLowerCase().includes(q)).slice(0, 8);
  }, [tempAlerts, contactMessages, recentActivities, user?.role, searchTerm]);

  const dashboardTitle = ROLE_DASHBOARD_TITLE[user?.role] || 'Dashboard';
  const latestAlert = tempAlerts[0];
  const pillSurface = darkGlass
    ? 'bg-black/25 text-white/85 border-white/10'
    : 'bg-gray-900/10 text-gray-800 border-gray-300/60';

  return (
    <div className="space-y-4">
      <SeoHead
        title={dashboardTitle}
        description={`FreshFlow ${dashboardTitle} — spatial cold-chain overview and live spoilage alerts.`}
      />

      {/* Dashboard Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className={`flex flex-wrap items-center rounded-full border p-1 backdrop-blur-md ${pillSurface}`}>
          {TIME_RANGES.map((t) => (
            <button
              key={t}
              onClick={() => setRange(t)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                range === t
                  ? darkGlass
                    ? 'bg-white/25 text-white shadow'
                    : 'bg-white text-forest-900 shadow'
                  : darkGlass
                  ? 'text-white/75 hover:text-white'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {latestAlert && (
            <Link
              to="/temperature"
              className="hidden sm:inline-flex items-center gap-2 rounded-full border border-rose-400/35 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-100 hover:bg-rose-500/30 transition"
            >
              <ThermometerSnowflake className="h-3.5 w-3.5" />
              {latestAlert.product_name || 'Temp Breach'}: {latestAlert.temperature_c}°C
            </Link>
          )}
          <button
            onClick={() => setShowCompactDetails((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition backdrop-blur-md ${pillSurface} hover:bg-white/20`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Customise
          </button>
          <button
            onClick={() => setSearchOpen((o) => !o)}
            title="Search actions"
            className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${pillSurface} hover:bg-white/25`}
          >
            <Search className="h-4 w-4" />
          </button>
        </div>
      </div>

      {searchOpen && (
        <input
          type="text"
          autoFocus
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Filter alerts & waiting actions..."
          className={`w-full rounded-2xl border px-4 py-2.5 text-sm outline-none focus:border-emerald-300 ${
            darkGlass
              ? 'border-white/20 bg-black/25 text-white placeholder-white/50'
              : 'border-gray-300 bg-white text-gray-900 placeholder-gray-400'
          }`}
        />
      )}

      <ErrorBanner message={error} onRetry={load} />

      {loading ? (
        <div className="py-20">
          <LoadingSpinner label="Loading spatial dashboard..." />
        </div>
      ) : (
        <div className="space-y-4">
          {/* ROW 1 */}
          <div className="grid gap-4 lg:grid-cols-4">
            {/* 1. Magenta Wide Card */}
            <div className="relative flex flex-col justify-between overflow-hidden rounded-[26px] bg-gradient-to-br from-[#8c1d73] via-[#751d68] to-[#4c154a] p-5 text-white shadow-xl lg:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Link to="/products" className="inline-flex items-center gap-1 text-xs font-semibold text-white/85 hover:text-white">
                    Active stock <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                  <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                    <span className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                      {Math.round(totalStock * rangeFactor).toLocaleString()} kg
                    </span>
                    <span className="text-xs font-medium text-pink-100/90">
                      {totalBatches} total batches • {range}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-medium text-white/80">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-[2px] w-3 rounded bg-white" /> stock level
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-[2px] w-3 border-t-2 border-dotted border-white/70" /> risk index
                  </span>
                </div>
              </div>
              <div className="mt-4 h-[175px]">
                <Line
                  data={stockTrendData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                      x: {
                        grid: { display: false },
                        ticks: { color: 'rgba(255,255,255,0.75)', font: { size: 11 } },
                        border: { display: false },
                      },
                      y: {
                        grid: { color: 'rgba(255,255,255,0.12)' },
                        ticks: {
                          color: 'rgba(255,255,255,0.7)',
                          font: { size: 11 },
                          callback: (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v),
                        },
                        border: { display: false },
                      },
                    },
                  }}
                />
              </div>
            </div>

            {/* 2. Sky Blue Pipeline Card */}
            <div className="flex flex-col justify-between rounded-[26px] bg-[#a9cffb] p-5 text-[#0c2340] shadow-xl">
              <div>
                <Link to="/spoilage-risk" className="inline-flex items-center gap-1 text-xs font-semibold text-[#1b3a63] hover:underline">
                  Pipeline <ChevronRight className="h-3.5 w-3.5" />
                </Link>
                <div className="mt-1 flex flex-wrap items-baseline gap-2">
                  <span className="text-3xl font-extrabold tracking-tight">{totalBatches}</span>
                  <span className="text-xs font-semibold text-[#234975]">{urgentCount} urgent lots</span>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {[
                  { label: 'Safe', data: riskBreakdown.safe, barColor: 'bg-white' },
                  { label: 'Monitor', data: riskBreakdown.monitor, barColor: 'bg-[#5aa8ff]' },
                  { label: 'Near Expiry', data: riskBreakdown.near_expiry, barColor: 'bg-[#206bf6]' },
                  { label: 'High Risk', data: riskBreakdown.high_risk, barColor: 'bg-[#0b3e9c]' },
                ].map((row) => {
                  const pct = Math.max(8, Math.round((row.data.kg / maxPipelineKg) * 100));
                  return (
                    <div key={row.label}>
                      <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                        <span>{row.label}</span>
                        <span className="text-[#1f446e]">
                          {row.data.count} lots <strong className="ml-1 text-[#0c2340]">{Math.round(row.data.kg)}kg</strong>
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/40">
                        <div className={`h-full rounded-full transition-all duration-500 ${row.barColor}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3. Deep Forest Green Warehouse Card */}
            <div className="flex flex-col justify-between rounded-[26px] bg-[#164235] p-5 text-white shadow-xl">
              <div>
                <div className="flex items-center justify-between">
                  <Link to="/warehouses" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-200 hover:text-white">
                    Warehouses <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                  <span className="inline-flex items-center gap-1 text-[11px] text-white/75">
                    <span className="h-[2px] w-3 rounded bg-white" /> goal
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-baseline gap-1.5">
                  <span className="truncate text-2xl font-extrabold">{topWarehouse.name.split(' ')[0]}</span>
                  <span className="text-xs text-emerald-100/85">
                    leads with {Math.round(Number(topWarehouse.stock_kg || 0)).toLocaleString()} kg
                  </span>
                </div>
              </div>
              <div className="mt-4 h-[155px]">
                <Bar data={warehouseBarConfig.data} options={warehouseBarConfig.options} plugins={[goalLinePlugin]} />
              </div>
            </div>
          </div>

          {/* ROW 2 */}
          <div className="grid gap-4 lg:grid-cols-4">
            {/* 4. Waiting for you */}
            <div
              className={`rounded-[26px] border p-5 backdrop-blur-md shadow-xl lg:col-span-2 ${
                darkGlass ? 'bg-[#2a2b27]/65 border-white/10 text-white' : 'bg-white/90 border-gray-200 text-gray-900'
              }`}
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-bold">Waiting for you</h2>
                <Link to="/notifications" className={`text-xs font-semibold hover:underline ${darkGlass ? 'text-white/75' : 'text-forest-800'}`}>
                  All {unreadCount || waitingItems.length}
                </Link>
              </div>

              {waitingItems.length === 0 ? (
                <EmptyState title="All caught up!" description="No urgent alerts or pending actions right now." />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {waitingItems.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-2.5 rounded-2xl p-1.5 transition hover:bg-white/5">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold shadow ${item.tone}`}>
                          {item.initials}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{item.title}</p>
                          <p className={`truncate text-xs ${darkGlass ? 'text-white/60' : 'text-gray-500'}`}>{item.subtitle}</p>
                        </div>
                      </div>
                      {item.to.startsWith('#') ? (
                        <a href={item.to} className="shrink-0 rounded-full bg-white px-3 py-1 text-[10px] font-extrabold tracking-wider text-[#1e3350] shadow-sm transition hover:scale-105">
                          {item.actionLabel}
                        </a>
                      ) : (
                        <Link to={item.to} className="shrink-0 rounded-full bg-white px-3 py-1 text-[10px] font-extrabold tracking-wider text-[#1e3350] shadow-sm transition hover:scale-105">
                          {item.actionLabel}
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 5. Warm Tangerine Donut */}
            <div className="flex flex-col justify-between rounded-[26px] bg-[#ffa336] p-5 text-[#2d1400] shadow-xl">
              <Link to="/reports" className="inline-flex items-center gap-1 text-xs font-bold text-[#4e2604] hover:underline">
                Where stock stands <ChevronRight className="h-3.5 w-3.5" />
              </Link>

              <div className="mt-3 flex items-center gap-3">
                <div className="relative h-[150px] w-[150px] shrink-0">
                  <Doughnut
                    data={donutData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: true,
                      cutout: '64%',
                      plugins: { legend: { display: false } },
                    }}
                  />
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-lg font-extrabold leading-none">
                      {totalStock >= 1000 ? `${(totalStock / 1000).toFixed(1)}t` : `${Math.round(totalStock)}`}
                    </span>
                    <span className="mt-0.5 text-[10px] font-bold uppercase opacity-75">stock</span>
                  </div>
                </div>

                <ul className="space-y-1.5 text-[11px] font-semibold min-w-0">
                  {donutLegend.map((leg) => (
                    <li key={leg.label} className="flex items-start gap-1.5">
                      <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: leg.color }} />
                      <div className="leading-tight truncate">
                        <div>{leg.label}</div>
                        <div className="font-bold opacity-80">{leg.value}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* 6. Slate Alerts Card */}
            <div className="flex flex-col justify-between rounded-[26px] bg-[#1c1f27] p-5 text-white shadow-xl">
              <div>
                <Link to="/temperature" className="inline-flex items-center gap-1 text-xs font-semibold text-white/80 hover:text-white">
                  Alerts this week <ChevronRight className="h-3.5 w-3.5" />
                </Link>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold">{tempAlerts.length}</span>
                  <span className="text-xs text-white/65">
                    {totalBatches ? Math.round((urgentCount / Math.max(1, totalBatches)) * 100) : 0}% urgent risk
                  </span>
                </div>
              </div>
              <div className="mt-4 h-[145px]">
                <Bar
                  data={alertsChartData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                      x: {
                        stacked: true,
                        grid: { display: false },
                        ticks: { color: 'rgba(255,255,255,0.75)', font: { size: 11 } },
                        border: { display: false },
                      },
                      y: { stacked: true, display: false, beginAtZero: true },
                    },
                  }}
                />
              </div>
            </div>
          </div>

          {showCompactDetails && (
            <div className="grid gap-4 lg:grid-cols-2">
              <div
                className={`overflow-hidden rounded-[26px] border backdrop-blur-md shadow-xl ${
                  darkGlass ? 'bg-[#2a2b27]/65 border-white/10 text-white' : 'bg-white/90 border-gray-200 text-gray-900'
                }`}
              >
                <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                  <h3 className="flex items-center gap-2 text-sm font-bold">
                    <Activity className="h-4 w-4 text-emerald-400" /> Cold-Hub Utilization
                  </h3>
                  <Link to="/warehouses" className="text-xs font-semibold text-emerald-300 hover:underline">Manage</Link>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-xs">
                    <thead className={darkGlass ? 'bg-white/5 text-white/60' : 'bg-gray-50 text-gray-500'}>
                      <tr>
                        <th className="px-4 py-2.5 text-left font-semibold uppercase">Warehouse</th>
                        <th className="px-4 py-2.5 text-left font-semibold uppercase">Temp</th>
                        <th className="px-4 py-2.5 text-left font-semibold uppercase">Stock</th>
                        <th className="px-4 py-2.5 text-left font-semibold uppercase">Risk</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {warehouseReport.map((w) => (
                        <tr key={w.id} className="hover:bg-white/5">
                          <td className="px-4 py-3 font-semibold">{w.name}</td>
                          <td className="px-4 py-3">{w.current_temp_c}°C</td>
                          <td className="px-4 py-3">{Number(w.stock_kg).toLocaleString()} kg</td>
                          <td className="px-4 py-3 font-bold text-amber-300">{w.avg_risk}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div
                className={`rounded-[26px] border p-5 backdrop-blur-md shadow-xl ${
                  darkGlass ? 'bg-[#2a2b27]/65 border-white/10 text-white' : 'bg-white/90 border-gray-200 text-gray-900'
                }`}
              >
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
                  <AlertTriangle className="h-4 w-4 text-amber-400" /> Sustainability Snapshot
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-emerald-500/20 p-4 border border-emerald-400/25">
                    <div className="text-[11px] font-bold uppercase text-emerald-200">Donated via NGOs</div>
                    <div className="mt-1 text-2xl font-extrabold">{Number(kpis.total_donated_kg || 0).toLocaleString()} kg</div>
                  </div>
                  <div className="rounded-2xl bg-rose-500/20 p-4 border border-rose-400/25">
                    <div className="text-[11px] font-bold uppercase text-rose-200">Wasted / Disposed</div>
                    <div className="mt-1 text-2xl font-extrabold">{Number(kpis.total_wasted_kg || 0).toLocaleString()} kg</div>
                  </div>
                  <div className="rounded-2xl bg-orange-500/20 p-4 border border-orange-400/25">
                    <div className="text-[11px] font-bold uppercase text-orange-200">Near-Expiry Stock</div>
                    <div className="mt-1 text-2xl font-extrabold">{Number(kpis.near_expiry_stock_kg || 0).toLocaleString()} kg</div>
                  </div>
                  <div className="rounded-2xl bg-sky-500/20 p-4 border border-sky-400/25">
                    <div className="text-[11px] font-bold uppercase text-sky-200">Active High-Risk</div>
                    <div className="mt-1 text-2xl font-extrabold">{Number(kpis.high_risk_stock_kg || 0).toLocaleString()} kg</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {user?.role === 'admin' && (
            <div
              id="contact-messages"
              className={`overflow-hidden rounded-[26px] border backdrop-blur-md shadow-xl ${
                darkGlass ? 'bg-[#2a2b27]/70 border-white/10 text-white' : 'bg-white/95 border-gray-200 text-gray-900'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-4">
                <h3 className="flex items-center gap-2 text-sm font-bold">
                  <Mail className="h-4 w-4 text-emerald-400" /> Contact Messages
                  {contactMessages.filter((m) => m.status === 'new').length > 0 && (
                    <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[11px] font-bold text-forest-950">
                      {contactMessages.filter((m) => m.status === 'new').length} new
                    </span>
                  )}
                </h3>
                <Link to="/contact" className="text-xs font-semibold text-emerald-300 hover:underline">Open Contact Page</Link>
              </div>

              {contactMessages.length === 0 ? (
                <div className="p-6">
                  <EmptyState title="No contact inquiries yet" description="Messages submitted from the Contact page appear here." />
                </div>
              ) : (
                <div className="divide-y divide-white/10">
                  {contactMessages.map((msg) => (
                    <div key={msg.id} className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-start">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold">{msg.subject}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              msg.status === 'new'
                                ? 'bg-emerald-400/25 text-emerald-200'
                                : msg.status === 'replied'
                                ? 'bg-sky-400/25 text-sky-200'
                                : 'bg-white/15 text-white/70'
                            }`}
                          >
                            {msg.status}
                          </span>
                        </div>
                        <p className={`mt-1 text-xs ${darkGlass ? 'text-white/60' : 'text-gray-500'}`}>
                          From <strong>{msg.name}</strong> ({msg.email}) • {new Date(msg.created_at).toLocaleString()}
                        </p>
                        <p className={`mt-2 text-sm leading-relaxed ${darkGlass ? 'text-white/85' : 'text-gray-700'}`}>{msg.message}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {msg.status === 'new' && (
                          <button onClick={() => updateMsgStatus(msg.id, 'read')} className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold hover:bg-white/25">
                            <Check className="h-3.5 w-3.5" /> Read
                          </button>
                        )}
                        {msg.status !== 'replied' && (
                          <button onClick={() => updateMsgStatus(msg.id, 'replied')} className="rounded-full bg-emerald-500 px-3 py-1.5 text-xs font-bold text-forest-950 hover:bg-emerald-400">
                            Replied
                          </button>
                        )}
                        <button onClick={() => deleteMsg(msg.id)} className="rounded-full border border-rose-400/40 p-1.5 text-rose-300 hover:bg-rose-500/25" title="Delete message">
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
      )}
    </div>
  );
}
