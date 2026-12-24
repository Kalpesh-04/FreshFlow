import React, { useState, useEffect } from 'react';
import { Link, NavLink, useNavigate, useLocation, Outlet } from 'react-router-dom';
import {
  LayoutGrid,
  LayoutDashboard,
  Plus,
  Moon,
  Sun,
  Bell,
  Package,
  Warehouse,
  Thermometer,
  Truck,
  ShieldAlert,
  ShieldCheck,
  Tag,
  HeartHandshake,
  FileBarChart2,
  Users,
  Settings,
  LogOut,
  Menu,
  X,
  Wifi,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRealtime } from '../context/RealtimeContext';
import { getDashboardPathForRole, ROLE_DASHBOARD_TITLE } from '../utils/routeAccess';
import { formatLabel } from './StatusBadge';

const RAIL_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'supplier', 'warehouse_manager', 'transporter', 'retailer', 'ngo'] },
  { to: '/products', label: 'Products & Batches', icon: Package, roles: ['admin', 'supplier', 'warehouse_manager', 'transporter', 'retailer', 'ngo'] },
  { to: '/warehouses', label: 'Warehouse Stock', icon: Warehouse, roles: ['admin', 'warehouse_manager'] },
  { to: '/temperature', label: 'Temperature Monitor', icon: Thermometer, roles: ['admin', 'warehouse_manager', 'transporter'], alertDot: true },
  { to: '/transport', label: 'Transport Orders', icon: Truck, roles: ['admin', 'transporter', 'warehouse_manager', 'supplier'] },
  { to: '/spoilage-risk', label: 'Spoilage Risk', icon: ShieldAlert, roles: ['admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo'] },
  { to: '/discounts', label: 'Discount Sales', icon: Tag, roles: ['admin', 'retailer'] },
  { to: '/donations', label: 'NGO Donations', icon: HeartHandshake, roles: ['admin', 'ngo', 'warehouse_manager'] },
  { to: '/reports', label: 'Reports', icon: FileBarChart2, roles: ['admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo'] },
  { to: '/compliance', label: 'FSSAI Compliance', icon: ShieldCheck, roles: ['admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo'] },
  { to: '/admin/users', label: 'User Management', icon: Users, roles: ['admin'] },
  { to: '/notifications', label: 'Notifications', icon: Bell, roles: ['admin', 'supplier', 'warehouse_manager', 'transporter', 'retailer', 'ngo'], alertDot: true },
  { to: '/profile', label: 'Profile & Settings', icon: Settings, roles: ['admin', 'supplier', 'warehouse_manager', 'transporter', 'retailer', 'ngo'] },
];

const DOCK_APPS = [
  { to: '/products', label: 'Products', icon: Package, bg: 'from-sky-400 to-blue-600', roles: ['admin', 'supplier', 'warehouse_manager', 'transporter', 'retailer', 'ngo'] },
  { to: '/warehouses', label: 'Warehouses', icon: Warehouse, bg: 'from-cyan-300 to-sky-500', roles: ['admin', 'warehouse_manager'] },
  { to: '/temperature', label: 'Temp Monitor', icon: Thermometer, bg: 'from-white to-gray-100', darkIcon: true, roles: ['admin', 'warehouse_manager', 'transporter'], showBadge: true },
  { to: '/spoilage-risk', label: 'Spoilage Risk', icon: ShieldAlert, bg: 'from-amber-400 to-orange-500', roles: ['admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo'] },
  { to: '/reports', label: 'Reports', icon: FileBarChart2, bg: 'from-pink-400 to-fuchsia-600', roles: ['admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo'] },
  { to: '/donations', label: 'NGO Donations', icon: HeartHandshake, bg: 'from-emerald-400 to-green-600', roles: ['admin', 'ngo', 'warehouse_manager'] },
  { to: '/admin/users', label: 'Users', icon: Users, bg: 'from-violet-400 to-purple-600', roles: ['admin'] },
];

const PAGE_TITLES = {
  '/batches/new': 'Add Product Batch',
  '/products': 'Products & Batches',
  '/warehouses': 'Warehouse Stock',
  '/temperature': 'Temperature Monitoring',
  '/transport': 'Transport Orders',
  '/spoilage-risk': 'Spoilage Risk Prediction',
  '/compliance': 'FSSAI Compliance',
  '/discounts': 'Discount Sales',
  '/donations': 'NGO Donations',
  '/notifications': 'Notifications & Alerts',
  '/reports': 'Analytical Reports',
  '/admin/users': 'User Management',
  '/profile': 'Profile & Settings',
};

function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

