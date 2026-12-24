import React, { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useNavigate, useLocation, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Warehouse,
  Thermometer,
  Truck,
  ShieldAlert,
  ShieldCheck,
  Tag,
  HeartHandshake,
  Bell,
  FileBarChart2,
  Users,
  Settings,
  LogOut,
  Search,
  Sun,
  Moon,
  Download,
  Plus,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRealtime } from '../context/RealtimeContext';
import { getDashboardPathForRole } from '../utils/routeAccess';
import { formatLabel } from './StatusBadge';
import api from '../api/client';

const RAIL_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'supplier', 'warehouse_manager', 'transporter', 'retailer', 'ngo'] },
  { to: '/products', label: 'Products & Batches', icon: Package, roles: ['admin', 'supplier', 'warehouse_manager', 'transporter', 'retailer', 'ngo'] },
  { to: '/warehouses', label: 'Warehouses', icon: Warehouse, roles: ['admin', 'warehouse_manager'], badge: 'HUB' },
  { to: '/temperature', label: 'Temperature', icon: Thermometer, roles: ['admin', 'warehouse_manager', 'transporter'], showDot: true },
  { to: '/transport', label: 'Transport', icon: Truck, roles: ['admin', 'transporter', 'warehouse_manager', 'supplier'] },
  { to: '/spoilage-risk', label: 'Spoilage Risk', icon: ShieldAlert, roles: ['admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo'] },
  { to: '/discounts', label: 'Discount Sales', icon: Tag, roles: ['admin', 'retailer'] },
  { to: '/donations', label: 'NGO Donations', icon: HeartHandshake, roles: ['admin', 'ngo', 'warehouse_manager'] },
  { to: '/reports', label: 'Reports', icon: FileBarChart2, roles: ['admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo'] },
  { to: '/compliance', label: 'FSSAI Compliance', icon: ShieldCheck, roles: ['admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo'] },
  { to: '/admin/users', label: 'User Management', icon: Users, roles: ['admin'] },
  { to: '/notifications', label: 'Notifications', icon: Bell, roles: ['admin', 'supplier', 'warehouse_manager', 'transporter', 'retailer', 'ngo'], showDot: true },
  { to: '/profile', label: 'Profile & Settings', icon: Settings, roles: ['admin', 'supplier', 'warehouse_manager', 'transporter', 'retailer', 'ngo'] },
];

