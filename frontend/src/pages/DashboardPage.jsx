import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Doughnut, Bar } from 'react-chartjs-2';
import {
  Package,
  AlertTriangle,
  ShieldAlert,
  HeartHandshake,
  Trash2,
  ThermometerSnowflake,
  Activity,
  RefreshCw,
  Mail,
  Check,
  Trash,
} from 'lucide-react';
import api, { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ROLE_API_DASHBOARD, ROLE_DASHBOARD_TITLE } from '../utils/routeAccess';
import SeoHead from '../components/SeoHead';
import StatCard from '../components/StatCard';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import { formatLabel } from '../components/StatusBadge';

export default function DashboardPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [contactMessages, setContactMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const endpoint = ROLE_API_DASHBOARD[user?.role] || '/dashboard/summary';
      const reqs = [api.get(endpoint)];
      if (user?.role === 'admin') {
        reqs.push(api.get('/contact'));
      }
      const [summaryRes, contactRes] = await Promise.all(reqs);
      setData(summaryRes.data.data);
      if (contactRes) {
        setContactMessages(contactRes.data.data.items || []);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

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

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingSpinner label="Loading dashboard metrics..." />;

  const kpis = data?.kpis || {};
  const riskMap = { safe: 0, monitor: 0, near_expiry: 0, high_risk: 0 };
  (data?.risk_breakdown || []).forEach((r) => {
    riskMap[r.risk_level] = Number(r.count || 0);
  });

  const riskChartData = {
    labels: ['Safe (0–30%)', 'Monitor (31–60%)', 'Near Expiry (61–80%)', 'High Risk (81–100%)'],
    datasets: [
      {
        data: [riskMap.safe, riskMap.monitor, riskMap.near_expiry, riskMap.high_risk],
        backgroundColor: ['#10b981', '#eab308', '#f97316', '#ef4444'],
        borderWidth: 2,
        borderColor: '#ffffff',
      },
    ],
  };

  const productChartData = {
    labels: (data?.product_report || []).map((p) => p.name),
    datasets: [
      {
        label: 'Remaining Stock (kg)',
        data: (data?.product_report || []).map((p) => Number(p.stock_kg || 0)),
        backgroundColor: '#164d35',
        borderRadius: 6,
      },
      {
        label: 'Avg Risk Score (%)',
        data: (data?.product_report || []).map((p) => Number(p.avg_risk || 0)),
        backgroundColor: '#f97316',
        borderRadius: 6,
      },
    ],
  };

  const dashboardTitle = ROLE_DASHBOARD_TITLE[user?.role] || 'Dashboard';

  return (
    <div className="space-y-6">
      <SeoHead
        title={dashboardTitle}
        description={`FreshFlow ${dashboardTitle} — role-based cold-chain monitoring and spoilage prediction.`}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-block rounded-full bg-forest-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-forest-800 mb-1">
            {dashboardTitle}
          </span>
          <h2 className="text-2xl font-bold text-gray-900">
            Welcome, {user?.full_name}
          </h2>
          <p className="text-sm text-gray-500">
            Role: <span className="font-semibold text-forest-800">{formatLabel(user?.role)}</span> • Live cold-chain summary
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="btn-secondary">
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
          {['supplier', 'admin'].includes(user?.role) && (
            <Link to="/batches/new" className="btn-primary">+ Add Batch</Link>
          )}
          {['warehouse_manager', 'admin'].includes(user?.role) && (
            <Link to="/temperature" className="btn-accent">Simulate Temps</Link>
          )}
        </div>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {/* 5 Core KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Total Active Stock"
          value={`${Number(kpis.total_stock_kg || 0).toLocaleString()} kg`}
          subtitle={`${kpis.total_batches || 0} total batches`}
          icon={Package}
          tone="green"
        />
        <StatCard
          title="Near-Expiry Stock"
          value={`${Number(kpis.near_expiry_stock_kg || 0).toLocaleString()} kg`}
          subtitle="Risk score 61–80%"
          icon={AlertTriangle}
          tone="orange"
        />
        <StatCard
          title="High-Risk Stock"
          value={`${Number(kpis.high_risk_stock_kg || 0).toLocaleString()} kg`}
          subtitle="Risk score 81–100%"
          icon={ShieldAlert}
          tone="red"
        />
        <StatCard
          title="Total Donated Food"
          value={`${Number(kpis.total_donated_kg || 0).toLocaleString()} kg`}
          subtitle="Redistributed via NGOs"
          icon={HeartHandshake}
          tone="purple"
        />
        <StatCard
          title="Total Wasted Food"
          value={`${Number(kpis.total_wasted_kg || 0).toLocaleString()} kg`}
          subtitle="Rejected or disposed"
          icon={Trash2}
          tone="red"
        />
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-900">Spoilage Risk Distribution</h3>
            <Link to="/spoilage-risk" className="text-xs font-semibold text-forest-800 hover:underline">View all</Link>
          </div>
          <div className="mx-auto max-w-[260px]">
            <Doughnut
              data={riskChartData}
              options={{
                plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } },
                cutout: '62%',
              }}
            />
          </div>
        </div>

        <div className="card p-5 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-900">Product-wise Stock & Avg Risk</h3>
            <Link to="/reports" className="text-xs font-semibold text-forest-800 hover:underline">Full reports</Link>
          </div>
          <div className="h-[260px]">
            <Bar
              data={productChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'top', labels: { boxWidth: 12 } } },
                scales: { y: { beginAtZero: true } },
              }}
            />
          </div>
        </div>
      </div>

      {/* Temperature Alerts + Recent Activities */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-gray-900">
              <ThermometerSnowflake className="h-4 w-4 text-red-600" /> Temperature Alert List
            </h3>
            <Link to="/temperature" className="text-xs font-semibold text-forest-800 hover:underline">Monitor</Link>
          </div>
          {(data?.temperature_alerts || []).length === 0 ? (
            <EmptyState title="No temperature alerts" description="All readings are currently within safe ranges." />
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {data.temperature_alerts.map((alert) => (
                <div key={alert.id} className="flex items-center justify-between rounded-lg border border-red-100 bg-red-50/70 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-red-900">
                      {alert.product_name || alert.warehouse_name || 'Cold Storage'} {alert.batch_code ? `(${alert.batch_code})` : ''}
                    </p>
                    <p className="text-xs text-red-700">
                      Safe: {alert.safe_min_c}°C–{alert.safe_max_c}°C • {new Date(alert.recorded_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="ml-3 text-right shrink-0">
                    <span className="text-sm font-bold text-red-700">{alert.temperature_c}°C</span>
                    <div className="text-[11px] font-medium text-red-600">Δ {alert.deviation_c}°C</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-gray-900">
              <Activity className="h-4 w-4 text-forest-700" /> Recent Activities
            </h3>
          </div>
          {(data?.recent_activities || []).length === 0 ? (
            <EmptyState title="No recent activities" />
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {data.recent_activities.map((a) => (
                <div key={a.id} className="flex items-start justify-between rounded-lg border border-gray-100 bg-gray-50 px-3.5 py-2.5">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{formatLabel(a.action)}</p>
                    <p className="text-xs text-gray-500">
                      {a.user_name || 'System'} • {formatLabel(a.entity_type)} {a.entity_id ? `#${a.entity_id}` : ''}
                    </p>
                  </div>
                  <span className="text-[11px] text-gray-400 shrink-0 ml-2">
                    {new Date(a.created_at).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Warehouse-wise Summary Table */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
          <h3 className="text-sm font-bold text-gray-900">Warehouse-wise Report</h3>
          <Link to="/warehouses" className="text-xs font-semibold text-forest-800 hover:underline">Manage warehouses</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="table-th">Warehouse</th>
                <th className="table-th">Code</th>
                <th className="table-th">Current Temp</th>
                <th className="table-th">Batches</th>
                <th className="table-th">Active Stock</th>
                <th className="table-th">Utilization</th>
                <th className="table-th">Avg Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {(data?.warehouse_report || []).map((w) => {
                const util = w.capacity_kg ? Math.min(100, Math.round((Number(w.stock_kg) / Number(w.capacity_kg)) * 100)) : 0;
                return (
                  <tr key={w.id} className="hover:bg-gray-50">
                    <td className="table-td font-semibold text-gray-900">{w.name}</td>
                    <td className="table-td text-gray-500">{w.code}</td>
                    <td className="table-td">{w.current_temp_c}°C</td>
                    <td className="table-td">{w.batch_count}</td>
                    <td className="table-td font-medium">{Number(w.stock_kg).toLocaleString()} kg</td>
                    <td className="table-td">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-20 overflow-hidden rounded-full bg-gray-200">
                          <div className="h-full rounded-full bg-forest-700" style={{ width: `${util}%` }} />
                        </div>
                        <span className="text-xs text-gray-600">{util}%</span>
                      </div>
                    </td>
                    <td className="table-td font-semibold">{w.avg_risk}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Admin-Only Contact Messages Section */}
      {user?.role === 'admin' && (
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-5 py-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-gray-900">
              <Mail className="h-4 w-4 text-forest-700" /> Contact Messages
              {contactMessages.filter((m) => m.status === 'new').length > 0 && (
                <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
                  {contactMessages.filter((m) => m.status === 'new').length} new
                </span>
              )}
            </h3>
            <Link to="/contact" className="text-xs font-semibold text-forest-800 hover:underline">
              Open Contact Page
            </Link>
          </div>

          {contactMessages.length === 0 ? (
            <div className="p-6">
              <EmptyState title="No contact inquiries yet" description="Messages sent from the public Contact page will appear here." />
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {contactMessages.map((msg) => (
                <div key={msg.id} className={`flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-start ${msg.status === 'new' ? 'bg-emerald-50/40' : 'bg-white'}`}>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-gray-900">{msg.subject}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          msg.status === 'new'
                            ? 'bg-emerald-100 text-emerald-800'
                            : msg.status === 'replied'
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {msg.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-gray-500">
                      From <strong className="text-gray-800">{msg.name}</strong> ({msg.email}) • {new Date(msg.created_at).toLocaleString()}
                    </p>
                    <p className="mt-2 text-sm text-gray-700 leading-relaxed">{msg.message}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {msg.status === 'new' && (
                      <button
                        onClick={() => updateMsgStatus(msg.id, 'read')}
                        className="btn-secondary px-2.5 py-1.5 text-xs"
                        title="Mark as read"
                      >
                        <Check className="h-3.5 w-3.5" /> Read
                      </button>
                    )}
                    {msg.status !== 'replied' && (
                      <button
                        onClick={() => updateMsgStatus(msg.id, 'replied')}
                        className="btn-accent px-2.5 py-1.5 text-xs"
                        title="Mark as replied"
                      >
                        Replied
                      </button>
                    )}
                    <button
                      onClick={() => deleteMsg(msg.id)}
                      className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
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
