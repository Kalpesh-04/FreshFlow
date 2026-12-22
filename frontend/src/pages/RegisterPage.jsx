import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Leaf, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../api/client';
import { getDashboardPathForRole } from '../utils/routeAccess';
import SeoHead from '../components/SeoHead';

const ROLE_OPTIONS = [
  { value: 'supplier', label: 'Supplier (Farm / Producer)' },
  { value: 'retailer', label: 'Retailer (Supermarket / Store)' },
  { value: 'warehouse_manager', label: 'Warehouse Manager (Requires Admin Approval)' },
  { value: 'transporter', label: 'Transporter (Requires Admin Approval)' },
  { value: 'ngo', label: 'NGO (Requires Admin Approval)' },
];

export default function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    role: 'supplier',
    phone: '',
    organization_name: '',
    city: 'Bengaluru',
    address: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => setForm((p) => ({ ...p, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const result = await register(form);
      if (result.pending_approval) {
        toast.info(result.message || 'Account created. Pending admin approval before login.');
        navigate('/login', {
          replace: true,
          state: { reason: 'Your staff account is pending administrator approval before you can login.' },
        });
        return;
      }
      toast.success('Account created successfully!');
      navigate(getDashboardPathForRole(result.user.role), { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-forest-50 via-white to-emerald-50 px-4 py-12">
      <SeoHead
        title="Register"
        description="Create your FreshFlow account as a supplier, warehouse manager, transporter, retailer, or NGO partner."
      />
      <div className="card w-full max-w-xl p-8">
        <Link to="/" className="mb-6 inline-flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest-800 text-emerald-300 shadow">
            <Leaf className="h-5 w-5" />
          </div>
          <span className="text-lg font-extrabold text-forest-900">FreshFlow</span>
        </Link>

        <h2 className="text-2xl font-bold text-gray-900">Create your FreshFlow account</h2>
        <p className="mt-1 text-sm text-gray-500">Join the cold-chain network to track produce and cut food waste.</p>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label">Full Name *</label>
            <input name="full_name" required value={form.full_name} onChange={handleChange} className="input-field" placeholder="e.g., Arjun Mehta" />
          </div>
          <div>
            <label className="label">Email *</label>
            <input name="email" type="email" required value={form.email} onChange={handleChange} className="input-field" placeholder="arjun@example.com" />
          </div>
          <div>
            <label className="label">Password *</label>
            <input name="password" type="password" required minLength={6} value={form.password} onChange={handleChange} className="input-field" placeholder="Min. 6 characters" />
          </div>
          <div>
            <label className="label">Role *</label>
            <select name="role" value={form.role} onChange={handleChange} className="input-field">
              {ROLE_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Phone</label>
            <input name="phone" value={form.phone} onChange={handleChange} className="input-field" placeholder="+91-98XXXXXXXX" />
          </div>
          <div>
            <label className="label">Organization / Store / NGO Name</label>
            <input name="organization_name" value={form.organization_name} onChange={handleChange} className="input-field" placeholder="Organization name" />
          </div>
          <div>
            <label className="label">City</label>
            <input name="city" value={form.city} onChange={handleChange} className="input-field" placeholder="Bengaluru" />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Address</label>
            <input name="address" value={form.address} onChange={handleChange} className="input-field" placeholder="Street, area" />
          </div>
          <div className="sm:col-span-2">
            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
              {submitting ? 'Creating account...' : 'Register'} <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>

        <p className="mt-5 text-center text-sm text-gray-600">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-forest-800 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
