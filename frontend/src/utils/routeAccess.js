export const ROLE_DASHBOARD_PATH = {
  admin: '/admin/dashboard',
  supplier: '/supplier/dashboard',
  warehouse_manager: '/warehouse/dashboard',
  transporter: '/transporter/dashboard',
  retailer: '/retailer/dashboard',
  ngo: '/ngo/dashboard',
};

export const ROLE_DASHBOARD_TITLE = {
  admin: 'Admin Dashboard',
  supplier: 'Supplier Dashboard',
  warehouse_manager: 'Warehouse Dashboard',
  transporter: 'Transporter Dashboard',
  retailer: 'Retailer Dashboard',
  ngo: 'NGO Dashboard',
};

export const ROLE_API_DASHBOARD = {
  admin: '/dashboard/admin',
  supplier: '/dashboard/supplier',
  warehouse_manager: '/dashboard/warehouse',
  transporter: '/dashboard/transporter',
  retailer: '/dashboard/retailer',
  ngo: '/dashboard/ngo',
};

export const ALL_ROLES = ['admin', 'supplier', 'warehouse_manager', 'transporter', 'retailer', 'ngo'];

/**
 * Shared route permission map matching App.jsx <ProtectedRoute allowedRoles={...} />
 */
export const ROUTE_PERMISSIONS = [
  { path: '/admin/dashboard', roles: ['admin'] },
  { path: '/supplier/dashboard', roles: ['supplier'] },
  { path: '/warehouse/dashboard', roles: ['warehouse_manager'] },
  { path: '/transporter/dashboard', roles: ['transporter'] },
  { path: '/retailer/dashboard', roles: ['retailer'] },
  { path: '/ngo/dashboard', roles: ['ngo'] },
  { path: '/dashboard', roles: ALL_ROLES },
  { path: '/batches/new', roles: ['supplier', 'admin'] },
  { path: '/products', roles: ALL_ROLES },
  { path: '/warehouses', roles: ['warehouse_manager', 'admin'] },
  { path: '/temperature', roles: ['warehouse_manager', 'transporter', 'admin'] },
  { path: '/transport', roles: ['transporter', 'warehouse_manager', 'supplier', 'admin'] },
  { path: '/spoilage-risk', roles: ['admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo'] },
  { path: '/compliance', roles: ALL_ROLES },
  { path: '/discounts', roles: ['retailer', 'admin'] },
  { path: '/donations', roles: ['ngo', 'warehouse_manager', 'admin'] },
  { path: '/notifications', roles: ALL_ROLES },
  { path: '/reports', roles: ['admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo'] },
  { path: '/admin/users', roles: ['admin'] },
  { path: '/profile', roles: ALL_ROLES },
];

export function getDashboardPathForRole(role) {
  return ROLE_DASHBOARD_PATH[role] || '/dashboard';
}

export function isRoleAllowedForPath(role, pathname) {
  if (!role || !pathname) return false;
  const clean = pathname.split('?')[0].split('#')[0];
  const rule = ROUTE_PERMISSIONS.find((r) => clean === r.path || clean.startsWith(`${r.path}/`));
  if (!rule) return true;
  return rule.roles.includes(role);
}
