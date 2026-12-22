import React, { useEffect, useState, useCallback } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import api, { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { RiskBadge, ActionBadge } from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';

export default function SpoilageRiskPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [summary, setSummary] = useState({ safe: 0, monitor: 0, near_expiry: 0, high_risk: 0, total: 0 });
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [recalcBusy, setRecalcBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const url = filter ? `/spoilage?risk_level=${filter}` : '/spoilage';
      const { data } = await api.get(url);
      setSummary(data.data.summary);
      setItems(data.data.items);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const recalcAll = async () => {
    setRecalcBusy(true);
    try {
      const { data } = await api.post('/spoilage/recalculate');
      toast.success(data.message);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setRecalcBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Spoilage Risk Prediction</h2>
          <p className="text-sm text-gray-500">
            Weighted score: Expiry (40%) + Temperature (30%) + Transport Delay (15%) + Storage Duration (15%).
          </p>
        </div>
        {['admin', 'warehouse_manager'].includes(user?.role) && (
          <button onClick={recalcAll} disabled={recalcBusy} className="btn-primary">
            <RefreshCw className={`h-4 w-4 ${recalcBusy ? 'animate-spin' : ''}`} /> Recalculate All Risks
          </button>
        )}
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {/* Band Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { key: 'safe', label: 'Safe (0–30%)', count: summary.safe, cls: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
          { key: 'monitor', label: 'Monitor (31–60%)', count: summary.monitor, cls: 'border-yellow-300 bg-yellow-50 text-yellow-800' },
          { key: 'near_expiry', label: 'Near Expiry (61–80%)', count: summary.near_expiry, cls: 'border-orange-300 bg-orange-50 text-orange-800' },
          { key: 'high_risk', label: 'High Risk (81–100%)', count: summary.high_risk, cls: 'border-red-300 bg-red-50 text-red-800' },
        ].map((card) => (
          <button
            key={card.key}
            onClick={() => setFilter(filter === card.key ? '' : card.key)}
            className={`rounded-xl border p-4 text-left transition ${card.cls} ${filter === card.key ? 'ring-2 ring-forest-800' : 'hover:shadow-sm'}`}
          >
            <div className="text-xs font-semibold uppercase tracking-wide">{card.label}</div>
            <div className="mt-1 text-3xl font-extrabold">{card.count}</div>
            <div className="text-[11px] opacity-80">Click to {filter === card.key ? 'clear filter' : 'filter'}</div>
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div key={item.batch_id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-gray-900">{item.product_name}</h3>
                    <span className="text-xs font-medium text-gray-500">{item.batch_code}</span>
                    <RiskBadge level={item.risk_level} score={item.risk_score} />
                    <ActionBadge action={item.recommended_action} />
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    {item.warehouse_name || 'In Transit'} • {item.remaining_qty_kg} kg remaining • Expires {String(item.expiry_date).slice(0, 10)} ({item.days_to_expiry}d left)
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldAlert className={`h-6 w-6 ${item.risk_level === 'high_risk' ? 'text-red-600' : item.risk_level === 'near_expiry' ? 'text-orange-500' : 'text-emerald-600'}`} />
                  <span className="text-2xl font-extrabold text-gray-900">{Number(item.risk_score).toFixed(0)}%</span>
                </div>
              </div>

              {/* 4 Factor Progress Bars */}
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: 'Expiry Risk (40%)', val: item.expiry_risk_score ?? 0, color: 'bg-red-500' },
                  { label: 'Temperature Risk (30%)', val: item.temperature_risk_score ?? 0, color: 'bg-orange-500' },
                  { label: 'Delay Risk (15%)', val: item.delay_risk_score ?? 0, color: 'bg-yellow-500' },
                  { label: 'Storage Duration (15%)', val: item.storage_duration_risk_score ?? 0, color: 'bg-sky-500' },
                ].map((f) => (
                  <div key={f.label} className="rounded-lg bg-gray-50 p-3">
                    <div className="flex justify-between text-xs font-medium text-gray-700">
                      <span>{f.label}</span>
                      <span className="font-bold">{Number(f.val).toFixed(0)}%</span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-gray-200">
                      <div className={`h-full rounded-full ${f.color}`} style={{ width: `${Math.min(100, Number(f.val))}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              {item.explanation && (
                <p className="mt-3 rounded-lg bg-forest-50 px-3 py-2 text-xs text-forest-900">
                  <strong>Diagnosis:</strong> {item.explanation}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
