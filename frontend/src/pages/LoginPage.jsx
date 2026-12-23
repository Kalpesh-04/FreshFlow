import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Leaf, Lock, Mail, Eye, EyeOff, ArrowRight, Info, Truck, Snowflake, Thermometer, Warehouse } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../api/client';
import { consumeAuthNotice } from '../utils/authStorage';
import { getDashboardPathForRole } from '../utils/routeAccess';
import SeoHead from '../components/SeoHead';

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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

  return (
    <div className="freshflow-login flex min-h-screen items-center px-4 py-8 sm:px-8 lg:px-12">
      <div className="freshflow-ambient" aria-hidden="true">
        <span /><span /><span /><span /><span /><span /><span /><span />
      </div>
      <SeoHead
        title="Login"
        description="Sign in to your FreshFlow cold-chain account to manage batches, monitor temperatures, predict spoilage risk, and coordinate food redistribution."
      />
      <div className="freshflow-login-shell mx-auto grid w-full max-w-6xl items-center gap-10 lg:grid-cols-[1fr_0.82fr] lg:gap-16">
        <section className="freshflow-login-brand relative hidden min-h-[520px] items-center lg:flex">
          <div className="freshflow-aurora freshflow-aurora-one" />
          <div className="freshflow-aurora freshflow-aurora-two" />
          <div className="relative z-10">
            <Link to="/" className="inline-flex items-center gap-3 text-white">
              <div className="freshflow-brand-mark"><Leaf className="h-9 w-9" /></div>
              <span className="text-5xl font-extrabold tracking-tight">Fresh<span className="text-emerald-400">Flow</span></span>
            </Link>
            <div className="mt-5 h-1 w-16 rounded-full bg-emerald-400" />
            <p className="mt-6 text-3xl font-light tracking-wide text-white/90">Keep it fresh, all the way</p>
            <div className="freshflow-chain mt-24">
              <div className="freshflow-chain-line" />
              <div className="freshflow-chain-node"><Leaf /></div>
              <div className="freshflow-chain-node"><Truck /></div>
              <div className="freshflow-chain-node"><Thermometer /></div>
              <div className="freshflow-chain-node"><Warehouse /></div>
              <div className="freshflow-chain-node"><Snowflake /></div>
            </div>
          </div>
        </section>

        <div
          className="freshflow-login-card p-7 sm:p-9"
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
          <Link to="/" className="mb-7 flex items-center gap-3 lg:hidden">
            <div className="freshflow-brand-mark h-11 w-11"><Leaf className="h-6 w-6" /></div>
            <div>
              <div className="text-xl font-extrabold text-white">Fresh<span className="text-emerald-400">Flow</span></div>
              <div className="text-[11px] font-medium tracking-wide text-emerald-300">Cold-Chain Management SaaS</div>
            </div>
          </Link>

          <div className="mb-6 hidden text-center lg:block">
            <Leaf className="mx-auto mb-2 h-10 w-10 text-emerald-400" />
            <div className="text-xl font-extrabold text-white">Fresh<span className="text-emerald-400">Flow</span></div>
            <div className="mt-1 text-[10px] uppercase tracking-[0.28em] text-white/60">Cold-Chain Management SaaS</div>
          </div>

          <h2 className="text-3xl font-bold text-white">Sign in</h2>
          <p className="mt-1 text-sm text-white/70">Access your FreshFlow workspace</p>

          {redirectReason && !error && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-amber-300/30 bg-amber-400/10 px-4 py-2.5 text-sm font-medium text-amber-200">
              <Info className="h-4 w-4 shrink-0 text-amber-300" />
              <span>{redirectReason}</span>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-lg border border-red-300/40 bg-red-500/10 px-4 py-2.5 text-sm text-red-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div>
              <label className="freshflow-label">Email Address</label>
              <div className="freshflow-input-wrap relative">
                <Mail className="absolute left-4 top-3 h-4 w-4 text-white/60" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="freshflow-input pl-10"
                  placeholder="you@freshflow.in"
                />
              </div>
            </div>
            <div>
              <label className="freshflow-label">Password</label>
              <div className="freshflow-input-wrap relative">
                <Lock className="absolute left-4 top-3 h-4 w-4 text-white/60" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="freshflow-input pl-10 pr-11"
                  placeholder="••••••••"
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
            <button type="submit" disabled={submitting} className="freshflow-submit w-full py-3">
              {submitting ? 'Signing in...' : 'Sign In'} <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-white/70">
            New to FreshFlow?{' '}
            <Link to="/register" className="font-semibold text-emerald-300 hover:text-emerald-200 hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
