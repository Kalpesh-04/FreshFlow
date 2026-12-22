const db = require('../config/db');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const {
  assertBatchSafeForRedistribution,
  getReservedQuantities,
  syncBatchReservations,
  isDatePast,
  toDateOnly,
  getTodayDateString,
  withTransaction,
} = require('../services/stockGuard');
const { assertFefoOrder } = require('../services/complianceService');

async function resolveRetailerId(user, conn = null) {
  const sql = 'SELECT id FROM retailers WHERE user_id = ?';
  const rows = conn ? (await conn.execute(sql, [user.id]))[0] : await db.query(sql, [user.id]);
  if (rows.length) return rows[0].id;
  if (user.role === 'admin') {
    const anySql = 'SELECT id FROM retailers ORDER BY id ASC LIMIT 1';
    const anyRetailer = conn ? (await conn.execute(anySql))[0] : await db.query(anySql);
    if (anyRetailer.length) return anyRetailer[0].id;
  }
  return null;
}

const listDiscounts = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const conditions = [];
  const params = [];

  if (req.user.role === 'retailer') {
    const retailerId = await resolveRetailerId(req.user);
    if (!retailerId) return res.json({ success: true, data: [] });
    conditions.push('d.retailer_id = ?');
    params.push(retailerId);
  }
  if (status) {
    conditions.push('d.status = ?');
    params.push(status);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await db.query(
    `SELECT d.*,
       b.batch_code, b.expiry_date, b.risk_level, b.risk_score, b.remaining_qty_kg, b.recommended_action,
       p.name AS product_name, p.category AS product_category,
       r.store_name, r.city AS store_city
     FROM discount_listings d
     JOIN product_batches b ON b.id = d.batch_id
     JOIN products p ON p.id = b.product_id
     JOIN retailers r ON r.id = d.retailer_id
     ${where}
     ORDER BY d.created_at DESC`,
    params
  );

  res.json({ success: true, data: rows });
});

const createDiscount = asyncHandler(async (req, res) => {
  const { batch_id, title, quantity_kg, original_price_per_kg, discount_percent, valid_until } = req.body;
  const qty = Number(quantity_kg);
  const pct = Number(discount_percent);

  if (qty <= 0) throw new AppError('Quantity must be greater than 0', 400);
  if (pct < 1 || pct > 95) throw new AppError('Discount must be between 1% and 95%', 400);

  const created = await withTransaction(async (conn) => {
    // 1. Lock batch row FIRST so MVCC snapshot starts after acquiring lock
    const [batches] = await conn.execute(
      `SELECT b.*, p.name AS product_name, p.base_price_per_unit
       FROM product_batches b
       JOIN products p ON p.id = b.product_id
       WHERE b.id = ? FOR UPDATE`,
      [batch_id]
    );
    if (!batches.length) throw new AppError('Product batch not found', 404);
    const batch = batches[0];

    const retailerId =
      req.user.role === 'admin' && req.body.retailer_id
        ? Number(req.body.retailer_id)
        : await resolveRetailerId(req.user, conn);
    if (!retailerId) {
      throw new AppError('No retailer profile associated with this account', 400);
    }

    // 2. Check expiry, disposal, and remaining stock
    assertBatchSafeForRedistribution(batch);

    // 2b. Enforce FEFO (First Expire, First Out) unless Admin overrides with reason
    await assertFefoOrder({
      conn,
      batch,
      user: req.user,
      fefoOverride: Boolean(req.body.fefo_override),
      overrideReason: req.body.override_reason || '',
    });

    // 3. Check available (unreserved) stock
    const { totalReserved } = await getReservedQuantities(conn, batch.id);
    const available = Math.max(0, Math.round((Number(batch.remaining_qty_kg) - totalReserved) * 100) / 100);
    if (qty > available) {
      throw new AppError('Requested quantity exceeds available stock', 400);
    }

    const origPrice = Number(original_price_per_kg || batch.base_price_per_unit || 50);
    const discPrice = Math.round(origPrice * (1 - pct / 100) * 100) / 100;
    const effectiveValidUntil = valid_until || toDateOnly(batch.expiry_date);

    if (isDatePast(effectiveValidUntil) || toDateOnly(effectiveValidUntil) < getTodayDateString()) {
      throw new AppError('Expired or disposal-marked food cannot be sold or donated', 400);
    }

    // 4. Insert listing (reserves qty immediately)
    const [ins] = await conn.execute(
      `INSERT INTO discount_listings
         (batch_id, retailer_id, title, quantity_kg, reserved_qty_kg, created_by,
          original_price_per_kg, discount_percent, discounted_price_per_kg, valid_until, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      [
        batch_id,
        retailerId,
        title || `${batch.product_name} - ${pct}% Off`,
        qty,
        qty,
        req.user.id,
        origPrice,
        pct,
        discPrice,
        effectiveValidUntil,
      ]
    );

    await conn.execute(
      "UPDATE product_batches SET batch_status = 'listed_discount', updated_by = ? WHERE id = ? AND batch_status IN ('in_storage', 'harvested')",
      [req.user.id, batch_id]
    );

    // 5. Persist reserved/available stock on product_batches
    await syncBatchReservations(conn, batch.id, req.user.id);

    // 6. Audit log inside transaction
    await conn.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, 'DISCOUNT_CREATED', 'discount_listing', ?, ?, ?)`,
      [
        req.user.id,
        ins.insertId,
        JSON.stringify({ batch_id, quantity_kg: qty, discount_percent: pct, discounted_price_per_kg: discPrice }),
        req.ip || null,
      ]
    );

    const [createdRows] = await conn.execute('SELECT * FROM discount_listings WHERE id = ?', [ins.insertId]);
    return createdRows[0];
  });

  res.status(201).json({ success: true, message: 'Discount listing created', data: created });
});

