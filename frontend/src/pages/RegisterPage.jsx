import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Leaf,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  Loader2,
  Pause,
  Play,
  Radio,
  Warehouse,
  Truck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../api/client';
import { getDashboardPathForRole } from '../utils/routeAccess';
import SeoHead from '../components/SeoHead';
import LoginCinematicBackdrop, { LOGIN_SCENES, useLoginMotion } from '../components/LoginCinematicBackdrop';
import './LoginCinematic.css';

const ROLE_OPTIONS = [
  { value: 'supplier', label: 'Supplier (Farm / Producer)' },
  { value: 'retailer', label: 'Retailer (Supermarket / Store)' },
  { value: 'warehouse_manager', label: 'Warehouse Manager (Requires Admin Approval)' },
  { value: 'transporter', label: 'Transporter (Requires Admin Approval)' },
  { value: 'ngo', label: 'NGO (Requires Admin Approval)' },
];

const SCENE_ICONS = {
  iot: Radio,
  storage: Warehouse,
  transport: Truck,
};

export default function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { reduced: reducedMotion, visible: pageVisible } = useLoginMotion();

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
  const [activeScene, setActiveScene] = useState(0);
  const [motionPaused, setMotionPaused] = useState(false);

  const motionEnabled = !reducedMotion && !motionPaused && pageVisible;

  useEffect(() => {
    if (!motionEnabled) return undefined;
    const timer = window.setInterval(() => {
      setActiveScene((prev) => (prev + 1) % LOGIN_SCENES.length);
    }, 12000);
    return () => window.clearInterval(timer);
  }, [motionEnabled]);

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
    card.style.setProperty('--tilt-x', `${(-y * 2.4).toFixed(2)}deg`);
    card.style.setProperty('--tilt-y', `${(x * 2.4).toFixed(2)}deg`);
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
        title="Register"
        description="Create your FreshFlow account as a supplier, warehouse manager, transporter, retailer, or NGO partner."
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

        <main className="ff-auth-main ff-auth-main-register">
          <section className="ff-auth-intro">
            <div className="ff-auth-kicker">
              <span className="ff-auth-kicker-dot" />
              Cold-Chain Food Safety &amp; Redistribution
            </div>
            <h1>
              Join the <span>fresh</span><br />network.
            </h1>
            <p>
              Connect your farm, store, warehouse, fleet, or NGO to track perishable batches,
              prevent spoilage, and redistribute surplus food safely.
            </p>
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
                    <div className="ff-auth-card-heading" style={{ marginBottom: '20px' }}>
                      <div className="ff-auth-card-icon"><Leaf className="h-6 w-6" /></div>
                      <h2>Create your account</h2>
                      <p>Join the cold-chain network to track produce and cut food waste.</p>
                    </div>

                    {error && (
                      <div className="ff-auth-message ff-auth-message-error" role="alert">
                        <AlertCircle className="h-4 w-4" />
                        <span>{error}</span>
                      </div>
                    )}

                    <form onSubmit={handleSubmit} className="grid gap-3.5 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label className="ff-auth-label">Full Name *</label>
                        <div className="ff-auth-field ff-auth-field-plain">
                          <input
                            name="full_name"
                            required
                            value={form.full_name}
                            onChange={handleChange}
                            placeholder="e.g., Arjun Mehta"
                            style={{ height: '46px' }}
                          />
                        </div>
                      </div>

                      <div>
                        <label className="ff-auth-label">Email *</label>
                        <div className="ff-auth-field ff-auth-field-plain">
                          <input
                            name="email"
                            type="email"
                            required
                            value={form.email}
                            onChange={handleChange}
                            placeholder="arjun@example.com"
                            style={{ height: '46px' }}
                          />
                        </div>
                      </div>

                      <div>
                        <label className="ff-auth-label">Password *</label>
                        <div className="ff-auth-field ff-auth-field-plain ff-auth-password">
                          <input
                            name="password"
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            value={form.password}
                            onChange={handleChange}
                            placeholder="Min. 6 characters"
                            style={{ height: '46px' }}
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

                      <div>
                        <label className="ff-auth-label">Role *</label>
                        <div className="ff-auth-field ff-auth-field-plain">
                          <select
                            name="role"
                            value={form.role}
                            onChange={handleChange}
                            style={{ height: '46px' }}
                          >
                            {ROLE_OPTIONS.map((r) => (
                              <option key={r.value} value={r.value}>{r.label}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="ff-auth-label">Phone</label>
                        <div className="ff-auth-field ff-auth-field-plain">
                          <input
                            name="phone"
                            value={form.phone}
                            onChange={handleChange}
                            placeholder="+91-98XXXXXXXX"
                            style={{ height: '46px' }}
                          />
                        </div>
                      </div>

                      <div>
                        <label className="ff-auth-label">Organization / Store / NGO Name</label>
                        <div className="ff-auth-field ff-auth-field-plain">
                          <input
                            name="organization_name"
                            value={form.organization_name}
                            onChange={handleChange}
                            placeholder="Organization name"
                            style={{ height: '46px' }}
                          />
                        </div>
                      </div>

                      <div>
                        <label className="ff-auth-label">City</label>
                        <div className="ff-auth-field ff-auth-field-plain">
                          <input
                            name="city"
                            value={form.city}
                            onChange={handleChange}
                            placeholder="Bengaluru"
                            style={{ height: '46px' }}
                          />
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="ff-auth-label">Address</label>
                        <div className="ff-auth-field ff-auth-field-plain">
                          <input
                            name="address"
                            value={form.address}
                            onChange={handleChange}
                            placeholder="Street, area"
                            style={{ height: '46px' }}
                          />
                        </div>
                      </div>

                      <div className="sm:col-span-2 pt-1">
                        <button type="submit" disabled={submitting} className="ff-auth-submit w-full">
                          {submitting ? (
                            <>
                              <Loader2 className="h-4 w-4 ff-auth-spinner" />
                              <span>Creating account...</span>
                            </>
                          ) : (
                            <>
                              <span>Register</span>
                              <ArrowRight className="h-4 w-4" />
                            </>
                          )}
                        </button>
                      </div>
                    </form>

                    <p className="ff-auth-register" style={{ marginTop: '20px' }}>
                      Already have an account?{' '}
                      <Link to="/login">Sign in</Link>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>

        <footer className="ff-auth-footer">
          <div className="ff-auth-scenes" role="tablist" aria-label="Register background scenes">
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
        </footer>
      </div>
    </div>
  );
}
