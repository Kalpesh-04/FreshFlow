import React, { useEffect, useState, useCallback } from 'react';
import { HeartHandshake, Calendar, CheckCircle2 } from 'lucide-react';
import api, { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge, { RiskBadge } from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import Modal from '../components/Modal';
import EmptyState from '../components/EmptyState';

export default function NgoDonationPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [available, setAvailable] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [requestModal, setRequestModal] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null);

  const [reqForm, setReqForm] = useState({ requested_qty_kg: '', pickup_date: '', notes: '' });
  const [confirmForm, setConfirmForm] = useState({ beneficiaries_count: 100, notes: '' });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [aRes, rRes] = await Promise.all([api.get('/donations/available'), api.get('/donations')]);
      setAvailable(aRes.data.data || []);
      setRequests(rRes.data.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleRequest = async (e) => {
    e.preventDefault();
    try {
      await api.post('/donations', {
        batch_id: requestModal.id,
        requested_qty_kg: Number(reqForm.requested_qty_kg),
        pickup_date: reqForm.pickup_date || undefined,
        pickup_location: requestModal.warehouse_location || requestModal.warehouse_name,
        notes: reqForm.notes,
      });
      toast.success('Donation request submitted!');
      setRequestModal(null);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleStatus = async (id, status, extra = {}) => {
    try {
      await api.patch(`/donations/${id}/status`, { status, ...extra });
      toast.success(`Donation updated to ${status}!`);
      setConfirmModal(null);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">NGO Food Redistribution</h2>
        <p className="text-sm text-gray-500">Request high-risk & near-expiry edible batches, schedule pickups, and confirm distribution.</p>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {/* Available Donations */}
      <div className="space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-gray-900">
          <HeartHandshake className="h-4 w-4 text-purple-600" /> Available Food Donations ({available.length})
        </h3>
        {available.length === 0 ? (
          <EmptyState title="No food batches currently awaiting donation" />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {available.map((b) => (
              <div key={b.id} className="card flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <RiskBadge level={b.risk_level} score={b.risk_score} />
                    <span className="text-xs font-semibold text-red-600">
                      {Number(b.days_to_expiry) < 0 ? 'Expired' : `${b.days_to_expiry}d left`}
                    </span>
                  </div>
                  <h4 className="mt-3 text-base font-bold text-gray-900">{b.product_name}</h4>
                  <p className="text-xs text-gray-500">{b.batch_code} • {b.warehouse_name || 'Cold Hub'}</p>
                  <div className="mt-3 rounded-lg bg-purple-50 p-3 text-xs text-purple-900">
                    Available (Unreserved): <strong className="text-sm">{b.available_qty_kg ?? b.remaining_qty_kg} kg</strong>
                    {Number(b.reserved_qty_kg || 0) > 0 && (
                      <div className="text-[11px] text-purple-600">({b.reserved_qty_kg} kg reserved from {b.remaining_qty_kg} kg remaining)</div>
                    )}
                    <div className="text-purple-700 mt-0.5">Pickup: {b.warehouse_location || 'Central Cold Hub'}</div>
                  </div>
                </div>
                {['ngo', 'admin'].includes(user?.role) && (
                  <button
                    onClick={() => {
                      const avail = Number(b.available_qty_kg ?? b.remaining_qty_kg);
                      setRequestModal(b);
                      setReqForm({
                        requested_qty_kg: Math.min(50, avail),
                        pickup_date: new Date(Date.now() + 4 * 3600000).toISOString().slice(0, 16),
                        notes: '',
                      });
                    }}
                    className="btn-primary mt-4 w-full bg-purple-700 hover:bg-purple-800"
                  >
                    Request Donation
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Donation History / Requests */}
      <div className="card overflow-hidden">
        <div className="border-b border-gray-200 px-5 py-4">
          <h3 className="text-sm font-bold text-gray-900">Donation Requests & History ({requests.length})</h3>
        </div>
        {requests.length === 0 ? (
          <div className="p-6"><EmptyState title="No donation requests yet" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="table-th">Request / NGO</th>
                  <th className="table-th">Produce Batch</th>
                  <th className="table-th">Qty</th>
                  <th className="table-th">Pickup Date</th>
                  <th className="table-th">Beneficiaries</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {requests.map((dr) => (
                  <tr key={dr.id} className="hover:bg-gray-50">
                    <td className="table-td">
                      <div className="font-bold text-gray-900">{dr.request_code}</div>
                      <div className="text-xs text-gray-500">{dr.ngo_name}</div>
                    </td>
                    <td className="table-td">
                      <div className="font-semibold">{dr.product_name}</div>
                      <div className="text-xs text-gray-500">{dr.batch_code}</div>
                    </td>
                    <td className="table-td font-semibold">{dr.approved_qty_kg || dr.requested_qty_kg} kg</td>
                    <td className="table-td text-xs">
                      {dr.pickup_date ? (
                        <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5 text-gray-400" /> {new Date(dr.pickup_date).toLocaleString()}</span>
                      ) : 'TBD'}
                    </td>
                    <td className="table-td">{dr.beneficiaries_count ?? '—'}</td>
                    <td className="table-td"><StatusBadge status={dr.status} /></td>
                    <td className="table-td text-right space-x-1.5">
                      {dr.status === 'pending' && ['ngo', 'admin'].includes(user?.role) && (
                        <button onClick={() => handleStatus(dr.id, 'cancelled')} className="btn-danger px-2.5 py-1 text-xs">
                          Cancel
                        </button>
                      )}
                      {dr.status === 'pending' && ['admin', 'warehouse_manager'].includes(user?.role) && (
                        <button onClick={() => handleStatus(dr.id, 'approved')} className="btn-secondary px-2.5 py-1 text-xs">
                          Approve
                        </button>
                      )}
                      {dr.status === 'approved' && ['admin', 'warehouse_manager'].includes(user?.role) && (
                        <button onClick={() => handleStatus(dr.id, 'scheduled')} className="btn-secondary px-2.5 py-1 text-xs">
                          Schedule Pickup
                        </button>
                      )}
                      {dr.status === 'scheduled' && ['admin', 'warehouse_manager'].includes(user?.role) && (
                        <button
                          onClick={() => {
                            setConfirmModal(dr);
                            setConfirmForm({ beneficiaries_count: 120, notes: '' });
                          }}
                          className="btn-accent px-2.5 py-1 text-xs"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Distributed
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Request Modal */}
      <Modal open={Boolean(requestModal)} onClose={() => setRequestModal(null)} title={`Request Donation — ${requestModal?.product_name}`}>
        <form onSubmit={handleRequest} className="space-y-4">
          <div>
            <label className="label">Required Quantity (kg, max {requestModal?.available_qty_kg ?? requestModal?.remaining_qty_kg}) *</label>
            <input type="number" step="0.5" min="1" max={requestModal?.available_qty_kg ?? requestModal?.remaining_qty_kg} required value={reqForm.requested_qty_kg} onChange={(e) => setReqForm({ ...reqForm, requested_qty_kg: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label">Preferred Pickup Date & Time *</label>
            <input type="datetime-local" required value={reqForm.pickup_date} onChange={(e) => setReqForm({ ...reqForm, pickup_date: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label">Notes</label>
            <textarea rows={2} value={reqForm.notes} onChange={(e) => setReqForm({ ...reqForm, notes: e.target.value })} className="input-field" placeholder="Vehicle/volunteer pickup notes..." />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRequestModal(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Submit Request</button>
          </div>
        </form>
      </Modal>

      {/* Confirm Distribution Modal */}
      <Modal open={Boolean(confirmModal)} onClose={() => setConfirmModal(null)} title={`Confirm Distribution — ${confirmModal?.request_code}`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleStatus(confirmModal.id, 'distributed', {
              beneficiaries_count: Number(confirmForm.beneficiaries_count),
              notes: confirmForm.notes,
            });
          }}
          className="space-y-4"
        >
          <div>
            <label className="label">Number of Beneficiaries Served *</label>
            <input type="number" min="1" required value={confirmForm.beneficiaries_count} onChange={(e) => setConfirmForm({ ...confirmForm, beneficiaries_count: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label">Distribution Notes</label>
            <textarea rows={2} value={confirmForm.notes} onChange={(e) => setConfirmForm({ ...confirmForm, notes: e.target.value })} className="input-field" placeholder="Community kitchen / shelter details..." />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirmModal(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-accent">Confirm Distribution</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
