const db = require('../config/db');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { logAudit } = require('../services/auditService');

const listWarehouses = asyncHandler(async (req, res) => {
  const conditions = [];
  const params = [];

  if (req.user.role === 'warehouse_manager') {
    conditions.push('w.manager_id = ?');
    params.push(req.user.id);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const rows = await db.query(
    `SELECT w.*,
       u.full_name AS manager_name,
       COUNT(b.id) AS total_batches,
       COALESCE(SUM(CASE WHEN b.batch_status NOT IN ('disposed', 'sold_out') THEN b.remaining_qty_kg ELSE 0 END), 0) AS active_stock_kg,
       COALESCE(SUM(CASE WHEN b.risk_level = 'safe' THEN b.remaining_qty_kg ELSE 0 END), 0) AS safe_stock_kg,
       COALESCE(SUM(CASE WHEN b.risk_level = 'monitor' THEN b.remaining_qty_kg ELSE 0 END), 0) AS monitor_stock_kg,
       COALESCE(SUM(CASE WHEN b.risk_level = 'near_expiry' THEN b.remaining_qty_kg ELSE 0 END), 0) AS near_expiry_stock_kg,
       COALESCE(SUM(CASE WHEN b.risk_level = 'high_risk' THEN b.remaining_qty_kg ELSE 0 END), 0) AS high_risk_stock_kg
     FROM warehouses w
     LEFT JOIN users u ON u.id = w.manager_id
     LEFT JOIN product_batches b ON b.warehouse_id = w.id
     ${where}
     GROUP BY w.id
     ORDER BY w.name ASC`,
    params
  );
  res.json({ success: true, data: rows });
});

const getWarehouseById = asyncHandler(async (req, res) => {
  const rows = await db.query(
    `SELECT w.*, u.full_name AS manager_name
     FROM warehouses w LEFT JOIN users u ON u.id = w.manager_id WHERE w.id = ?`,
    [req.params.id]
  );
  if (!rows.length) throw new AppError('Warehouse not found', 404);

  if (req.user.role === 'warehouse_manager' && Number(rows[0].manager_id) !== Number(req.user.id)) {
    throw new AppError('You are not authorized to access this resource', 403);
  }

  const batches = await db.query(
    `SELECT b.*, p.name AS product_name, p.category AS product_category
     FROM product_batches b
     JOIN products p ON p.id = b.product_id
     WHERE b.warehouse_id = ?
     ORDER BY b.risk_score DESC`,
    [req.params.id]
  );

  res.json({ success: true, data: { ...rows[0], batches } });
});

const createWarehouse = asyncHandler(async (req, res) => {
  const { name, code, location, city, manager_id, capacity_kg, target_temp_c, humidity_percent } = req.body;
  const result = await db.query(
    `INSERT INTO warehouses (name, code, location, city, manager_id, capacity_kg, target_temp_c, current_temp_c, humidity_percent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [name, code, location, city, manager_id || null, Number(capacity_kg), Number(target_temp_c), Number(target_temp_c), Number(humidity_percent) || 85]
  );
  await logAudit({
    userId: req.user.id,
    action: 'WAREHOUSE_CREATED',
    entityType: 'warehouse',
    entityId: result.insertId,
    details: { name, code },
    ipAddress: req.ip,
  });
  const created = await db.query('SELECT * FROM warehouses WHERE id = ?', [result.insertId]);
  res.status(201).json({ success: true, message: 'Warehouse created successfully', data: created[0] });
});

const updateWarehouse = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const existing = await db.query('SELECT * FROM warehouses WHERE id = ?', [id]);
  if (!existing.length) throw new AppError('Warehouse not found', 404);
  const w = existing[0];

  if (req.user.role === 'warehouse_manager' && Number(w.manager_id) !== Number(req.user.id)) {
    throw new AppError('You are not authorized to access this resource', 403);
  }

  await db.query(
    `UPDATE warehouses
     SET name = ?, location = ?, city = ?, manager_id = ?, capacity_kg = ?,
         target_temp_c = ?, current_temp_c = ?, humidity_percent = ?, status = ?
     WHERE id = ?`,
    [
      req.body.name ?? w.name,
      req.body.location ?? w.location,
      req.body.city ?? w.city,
      req.body.manager_id !== undefined ? req.body.manager_id : w.manager_id,
      req.body.capacity_kg !== undefined ? Number(req.body.capacity_kg) : w.capacity_kg,
      req.body.target_temp_c !== undefined ? Number(req.body.target_temp_c) : w.target_temp_c,
      req.body.current_temp_c !== undefined ? Number(req.body.current_temp_c) : w.current_temp_c,
      req.body.humidity_percent !== undefined ? Number(req.body.humidity_percent) : w.humidity_percent,
      req.body.status ?? w.status,
      id,
    ]
  );

  const updated = await db.query('SELECT * FROM warehouses WHERE id = ?', [id]);
  res.json({ success: true, message: 'Warehouse updated successfully', data: updated[0] });
});

module.exports = { listWarehouses, getWarehouseById, createWarehouse, updateWarehouse };
