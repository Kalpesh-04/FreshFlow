import React, { useEffect, useState, useCallback } from 'react';
import { Tag, Plus, ShoppingCart, History } from 'lucide-react';
import api, { extractErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import StatusBadge, { RiskBadge } from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import Modal from '../components/Modal';
import EmptyState from '../components/EmptyState';

export default function DiscountSalePage() {
  const toast = useToast();
  const [listings, setListings] = useState([]);
  const [batches, setBatches] = useState([]);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [sellModal, setSellModal] = useState(null);

  const [form, setForm] = useState({ batch_id: '', title: '', quantity_kg: '', original_price_per_kg: '', discount_percent: 25, valid_until: '' });
  const [sellForm, setSellForm] = useState({ sold_qty: '', buyer_name: '' });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [lRes, bRes, sRes] = await Promise.all([
        api.get('/discounts'),
        api.get('/batches'),
        api.get('/discounts/sales'),
      ]);
      setListings(lRes.data.data || []);
      setBatches((bRes.data.data || []).filter((b) => Number(b.remaining_qty_kg) > 0 && b.batch_status !== 'disposed' && b.batch_status !== 'sold_out'));
      setSales(sRes.data.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleBatchPick = (batchId) => {
    const b = batches.find((x) => String(x.id) === String(batchId));
    setForm((p) => ({
      ...p,
      batch_id: batchId,
      title: b ? `${b.product_name} — Clearance Markdown` : '',
      original_price_per_kg: b ? b.base_price_per_unit || 60 : '',
      quantity_kg: b ? Math.min(100, Number(b.remaining_qty_kg)) : '',
      valid_until: b ? String(b.expiry_date).slice(0, 10) : '',
    }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/discounts', {
        ...form,
        batch_id: Number(form.batch_id),
        quantity_kg: Number(form.quantity_kg),
        original_price_per_kg: Number(form.original_price_per_kg),
        discount_percent: Number(form.discount_percent),
      });
      toast.success('Discount listing published!');
      setCreateOpen(false);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleSell = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post(`/discounts/${sellModal.id}/sell`, {
        sold_qty: Number(sellForm.sold_qty),
        buyer_name: sellForm.buyer_name,
      });
      toast.success(data.message);
      setSellModal(null);
      setSellForm({ sold_qty: '', buyer_name: '' });
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner />;

  const nearExpiryBatches = batches.filter((b) => ['near_expiry', 'high_risk', 'monitor'].includes(b.risk_level));
  const previewPrice = form.original_price_per_kg
    ? (Number(form.original_price_per_kg) * (1 - Number(form.discount_percent || 0) / 100)).toFixed(2)
    : '0.00';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Retailer Discount Sales</h2>
          <p className="text-sm text-gray-500">Turn near-expiry batches into dynamic markdown offers and track sales history.</p>
        </div>
        <button onClick={() => setCreateOpen(true)} className="btn-primary">
          <Plus className="h-4 w-4" /> Create Discount Listing
        </button>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {/* Active Listings */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {listings.map((d) => {
          const left = Number(d.quantity_kg) - Number(d.sold_quantity_kg);
          return (
            <div key={d.id} className="card flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-bold text-orange-700">
                    <Tag className="h-3 w-3" /> {d.discount_percent}% OFF
                  </span>
                  <StatusBadge status={d.status} />
                </div>
                <h3 className="mt-3 text-base font-bold text-gray-900">{d.title}</h3>
                <p className="text-xs text-gray-500">{d.store_name} • Batch {d.batch_code}</p>

                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-forest-800">₹{Number(d.discounted_price_per_kg).toFixed(2)}</span>
                  <span className="text-xs text-gray-400 line-through">₹{Number(d.original_price_per_kg).toFixed(2)}</span>
                  <span className="text-xs text-gray-500">/ kg</span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-gray-50 p-2.5 text-xs">
                  <div>Available: <strong>{left} kg</strong></div>
                  <div>Sold: <strong>{d.sold_quantity_kg} kg</strong></div>
                  <div>Revenue: <strong className="text-emerald-700">₹{Number(d.revenue).toFixed(0)}</strong></div>
                  <div>Valid till: <strong>{String(d.valid_until).slice(0, 10)}</strong></div>
                </div>
              </div>

              {left > 0 && d.status === 'active' && (
                <button
                  onClick={() => {
                    setSellModal(d);
                    setSellForm({ sold_qty: Math.min(10, left), buyer_name: '' });
                  }}
                  className="btn-accent mt-4 w-full"
                >
                  <ShoppingCart className="h-4 w-4" /> Record Sale
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Near-Expiry Stock Suggestions */}
      <div className="card overflow-hidden">
        <div className="border-b border-gray-200 px-5 py-4">
          <h3 className="text-sm font-bold text-gray-900">Available Near-Expiry & Monitor Produce</h3>
        </div>
        {nearExpiryBatches.length === 0 ? (
          <div className="p-6"><EmptyState title="No near-expiry batches right now" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="table-th">Batch / Product</th>
                  <th className="table-th">Remaining</th>
                  <th className="table-th">Expiry</th>
                  <th className="table-th">Risk</th>
                  <th className="table-th text-right">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {nearExpiryBatches.map((b) => (
                  <tr key={b.id}>
                    <td className="table-td">
                      <div className="font-semibold">{b.product_name}</div>
                      <div className="text-xs text-gray-500">{b.batch_code}</div>
                    </td>
                    <td className="table-td font-medium">{b.remaining_qty_kg} kg</td>
                    <td className="table-td">{String(b.expiry_date).slice(0, 10)}</td>
                    <td className="table-td"><RiskBadge level={b.risk_level} score={b.risk_score} /></td>
                    <td className="table-td text-right">
                      <button
                        onClick={() => {
                          handleBatchPick(b.id);
                          setCreateOpen(true);
                        }}
                        className="btn-warning px-3 py-1.5 text-xs"
                      >
                        Discount List
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Sale & Order History */}
      <div className="card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-gray-200 px-5 py-4">
          <History className="h-4 w-4 text-forest-700" />
          <h3 className="text-sm font-bold text-gray-900">Order & Sale History</h3>
        </div>
        {sales.length === 0 ? (
          <div className="p-6"><EmptyState title="No sales recorded yet" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="table-th">Date</th>
                  <th className="table-th">Listing</th>
                  <th className="table-th">Buyer</th>
                  <th className="table-th">Qty</th>
                  <th className="table-th">Unit Price</th>
                  <th className="table-th">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {sales.map((s) => (
                  <tr key={s.id}>
                    <td className="table-td text-xs">{new Date(s.created_at).toLocaleString()}</td>
                    <td className="table-td font-medium">{s.details?.listing_title || `Listing #${s.listing_id}`}</td>
                    <td className="table-td">{s.details?.buyer_name || 'Customer'}</td>
                    <td className="table-td">{s.details?.quantity_kg} kg</td>
                    <td className="table-td">₹{s.details?.unit_price}</td>
                    <td className="table-td font-bold text-emerald-700">₹{s.details?.total_amount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Discount Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Discount Listing">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="label">Product Batch *</label>
            <select required value={form.batch_id} onChange={(e) => handleBatchPick(e.target.value)} className="input-field">
              <option value="">Select batch...</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.product_name} ({b.batch_code}) — {b.remaining_qty_kg} kg left
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Listing Title *</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input-field" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Quantity (kg) *</label><input type="number" step="0.5" min="1" required value={form.quantity_kg} onChange={(e) => setForm({ ...form, quantity_kg: e.target.value })} className="input-field" /></div>
            <div><label className="label">Original Price (₹/kg) *</label><input type="number" step="0.5" min="1" required value={form.original_price_per_kg} onChange={(e) => setForm({ ...form, original_price_per_kg: e.target.value })} className="input-field" /></div>
            <div><label className="label">Discount % *</label><input type="number" min="1" max="95" required value={form.discount_percent} onChange={(e) => setForm({ ...form, discount_percent: e.target.value })} className="input-field" /></div>
            <div><label className="label">Valid Until *</label><input type="date" required value={form.valid_until} onChange={(e) => setForm({ ...form, valid_until: e.target.value })} className="input-field" /></div>
          </div>
          <div className="rounded-lg bg-forest-50 p-3 text-sm font-semibold text-forest-900">
            Discounted Price Preview: ₹{previewPrice} / kg
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Publish Listing</button>
          </div>
        </form>
      </Modal>

      {/* Record Sale Modal */}
      <Modal open={Boolean(sellModal)} onClose={() => setSellModal(null)} title={`Record Sale — ${sellModal?.title}`}>
        <form onSubmit={handleSell} className="space-y-4">
          <div>
            <label className="label">Buyer / Customer Name</label>
            <input value={sellForm.buyer_name} onChange={(e) => setSellForm({ ...sellForm, buyer_name: e.target.value })} className="input-field" placeholder="e.g., FreshKitchen Cafe or Walk-in" />
          </div>
          <div>
            <label className="label">Quantity Sold (kg) *</label>
            <input type="number" step="0.5" min="1" required value={sellForm.sold_qty} onChange={(e) => setSellForm({ ...sellForm, sold_qty: e.target.value })} className="input-field" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSellModal(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-accent">Confirm Sale</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
