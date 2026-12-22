import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Leaf, Lock, Mail, ArrowRight, Info } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../api/client';
import { consumeAuthNotice } from '../utils/authStorage';
import { getDashboardPathForRole } from '../utils/routeAccess';
import SeoHead from '../components/SeoHead';

const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@freshflow.in' },
  { role: 'Supplier', email: 'supplier1@freshflow.in' },
  { role: 'Warehouse', email: 'warehouse1@freshflow.in' },
  { role: 'Transporter', email: 'transporter1@freshflow.in' },
  { role: 'Retailer', email: 'retailer1@freshflow.in' },
  { role: 'NGO', email: 'ngo1@freshflow.in' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const searchParams = new URLSearchParams(location.search);
  const rawRedirect = searchParams.get('redirect') || '';
  // Guard against open-redirect attacks: allow only single-slash relative paths
  const safeRedirect =
    rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') && !rawRedirect.includes(':\\')
      ? rawRedirect
      : '';

  const [notice] = useState(() => {
    const stored = consumeAuthNotice();
    if (stored) return stored;
    if (location.state?.reason) return location.state.reason;
    if (safeRedirect || location.state?.from) return 'Please login to access this panel.';
    return '';
  });

  const redirectReason = notice;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      toast.success(`Welcome back, ${user.full_name}!`);
      const roleHome = getDashboardPathForRole(user.role);
      const requestedPath =
        safeRedirect ||
        (location.state?.from?.pathname
          ? `${location.state.from.pathname}${location.state.from.search || ''}`
          : '');
      const cleanPath = requestedPath.split('?')[0];
      const isGeneric =
        !cleanPath ||
        cleanPath === '/' ||
        cleanPath === '/dashboard' ||
        cleanPath === '/login' ||
        cleanPath === '/register';

      const target = isGeneric ? roleHome : requestedPath;
      navigate(target, { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid email or password'));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('FreshFlow@123');
    setError('');
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-gradient-to-br from-forest-50 via-white to-emerald-50 px-4 py-12">
      <SeoHead
        title="Login"
        description="Sign in to your FreshFlow cold-chain account to manage batches, monitor temperatures, predict spoilage risk, and coordinate food redistribution."
      />
      <div className="mx-auto grid w-full max-w-4xl gap-6 lg:grid-cols-5">
        {/* Login Card */}
        <div className="card p-8 lg:col-span-3">
          <Link to="/" className="mb-6 inline-flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest-800 text-emerald-300 shadow">
              <Leaf className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg font-extrabold text-forest-900">FreshFlow</div>
              <div className="text-[11px] font-medium text-emerald-700">Cold-Chain Management Portal</div>
            </div>
          </Link>

          <h2 className="text-2xl font-bold text-gray-900">Sign in to your account</h2>
          <p className="mt-1 text-sm text-gray-500">Monitor produce freshness, risks, and redistribution workflows.</p>

          {redirectReason && !error && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-medium text-amber-900">
              <Info className="h-4 w-4 shrink-0 text-amber-600" />
              <span>{redirectReason}</span>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="label">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field pl-9"
                  placeholder="you@freshflow.in"
                />
              </div>
            </div>
            <div>
              <label className="label">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field pl-9"
                  placeholder="••••••••"
                />
              </div>
            </div>
            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
              {submitting ? 'Signing in...' : 'Sign In'} <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-gray-600">
            New to FreshFlow?{' '}
            <Link to="/register" className="font-semibold text-forest-800 hover:underline">
              Create an account
            </Link>
          </p>
        </div>

        {/* Demo Accounts Sidebar */}
        <div className="rounded-2xl bg-forest-900 p-6 text-white shadow-lg lg:col-span-2">
          <h3 className="text-base font-bold text-emerald-300">Demo Login Accounts</h3>
          <p className="mt-1 text-xs text-forest-200">
            Click any role below to autofill credentials (password: <code className="rounded bg-forest-800 px-1.5 py-0.5 text-emerald-200">FreshFlow@123</code>).
          </p>
          <div className="mt-4 space-y-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => fillDemo(acc.email)}
                className="flex w-full items-center justify-between rounded-xl border border-forest-700 bg-forest-800/70 px-3.5 py-2.5 text-left text-xs transition hover:border-emerald-400 hover:bg-forest-800"
              >
                <span className="font-semibold text-white">{acc.role}</span>
                <span className="truncate text-forest-200 ml-2">{acc.email}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