function getInitials(name = 'User') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || '')
    .join('') || 'FF';
}

export default function Layout() {
  const { user, logout } = useAuth();
  const { connected, unreadCount } = useRealtime();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [darkGlass, setDarkGlass] = useState(() => {
    const saved = localStorage.getItem('freshflow_glass_mode');
    return saved === null ? true : saved === 'dark';
  });

  useEffect(() => {
    localStorage.setItem('freshflow_glass_mode', darkGlass ? 'dark' : 'light');
  }, [darkGlass]);

  const isDashboard = location.pathname.endsWith('/dashboard') || location.pathname === '/dashboard';
  const firstName = user?.full_name?.split(' ')[0] || 'User';
  const headingText = isDashboard
    ? `${getGreeting()}, ${firstName}`
    : PAGE_TITLES[location.pathname] || ROLE_DASHBOARD_TITLE[user?.role] || 'FreshFlow';

  const visibleRail = RAIL_ITEMS.filter((it) => it.roles.includes(user?.role)).map((it) =>
    it.to === '/dashboard' ? { ...it, to: getDashboardPathForRole(user?.role) } : it
  );
  const visibleDock = DOCK_APPS.filter((it) => it.roles.includes(user?.role));

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  const shellSurface = darkGlass
    ? 'bg-[#36352f]/74 text-white border-white/15'
    : 'bg-white/80 text-gray-900 border-white/70';

  const railSurface = darkGlass
    ? 'bg-[#2c2b26]/78 text-white/80 border-white/15'
    : 'bg-white/82 text-gray-700 border-gray-200/80';

  const pillSurface = darkGlass
    ? 'bg-black/25 text-white/85 border-white/10'
    : 'bg-gray-900/10 text-gray-800 border-gray-300/60';

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden font-sans">
      {/* Unified Blurred Botanical / Cold-Chain Backdrop */}
      <div className="fixed inset-0 -z-10 overflow-hidden bg-[#55614a] no-print">
        <img
          src="/images/hero-produce.jpg"
          alt=""
          className="h-full w-full scale-110 object-cover blur-[22px] saturate-125 brightness-90"
        />
        <div
          className={`absolute inset-0 transition-colors duration-300 ${
            darkGlass
              ? 'bg-gradient-to-br from-[#626b55]/55 via-[#3f4438]/45 to-[#2b2d26]/65'
              : 'bg-gradient-to-br from-emerald-100/65 via-white/45 to-amber-50/55'
          }`}
        />
      </div>

      {/* Main Spatial App Container */}
      <div className="mx-auto flex min-h-screen max-w-[1440px] gap-3 p-3 pb-24 sm:gap-4 sm:p-5 sm:pb-28">
        {/* LEFT FLOATING ICON RAIL (Desktop) */}
        <aside
          className={`hidden md:flex w-[58px] shrink-0 flex-col items-center justify-between rounded-[28px] border py-4 shadow-2xl backdrop-blur-2xl no-print sticky top-5 h-[calc(100vh-40px)] ${railSurface}`}
        >
          <div className="flex flex-col items-center gap-1.5 overflow-y-auto px-1">
            {visibleRail.slice(0, 10).map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={item.label}
                  className={({ isActive }) =>
                    `relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-all duration-200 ${
                      isActive
                        ? 'bg-white text-[#1c1f27] shadow-md scale-105'
                        : darkGlass
                        ? 'text-white/75 hover:bg-white/15 hover:text-white'
                        : 'text-gray-600 hover:bg-forest-100 hover:text-forest-900'
                    }`
                  }
                >
                  <Icon className="h-[18px] w-[18px]" />
                  {item.alertDot && unreadCount > 0 && (
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-[#2c2b26]" />
                  )}
                </NavLink>
              );
            })}
          </div>

          <div className="flex flex-col items-center gap-1.5 border-t border-white/10 pt-3">
            {visibleRail.slice(10).map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={item.label}
                  className={({ isActive }) =>
                    `relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition ${
                      isActive
                        ? 'bg-white text-[#1c1f27] shadow'
                        : darkGlass
                        ? 'text-white/75 hover:bg-white/15 hover:text-white'
                        : 'text-gray-600 hover:bg-forest-100 hover:text-forest-900'
                    }`
                  }
                >
                  <Icon className="h-[18px] w-[18px]" />
                </NavLink>
              );
            })}
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-rose-300 transition hover:bg-rose-500/25 hover:text-rose-200"
            >
              <LogOut className="h-[18px] w-[18px]" />
            </button>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileRailOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden no-print">
            <div className="fixed inset-0 bg-black/55 backdrop-blur-sm" onClick={() => setMobileRailOpen(false)} />
            <div className="relative z-10 flex w-64 flex-col bg-[#22241f]/95 p-4 text-white backdrop-blur-2xl shadow-2xl">
              <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
                <span className="font-extrabold text-lg">FreshFlow</span>
                <button onClick={() => setMobileRailOpen(false)} className="rounded-lg p-1.5 hover:bg-white/10">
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
                      onClick={() => setMobileRailOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                          isActive ? 'bg-white text-gray-900' : 'text-white/80 hover:bg-white/10'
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
                className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/20 py-2.5 text-sm font-semibold text-rose-200"
              >
                <LogOut className="h-4 w-4" /> Sign Out
              </button>
            </div>
          </div>
        )}

        {/* FLOATING GLASS MAIN WINDOW */}
        <div
          className={`flex-1 min-w-0 rounded-[32px] border p-4 shadow-2xl backdrop-blur-2xl transition-colors duration-300 sm:p-6 ${shellSurface}`}
        >
          {/* SHARED TOP BAR */}
          <header className="mb-5 flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileRailOpen(true)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 md:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <Link
                to={getDashboardPathForRole(user?.role)}
                title="Back to Dashboard"
                className={`hidden sm:flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-md transition hover:scale-105 ${
                  darkGlass ? 'bg-white/15 border-white/15 text-white' : 'bg-forest-900 text-white border-forest-800'
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </Link>
              <div className="min-w-0">
                <h1 className="truncate text-xl font-bold tracking-tight sm:text-2xl lg:text-[26px]">
                  {headingText}
                </h1>
              </div>
              <span
                className={`hidden lg:inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  connected ? 'bg-emerald-500/25 text-emerald-200' : 'bg-white/10 text-white/60'
                }`}
              >
                <Wifi className="h-3 w-3" /> {connected ? 'Live' : 'Sync'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {['supplier', 'admin'].includes(user?.role) && (
                <Link
                  to="/batches/new"
                  title="Add Product Batch"
                  className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${pillSurface} hover:bg-white/25`}
                >
                  <Plus className="h-4 w-4" />
                </Link>
              )}

              <button
                onClick={() => setDarkGlass((d) => !d)}
                title="Toggle glass theme"
                className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${pillSurface} hover:bg-white/25`}
              >
                {darkGlass ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              <Link
                to="/notifications"
                className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition ${pillSurface} hover:bg-white/25`}
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-rose-500" />
                )}
              </Link>

              <Link
                to="/profile"
                title={`${user?.full_name} (${formatLabel(user?.role)})`}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#f9c9a3] to-[#f4a574] text-xs font-extrabold text-[#3c1e0c] shadow"
              >
                {getInitials(user?.full_name)}
              </Link>
            </div>
          </header>

          {/* PANEL CONTENT */}
          <main className={isDashboard ? '' : `ff-spatial-panel ${darkGlass ? 'ff-spatial-dark' : 'ff-spatial-light'}`}>
            <Outlet context={{ darkGlass, setDarkGlass }} />
          </main>
        </div>
      </div>

      {/* FLOATING BOTTOM DOCK BAR */}
      <div className="fixed bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/20 bg-[#2c2b26]/78 px-3 py-2 shadow-2xl backdrop-blur-2xl max-w-[95vw] overflow-x-auto no-print">
        <Link
          to={getDashboardPathForRole(user?.role)}
          title="Dashboard"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-md transition-transform duration-200 hover:-translate-y-1 hover:scale-110"
        >
          <LayoutDashboard className="h-5 w-5" />
        </Link>

        {visibleDock.map((app) => {
          const Icon = app.icon;
          const active = location.pathname === app.to;
          return (
            <Link
              key={app.to}
              to={app.to}
              title={app.label}
              className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${app.bg} shadow-md transition-transform duration-200 hover:-translate-y-1 hover:scale-110 ${
                active ? 'ring-2 ring-white ring-offset-2 ring-offset-[#2c2b26]' : ''
              }`}
            >
              <Icon className={`h-5 w-5 ${app.darkIcon ? 'text-gray-800' : 'text-white'}`} />
              {app.showBadge && unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold text-white ring-2 ring-[#2c2b26]">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>
          );
        })}

        <span className="hidden sm:block h-7 w-px bg-white/20 mx-0.5" />
        <Link
          to="/compliance"
          title="FSSAI Compliance"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1a1c22] text-white shadow-md ring-1 ring-white/15 transition-transform duration-200 hover:-translate-y-1 hover:scale-110"
        >
          <ShieldCheck className="h-5 w-5" />
        </Link>
      </div>
    </div>
  );
}