const recordSale = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { sold_qty, buyer_name } = req.body;
  const qty = Number(sold_qty);
  if (qty <= 0) throw new AppError('Sold quantity must be greater than 0', 400);

  const outcome = await withTransaction(async (conn) => {
    // 1. Lock discount listing row
    const [rows] = await conn.execute('SELECT * FROM discount_listings WHERE id = ? FOR UPDATE', [id]);
    if (!rows.length) throw new AppError('Discount listing not found', 404);
    const listing = rows[0];

    if (req.user.role === 'retailer') {
      const ownRetailerId = await resolveRetailerId(req.user, conn);
      if (!ownRetailerId || Number(listing.retailer_id) !== Number(ownRetailerId)) {
        throw new AppError('You are not authorized to access this resource', 403);
      }
    }

    if (listing.status !== 'active') {
      throw new AppError(`Listing is ${listing.status} and cannot accept new sales`, 400);
    }
    if (isDatePast(listing.valid_until)) {
      throw new AppError('Expired or disposal-marked food cannot be sold or donated', 400);
    }

    // 2. Lock product batch row & re-verify expiry/disposal
    const [batches] = await conn.execute('SELECT * FROM product_batches WHERE id = ? FOR UPDATE', [listing.batch_id]);
    const batch = batches[0];
    assertBatchSafeForRedistribution(batch);

    // 3. Verify available sale qty & batch remaining stock
    const available = Math.round((Number(listing.quantity_kg) - Number(listing.sold_quantity_kg)) * 100) / 100;
    if (qty > available || qty > Number(batch.remaining_qty_kg)) {
      throw new AppError('Requested quantity exceeds available stock', 400);
    }

    const saleAmount = Math.round(qty * Number(listing.discounted_price_per_kg) * 100) / 100;
    const newSold = Math.round((Number(listing.sold_quantity_kg) + qty) * 100) / 100;
    const newReserved = Math.max(0, Math.round((Number(listing.quantity_kg) - newSold) * 100) / 100);
    const newStatus = newSold >= Number(listing.quantity_kg) ? 'sold_out' : 'active';

    // 4. Update listing & sold_out_at
    await conn.execute(
      `UPDATE discount_listings
       SET sold_quantity_kg = ?, reserved_qty_kg = ?, revenue = revenue + ?, status = ?,
           sold_out_at = ${newStatus === 'sold_out' ? 'NOW()' : 'sold_out_at'}
       WHERE id = ?`,
      [newSold, newReserved, saleAmount, newStatus, id]
    );

    // 5. Update batch remaining & sold quantities
    await conn.execute(
      `UPDATE product_batches
       SET sold_qty_kg = sold_qty_kg + ?,
           remaining_qty_kg = GREATEST(0, remaining_qty_kg - ?),
           batch_status = CASE WHEN remaining_qty_kg - ? <= 0 THEN 'sold_out' ELSE batch_status END,
           updated_by = ?
       WHERE id = ?`,
      [qty, qty, qty, req.user.id, listing.batch_id]
    );

    // 6. Sync reservation columns
    await syncBatchReservations(conn, listing.batch_id, req.user.id);

    // 7. Audit log inside transaction
    await conn.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, 'SALE_RECORDED', 'discount_listing', ?, ?, ?)`,
      [
        req.user.id,
        Number(id),
        JSON.stringify({
          listing_title: listing.title,
          buyer_name: buyer_name || 'Walk-in Customer',
          quantity_kg: qty,
          unit_price: listing.discounted_price_per_kg,
          total_amount: saleAmount,
        }),
        req.ip || null,
      ]
    );

    const [updated] = await conn.execute('SELECT * FROM discount_listings WHERE id = ?', [id]);
    return { updated: updated[0], saleAmount };
  });

  res.json({ success: true, message: `Recorded sale of ${qty} kg (₹${outcome.saleAmount})`, data: outcome.updated });
});

const listSalesHistory = asyncHandler(async (req, res) => {
  const isAdmin = req.user.role === 'admin';
  const rows = await db.query(
    `SELECT a.id, a.entity_id AS listing_id, a.details, a.created_at, u.full_name AS recorded_by
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.user_id
     WHERE a.entity_type = 'discount_listing' AND a.action = 'SALE_RECORDED'
     ${isAdmin ? '' : 'AND a.user_id = ?'}
     ORDER BY a.created_at DESC
     LIMIT 100`,
    isAdmin ? [] : [req.user.id]
  );
  const parsed = rows.map((r) => ({
    ...r,
    details: typeof r.details === 'string' ? JSON.parse(r.details) : r.details,
  }));
  res.json({ success: true, data: parsed });
});

module.exports = { listDiscounts, createDiscount, recordSale, listSalesHistory };
