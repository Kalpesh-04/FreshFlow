const db = require('../config/db');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { logAudit } = require('../services/auditService');
const { validateProductTempSpec } = require('../services/complianceService');

const listProducts = asyncHandler(async (req, res) => {
  const { category, search } = req.query;
  const conditions = [];
  const params = [];

  if (category) {
    conditions.push('p.category = ?');
    params.push(category);
  }
  if (search) {
    conditions.push('(p.name LIKE ? OR p.description LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const products = await db.query(
    `SELECT p.*,
       COUNT(b.id) AS batch_count,
       COALESCE(SUM(b.remaining_qty_kg), 0) AS total_remaining_kg
     FROM products p
     LEFT JOIN product_batches b ON b.product_id = p.id AND b.batch_status NOT IN ('disposed', 'sold_out')
     ${where}
     GROUP BY p.id
     ORDER BY p.name ASC`,
    params
  );

  res.json({ success: true, data: products });
});

const getProductById = asyncHandler(async (req, res) => {
  const rows = await db.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
  if (!rows.length) throw new AppError('Product not found', 404);
  res.json({ success: true, data: rows[0] });
});

const createProduct = asyncHandler(async (req, res) => {
  const {
    name,
    category,
    description,
    unit,
    min_temp_c,
    max_temp_c,
    is_frozen,
    storage_instruction,
    transport_instruction,
    shelf_life_days,
    fssai_category,
    optimal_shelf_life_days,
    base_price_per_unit,
  } = req.body;

  const frozenFlag = is_frozen ? 1 : 0;
  const { min, max } = validateProductTempSpec({
    isFrozen: frozenFlag,
    minTemp: min_temp_c,
    maxTemp: max_temp_c,
  });

  const imageUrl = req.file ? `/uploads/${req.file.filename}` : req.body.image_url || null;
  const resolvedShelfLife = Number(shelf_life_days || optimal_shelf_life_days) || 10;

  const result = await db.query(
    `INSERT INTO products
       (name, category, description, unit, min_temp_c, max_temp_c, is_frozen,
        storage_instruction, transport_instruction, shelf_life_days, fssai_category,
        optimal_shelf_life_days, base_price_per_unit, image_url, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      name.trim(),
      category,
      description || null,
      unit || 'kg',
      min,
      max,
      frozenFlag,
      storage_instruction || (frozenFlag ? 'Keep strictly frozen at -18°C or below.' : `Store between ${min}°C and ${max}°C.`),
      transport_instruction || (frozenFlag ? 'Frozen reefer transport at -18°C or below.' : `Maintain ${min}°C to ${max}°C during transport.`),
      resolvedShelfLife,
      fssai_category || (frozenFlag ? 'Frozen Foods (-18°C)' : 'Fresh Produce'),
      resolvedShelfLife,
      Number(base_price_per_unit) || 50,
      imageUrl,
      req.user.id,
    ]
  );

  await logAudit({
    userId: req.user.id,
    action: 'PRODUCT_CREATED',
    entityType: 'product',
    entityId: result.insertId,
    details: { name, category },
    ipAddress: req.ip,
  });

  const created = await db.query('SELECT * FROM products WHERE id = ?', [result.insertId]);
  res.status(201).json({ success: true, message: 'Product created successfully', data: created[0] });
});

const updateProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const existing = await db.query('SELECT * FROM products WHERE id = ?', [id]);
  if (!existing.length) throw new AppError('Product not found', 404);

  const cur = existing[0];
  const minT = req.body.min_temp_c !== undefined ? Number(req.body.min_temp_c) : cur.min_temp_c;
  const maxT = req.body.max_temp_c !== undefined ? Number(req.body.max_temp_c) : cur.max_temp_c;
  if (minT > maxT) throw new AppError('Minimum temperature cannot exceed maximum temperature', 400);

  const imageUrl = req.file ? `/uploads/${req.file.filename}` : req.body.image_url ?? cur.image_url;

  await db.query(
    `UPDATE products
     SET name = ?, category = ?, description = ?, unit = ?,
         min_temp_c = ?, max_temp_c = ?, optimal_shelf_life_days = ?,
         base_price_per_unit = ?, image_url = ?
     WHERE id = ?`,
    [
      req.body.name ?? cur.name,
      req.body.category ?? cur.category,
      req.body.description ?? cur.description,
      req.body.unit ?? cur.unit,
      minT,
      maxT,
      req.body.optimal_shelf_life_days !== undefined ? Number(req.body.optimal_shelf_life_days) : cur.optimal_shelf_life_days,
      req.body.base_price_per_unit !== undefined ? Number(req.body.base_price_per_unit) : cur.base_price_per_unit,
      imageUrl,
      id,
    ]
  );

  const updated = await db.query('SELECT * FROM products WHERE id = ?', [id]);
  res.json({ success: true, message: 'Product updated successfully', data: updated[0] });
});

const deleteProduct = asyncHandler(async (req, res) => {
  const existing = await db.query('SELECT id FROM products WHERE id = ?', [req.params.id]);
  if (!existing.length) throw new AppError('Product not found', 404);
  await db.query('DELETE FROM products WHERE id = ?', [req.params.id]);
  res.json({ success: true, message: 'Product deleted successfully' });
});

module.exports = { listProducts, getProductById, createProduct, updateProduct, deleteProduct };