const QUICK_JUMP_MODULES = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Products & Batches', to: '/products' },
  { label: 'Add Product Batch', to: '/batches/new' },
  { label: 'Warehouse Stock', to: '/warehouses' },
  { label: 'Temperature Monitor', to: '/temperature' },
  { label: 'Transport Orders', to: '/transport' },
  { label: 'Spoilage Risk', to: '/spoilage-risk' },
  { label: 'FSSAI Compliance', to: '/compliance' },
  { label: 'Discount Sales', to: '/discounts' },
  { label: 'NGO Donations', to: '/donations' },
  { label: 'Reports', to: '/reports' },
  { label: 'Notifications', to: '/notifications' },
  { label: 'User Management', to: '/admin/users' },
  { label: 'Profile & Settings', to: '/profile' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { connected, unreadCount } = useRealtime();
  const navigate = useNavigate();
  const location = useLocation();
  const searchRef = useRef(null);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('freshflow_obsidian_mode');
    return saved === null ? true : saved === 'dark';
  });
  const [cmdQuery, setCmdQuery] = useState('');
  const [cmdOpen, setCmdOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem('freshflow_obsidian_mode', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
        setCmdOpen(true);
      }
      if (e.key === 'Escape') {
        setCmdOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const visibleRail = RAIL_ITEMS.filter((it) => it.roles.includes(user?.role)).map((it) =>
    it.to === '/dashboard' ? { ...it, to: getDashboardPathForRole(user?.role) } : it
  );

  const matchingModules = QUICK_JUMP_MODULES.filter((m) =>
    m.label.toLowerCase().includes(cmdQuery.trim().toLowerCase())
  ).slice(0, 6);

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  const handleQuickExport = async () => {
    try {
      const res = await api.get('/reports/daily-stock?format=csv', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'freshflow-daily-stock.csv';
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      navigate('/reports');
    }
  };

  const isDashboard = location.pathname.endsWith('/dashboard') || location.pathname === '/dashboard';
  const isWorkflows = ['/products', '/warehouses', '/temperature', '/transport'].includes(location.pathname);
  const isCompliance = ['/compliance', '/reports', '/spoilage-risk'].includes(location.pathname);

  return (
    <div
      className={`min-h-screen w-full transition-colors duration-300 ${
        darkMode
          ? 'ff-obsidian-shell bg-[#09090d] text-white'
          : 'ff-pearl-shell bg-[#eef0f8] text-gray-900'
      }`}
    >
      {/* Subtle Ambient Corner Glows (matching reference image violet + warm gold glow) */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-0 no-print">
        <div
          className={`absolute -left-24 top-1/4 h-[520px] w-[520px] rounded-full blur-[120px] ${
            darkMode ? 'bg-[#5446f5]/22' : 'bg-[#5446f5]/12'
          }`}
        />
        <div
          className={`absolute right-[-120px] top-[-60px] h-[420px] w-[420px] rounded-full blur-[130px] ${
            darkMode ? 'bg-amber-400/12' : 'bg-amber-300/15'
          }`}
        />
        <div
          className={`absolute bottom-[-80px] right-[18%] h-[360px] w-[360px] rounded-full blur-[120px] ${
            darkMode ? 'bg-[#4b3df0]/16' : 'bg-indigo-300/18'
          }`}
        />
      </div>

      {/* Main Layout Container */}
      <div className="relative z-10 flex min-h-screen w-full">
        {/* LEFT CURVED INDIGO-VIOLET BLADE SIDEBAR (exact reference silhouette) */}
        <aside className="hidden md:flex sticky top-0 h-screen w-[86px] shrink-0 flex-col items-center justify-center no-print select-none relative">
          {/* Custom SVG S-Curve Blade Background + Thin Warm Rim Highlight */}
          <svg
            viewBox="0 0 86 900"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[10px_0_32px_rgba(78,64,242,0.34)]"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="ffBladeGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6557ff" />
                <stop offset="50%" stopColor="#4f41f2" />
                <stop offset="100%" stopColor="#3c2ed4" />
              </linearGradient>
              <linearGradient id="ffBladeRim" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(253,230,138,0.8)" />
                <stop offset="22%" stopColor="rgba(255,255,255,0.28)" />
                <stop offset="78%" stopColor="rgba(255,255,255,0.22)" />
                <stop offset="100%" stopColor="rgba(253,230,138,0.7)" />
              </linearGradient>
            </defs>
            <path
              d="M 0 0 C 0 80, 74 108, 74 195 L 74 705 C 74 792, 0 820, 0 900 Z"
              fill="url(#ffBladeGrad)"
            />
            <path
              d="M 0 0 C 0 80, 74 108, 74 195 L 74 705 C 74 792, 0 820, 0 900"
              fill="none"
              stroke="url(#ffBladeRim)"
              strokeWidth="1.5"
            />
          </svg>

          {/* Centered Vertical Icon Stack inside the Curved Blade */}
          <nav className="relative z-10 flex w-[74px] self-start flex-col items-center gap-2 py-6 max-h-[76vh] overflow-y-auto scrollbar-none">
            {visibleRail.map((item) => {
              const Icon = item.icon;
              const isHighlightedBadge = item.badge === 'HUB';
              const isYellowDot = item.to === '/notifications';
              const isTealDot = item.to === '/temperature';
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={item.label}
                  className={({ isActive }) =>
                    `relative flex shrink-0 items-center justify-center transition-all duration-200 ${
                      isActive
                        ? 'h-12 w-12 rounded-[16px] bg-white text-[#4f41f2] ring-1 ring-[#161722] shadow-[0_8px_22px_rgba(0,0,0,0.28)] scale-[1.04]'
                        : isHighlightedBadge
                        ? 'h-11 w-11 rounded-[14px] bg-white/[0.12] text-white hover:bg-white/[0.22]'
                        : 'h-10 w-10 rounded-[14px] text-white/85 hover:bg-white/15 hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-[20px] w-[20px]" strokeWidth={1.85} />
                  {item.badge && (
                    <span className="absolute -right-2.5 -top-1 rounded-full bg-[#2ee56e] px-1.5 py-[1px] text-[8.5px] font-black tracking-wide text-[#052e16] shadow-[0_0_12px_rgba(46,229,110,0.75)]">
                      PRO
                    </span>
                  )}
                  {isYellowDot && unreadCount > 0 && (
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#facc15] shadow-[0_0_8px_rgba(250,204,21,0.9)]" />
                  )}
                  {isTealDot && (
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#2dd4bf] shadow-[0_0_8px_rgba(45,212,191,0.9)]" />
                  )}
                </NavLink>
              );
            })}

            <button
              onClick={handleLogout}
              title={`Sign Out (${user?.full_name})`}
              className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] text-white/75 transition hover:bg-rose-500/85 hover:text-white"
            >
              <LogOut className="h-[19px] w-[19px]" strokeWidth={1.85} />
            </button>
          </nav>
        </aside>

        {/* Mobile Slide-Out Sidebar */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden no-print">
            <div className="fixed inset-0 bg-black/65 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
            <div className="relative z-10 flex w-64 flex-col bg-gradient-to-b from-[#5d4ff8] via-[#4a3be8] to-[#3a2dc8] p-4 text-white shadow-2xl">
              <div className="mb-4 flex items-center justify-between border-b border-white/15 pb-3">
                <span className="text-lg font-extrabold tracking-tight">FreshFlow</span>
                <button onClick={() => setMobileOpen(false)} className="rounded-xl p-1.5 hover:bg-white/15">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 space-y-1 overflow-y-auto">
                {visibleRail.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                          isActive ? 'bg-white text-[#4a3be8] font-bold shadow' : 'text-white/85 hover:bg-white/10'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </NavLink>
                  );
                })}
              </nav>
              <button
                onClick={handleLogout}
                className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-rose-500/80 py-2.5 text-sm font-semibold text-white hover:bg-rose-500"
              >
                <LogOut className="h-4 w-4" /> Sign Out
              </button>
            </div>
          </div>
        )}

        {/* RIGHT MAIN CONTENT FRAME */}
        <div className="flex-1 min-w-0 p-2.5 sm:p-4 lg:p-5">
          <div
            className={`min-h-[calc(100vh-20px)] sm:min-h-[calc(100vh-32px)] lg:min-h-[calc(100vh-40px)] rounded-[28px] border p-3.5 sm:p-5 lg:p-6 transition-colors duration-300 ${
              darkMode
                ? 'bg-[#121319]/95 border-amber-200/15 shadow-[0_0_60px_rgba(0,0,0,0.65)]'
                : 'bg-white/90 border-indigo-100 shadow-[0_12px_40px_rgba(74,59,232,0.08)]'
            }`}
          >
            {/* TOP COMMAND HEADER BAR (Exact Reference Style!) */}
            <header
              className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-3 py-2 sm:px-4 no-print ${
                darkMode
                  ? 'bg-[#181922] border-white/[0.08]'
                  : 'bg-[#f6f7fc] border-indigo-100'
              }`}
            >
              {/* Left: Mobile Menu + Segmented Nav Pills */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setMobileOpen(true)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4a3be8] text-white md:hidden"
                  aria-label="Open menu"
                >
                  <Menu className="h-4 w-4" />
                </button>
                <div className="flex items-center gap-1">
                  <Link
                    to={getDashboardPathForRole(user?.role)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      isDashboard
                        ? darkMode
                          ? 'bg-white/[0.08] text-amber-300 ring-1 ring-inset ring-amber-300/30'
                          : 'bg-white text-[#4a3be8] shadow-sm ring-1 ring-inset ring-indigo-200'
                        : darkMode
                        ? 'text-white/60 hover:text-white'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    {isDashboard && <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />}
                    Dashboard
                  </Link>
                  <Link
                    to="/products"
                    className={`hidden sm:inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      isWorkflows
                        ? darkMode
                          ? 'bg-white/[0.08] text-amber-300 ring-1 ring-inset ring-amber-300/30'
                          : 'bg-white text-[#4a3be8] shadow-sm ring-1 ring-inset ring-indigo-200'
                        : darkMode
                        ? 'text-white/60 hover:text-white'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Workflows
                  </Link>
                  <Link
                    to="/compliance"
                    className={`hidden sm:inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      isCompliance
                        ? darkMode
                          ? 'bg-white/[0.08] text-amber-300 ring-1 ring-inset ring-amber-300/30'
                          : 'bg-white text-[#4a3be8] shadow-sm ring-1 ring-inset ring-indigo-200'
                        : darkMode
                        ? 'text-white/60 hover:text-white'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Compliance
                  </Link>
                </div>
              </div>

              {/* Center: Search Command Bar */}
              <div className="relative hidden lg:block w-full max-w-xs">
                <Search className={`absolute left-3 top-2.5 h-3.5 w-3.5 ${darkMode ? 'text-white/40' : 'text-gray-400'}`} />
                <input
                  ref={searchRef}
                  type="text"
                  value={cmdQuery}
                  onFocus={() => setCmdOpen(true)}
                  onBlur={() => setTimeout(() => setCmdOpen(false), 180)}
                  onChange={(e) => {
                    setCmdQuery(e.target.value);
                    setCmdOpen(true);
                  }}
                  placeholder="Search or jump to panel..."
                  className={`w-full rounded-xl border py-1.5 pl-9 pr-11 text-xs outline-none transition ${
                    darkMode
                      ? 'border-white/[0.08] bg-[#121319] text-white placeholder-white/40 focus:border-[#5d4ff8]'
                      : 'border-gray-200 bg-white text-gray-900 placeholder-gray-400 focus:border-[#4a3be8]'
                  }`}
                />
                <span className={`absolute right-2.5 top-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${darkMode ? 'bg-white/10 text-white/50' : 'bg-gray-100 text-gray-500'}`}>
                  ⌘K
                </span>
                {cmdOpen && matchingModules.length > 0 && (
                  <div className={`absolute left-0 right-0 top-10 z-50 overflow-hidden rounded-xl border shadow-2xl ${darkMode ? 'border-white/10 bg-[#1c1d27]' : 'border-gray-200 bg-white'}`}>
                    {matchingModules.map((m) => (
                      <button
                        key={m.to}
                        type="button"
                        onMouseDown={() => {
                          navigate(m.to);
                          setCmdQuery('');
                          setCmdOpen(false);
                        }}
                        className={`flex w-full items-center justify-between px-3.5 py-2 text-left text-xs transition ${
                          darkMode ? 'text-white/85 hover:bg-[#4a3be8]/30' : 'text-gray-800 hover:bg-indigo-50'
                        }`}
                      >
                        <span>{m.label}</span>
                        <span className="text-[10px] opacity-50">{m.to}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Right: Theme Toggle, Bell, Settings, Export, + Add Batch */}
              <div className="flex items-center gap-2">
                <div className={`hidden sm:flex items-center rounded-xl border p-0.5 text-[11px] font-semibold ${darkMode ? 'border-white/10 bg-[#121319]' : 'border-gray-200 bg-white'}`}>
                  <button
                    onClick={() => setDarkMode(false)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition ${!darkMode ? 'bg-[#4a3be8] text-white' : 'text-white/55 hover:text-white'}`}
                  >
                    <Sun className="h-3 w-3" /> Light
                  </button>
                  <button
                    onClick={() => setDarkMode(true)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition ${darkMode ? 'bg-white/15 text-white' : 'text-gray-500 hover:text-gray-900'}`}
                  >
                    <Moon className="h-3 w-3" /> Dark
                  </button>
                </div>

                <Link
                  to="/notifications"
                  title="Notifications"
                  className={`relative flex h-8 w-8 items-center justify-center rounded-xl border transition ${
                    darkMode ? 'border-white/10 bg-[#121319] text-white/75 hover:border-white/25 hover:text-white' : 'border-gray-200 bg-white text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-rose-500" />
                  )}
                </Link>

                <Link
                  to="/profile"
                  title={`${user?.full_name} (${formatLabel(user?.role)})`}
                  className={`hidden sm:flex h-8 w-8 items-center justify-center rounded-xl border transition ${
                    darkMode ? 'border-white/10 bg-[#121319] text-white/75 hover:border-white/25 hover:text-white' : 'border-gray-200 bg-white text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <Settings className="h-4 w-4" />
                </Link>

                {['admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo'].includes(user?.role) && (
                  <button
                    onClick={handleQuickExport}
                    className={`hidden xl:inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      darkMode ? 'border-white/15 bg-[#121319] text-white/90 hover:border-amber-300/40' : 'border-gray-200 bg-white text-gray-800 hover:bg-gray-50'
                    }`}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export data
                    <span className={`rounded px-1 text-[9px] font-bold ${darkMode ? 'bg-white/10 text-emerald-300' : 'bg-emerald-50 text-emerald-700'}`}>
                      .csv
                    </span>
                  </button>
                )}

                {['supplier', 'admin'].includes(user?.role) && (
                  <Link
                    to="/batches/new"
                    className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      darkMode
                        ? 'border-white/20 bg-white/[0.06] text-white hover:bg-[#4a3be8] hover:border-[#4a3be8]'
                        : 'border-[#4a3be8] bg-[#4a3be8] text-white hover:bg-[#3a2dc8]'
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Add batch</span>
                  </Link>
                )}

                <span
                  title={connected ? 'Live alerts connected' : 'Connecting...'}
                  className={`hidden sm:inline-block h-2 w-2 rounded-full ${connected ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-gray-500'}`}
                />
              </div>
            </header>

            {/* PANEL CONTENT */}
            <main className={isDashboard ? '' : `ff-obsidian-panel ${darkMode ? 'ff-obsidian-dark' : 'ff-obsidian-light'}`}>
              <Outlet context={{ darkMode, setDarkMode }} />
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}
