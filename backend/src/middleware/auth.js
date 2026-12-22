const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { AppError } = require('./errorHandler');
const db = require('../config/db');

/**
 * Fine-grained permission matrix per FreshFlow role.
 */
const ROLE_PERMISSIONS = {
  admin: ['*'],
  supplier: [
    'dashboard:view',
    'products:read',
    'products:write',
    'batches:read_own',
    'batches:create',
    'warehouses:read_basic',
    'temperature:read',
    'transport:read_own',
    'transport:create',
    'vehicles:read',
    'spoilage:read',
    'reports:read',
    'notifications:read',
    'profile:manage',
  ],
  warehouse_manager: [
    'dashboard:view',
    'products:read',
    'batches:read',
    'batches:review',
    'batches:update',
    'warehouses:read_assigned',
    'warehouses:update_assigned',
    'temperature:read',
    'temperature:write',
    'transport:read',
    'transport:create',
    'transport:update',
    'vehicles:read',
    'spoilage:read',
    'spoilage:recalculate',
    'discounts:read',
    'donations:read',
    'donations:manage',
    'reports:read',
    'notifications:read',
    'profile:manage',
  ],
  transporter: [
    'dashboard:view',
    'products:read',
    'batches:read',
    'temperature:read',
    'temperature:write',
    'vehicles:read',
    'vehicles:write',
    'transport:read_own',
    'transport:update_own',
    'spoilage:recalculate',
    'notifications:read',
    'profile:manage',
  ],
  retailer: [
    'dashboard:view',
    'products:read',
    'batches:read',
    'warehouses:read_basic',
    'spoilage:read',
    'discounts:read_own',
    'discounts:write_own',
    'reports:read',
    'notifications:read',
    'profile:manage',
  ],
  ngo: [
    'dashboard:view',
    'products:read',
    'batches:read',
    'warehouses:read_basic',
    'spoilage:read',
    'donations:read_own',
    'donations:request',
    'donations:manage_own',
    'reports:read',
    'notifications:read',
    'profile:manage',
  ],
};

function hasPermission(role, permission) {
  const perms = ROLE_PERMISSIONS[role] || [];
  return perms.includes('*') || perms.includes(permission);
}

/**
 * Verifies JWT access token existence, signature, type, expiration, and active user record.
 */
async function authenticateToken(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentication required', 401));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(new AppError('Authentication required', 401));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwt.secret);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        const expiredErr = new AppError('Your session has expired. Please login again.', 401);
        expiredErr.code = 'TOKEN_EXPIRED';
        return next(expiredErr);
      }
      return next(new AppError('Authentication required', 401));
    }

    // Reject refresh tokens mistakenly passed as access tokens
    if (decoded.typ && decoded.typ !== 'access') {
      return next(new AppError('Authentication required', 401));
    }

    const userId = decoded.sub || decoded.id;
    if (!userId) {
      return next(new AppError('Authentication required', 401));
    }

    const users = await db.query(
      'SELECT id, full_name, email, role, phone, organization_name, address, is_active FROM users WHERE id = ?',
      [userId]
    );

    if (!users || users.length === 0) {
      return next(new AppError('Authentication required', 401));
    }

    const user = users[0];
    if (!user.is_active) {
      return next(new AppError('You are not authorized to access this resource', 403));
    }

    req.user = user;
    next();
  } catch (_err) {
    next(new AppError('Authentication required', 401));
  }
}

/**
 * Verifies authenticated user's role against allowed roles.
 */
function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('You are not authorized to access this resource', 403));
    }
    next();
  };
}

/**
 * Verifies authenticated user holds a specific permission key.
 */
function requirePermission(permission) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }
    if (!hasPermission(req.user.role, permission)) {
      return next(new AppError('You are not authorized to access this resource', 403));
    }
    next();
  };
}

module.exports = {
  authenticateToken,
  requireRole,
  requirePermission,
  hasPermission,
  ROLE_PERMISSIONS,
  // Backwards-compatible aliases
  authenticate: authenticateToken,
  authorize: requireRole,
};
