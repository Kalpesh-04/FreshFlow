import React, { useState } from 'react';
import { NavLink, useNavigate, Outlet } from 'react-router-dom';
import {
  Leaf,
  LayoutDashboard,
  PlusCircle,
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
  Menu,
  X,
  Wifi,
  WifiOff,
  ScanLine,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRealtime } from '../context/RealtimeContext';
import { getDashboardPathForRole } from '../utils/routeAccess';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'supplier', 'warehouse_manager', 'transporter', 'retailer', 'ngo'] },
  { to: '/batches/new', label: 'Add Product Batch', icon: PlusCircle, roles: ['supplier', 'admin'] },
  { to: '/products', label: 'Products & Batches', icon: Package, roles: ['admin', 'supplier', 'warehouse_manager', 'transporter', 'retailer', 'ngo'] },
  { to: '/warehouses', label: 'Warehouse Stock', icon: Warehouse, roles: ['admin', 'warehouse_manager'] },
  { to: '/temperature', label: 'Temperature Monitor', icon: Thermometer, roles: ['admin', 'warehouse_manager', 'transporter'] },
  { to: '/transport', label: 'Transport Orders', icon: Truck, roles: ['admin', 'transporter', 'warehouse_manager', 'supplier'] },
  { to: '/spoilage-risk', label: 'Spoilage Risk', icon: ShieldAlert, roles: ['admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo'] },
  { to: '/compliance', label: 'FSSAI Compliance', icon: ShieldCheck, roles: ['admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo'] },
  { to: '/discounts', label: 'Discount Sales', icon: Tag, roles: ['admin', 'retailer'] },
  { to: '/donations', label: 'NGO Donations', icon: HeartHandshake, roles: ['admin', 'ngo', 'warehouse_manager'] },
  { to: '/scan', label: 'AI Produce Scanner', icon: ScanLine, roles: ['admin', 'supplier', 'warehouse_manager', 'retailer', 'ngo'] },
  { to: '/notifications', label: 'Notifications', icon: Bell, roles: ['admin', 'supplier', 'warehouse_manager', 'transporter', 'retailer', 'ngo'] },
  { to: '/reports', label: 'Reports', icon: FileBarChart2, roles: ['admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo'] },
  { to: '/admin/users', label: 'User Management', icon: Users, roles: ['admin'] },
  { to: '/profile', label: 'Profile & Settings', icon: Settings, roles: ['admin', 'supplier', 'warehouse_manager', 'transporter', 'retailer', 'ngo'] },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { connected, unreadCount } = useRealtime();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(user?.role)).map((item) =>
    item.to === '/dashboard' ? { ...item, to: getDashboardPathForRole(user?.role) } : item
  );

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-forest-900 text-white">
      <div className="flex items-center justify-between border-b border-forest-800 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-forest-950 shadow">
            <Leaf className="h-5 w-5" />
          </div>
          <div>
            <div className="text-base font-extrabold tracking-tight">FreshFlow</div>
          </div>
        </div>
        <button className="lg:hidden rounded p-1 text-forest-200 hover:bg-forest-800" onClick={() => setSidebarOpen(false)}>
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-inset ring-emerald-400/30'
                    : 'text-forest-100/80 hover:bg-forest-800 hover:text-white'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {item.to === '/notifications' && unreadCount > 0 && (
                <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-bold text-white">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-forest-800 p-4">
        <div className="mb-3 rounded-lg bg-forest-800/70 p-3">
          <div className="truncate text-sm font-semibold text-white">{user?.full_name}</div>
          <div className="mt-0.5 text-[11px] font-medium uppercase tracking-wide text-emerald-300">
            {user?.role?.replace(/_/g, ' ')}
          </div>
          <div className="truncate text-xs text-forest-300">{user?.email}</div>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-forest-700 px-3 py-2 text-sm font-medium text-forest-100 transition hover:bg-red-600/20 hover:border-red-500/40 hover:text-red-200"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-50 w-64 max-w-[80vw]">
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-gray-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-sm font-semibold text-gray-900 sm:text-base">
                Cold-Chain Food Spoilage & Redistribution
              </h1>
              <p className="hidden text-xs text-gray-500 sm:block">
                Real-time simulated sensor telemetry • Predictive risk engine
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                connected
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200'
                  : 'bg-gray-100 text-gray-500 ring-1 ring-inset ring-gray-200'
              }`}
              title={connected ? 'Real-time WebSocket connected' : 'Connecting to live alert stream...'}
            >
              {connected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {connected ? 'Live' : 'Reconnecting'}
            </span>
            <NavLink
              to="/notifications"
              className="relative rounded-lg border border-gray-200 bg-white p-2 text-gray-600 hover:bg-gray-50 hover:text-forest-800"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </NavLink>
            <NavLink
              to="/profile"
              className="flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-forest-50 hover:border-forest-200"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-forest-800 text-xs font-bold text-white">
                {user?.full_name?.charAt(0)?.toUpperCase() || 'U'}
              </span>
              <span className="hidden sm:inline max-w-[140px] truncate">{user?.full_name}</span>
            </NavLink>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
