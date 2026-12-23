import React, { useEffect, useState, useCallback } from 'react';
import { Line } from 'react-chartjs-2';
import { Thermometer, Zap, AlertTriangle, Plus, Wifi, WifiOff } from 'lucide-react';
import api, { extractErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { useRealtime } from '../context/RealtimeContext';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import Modal from '../components/Modal';
import { formatLabel } from '../components/StatusBadge';

export default function TemperaturePage() {
  const toast = useToast();
  const { connected, subscribe } = useRealtime();
  const [logs, setLogs] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [violationsOnly, setViolationsOnly] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState('');
  const [simulating, setSimulating] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [liveFlash, setLiveFlash] = useState(null);
  const [manualForm, setManualForm] = useState({ batch_id: '', temperature_c: '', humidity_percent: 82 });

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ limit: '80' });
      if (violationsOnly) params.set('violations_only', 'true');
      if (selectedBatch) params.set('batch_id', selectedBatch);
      const [lRes, bRes] = await Promise.all([
        api.get(`/temperature-logs?${params.toString()}`),
        api.get('/batches'),
      ]);
      setLogs(lRes.data.data || []);
      setBatches((bRes.data.data || []).filter((b) => b.batch_status !== 'disposed' && b.batch_status !== 'sold_out'));
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      if (!silent) setLoading(false);
    }
  }, [violationsOnly, selectedBatch]);

  useEffect(() => {
    load();
  }, [load]);

  // Real-time WebSocket stream — instant updates without polling!
  useEffect(() => {
    const unsubscribeReading = subscribe('temperature:reading', (reading) => {
      if (!reading) return;
      if (selectedBatch && String(reading.batch_id) !== String(selectedBatch)) return;
      if (violationsOnly && !reading.is_violation) return;

      setLogs((prev) => {
        const exists = prev.some((row) => Number(row.id) === Number(reading.id));
        if (exists) return prev;
        return [reading, ...prev].slice(0, 80);
      });

      if (reading.is_violation) {
        setLiveFlash(reading);
        window.setTimeout(() => {
          setLiveFlash((curr) => (curr?.id === reading.id ? null : curr));
        }, 8000);
      }
    });

    return unsubscribeReading;
  }, [subscribe, selectedBatch, violationsOnly]);

  const handleSimulate = async (spike = false) => {
    setSimulating(true);
    try {
      const { data } = await api.post('/temperature-logs/simulate', {
        batch_id: selectedBatch ? Number(selectedBatch) : undefined,
        simulate_spike: spike,
      });
      toast.success(data.message);
      if (!connected) load({ silent: true });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSimulating(false);
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/temperature-logs', {
        batch_id: Number(manualForm.batch_id),
        temperature_c: Number(manualForm.temperature_c),
        humidity_percent: Number(manualForm.humidity_percent),
        source: 'manual',
      });
      toast[data.data.is_violation ? 'warning' : 'success'](data.message);
      setModalOpen(false);
      if (!connected) load({ silent: true });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const chartLogs = [...logs].slice(0, 20).reverse();
  const chartData = {
    labels: chartLogs.map((l) => new Date(l.recorded_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })),
    datasets: [
      {
        label: 'Temperature (°C)',
        data: chartLogs.map((l) => Number(l.temperature_c)),
        borderColor: '#164d35',
        backgroundColor: 'rgba(22, 77, 53, 0.1)',
        pointBackgroundColor: chartLogs.map((l) => (l.is_violation ? '#ef4444' : '#10b981')),
        pointRadius: 5,
        tension: 0.35,
        fill: true,
      },
      {
        label: 'Max Safe Temp (°C)',
        data: chartLogs.map((l) => Number(l.safe_max_c ?? 8)),
        borderColor: '#f97316',
        borderDash: [6, 4],
        pointRadius: 0,
        fill: false,
      },
    ],
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-bold text-gray-900">Temperature Monitoring</h2>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
                connected
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-amber-100 text-amber-700'
              }`}
            >
              {connected ? (
                <>
                  <Wifi className="h-3.5 w-3.5" /> WebSocket Live
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5" /> Reconnecting...
                </>
              )}
            </span>
          </div>
          <p className="text-sm text-gray-500">
            Zero-polling real-time telemetry powered by WebSockets — breaches trigger instant dashboard & push alerts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setModalOpen(true)} className="btn-secondary">
            <Plus className="h-4 w-4" /> Log Reading
          </button>
          <button onClick={() => handleSimulate(false)} disabled={simulating} className="btn-accent">
            <Zap className="h-4 w-4" /> Simulate Readings
          </button>
          <button onClick={() => handleSimulate(true)} disabled={simulating} className="btn-danger">
            <AlertTriangle className="h-4 w-4" /> Simulate Heat Spike
          </button>
        </div>
      </div>

      {liveFlash && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 shadow-sm">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 shrink-0 text-red-600 animate-pulse" />
            <div>
              <strong>Live Temperature Breach:</strong>{' '}
              {liveFlash.product_name || liveFlash.batch_code || 'Cold storage'} hit{' '}
              <strong>{liveFlash.temperature_c}°C</strong> (safe range {liveFlash.safe_min_c}°C–{liveFlash.safe_max_c}°C, Δ {liveFlash.deviation_c}°C)
            </div>
          </div>
          <button onClick={() => setLiveFlash(null)} className="text-xs font-bold text-red-700 hover:underline">
            Dismiss
          </button>
        </div>
      )}

      <ErrorBanner message={error} onRetry={load} />

      {/* Filter Bar */}
      <div className="card flex flex-wrap items-center gap-4 p-4">
        <select value={selectedBatch} onChange={(e) => setSelectedBatch(e.target.value)} className="input-field w-auto min-w-[220px]">
          <option value="">All Active Batches</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>{b.product_name} ({b.batch_code})</option>
          ))}
        </select>
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-gray-700">
          <input
            type="checkbox"
            checked={violationsOnly}
            onChange={(e) => setViolationsOnly(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-red-600 focus:ring-red-500"
          />
          Show Violations Only
        </label>
      </div>

      {/* Chart */}
      <div className="card p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
            <Thermometer className="h-4 w-4 text-forest-700" /> Live Temperature Trend (Last 20 Readings)
          </div>
          {connected && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> Streaming
            </span>
          )}
        </div>
        <div className="h-[260px]">
          {loading ? (
            <LoadingSpinner />
          ) : (
            <Line
              data={chartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'top' } },
              }}
            />
          )}
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="table-th">Time</th>
                <th className="table-th">Batch / Product</th>
                <th className="table-th">Warehouse</th>
                <th className="table-th">Source</th>
                <th className="table-th">Temp</th>
                <th className="table-th">Safe Range</th>
                <th className="table-th">Humidity</th>
                <th className="table-th">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {logs.map((l) => (
                <tr key={l.id} className={l.is_violation ? 'bg-red-50/40' : 'hover:bg-gray-50'}>
                  <td className="table-td text-xs">{new Date(l.recorded_at).toLocaleString()}</td>
                  <td className="table-td">
                    <div className="font-semibold text-gray-900">{l.product_name || 'Facility'}</div>
                    <div className="text-xs text-gray-500">{l.batch_code || '—'}</div>
                  </td>
                  <td className="table-td">{l.warehouse_name || 'In Transit'}</td>
                  <td className="table-td text-xs">{formatLabel(l.source)}</td>
                  <td className="table-td font-bold">{l.temperature_c}°C</td>
                  <td className="table-td text-xs text-gray-500">{l.safe_min_c}°C – {l.safe_max_c}°C</td>
                  <td className="table-td">{l.humidity_percent ?? '—'}%</td>
                  <td className="table-td">
                    {l.is_violation ? (
                      <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                        Violation (Δ {l.deviation_c}°C)
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                        Safe
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Log Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Log Manual Temperature Reading">
        <form onSubmit={handleManualSubmit} className="space-y-4">
          <div>
            <label className="label">Batch *</label>
            <select
              required
              value={manualForm.batch_id}
              onChange={(e) => setManualForm({ ...manualForm, batch_id: e.target.value })}
              className="input-field"
            >
              <option value="">Select batch...</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.product_name} ({b.batch_code}) — safe {b.required_min_temp_c}°C–{b.required_max_temp_c}°C
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Temperature (°C) *</label>
              <input
                type="number"
                step="0.1"
                required
                value={manualForm.temperature_c}
                onChange={(e) => setManualForm({ ...manualForm, temperature_c: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label">Humidity (%)</label>
              <input
                type="number"
                step="0.5"
                value={manualForm.humidity_percent}
                onChange={(e) => setManualForm({ ...manualForm, humidity_percent: e.target.value })}
                className="input-field"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Reading</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
