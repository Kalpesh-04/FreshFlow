import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, PackagePlus } from 'lucide-react';
import api, { extractErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import ErrorBanner from '../components/ErrorBanner';

const CATEGORIES = [
  { value: 'fruit', label: 'Fruit' },
  { value: 'vegetable', label: 'Vegetable' },
  { value: 'leafy_green', label: 'Leafy Green' },
  { value: 'berry', label: 'Berry' },
  { value: 'root_vegetable', label: 'Root Vegetable' },
];

export default function AddBatchPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [mode, setMode] = useState('existing');
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const today = new Date().toISOString().slice(0, 10);
  const defaultExpiry = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  const [form, setForm] = useState({
    product_id: '',
    product_name: '',
    category: 'vegetable',
    quantity_kg: '',
    harvest_date: today,
    expiry_date: defaultExpiry,
    required_min_temp_c: 2,
    required_max_temp_c: 8,
    warehouse_id: '',
    notes: '',
  });

  useEffect(() => {
    Promise.all([api.get('/products'), api.get('/warehouses')])
      .then(([pRes, wRes]) => {
        setProducts(pRes.data.data || []);
        setWarehouses(wRes.data.data || []);
      })
      .catch(() => {});
  }, []);

  const handleProductSelect = (e) => {
    const id = e.target.value;
    const prod = products.find((p) => String(p.id) === String(id));
    setForm((prev) => ({
      ...prev,
      product_id: id,
      required_min_temp_c: prod ? prod.min_temp_c : prev.required_min_temp_c,
      required_max_temp_c: prod ? prod.max_temp_c : prev.required_max_temp_c,
    }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (new Date(form.expiry_date) < new Date(form.harvest_date)) {
      setError('Expiry date must be on or after harvest date.');
      return;
    }
    if (Number(form.required_min_temp_c) > Number(form.required_max_temp_c)) {
      setError('Minimum temperature cannot exceed maximum temperature.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      if (mode === 'existing') fd.append('product_id', form.product_id);
      else {
        fd.append('product_name', form.product_name);
        fd.append('category', form.category);
      }
      fd.append('quantity_kg', form.quantity_kg);
      fd.append('harvest_date', form.harvest_date);
      fd.append('expiry_date', form.expiry_date);
      fd.append('required_min_temp_c', form.required_min_temp_c);
      fd.append('required_max_temp_c', form.required_max_temp_c);
      if (form.warehouse_id) fd.append('warehouse_id', form.warehouse_id);
      if (form.notes) fd.append('notes', form.notes);
      if (imageFile) fd.append('image', imageFile);

      const { data } = await api.post('/batches', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(`Batch ${data.data.batch_code} added successfully!`);
      navigate('/products');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Add Product Batch</h2>
        <p className="text-sm text-gray-500">Register a new harvest batch with required cold-chain parameters and image.</p>
      </div>

      <ErrorBanner message={error} />

      <form onSubmit={handleSubmit} className="card space-y-5 p-6">
        <div className="flex gap-2 rounded-lg bg-gray-100 p-1 w-fit">
          <button
            type="button"
            onClick={() => setMode('existing')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
              mode === 'existing' ? 'bg-white text-forest-900 shadow-sm' : 'text-gray-600'
            }`}
          >
            Existing Product
          </button>
          <button
            type="button"
            onClick={() => setMode('new')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
              mode === 'new' ? 'bg-white text-forest-900 shadow-sm' : 'text-gray-600'
            }`}
          >
            New Product
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {mode === 'existing' ? (
            <div className="sm:col-span-2">
              <label className="label">Select Product *</label>
              <select
                required
                value={form.product_id}
                onChange={handleProductSelect}
                className="input-field"
              >
                <option value="">Choose a product...</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.category.replace('_', ' ')}) — {p.min_temp_c}°C to {p.max_temp_c}°C
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <>
              <div>
                <label className="label">Product Name *</label>
                <input
                  required
                  value={form.product_name}
                  onChange={(e) => setForm({ ...form, product_name: e.target.value })}
                  className="input-field"
                  placeholder="e.g., Organic Blueberries"
                />
              </div>
              <div>
                <label className="label">Category *</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="input-field"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div>
            <label className="label">Quantity (kg) *</label>
            <input
              type="number"
              step="0.01"
              min="1"
              required
              value={form.quantity_kg}
              onChange={(e) => setForm({ ...form, quantity_kg: e.target.value })}
              className="input-field"
              placeholder="e.g., 250"
            />
          </div>

          <div>
            <label className="label">Preferred Warehouse (Optional)</label>
            <select
              value={form.warehouse_id}
              onChange={(e) => setForm({ ...form, warehouse_id: e.target.value })}
              className="input-field"
            >
              <option value="">Assign later at intake</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.name} ({w.city})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Harvest Date *</label>
            <input
              type="date"
              required
              value={form.harvest_date}
              onChange={(e) => setForm({ ...form, harvest_date: e.target.value })}
              className="input-field"
            />
          </div>

          <div>
            <label className="label">Expiry Date *</label>
            <input
              type="date"
              required
              value={form.expiry_date}
              onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
              className="input-field"
            />
          </div>

          <div>
            <label className="label">Required Min Temp (°C) *</label>
            <input
              type="number"
              step="0.5"
              required
              value={form.required_min_temp_c}
              onChange={(e) => setForm({ ...form, required_min_temp_c: e.target.value })}
              className="input-field"
            />
          </div>

          <div>
            <label className="label">Required Max Temp (°C) *</label>
            <input
              type="number"
              step="0.5"
              required
              value={form.required_max_temp_c}
              onChange={(e) => setForm({ ...form, required_max_temp_c: e.target.value })}
              className="input-field"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="label">Product / Batch Image</label>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 p-5 text-center transition hover:border-forest-500 hover:bg-forest-50/40">
              {preview ? (
                <img src={preview} alt="Batch preview" className="mb-2 h-32 w-32 rounded-lg object-cover shadow" />
              ) : (
                <Upload className="mb-2 h-7 w-7 text-gray-400" />
              )}
              <span className="text-xs font-medium text-gray-600">
                {imageFile ? imageFile.name : 'Click to upload JPEG, PNG, or WebP (max 5 MB)'}
              </span>
              <input type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
            </label>
          </div>

          <div className="sm:col-span-2">
            <label className="label">Notes</label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="input-field"
              placeholder="Harvest quality notes, packaging details, special handling..."
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
          <button type="button" onClick={() => navigate('/products')} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={submitting} className="btn-primary">
            <PackagePlus className="h-4 w-4" />
            {submitting ? 'Saving Batch...' : 'Submit Batch'}
          </button>
        </div>
      </form>
    </div>
  );
}
