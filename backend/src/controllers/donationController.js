const db = require('../config/db');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const {
  assertBatchSafeForRedistribution,
  getReservedQuantities,
  syncBatchReservations,
  withTransaction,
} = require('../services/stockGuard');

function genRequestCode() {
  return `DON-${Math.floor(10000 + Math.random() * 90000)}`;
}

// Strict donation request status state machine
const ALLOWED_TRANSITIONS = {
  pending: new Set(['approved', 'rejected', 'cancelled']),
  approved: new Set(['scheduled', 'cancelled']),
  scheduled: new Set(['distributed', 'cancelled']),
  distributed: new Set(),
  rejected: new Set(),
  cancelled: new Set(),
};

// Only Admin or Warehouse Manager may approve, schedule, reject, or confirm distribution
const STAFF_ONLY_STATUSES = new Set(['approved', 'scheduled', 'distributed', 'rejected']);

function appendStatusHistory(existing, nextStatus, userId, note = null) {
  let list = [];
  if (existing) {
    try {
      list = typeof existing === 'string' ? JSON.parse(existing) : existing;
      if (!Array.isArray(list)) list = [];
    } catch {
      list = [];
    }
  }
  list.push({
    status: nextStatus,
    changed_by: userId,
    changed_at: new Date().toISOString(),
    ...(note ? { note } : {}),
  });
  return JSON.stringify(list);
}

async function resolveNgoId(user, conn = null) {
  const sql = 'SELECT id, organization_name FROM ngos WHERE user_id = ?';
  const rows = conn ? (await conn.execute(sql, [user.id]))[0] : await db.query(sql, [user.id]);
  if (rows.length) return rows[0];
  if (user.role === 'admin') {
    const anySql = 'SELECT id, organization_name FROM ngos ORDER BY id ASC LIMIT 1';
    const anyNgo = conn ? (await conn.execute(anySql))[0] : await db.query(anySql);
    if (anyNgo.length) return anyNgo[0];
  }
  return null;
}

const listAvailableDonations = asyncHandler(async (_req, res) => {
  const rows = await db.query(
    `SELECT b.*, p.name AS product_name, p.category AS product_category,
       w.name AS warehouse_name, w.location AS warehouse_location, w.city AS warehouse_city,
       DATEDIFF(b.expiry_date, CURDATE()) AS days_to_expiry,
       (
         SELECT COALESCE(SUM(GREATEST(0, dl.quantity_kg - dl.sold_quantity_kg)), 0)
         FROM discount_listings dl WHERE dl.batch_id = b.id AND dl.status = 'active'
       ) AS reserved_discount_kg,
       (
         SELECT COALESCE(SUM(COALESCE(dr.approved_qty_kg, dr.requested_qty_kg)), 0)
         FROM donation_requests dr WHERE dr.batch_id = b.id AND dr.status IN ('pending', 'approved', 'scheduled')
       ) AS reserved_donation_kg
     FROM product_batches b
     JOIN products p ON p.id = b.product_id
     LEFT JOIN warehouses w ON w.id = b.warehouse_id
     WHERE b.remaining_qty_kg > 0
       AND b.expiry_date > CURDATE()
       AND b.recommended_action != 'disposal'
       AND b.batch_status NOT IN ('disposed', 'sold_out', 'donated')
       AND (b.risk_level IN ('near_expiry', 'high_risk') OR b.recommended_action = 'ngo_donation')
     ORDER BY b.risk_score DESC, b.expiry_date ASC`
  );

  const available = rows
    .map((r) => {
      const reserved = Number(r.reserved_discount_kg || 0) + Number(r.reserved_donation_kg || 0);
      const avail = Math.max(0, Math.round((Number(r.remaining_qty_kg) - reserved) * 100) / 100);
      return { ...r, reserved_qty_kg: reserved, available_qty_kg: avail };
    })
    .filter((r) => r.available_qty_kg > 0);

  res.json({ success: true, data: available });
});

