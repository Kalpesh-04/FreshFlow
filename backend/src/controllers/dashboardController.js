const db = require('../config/db');
const { asyncHandler } = require('../middleware/errorHandler');

const getDashboardSummary = asyncHandler(async (req, res) => {
  const [
    stockStats,
    riskBreakdown,
    tempAlerts,
    recentActivities,
    warehouseStats,
    productStats,
    transportStats,
    unreadNotifs,
    donationStats,
  ] = await Promise.all([
    db.query(
      `SELECT
         COALESCE(SUM(CASE WHEN batch_status NOT IN ('disposed', 'sold_out') THEN remaining_qty_kg ELSE 0 END), 0) AS total_stock_kg,
         COALESCE(SUM(CASE WHEN risk_level = 'near_expiry' AND batch_status NOT IN ('disposed', 'sold_out') THEN remaining_qty_kg ELSE 0 END), 0) AS near_expiry_stock_kg,
         COALESCE(SUM(CASE WHEN risk_level = 'high_risk' AND batch_status NOT IN ('disposed', 'sold_out') THEN remaining_qty_kg ELSE 0 END), 0) AS high_risk_stock_kg,
         COALESCE(SUM(donated_qty_kg), 0) AS total_donated_kg,
         COALESCE(SUM(wasted_qty_kg), 0) AS total_wasted_kg,
         COALESCE(SUM(sold_qty_kg), 0) AS total_sold_kg,
         COUNT(id) AS total_batches
       FROM product_batches`
    ),
    db.query(
      `SELECT risk_level, COUNT(*) AS count, COALESCE(SUM(remaining_qty_kg), 0) AS quantity_kg
       FROM product_batches
       WHERE batch_status NOT IN ('disposed', 'sold_out')
       GROUP BY risk_level`
    ),
    db.query(
      `SELECT t.*, b.batch_code, p.name AS product_name, w.name AS warehouse_name
       FROM temperature_logs t
       LEFT JOIN product_batches b ON b.id = t.batch_id
       LEFT JOIN products p ON p.id = b.product_id
       LEFT JOIN warehouses w ON w.id = t.warehouse_id
       WHERE t.is_violation = 1
       ORDER BY t.recorded_at DESC
       LIMIT 8`
    ),
    db.query(
      `SELECT a.id, a.action, a.entity_type, a.entity_id, a.details, a.created_at,
         u.full_name AS user_name, u.role AS user_role
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.user_id
       ORDER BY a.created_at DESC
       LIMIT 10`
    ),
    db.query(
      `SELECT w.id, w.name, w.code, w.capacity_kg, w.used_capacity_kg, w.current_temp_c,
         COUNT(b.id) AS batch_count,
         COALESCE(SUM(b.remaining_qty_kg), 0) AS stock_kg,
         COALESCE(ROUND(AVG(b.risk_score), 1), 0) AS avg_risk
       FROM warehouses w
       LEFT JOIN product_batches b ON b.warehouse_id = w.id AND b.batch_status NOT IN ('disposed', 'sold_out')
       GROUP BY w.id
       ORDER BY w.name ASC`
    ),
    db.query(
      `SELECT p.name, p.category,
         COUNT(b.id) AS batch_count,
         COALESCE(SUM(b.remaining_qty_kg), 0) AS stock_kg,
         COALESCE(ROUND(AVG(b.risk_score), 1), 0) AS avg_risk
       FROM products p
       LEFT JOIN product_batches b ON b.product_id = p.id
       GROUP BY p.id
       ORDER BY stock_kg DESC
       LIMIT 8`
    ),
    db.query(
      `SELECT status, COUNT(*) AS count FROM transport_orders GROUP BY status`
    ),
    db.query(
      req.user.role === 'admin'
        ? 'SELECT COUNT(*) AS count FROM notifications WHERE is_read = 0'
        : "SELECT COUNT(*) AS count FROM notifications WHERE is_read = 0 AND (user_id = ? OR target_role = ? OR target_role = 'all')",
      req.user.role === 'admin' ? [] : [req.user.id, req.user.role]
    ),
    db.query(
      `SELECT status, COUNT(*) AS count, COALESCE(SUM(COALESCE(approved_qty_kg, requested_qty_kg)), 0) AS qty_kg
       FROM donation_requests GROUP BY status`
    ),
  ]);

  res.json({
    success: true,
    data: {
      role: req.user.role,
      kpis: stockStats[0],
      unread_notifications: unreadNotifs[0]?.count || 0,
      risk_breakdown: riskBreakdown,
      temperature_alerts: tempAlerts,
      recent_activities: recentActivities,
      warehouse_report: warehouseStats,
      product_report: productStats,
      transport_breakdown: transportStats,
      donation_breakdown: donationStats,
    },
  });
});

module.exports = { getDashboardSummary };
