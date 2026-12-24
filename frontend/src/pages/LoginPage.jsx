import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Leaf,
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  Info,
  AlertCircle,
  Loader2,
  Pause,
  Play,
  Radio,
  Warehouse,
  Truck,
  ShieldCheck,
  Thermometer,
  Snowflake,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../api/client';
import { consumeAuthNotice } from '../utils/authStorage';
import { getDashboardPathForRole } from '../utils/routeAccess';
import SeoHead from '../components/SeoHead';
import LoginCinematicBackdrop, { LOGIN_SCENES, useLoginMotion } from '../components/LoginCinematicBackdrop';
import './LoginCinematic.css';

const SCENE_ICONS = {
  iot: Radio,
  storage: Warehouse,
  transport: Truck,
};

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const { reduced: reducedMotion, visible: pageVisible } = useLoginMotion();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [activeScene, setActiveScene] = useState(0);
  const [motionPaused, setMotionPaused] = useState(false);

  const motionEnabled = !reducedMotion && !motionPaused && pageVisible;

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

  // Gentle auto-advance across the 3 scenes when motion is active
  useEffect(() => {
    if (!motionEnabled) return undefined;
    const timer = window.setInterval(() => {
      setActiveScene((prev) => (prev + 1) % LOGIN_SCENES.length);
    }, 12000);
    return () => window.clearInterval(timer);
  }, [motionEnabled]);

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

      navigate(isGeneric ? roleHome : requestedPath, { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid email or password'));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePagePointerMove = (event) => {
    if (!motionEnabled) return;
    const page = event.currentTarget;
    const rect = page.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    page.style.setProperty('--pointer-x', `${x.toFixed(1)}%`);
    page.style.setProperty('--pointer-y', `${y.toFixed(1)}%`);
  };

  const handleCardPointerMove = (event) => {
    if (!motionEnabled) return;
    const card = event.currentTarget;
    const rect = card.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    card.style.setProperty('--tilt-x', `${(-y * 3.2).toFixed(2)}deg`);
    card.style.setProperty('--tilt-y', `${(x * 3.2).toFixed(2)}deg`);
    card.style.setProperty('--shine-x', `${((x + 1) * 50).toFixed(1)}%`);
    card.style.setProperty('--shine-y', `${((y + 1) * 50).toFixed(1)}%`);
  };

  const handleCardPointerLeave = (event) => {
    const card = event.currentTarget;
    card.style.setProperty('--tilt-x', '0deg');
    card.style.setProperty('--tilt-y', '0deg');
    card.style.setProperty('--shine-x', '50%');
    card.style.setProperty('--shine-y', '35%');
  };

  return (
    <div
      className={`ff-auth-page${motionEnabled ? '' : ' ff-auth-motion-off'}`}
      onPointerMove={handlePagePointerMove}
    >
      <SeoHead
        title="Login"
        description="Sign in to your FreshFlow cold-chain account to manage batches, monitor temperatures, predict spoilage risk, and coordinate food redistribution."
      />

      <LoginCinematicBackdrop
        activeScene={activeScene}
        motionEnabled={motionEnabled}
        reducedMotion={reducedMotion}
      />

      <div className="ff-auth-shell">
        <header className="ff-auth-header">
          <Link to="/" className="ff-auth-brand">
            <span className="ff-auth-logo"><Leaf className="h-6 w-6" /></span>
            <span>Fresh<span className="ff-auth-accent">Flow</span></span>
          </Link>

          <button
            type="button"
            className="ff-auth-motion-toggle"
            onClick={() => setMotionPaused((prev) => !prev)}
            disabled={reducedMotion}
            aria-pressed={motionPaused}
            title={reducedMotion ? 'Reduced motion is enabled in your system preferences' : undefined}
          >
            {motionPaused || reducedMotion ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            <span>{reducedMotion ? 'Reduced motion' : motionPaused ? 'Resume motion' : 'Pause motion'}</span>
          </button>
        </header>

        <main className="ff-auth-main">
          <section className="ff-auth-intro">
            <div className="ff-auth-kicker">
              <span className="ff-auth-kicker-dot" />
              Cold-Chain Food Safety &amp; Redistribution
            </div>
            <h1>
              Keep it <span>fresh</span>,<br />all the way.
            </h1>
            <p>
              Monitor product batches, live storage temperatures, spoilage risk predictions,
              retailer markdowns, and NGO food donations from one secure workspace.
            </p>
            <div className="ff-auth-capabilities">
              <span><Thermometer className="h-4 w-4" /> Safe Temp Ranges</span>
              <span><Snowflake className="h-4 w-4" /> FEFO Tracking</span>
              <span><ShieldCheck className="h-4 w-4" /> Role-Based Access</span>
            </div>
          </section>

          <div className="ff-auth-arrival">
            <div className="ff-auth-float">
              <div className="ff-auth-tilt-wrap">
                <div
                  className="ff-auth-card"
                  onPointerMove={handleCardPointerMove}
                  onPointerLeave={handleCardPointerLeave}
                >
                  <div className="ff-auth-card-shimmer" aria-hidden="true" />
                  <div className="ff-auth-card-content">
                    <div className="ff-auth-card-heading">
                      <div className="ff-auth-card-icon"><Leaf className="h-6 w-6" /></div>
                      <h2>Sign in</h2>
                      <p>Access your FreshFlow workspace</p>
                    </div>

                    {notice && !error && (
                      <div className="ff-auth-message ff-auth-message-notice" role="status">
                        <Info className="h-4 w-4" />
                        <span>{notice}</span>
                      </div>
                    )}

                    {error && (
                      <div className="ff-auth-message ff-auth-message-error" role="alert">
                        <AlertCircle className="h-4 w-4" />
                        <span>{error}</span>
                      </div>
                    )}

                    <form onSubmit={handleSubmit} className="ff-auth-form">
                      <div className="ff-auth-reveal" style={{ '--reveal-delay': '.12s' }}>
                        <label htmlFor="ff-login-email" className="ff-auth-label">Email Address</label>
                        <div className="ff-auth-field">
                          <Mail className="h-4 w-4" />
                          <input
                            id="ff-login-email"
                            type="email"
                            required
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@freshflow.in"
                          />
                        </div>
                      </div>

                      <div className="ff-auth-reveal" style={{ '--reveal-delay': '.2s' }}>
                        <label htmlFor="ff-login-password" className="ff-auth-label">Password</label>
                        <div className="ff-auth-field ff-auth-password">
                          <Lock className="h-4 w-4" />
                          <input
                            id="ff-login-password"
                            type={showPassword ? 'text' : 'password'}
                            required
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                          />
                          <button
                            type="button"
                            className="ff-auth-password-toggle"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            title={showPassword ? 'Hide password' : 'Show password'}
                          >
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="ff-auth-submit ff-auth-reveal"
                        style={{ '--reveal-delay': '.28s' }}
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="h-4 w-4 ff-auth-spinner" />
                            <span>Signing in...</span>
                          </>
                        ) : (
                          <>
                            <span>Sign In</span>
                            <ArrowRight className="h-4 w-4" />
                          </>
                        )}
                      </button>
                    </form>

                    <p className="ff-auth-register ff-auth-reveal" style={{ '--reveal-delay': '.36s' }}>
                      New to FreshFlow?{' '}
                      <Link to="/register">Create an account</Link>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>

        <footer className="ff-auth-footer">
          <div className="ff-auth-scenes" role="tablist" aria-label="Login background scenes">
            {LOGIN_SCENES.map((scene, index) => {
              const Icon = SCENE_ICONS[scene.id] || Radio;
              return (
                <button
                  key={scene.id}
                  type="button"
                  role="tab"
                  aria-selected={activeScene === index}
                  className={`ff-auth-scene-button${activeScene === index ? ' is-current' : ''}`}
                  onClick={() => setActiveScene(index)}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{scene.label}</span>
                </button>
              );
            })}
          </div>
          <div className="ff-auth-footer-caption">
            <ShieldCheck className="h-4 w-4" />
            <span>Protected by JWT &amp; role-based access</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
