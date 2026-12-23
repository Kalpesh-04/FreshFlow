import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { Search, PlusCircle, Eye, Thermometer, Truck, QrCode, Download, Copy, ExternalLink, ScanLine } from 'lucide-react';
import api, { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge, { RiskBadge, ActionBadge, formatLabel } from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';

export default function ProductListPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [qrBatch, setQrBatch] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (riskFilter) params.set('risk_level', riskFilter);
      if (statusFilter) params.set('warehouse_status', statusFilter);
      const { data } = await api.get(`/batches?${params.toString()}`);
      setBatches(data.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, riskFilter, statusFilter]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const openDetail = async (id) => {
    setDetailLoading(true);
    setSelected({ id });
    try {
      const { data } = await api.get(`/batches/${id}`);
      setSelected(data.data);
    } catch {
      setSelected(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const openQrModal = async (batch) => {
    setQrBatch(batch);
    setQrDataUrl('');
    try {
      const url = `${window.location.origin}/track/${encodeURIComponent(batch.batch_code)}`;
      const dataUrl = await QRCode.toDataURL(url, {
        width: 320,
        margin: 2,
        color: { dark: '#063b36', light: '#ffffff' },
      });
      setQrDataUrl(dataUrl);
    } catch {
      toast.error('Could not generate QR code');
    }
  };

  const downloadQr = () => {
    if (!qrDataUrl || !qrBatch) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `FreshFlow-${qrBatch.batch_code}-QR.png`;
    a.click();
  };

  const copyPassportLink = async () => {
    if (!qrBatch) return;
    const url = `${window.location.origin}/track/${encodeURIComponent(qrBatch.batch_code)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('QR Passport link copied!');
    } catch {
      toast.info(url);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Products &amp; Batch History</h2>
          <p className="text-sm text-gray-500">Track cold-chain batches, QR traceability passports, warehouse acceptance, and risk scores.</p>
        </div>
        {['supplier', 'admin'].includes(user?.role) && (
          <Link to="/batches/new" className="btn-primary">
            <PlusCircle className="h-4 w-4" /> Add Product Batch
          </Link>
        )}
      </div>

      {/* Filters */}
      <div className="card flex flex-wrap items-center gap-3 p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search batch code, product, or category..."
            className="input-field pl-9"
          />
        </div>
        <select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)} className="input-field w-auto min-w-[150px]">
          <option value="">All Risk Levels</option>
          <option value="safe">Safe (0–30%)</option>
          <option value="monitor">Monitor (31–60%)</option>
          <option value="near_expiry">Near Expiry (61–80%)</option>
          <option value="high_risk">High Risk (81–100%)</option>
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field w-auto min-w-[150px]">
          <option value="">All Intake Status</option>
          <option value="pending">Pending</option>
          <option value="accepted">Accepted</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {loading ? (
        <LoadingSpinner />
      ) : batches.length === 0 ? (
        <EmptyState title="No product batches found" description="Try clearing filters or add a new harvest batch." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="table-th">Batch / Product</th>
                  <th className="table-th">Qty (Rem / Total)</th>
                  <th className="table-th">Expiry</th>
                  <th className="table-th">Temp (Cur / Safe)</th>
                  <th className="table-th">Intake</th>
                  <th className="table-th">Risk Level</th>
                  <th className="table-th">Recommended Action</th>
                  <th className="table-th text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {batches.map((b) => (
                  <tr key={b.id} className="hover:bg-gray-50">
                    <td className="table-td">
                      <div className="flex items-center gap-3">
                        {b.image_url ? (
                          <img src={b.image_url} alt={b.product_name} className="h-9 w-9 rounded-lg object-cover border" />
                        ) : (
                          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-forest-100 text-xs font-bold text-forest-800">
                            {b.product_name?.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div className="font-semibold text-gray-900">{b.product_name}</div>
                          <div className="text-xs text-gray-500">{b.batch_code} • {formatLabel(b.product_category)}</div>
                        </div>
                      </div>
                    </td>
                    <td className="table-td">
                      <span className="font-semibold text-gray-900">{b.remaining_qty_kg}</span>
                      <span className="text-gray-400"> / {b.quantity_kg} kg</span>
                    </td>
                    <td className="table-td">
                      <div className="text-gray-900">{String(b.expiry_date).slice(0, 10)}</div>
                      <div className={`text-xs font-medium ${Number(b.days_to_expiry) <= 2 ? 'text-red-600' : 'text-gray-500'}`}>
                        {Number(b.days_to_expiry) < 0 ? 'Expired' : `${b.days_to_expiry} day(s) left`}
                      </div>
                    </td>
                    <td className="table-td">
                      <span className="font-semibold">{b.current_temp_c ?? '—'}°C</span>
                      <div className="text-xs text-gray-400">{b.required_min_temp_c}–{b.required_max_temp_c}°C</div>
                    </td>
                    <td className="table-td">
                      <StatusBadge status={b.warehouse_status} />
                    </td>
                    <td className="table-td">
                      <RiskBadge level={b.risk_level} score={b.risk_score} />
                    </td>
                    <td className="table-td">
                      <ActionBadge action={b.recommended_action} />
                    </td>
                    <td className="table-td text-right">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => openDetail(b.id)} className="btn-secondary px-2.5 py-1.5 text-xs">
                          <Eye className="h-3.5 w-3.5" /> View
                        </button>
                        <button onClick={() => openQrModal(b)} className="btn-secondary px-2.5 py-1.5 text-xs" title="View & download QR passport">
                          <QrCode className="h-3.5 w-3.5" /> QR
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* QR Traceability Passport Modal */}
      <Modal
        open={Boolean(qrBatch)}
        onClose={() => setQrBatch(null)}
        title={qrBatch ? `QR Traceability Passport — ${qrBatch.batch_code}` : 'QR Passport'}
        maxWidth="max-w-md"
      >
        {qrBatch && (
          <div className="flex flex-col items-center text-center">
            <p className="text-sm font-semibold text-gray-900">{qrBatch.product_name}</p>
            <p className="text-xs text-gray-500">Scan to view origin, cold-chain history, AI quality scan &amp; status</p>
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR code for ${qrBatch.batch_code}`}
                className="mt-4 h-56 w-56 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm"
              />
            ) : (
              <div className="my-12"><LoadingSpinner label="Generating QR code..." /></div>
            )}
            <div className="mt-5 grid w-full grid-cols-2 gap-2">
              <button onClick={downloadQr} disabled={!qrDataUrl} className="btn-primary text-xs">
                <Download className="h-3.5 w-3.5" /> Download PNG
              </button>
              <button onClick={copyPassportLink} className="btn-secondary text-xs">
                <Copy className="h-3.5 w-3.5" /> Copy Link
              </button>
              <Link
                to={`/track/${encodeURIComponent(qrBatch.batch_code)}`}
                target="_blank"
                rel="noreferrer"
                className="btn-accent text-xs"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Open Passport
              </Link>
              <Link
                to={`/scan?batch=${encodeURIComponent(qrBatch.batch_code)}`}
                className="btn-secondary text-xs"
              >
                <ScanLine className="h-3.5 w-3.5" /> AI Scan Batch
              </Link>
            </div>
          </div>
        )}
      </Modal>

      {/* Batch Detail Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.batch_code ? `Batch Details — ${selected.batch_code}` : 'Batch Details'}
        maxWidth="max-w-2xl"
      >
        {detailLoading || !selected?.product_name ? (
          <LoadingSpinner label="Loading batch history..." />
        ) : (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-gray-50 p-4 sm:grid-cols-3">
              <div><div className="text-xs text-gray-500">Product</div><div className="font-semibold">{selected.product_name}</div></div>
              <div><div className="text-xs text-gray-500">Supplier</div><div className="font-semibold">{selected.supplier_name}</div></div>
              <div><div className="text-xs text-gray-500">Warehouse</div><div className="font-semibold">{selected.warehouse_name || 'Unassigned'}</div></div>
              <div><div className="text-xs text-gray-500">Storage Bay</div><div className="font-semibold">{selected.storage_location || '—'}</div></div>
              <div><div className="text-xs text-gray-500">Risk</div><div className="mt-0.5"><RiskBadge level={selected.risk_level} score={selected.risk_score} /></div></div>
              <div><div className="text-xs text-gray-500">Action</div><div className="mt-0.5"><ActionBadge action={selected.recommended_action} /></div></div>
            </div>

            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-gray-600">
                <Thermometer className="h-3.5 w-3.5" /> Recent Temperature Readings
              </h4>
              {(selected.temperature_logs || []).length === 0 ? (
                <p className="text-xs text-gray-400">No readings recorded yet.</p>
              ) : (
                <div className="max-h-40 overflow-y-auto rounded-lg border border-gray-200 divide-y">
                  {selected.temperature_logs.map((l) => (
                    <div key={l.id} className="flex items-center justify-between px-3 py-2 text-xs">
                      <span>{new Date(l.recorded_at).toLocaleString()} ({formatLabel(l.source)})</span>
                      <span className={`font-bold ${l.is_violation ? 'text-red-600' : 'text-emerald-700'}`}>
                        {l.temperature_c}°C {l.is_violation ? '⚠ Violation' : 'OK'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-gray-600">
                <Truck className="h-3.5 w-3.5" /> Transport Orders
              </h4>
              {(selected.transport_orders || []).length === 0 ? (
                <p className="text-xs text-gray-400">No transport orders linked to this batch.</p>
              ) : (
                <div className="space-y-2">
                  {selected.transport_orders.map((t) => (
                    <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs">
                      <div>
                        <span className="font-semibold">{t.order_code}</span>: {t.origin} → {t.destination}
                        {Number(t.delay_hours) > 0 && <span className="ml-2 text-orange-600 font-semibold">+{t.delay_hours}h delay</span>}
                      </div>
                      <StatusBadge status={t.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
