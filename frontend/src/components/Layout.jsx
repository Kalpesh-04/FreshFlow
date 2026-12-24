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
      className={`relative min-h-screen md:h-screen md:overflow-hidden w-full transition-colors duration-300 ${
        darkMode ? 'ff-obsidian-shell bg-[#060608] text-white' : 'ff-pearl-shell bg-[#e8eaf4] text-gray-900'
      }`}
    >
      {/* FULL-VIEWPORT BEHIND BACKGROUND: Sleek dark diagonal gold/bronze metallic ribbons */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0 no-print">
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-[1.03]"
          style={{
            backgroundImage: darkMode
              ? "url('/images/obsidian-gold-bg.jpg'), radial-gradient(ellipse at 20% 0%, rgba(180,120,40,0.45), transparent 55%), linear-gradient(125deg, #060608 0%, #1c1308 35%, #070709 62%, #24180a 100%)"
              : "url('/images/obsidian-gold-bg.jpg'), linear-gradient(125deg, #f3f0ea 0%, #e7e2f8 50%, #f5efe3 100%)",
          }}
        />
        {/* Subtle atmosphere tint so glowing gold ribbons stay visible right through the glass */}
        <div
          className={`absolute inset-0 transition-colors duration-300 ${
            darkMode
              ? 'bg-[radial-gradient(ellipse_at_50%_50%,rgba(6,6,8,0.06)_0%,rgba(6,6,8,0.22)_100%)]'
              : 'bg-gradient-to-br from-[#eef0fa]/60 via-[#f7f4ec]/45 to-[#e8eaf6]/62 backdrop-blur-[1px]'
          }`}
        />
      </div>

      {/* OUTER PADDING SO THE GOLD-RIBBON BACKDROP FRAMES ALL 4 EDGES */}
      <div className="relative z-10 flex min-h-screen md:h-full w-full items-stretch justify-center p-2 sm:p-4 lg:p-6 xl:p-7">
        {/* LUMINOUS GOLD-TO-INDIGO HAIRLINE RIM AROUND THE SINGLE FLOATING GLASS WINDOW */}
        <div
          className={`flex w-full max-w-[1480px] min-h-[calc(100vh-16px)] md:h-full md:min-h-0 rounded-[24px] p-[1px] transition-all duration-300 ${
            darkMode
              ? 'bg-[linear-gradient(135deg,rgba(253,224,132,0.72)_0%,rgba(255,255,255,0.22)_18%,rgba(101,87,255,0.32)_46%,rgba(255,255,255,0.16)_72%,rgba(253,224,132,0.68)_100%)] shadow-[0_34px_100px_rgba(0,0,0,0.90),0_0_48px_rgba(250,204,107,0.12)]'
              : 'bg-[linear-gradient(135deg,rgba(217,179,98,0.52)_0%,rgba(255,255,255,0.90)_35%,rgba(99,85,255,0.32)_70%,rgba(217,179,98,0.44)_100%)] shadow-[0_24px_65px_rgba(32,26,90,0.18)]'
          }`}
        >
          {/* SINGLE FLOATING GLOSSY TRANSPARENT GLASS APPLICATION FRAME */}
          <div
            className={`relative flex w-full md:h-full overflow-hidden rounded-[23px] backdrop-blur-[16px] backdrop-saturate-[165%] transition-colors duration-300 ${
              darkMode
                ? 'bg-[linear-gradient(150deg,rgba(255,255,255,0.10)_0%,rgba(255,255,255,0.025)_34%,rgba(8,10,18,0.18)_100%)] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.40),inset_1px_0_0_rgba(255,245,220,0.22),inset_0_-1px_0_rgba(255,255,255,0.14)]'
                : 'bg-[linear-gradient(150deg,rgba(255,255,255,0.54)_0%,rgba(248,249,255,0.28)_45%,rgba(238,240,255,0.34)_100%)] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.98)]'
            }`}
          >
            {/* Crisp glossy top diagonal light reflection sheen */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-[36%] z-0 no-print"
              style={{
                background: darkMode
                  ? 'linear-gradient(168deg, rgba(255,255,255,0.11) 0%, rgba(255,255,255,0.03) 48%, transparent 100%)'
                  : 'linear-gradient(168deg, rgba(255,255,255,0.58) 0%, transparent 100%)',
              }}
            />
            {/* Subtle Inner Warm-Gold & Indigo Glass Reflection Glows (matches reference screenshot!) */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden z-0 no-print">
              <div
                className={`absolute -left-16 top-[20%] h-[500px] w-[420px] rounded-full blur-[110px] ${
                  darkMode ? 'bg-[#5d4ff8]/28' : 'bg-[#5446f5]/12'
                }`}
              />
              <div
                className={`absolute left-[18%] -top-24 h-[260px] w-[420px] rounded-full blur-[95px] ${
                  darkMode ? 'bg-amber-300/14' : 'bg-amber-200/24'
                }`}
              />
              <div
                className={`absolute right-[-60px] -top-16 h-[320px] w-[360px] rounded-full blur-[105px] ${
                  darkMode ? 'bg-amber-300/18' : 'bg-amber-200/26'
                }`}
              />
              <div
                className={`absolute bottom-[-90px] right-[18%] h-[280px] w-[340px] rounded-full blur-[110px] ${
                  darkMode ? 'bg-[#4f41f2]/20' : 'bg-indigo-200/22'
                }`}
              />
            </div>

            {/* LEFT CURVED INDIGO-VIOLET BLADE SIDEBAR (Fixed height inside glass frame — never scrolls!) */}
            <aside className="hidden md:flex relative z-10 h-full w-[82px] shrink-0 flex-col items-center justify-center overflow-hidden no-print select-none">
              {/* Custom SVG S-Curve Blade Background + Thin Warm-Gold Rim Highlight */}
              <svg
                viewBox="0 0 82 900"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[10px_0_30px_rgba(79,65,242,0.36)]"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="ffBladeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6a5cff" />
                    <stop offset="48%" stopColor="#5042f2" />
                    <stop offset="100%" stopColor="#3b2ed4" />
                  </linearGradient>
                  <linearGradient id="ffBladeRim" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="rgba(253,230,138,0.88)" />
                    <stop offset="18%" stopColor="rgba(255,255,255,0.32)" />
                    <stop offset="82%" stopColor="rgba(255,255,255,0.26)" />
                    <stop offset="100%" stopColor="rgba(253,230,138,0.78)" />
                  </linearGradient>
                </defs>
                <path
                  d="M 0 0 C 0 74, 70 100, 70 185 L 70 715 C 70 800, 0 826, 0 900 Z"
                  fill="url(#ffBladeGrad)"
                />
                <path
                  d="M 0 0 C 0 74, 70 100, 70 185 L 70 715 C 70 800, 0 826, 0 900"
                  fill="none"
                  stroke="url(#ffBladeRim)"
                  strokeWidth="1.5"
                />
              </svg>

              {/* Centered Vertical Icon Stack inside the Curved Blade */}
              <nav className="relative z-10 flex w-[76px] self-start flex-col items-center justify-center gap-1 py-4 pr-1.5">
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
                            ? 'h-10 w-10 lg:h-11 lg:w-11 rounded-[15px] bg-white text-[#4f41f2] ring-1 ring-[#161722] shadow-[0_8px_22px_rgba(0,0,0,0.30)] scale-[1.04]'
                            : isHighlightedBadge
                            ? 'h-9 w-9 lg:h-10 lg:w-10 rounded-[13px] bg-white/[0.12] text-white hover:bg-white/[0.22]'
                            : 'h-8 w-8 lg:h-9 lg:w-9 rounded-[12px] text-white/85 hover:bg-white/15 hover:text-white'
                        }`
                      }
                    >
                      <Icon className="h-[18px] w-[18px]" strokeWidth={1.85} />
                      {item.badge && (
                        <span className="absolute -right-2 -top-1 rounded-full bg-[#2ee56e] px-1.5 py-[1px] text-[8px] font-black tracking-wide text-[#052e16] shadow-[0_0_12px_rgba(46,229,110,0.75)]">
                          PRO
                        </span>
                      )}
                      {isYellowDot && unreadCount > 0 && (
                        <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[#facc15] shadow-[0_0_8px_rgba(250,204,21,0.9)]" />
                      )}
                      {isTealDot && (
                        <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[#2dd4bf] shadow-[0_0_8px_rgba(45,212,191,0.9)]" />
                      )}
                    </NavLink>
                  );
                })}

                <button
                  onClick={handleLogout}
                  title={`Sign Out (${user?.full_name})`}
                  className="mt-0.5 flex h-8 w-8 lg:h-9 lg:w-9 shrink-0 items-center justify-center rounded-[12px] text-white/75 transition hover:bg-rose-500/85 hover:text-white"
                >
                  <LogOut className="h-[17px] w-[17px]" strokeWidth={1.85} />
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

            {/* RIGHT GLASS CONTENT WORKSPACE (header stays pinned, only content scrolls!) */}
            <div className="relative z-10 flex flex-1 min-w-0 min-h-0 flex-col overflow-hidden p-3 sm:p-4 lg:p-5">
              {/* TOP COMMAND HEADER BAR (Glossy transparent crystal bar!) */}
              <header
                className={`mb-4 shrink-0 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-3 py-2 sm:px-4 backdrop-blur-lg backdrop-saturate-[165%] no-print ${
                  darkMode
                    ? 'bg-[linear-gradient(158deg,rgba(255,255,255,0.11)_0%,rgba(255,255,255,0.025)_46%,rgba(10,12,20,0.12)_100%)] border-white/[0.24] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.38),0_8px_24px_rgba(0,0,0,0.20)]'
                    : 'bg-[linear-gradient(158deg,rgba(255,255,255,0.62)_0%,rgba(255,255,255,0.28)_100%)] border-white/90 shadow-[inset_0_1.5px_0_rgba(255,255,255,1),0_8px_20px_rgba(74,59,232,0.06)]'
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
                            ? 'bg-white/[0.09] text-amber-300 ring-1 ring-inset ring-amber-300/35'
                            : 'bg-white text-[#4a3be8] shadow-sm ring-1 ring-inset ring-indigo-200'
                          : darkMode
                          ? 'text-white/65 hover:text-white'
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
                            ? 'bg-white/[0.09] text-amber-300 ring-1 ring-inset ring-amber-300/35'
                            : 'bg-white text-[#4a3be8] shadow-sm ring-1 ring-inset ring-indigo-200'
                          : darkMode
                          ? 'text-white/65 hover:text-white'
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
                            ? 'bg-white/[0.09] text-amber-300 ring-1 ring-inset ring-amber-300/35'
                            : 'bg-white text-[#4a3be8] shadow-sm ring-1 ring-inset ring-indigo-200'
                          : darkMode
                          ? 'text-white/65 hover:text-white'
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
                        ? 'border-white/[0.11] bg-white/[0.04] text-white placeholder-white/40 focus:border-amber-300/45'
                        : 'border-gray-200/80 bg-white/85 text-gray-900 placeholder-gray-400 focus:border-[#4a3be8]'
                    }`}
                  />
                  <span className={`absolute right-2.5 top-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${darkMode ? 'bg-white/10 text-white/55' : 'bg-gray-100 text-gray-500'}`}>
                    ⌘K
                  </span>
                  {cmdOpen && matchingModules.length > 0 && (
                    <div className={`absolute left-0 right-0 top-10 z-50 overflow-hidden rounded-xl border backdrop-blur-xl shadow-2xl ${darkMode ? 'border-white/12 bg-[#171824]/95' : 'border-gray-200 bg-white/95'}`}>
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
                            darkMode ? 'text-white/85 hover:bg-[#4a3be8]/35' : 'text-gray-800 hover:bg-indigo-50'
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
                  <div className={`hidden sm:flex items-center rounded-xl border p-0.5 text-[11px] font-semibold ${darkMode ? 'border-white/12 bg-white/[0.04]' : 'border-gray-200/80 bg-white/80'}`}>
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
                      darkMode ? 'border-white/12 bg-white/[0.04] text-white/80 hover:border-amber-300/40 hover:text-white' : 'border-gray-200/80 bg-white/80 text-gray-600 hover:text-gray-900'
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
                      darkMode ? 'border-white/12 bg-white/[0.04] text-white/80 hover:border-amber-300/40 hover:text-white' : 'border-gray-200/80 bg-white/80 text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    <Settings className="h-4 w-4" />
                  </Link>

                  {['admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo'].includes(user?.role) && (
                    <button
                      onClick={handleQuickExport}
                      className={`hidden xl:inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        darkMode ? 'border-white/14 bg-white/[0.04] text-white/90 hover:border-amber-300/45' : 'border-gray-200/80 bg-white/80 text-gray-800 hover:bg-white'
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
                          ? 'border-white/20 bg-white/[0.07] text-white hover:bg-[#4a3be8] hover:border-[#4a3be8]'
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

              {/* SCROLLABLE PANEL CONTENT (side panel & top header remain stationary!) */}
              <main
                className={`md:flex-1 md:min-h-0 md:overflow-y-auto md:pr-1.5 pb-2 ${
                  darkMode ? 'ff-glass-scroll' : 'ff-glass-scroll-light'
                } ${isDashboard ? '' : `ff-obsidian-panel ${darkMode ? 'ff-obsidian-dark' : 'ff-obsidian-light'}`}`}
              >
                <Outlet context={{ darkMode, setDarkMode }} />
              </main>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
