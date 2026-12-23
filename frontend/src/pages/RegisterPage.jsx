import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Leaf, Eye, EyeOff, ArrowRight } from 'lucide-react';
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
  const [showPassword, setShowPassword] = useState(false);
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
    <div className="freshflow-login flex min-h-screen items-center justify-center px-4 py-10 sm:px-8">
      <div className="freshflow-ambient" aria-hidden="true">
        <span /><span /><span /><span /><span /><span /><span /><span />
      </div>
      <SeoHead
        title="Register"
        description="Create your FreshFlow account as a supplier, warehouse manager, transporter, retailer, or NGO partner."
      />
      <div
        className="freshflow-login-shell w-full max-w-2xl"
      >
      <div
        className="freshflow-login-card w-full p-7 sm:p-9"
        onPointerMove={(event) => {
          const card = event.currentTarget;
          const rect = card.getBoundingClientRect();
          const x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
          const y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
          card.style.setProperty('--card-rotate-x', `${(-y * 2.5).toFixed(2)}deg`);
          card.style.setProperty('--card-rotate-y', `${(x * 2.5).toFixed(2)}deg`);
          card.style.setProperty('--card-shine-x', `${((x + 1) * 50).toFixed(1)}%`);
          card.style.setProperty('--card-shine-y', `${((y + 1) * 50).toFixed(1)}%`);
        }}
        onPointerLeave={(event) => {
          event.currentTarget.style.setProperty('--card-rotate-x', '0deg');
          event.currentTarget.style.setProperty('--card-rotate-y', '0deg');
          event.currentTarget.style.setProperty('--card-shine-x', '50%');
          event.currentTarget.style.setProperty('--card-shine-y', '50%');
        }}
      >
        <Link to="/" className="mb-7 inline-flex items-center gap-3">
          <div className="freshflow-brand-mark h-11 w-11">
            <Leaf className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-extrabold text-white">Fresh<span className="text-emerald-400">Flow</span></div>
            <div className="text-[11px] font-medium tracking-wide text-emerald-300">Cold-Chain Management SaaS</div>
          </div>
        </Link>

        <h2 className="text-3xl font-bold text-white">Create your account</h2>
        <p className="mt-1 text-sm text-white/70">Join the cold-chain network to track produce and cut food waste.</p>

        {error && (
          <div className="mt-4 rounded-lg border border-red-300/40 bg-red-500/10 px-4 py-2.5 text-sm text-red-200">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="freshflow-label">Full Name *</label>
            <input name="full_name" required value={form.full_name} onChange={handleChange} className="freshflow-input" placeholder="e.g., Arjun Mehta" />
          </div>
          <div>
            <label className="freshflow-label">Email *</label>
            <input name="email" type="email" required value={form.email} onChange={handleChange} className="freshflow-input" placeholder="arjun@example.com" />
          </div>
          <div>
            <label className="freshflow-label">Password *</label>
            <div className="relative">
              <input
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={form.password}
                onChange={handleChange}
                className="freshflow-input px-3.5 pr-11"
                placeholder="Min. 6 characters"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-2.5 rounded-md p-0.5 text-white/60 transition hover:text-emerald-300 focus:outline-none"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="freshflow-label">Role *</label>
            <select name="role" value={form.role} onChange={handleChange} className="freshflow-input">
              {ROLE_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="freshflow-label">Phone</label>
            <input name="phone" value={form.phone} onChange={handleChange} className="freshflow-input" placeholder="+91-98XXXXXXXX" />
          </div>
          <div>
            <label className="freshflow-label">Organization / Store / NGO Name</label>
            <input name="organization_name" value={form.organization_name} onChange={handleChange} className="freshflow-input" placeholder="Organization name" />
          </div>
          <div>
            <label className="freshflow-label">City</label>
            <input name="city" value={form.city} onChange={handleChange} className="freshflow-input" placeholder="Bengaluru" />
          </div>
          <div className="sm:col-span-2">
            <label className="freshflow-label">Address</label>
            <input name="address" value={form.address} onChange={handleChange} className="freshflow-input" placeholder="Street, area" />
          </div>
          <div className="sm:col-span-2">
            <button type="submit" disabled={submitting} className="freshflow-submit w-full py-3">
              {submitting ? 'Creating account...' : 'Register'} <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>

        <p className="mt-6 text-center text-sm text-white/70">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-emerald-300 hover:text-emerald-200 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
      </div>
    </div>
  );
}
