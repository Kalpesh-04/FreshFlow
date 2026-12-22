import React, { useEffect, useState, useCallback } from 'react';
import { Warehouse, CheckCircle2, XCircle, MapPin } from 'lucide-react';
import api, { extractErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import StatusBadge, { RiskBadge } from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import Modal from '../components/Modal';
import EmptyState from '../components/EmptyState';

export default function WarehouseStockPage() {
  const toast = useToast();
  const [warehouses, setWarehouses] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reviewModal, setReviewModal] = useState(null);
  const [reviewForm, setReviewForm] = useState({ warehouse_id: '', storage_location: 'Bay A-01', notes: '' });
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [wRes, bRes] = await Promise.all([api.get('/warehouses'), api.get('/batches')]);
      setWarehouses(wRes.data.data || []);
      setBatches(bRes.data.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openReview = (batch, action) => {
    setReviewModal({ batch, action });
    setReviewForm({
      warehouse_id: batch.warehouse_id || (warehouses[0]?.id ?? ''),
      storage_location: batch.storage_location || 'Bay A-01',
      notes: '',
    });
  };

  const submitReview = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.patch(`/batches/${reviewModal.batch.id}/review`, {
        action: reviewModal.action,
        warehouse_id: reviewForm.warehouse_id,
        storage_location: reviewForm.storage_location,
        notes: reviewForm.notes,
      });
      toast.success(`Batch ${reviewModal.batch.batch_code} ${reviewModal.action}ed!`);
      setReviewModal(null);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  const pendingBatches = batches.filter((b) => b.warehouse_status === 'pending');
  const activeStock = batches.filter((b) => b.warehouse_status === 'accepted' && b.batch_status !== 'disposed' && b.batch_status !== 'sold_out');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Warehouse Stock & Intake</h2>
        <p className="text-sm text-gray-500">Accept or reject incoming shipments, assign cold bays, and monitor stock risk breakdown.</p>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {/* Warehouse Overview Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {warehouses.map((w) => (
          <div key={w.id} className="card p-5">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-forest-100 text-forest-800">
                  <Warehouse className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900">{w.name}</h3>
                  <p className="text-xs text-gray-500">{w.code} • {w.location}, {w.city}</p>
                </div>
              </div>
              <div className="text-right">
                <div className="text-lg font-bold text-forest-900">{w.current_temp_c}°C</div>
                <div className="text-[11px] text-gray-500">Target: {w.target_temp_c}°C</div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-4 gap-2 text-center text-xs">
              <div className="rounded-lg bg-emerald-50 p-2">
                <div className="font-bold text-emerald-700">{w.safe_stock_kg} kg</div>
                <div className="text-emerald-600">Safe</div>
              </div>
              <div className="rounded-lg bg-yellow-50 p-2">
                <div className="font-bold text-yellow-700">{w.monitor_stock_kg} kg</div>
                <div className="text-yellow-600">Monitor</div>
              </div>
              <div className="rounded-lg bg-orange-50 p-2">
                <div className="font-bold text-orange-700">{w.near_expiry_stock_kg} kg</div>
                <div className="text-orange-600">Near Exp</div>
              </div>
              <div className="rounded-lg bg-red-50 p-2">
                <div className="font-bold text-red-700">{w.high_risk_stock_kg} kg</div>
                <div className="text-red-600">High Risk</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Incoming Pending Batches */}
      <div className="card overflow-hidden">
        <div className="border-b border-gray-200 px-5 py-4">
          <h3 className="text-sm font-bold text-gray-900">Incoming Batches Awaiting Inspection ({pendingBatches.length})</h3>
        </div>
        {pendingBatches.length === 0 ? (
          <div className="p-6"><EmptyState title="No pending deliveries" description="All incoming supplier batches have been processed." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="table-th">Batch / Product</th>
                  <th className="table-th">Supplier</th>
                  <th className="table-th">Quantity</th>
                  <th className="table-th">Temp Range</th>
                  <th className="table-th">Expiry</th>
                  <th className="table-th text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {pendingBatches.map((b) => (
                  <tr key={b.id}>
                    <td className="table-td">
                      <div className="font-semibold">{b.product_name}</div>
                      <div className="text-xs text-gray-500">{b.batch_code}</div>
                    </td>
                    <td className="table-td">{b.supplier_name}</td>
                    <td className="table-td font-medium">{b.quantity_kg} kg</td>
                    <td className="table-td">{b.required_min_temp_c}°C – {b.required_max_temp_c}°C</td>
                    <td className="table-td">{String(b.expiry_date).slice(0, 10)}</td>
                    <td className="table-td text-right space-x-2">
                      <button onClick={() => openReview(b, 'accept')} className="btn-accent px-3 py-1.5 text-xs">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Accept
                      </button>
                      <button onClick={() => openReview(b, 'reject')} className="btn-danger px-3 py-1.5 text-xs">
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Stored Inventory */}
      <div className="card overflow-hidden">
        <div className="border-b border-gray-200 px-5 py-4">
          <h3 className="text-sm font-bold text-gray-900">Active Cold-Storage Inventory ({activeStock.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="table-th">Batch / Product</th>
                <th className="table-th">Warehouse & Bay</th>
                <th className="table-th">Remaining</th>
                <th className="table-th">Current Temp</th>
                <th className="table-th">Expiry</th>
                <th className="table-th">Risk Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {activeStock.map((b) => (
                <tr key={b.id} className="hover:bg-gray-50">
                  <td className="table-td">
                    <div className="font-semibold text-gray-900">{b.product_name}</div>
                    <div className="text-xs text-gray-500">{b.batch_code}</div>
                  </td>
                  <td className="table-td">
                    <div className="font-medium">{b.warehouse_name || '—'}</div>
                    <div className="flex items-center gap-1 text-xs text-gray-500"><MapPin className="h-3 w-3" /> {b.storage_location || 'Unassigned'}</div>
                  </td>
                  <td className="table-td font-semibold">{b.remaining_qty_kg} kg</td>
                  <td className="table-td">{b.current_temp_c}°C <span className="text-xs text-gray-400">({b.required_min_temp_c}–{b.required_max_temp_c})</span></td>
                  <td className="table-td">{String(b.expiry_date).slice(0, 10)} <StatusBadge status={b.batch_status} /></td>
                  <td className="table-td"><RiskBadge level={b.risk_level} score={b.risk_score} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Review Modal */}
      <Modal
        open={Boolean(reviewModal)}
        onClose={() => setReviewModal(null)}
        title={reviewModal?.action === 'accept' ? `Accept Batch ${reviewModal.batch.batch_code}` : `Reject Batch ${reviewModal?.batch?.batch_code}`}
      >
        <form onSubmit={submitReview} className="space-y-4">
          {reviewModal?.action === 'accept' && (
            <>
              <div>
                <label className="label">Assign Warehouse *</label>
                <select
                  required
                  value={reviewForm.warehouse_id}
                  onChange={(e) => setReviewForm({ ...reviewForm, warehouse_id: e.target.value })}
                  className="input-field"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Storage Bay Location *</label>
                <input
                  required
                  value={reviewForm.storage_location}
                  onChange={(e) => setReviewForm({ ...reviewForm, storage_location: e.target.value })}
                  className="input-field"
                  placeholder="e.g., Bay A-04"
                />
              </div>
            </>
          )}
          <div>
            <label className="label">Inspection Notes</label>
            <textarea
              rows={3}
              value={reviewForm.notes}
              onChange={(e) => setReviewForm({ ...reviewForm, notes: e.target.value })}
              className="input-field"
              placeholder={reviewModal?.action === 'reject' ? 'Reason for rejection...' : 'Quality check observations...'}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReviewModal(null)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className={reviewModal?.action === 'accept' ? 'btn-accent' : 'btn-danger'}>
              {submitting ? 'Processing...' : `Confirm ${reviewModal?.action === 'accept' ? 'Accept' : 'Reject'}`}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