const listDonationRequests = asyncHandler(async (req, res) => {
  const conditions = [];
  const params = [];

  if (req.user.role === 'ngo') {
    const ngo = await resolveNgoId(req.user);
    if (!ngo) return res.json({ success: true, data: [] });
    conditions.push('dr.ngo_id = ?');
    params.push(ngo.id);
  }
  if (req.query.status) {
    conditions.push('dr.status = ?');
    params.push(req.query.status);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await db.query(
    `SELECT dr.*,
       b.batch_code, b.expiry_date, b.risk_level, b.risk_score, b.remaining_qty_kg, b.recommended_action,
       p.name AS product_name, p.category AS product_category,
       n.organization_name AS ngo_name, n.city AS ngo_city,
       w.name AS warehouse_name
     FROM donation_requests dr
     JOIN product_batches b ON b.id = dr.batch_id
     JOIN products p ON p.id = b.product_id
     JOIN ngos n ON n.id = dr.ngo_id
     LEFT JOIN warehouses w ON w.id = b.warehouse_id
     ${where}
     ORDER BY dr.created_at DESC`,
    params
  );

  res.json({ success: true, data: rows });
});

const createDonationRequest = asyncHandler(async (req, res) => {
  const { batch_id, requested_qty_kg, pickup_date, pickup_location, notes } = req.body;
  const qty = Number(requested_qty_kg);
  if (qty <= 0) throw new AppError('Requested quantity must be greater than 0', 400);

  const created = await withTransaction(async (conn) => {
    // 1. Lock the batch row FIRST so MVCC snapshot starts after acquiring lock
    const [batches] = await conn.execute(
      `SELECT b.*, p.name AS product_name, w.location AS warehouse_location
       FROM product_batches b
       JOIN products p ON p.id = b.product_id
       LEFT JOIN warehouses w ON w.id = b.warehouse_id
       WHERE b.id = ? FOR UPDATE`,
      [batch_id]
    );
    if (!batches.length) throw new AppError('Product batch not found', 404);
    const batch = batches[0];

    const ngo = await resolveNgoId(req.user, conn);
    if (!ngo) throw new AppError('No NGO profile associated with this account', 400);

    // 2. Re-check expiry, disposal, closed status, remaining stock
    assertBatchSafeForRedistribution(batch);

    // 3. Re-check available quantity (remaining - reserved)
    const { totalReserved } = await getReservedQuantities(conn, batch.id);
    const available = Math.max(0, Math.round((Number(batch.remaining_qty_kg) - totalReserved) * 100) / 100);
    if (qty > available) {
      throw new AppError('Requested quantity exceeds available stock', 400);
    }

    // 4. Insert request (reserves stock immediately)
    const requestCode = genRequestCode();
    const initialHistory = appendStatusHistory(null, 'pending', req.user.id, notes || null);
    const [ins] = await conn.execute(
      `INSERT INTO donation_requests
         (request_code, batch_id, ngo_id, requested_qty_kg, pickup_date, pickup_location, status, status_history, notes)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
      [
        requestCode,
        batch_id,
        ngo.id,
        qty,
        pickup_date || null,
        pickup_location || batch.warehouse_location || 'Central Cold Hub',
        initialHistory,
        notes || null,
      ]
    );

    // 5. Sync reservation columns on product_batches
    await syncBatchReservations(conn, batch.id, req.user.id);

    // 6. Audit log inside same transaction
    await conn.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, 'DONATION_REQUESTED', 'donation_request', ?, ?, ?)`,
      [req.user.id, ins.insertId, JSON.stringify({ request_code: requestCode, batch_id, requested_qty_kg: qty }), req.ip || null]
    );

    // 7. Notifications inside same transaction
    await conn.execute(
      `INSERT INTO notifications (target_role, type, severity, title, message, related_entity_type, related_entity_id)
       VALUES ('admin', 'donation_request', 'info', ?, ?, 'donation_request', ?)`,
      [
        `NGO Donation Request: ${requestCode}`,
        `${ngo.organization_name} requested ${qty} kg of ${batch.product_name} (${batch.batch_code}).`,
        ins.insertId,
      ]
    );
    await conn.execute(
      `INSERT INTO notifications (target_role, type, severity, title, message, related_entity_type, related_entity_id)
       VALUES ('warehouse_manager', 'donation_request', 'info', ?, ?, 'donation_request', ?)`,
      [
        `Pickup Request: ${batch.product_name}`,
        `${ngo.organization_name} requested ${qty} kg from batch ${batch.batch_code}.`,
        ins.insertId,
      ]
    );

    const [createdRows] = await conn.execute('SELECT * FROM donation_requests WHERE id = ?', [ins.insertId]);
    return createdRows[0];
  });

  res.status(201).json({ success: true, message: 'Donation request submitted', data: created });
});

const updateDonationStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status, approved_qty_kg, pickup_date, beneficiaries_count, notes } = req.body;

  // NGO may ONLY cancel its own pending request — NEVER approve, schedule, distribute, or reject
  if (STAFF_ONLY_STATUSES.has(status) && !['admin', 'warehouse_manager'].includes(req.user.role)) {
    throw new AppError('You are not authorized to access this resource', 403);
  }

  const updated = await withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      `SELECT dr.*, n.user_id AS ngo_user_id, n.organization_name AS ngo_name, p.name AS product_name
       FROM donation_requests dr
       JOIN product_batches b ON b.id = dr.batch_id
       JOIN products p ON p.id = b.product_id
       JOIN ngos n ON n.id = dr.ngo_id
       WHERE dr.id = ? FOR UPDATE`,
      [id]
    );
    if (!rows.length) throw new AppError('Donation request not found', 404);
    const dr = rows[0];

    // Ownership check for NGOs
    if (req.user.role === 'ngo') {
      if (Number(dr.ngo_user_id) !== Number(req.user.id)) {
        throw new AppError('You are not authorized to access this resource', 403);
      }
      if (status === 'cancelled' && dr.status !== 'pending') {
        throw new AppError('NGOs can only cancel pending requests', 403);
      }
    }

    // Strict order: pending -> approved -> scheduled -> distributed
    const allowedNext = ALLOWED_TRANSITIONS[dr.status] || new Set();
    if (!allowedNext.has(status)) {
      throw new AppError(
        `Invalid status transition from "${dr.status}" to "${status}". Required order: pending → approved → scheduled → distributed`,
        400
      );
    }

    // Lock parent batch row
    const [batches] = await conn.execute('SELECT * FROM product_batches WHERE id = ? FOR UPDATE', [dr.batch_id]);
    const batch = batches[0];

    const finalQty = Number(approved_qty_kg || dr.approved_qty_kg || dr.requested_qty_kg);
    if (finalQty <= 0) throw new AppError('Quantity must be greater than 0', 400);

    // Re-verify expiry & disposal on approve, schedule, or distribute
    if (['approved', 'scheduled', 'distributed'].includes(status)) {
      assertBatchSafeForRedistribution(batch);
    }

    const nextHistory = appendStatusHistory(dr.status_history, status, req.user.id, notes || null);

    if (status === 'approved') {
      const { totalReserved } = await getReservedQuantities(conn, batch.id, { excludeDonationId: dr.id });
      const available = Math.max(0, Math.round((Number(batch.remaining_qty_kg) - totalReserved) * 100) / 100);
      if (finalQty > available) {
        throw new AppError('Requested quantity exceeds available stock', 400);
      }
      await conn.execute(
        `UPDATE donation_requests
         SET status = 'approved', approved_qty_kg = ?, approved_by = ?, approved_at = NOW(),
             status_history = ?, notes = COALESCE(?, notes)
         WHERE id = ?`,
        [finalQty, req.user.id, nextHistory, notes ?? null, id]
      );
    } else if (status === 'scheduled') {
      await conn.execute(
        `UPDATE donation_requests
         SET status = 'scheduled', scheduled_by = ?, pickup_date = COALESCE(?, pickup_date),
             status_history = ?, notes = COALESCE(?, notes)
         WHERE id = ?`,
        [req.user.id, pickup_date ?? null, nextHistory, notes ?? null, id]
      );
    } else if (status === 'distributed') {
      if (finalQty > Number(batch.remaining_qty_kg)) {
        throw new AppError('Requested quantity exceeds available stock', 400);
      }
      await conn.execute(
        `UPDATE product_batches
         SET donated_qty_kg = donated_qty_kg + ?,
             remaining_qty_kg = GREATEST(0, remaining_qty_kg - ?),
             batch_status = CASE WHEN remaining_qty_kg - ? <= 0 THEN 'donated' ELSE batch_status END,
             updated_by = ?
         WHERE id = ?`,
        [finalQty, finalQty, finalQty, req.user.id, dr.batch_id]
      );
      await conn.execute(
        `UPDATE donation_requests
         SET status = 'distributed', approved_qty_kg = ?, distributed_by = ?, distributed_at = NOW(),
             beneficiaries_count = COALESCE(?, beneficiaries_count), status_history = ?, notes = COALESCE(?, notes)
         WHERE id = ?`,
        [finalQty, req.user.id, beneficiaries_count ?? null, nextHistory, notes ?? null, id]
      );
    } else if (status === 'cancelled') {
      await conn.execute(
        `UPDATE donation_requests
         SET status = 'cancelled', cancelled_by = ?, status_history = ?, notes = COALESCE(?, notes)
         WHERE id = ?`,
        [req.user.id, nextHistory, notes ?? null, id]
      );
    } else {
      await conn.execute(
        `UPDATE donation_requests
         SET status = ?, status_history = ?, notes = COALESCE(?, notes)
         WHERE id = ?`,
        [status, nextHistory, notes ?? null, id]
      );
    }

    // Recompute persisted reserved/available stock inside the transaction
    await syncBatchReservations(conn, batch.id, req.user.id);

    // Audit log inside same transaction
    await conn.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, ?, 'donation_request', ?, ?, ?)`,
      [
        req.user.id,
        `DONATION_${String(status).toUpperCase()}`,
        Number(id),
        JSON.stringify({ status, finalQty, beneficiaries_count }),
        req.ip || null,
      ]
    );

    // Notifications inside same transaction
    if (status === 'distributed') {
      await conn.execute(
        `INSERT INTO notifications (target_role, type, severity, title, message, related_entity_type, related_entity_id)
         VALUES ('admin', 'donation_completed', 'success', ?, ?, 'donation_request', ?)`,
        [
          `Food Successfully Donated: ${dr.request_code}`,
          `${finalQty} kg of ${dr.product_name} distributed by ${dr.ngo_name}${beneficiaries_count ? ` to ${beneficiaries_count} beneficiaries` : ''}.`,
          Number(id),
        ]
      );
      await conn.execute(
        `INSERT INTO notifications (user_id, target_role, type, severity, title, message, related_entity_type, related_entity_id)
         VALUES (?, 'ngo', 'donation_completed', 'success', ?, ?, 'donation_request', ?)`,
        [
          dr.ngo_user_id,
          `Distribution Confirmed: ${dr.request_code}`,
          `${finalQty} kg of ${dr.product_name} has been confirmed as distributed.`,
          Number(id),
        ]
      );
    } else if (status === 'approved' || status === 'scheduled') {
      await conn.execute(
        `INSERT INTO notifications (user_id, target_role, type, severity, title, message, related_entity_type, related_entity_id)
         VALUES (?, 'ngo', 'donation_request', 'success', ?, ?, 'donation_request', ?)`,
        [
          dr.ngo_user_id,
          `Donation ${status === 'scheduled' ? 'Pickup Scheduled' : 'Approved'}: ${dr.request_code}`,
          `Your request for ${finalQty} kg of ${dr.product_name} is now ${status}.`,
          Number(id),
        ]
      );
    }

    const [updatedRows] = await conn.execute('SELECT * FROM donation_requests WHERE id = ?', [id]);
    return updatedRows[0];
  });

  res.json({ success: true, message: `Donation status updated to ${status}`, data: updated });
});

module.exports = {
  listAvailableDonations,
  listDonationRequests,
  createDonationRequest,
  updateDonationStatus,
  ALLOWED_TRANSITIONS,
};
