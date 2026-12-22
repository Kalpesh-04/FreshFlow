const db = require('../config/db');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const {
  HYGIENE_FIELDS,
  recalculateFefoPriorities,
  evaluateBatchCompliance,
} = require('../services/complianceService');
const { withTransaction } = require('../services/stockGuard');
const { createNotification } = require('../services/notificationService');
const { logAudit } = require('../services/auditService');

const ALLOWED_COMPLIANCE_STATUSES = [
  'compliant',
  'temperature_warning',
  'hygiene_pending',
  'non_compliant',
  'expired',
  'rejected',
  'disposal_required',
];

const getComplianceDashboard = asyncHandler(async (_req, res) => {
  const [kpis, warehouseComp, transportComp, fefoPending] = await Promise.all([
    db.query(
      `SELECT
         COALESCE(SUM(CASE WHEN b.compliance_status = 'compliant' THEN 1 ELSE 0 END), 0) AS compliant_batches,
         COALESCE(SUM(CASE WHEN b.compliance_status = 'temperature_warning' THEN 1 ELSE 0 END), 0) AS temp_warning_batches,
         COALESCE(SUM(CASE WHEN b.compliance_status = 'non_compliant' THEN 1 ELSE 0 END), 0) AS non_compliant_batches,
         COALESCE(SUM(CASE WHEN b.compliance_status = 'expired' OR b.expiry_date <= CURDATE() THEN 1 ELSE 0 END), 0) AS expired_batches,
         COALESCE(SUM(CASE WHEN b.hygiene_status = 'pending' AND b.batch_status NOT IN ('disposed', 'sold_out') THEN 1 ELSE 0 END), 0) AS pending_hygiene_checks,
         COALESCE(SUM(CASE WHEN b.compliance_status = 'rejected' OR b.warehouse_status = 'rejected' THEN 1 ELSE 0 END), 0) AS rejected_batches,
         COALESCE(SUM(CASE WHEN b.compliance_status = 'disposal_required' OR b.recommended_action = 'disposal' THEN 1 ELSE 0 END), 0) AS disposal_required_batches,
         COALESCE(SUM(CASE WHEN p.is_frozen = 1 AND b.current_temp_c IS NOT NULL AND b.current_temp_c <= -18 THEN 1 ELSE 0 END), 0) AS frozen_below_minus_18,
         COALESCE(SUM(CASE WHEN p.is_frozen = 1 AND b.current_temp_c IS NOT NULL AND b.current_temp_c > -18 THEN 1 ELSE 0 END), 0) AS frozen_above_minus_18,
         (SELECT COUNT(*) FROM temperature_logs WHERE is_violation = 1) AS total_temp_violations,
         (SELECT COUNT(*) FROM product_batches WHERE fefo_priority IS NOT NULL AND DATEDIFF(expiry_date, CURDATE()) <= 3) AS fefo_urgent_count
       FROM product_batches b
       JOIN products p ON p.id = b.product_id`
    ),
    db.query(
      `SELECT w.id, w.name, w.code, w.city, w.target_temp_c, w.current_temp_c,
         COUNT(b.id) AS total_batches,
         COALESCE(SUM(CASE WHEN b.compliance_status = 'compliant' THEN 1 ELSE 0 END), 0) AS compliant_count,
         COALESCE(SUM(CASE WHEN b.compliance_status IN ('non_compliant', 'temperature_warning') THEN 1 ELSE 0 END), 0) AS warning_count,
         COALESCE(SUM(CASE WHEN b.compliance_status IN ('expired', 'disposal_required', 'rejected') THEN 1 ELSE 0 END), 0) AS critical_count,
         (SELECT hc.overall_status FROM hygiene_checklists hc WHERE hc.warehouse_id = w.id ORDER BY hc.submitted_at DESC LIMIT 1) AS latest_hygiene_status
       FROM warehouses w
       LEFT JOIN product_batches b ON b.warehouse_id = w.id
       GROUP BY w.id
       ORDER BY w.name ASC`
    ),
    db.query(
      `SELECT t.order_code, b.batch_code, p.name AS product_name, p.is_frozen,
         b.required_min_temp_c, b.required_max_temp_c, t.current_temp_c,
         t.status, t.delay_hours, u.full_name AS transporter_name,
         CASE
           WHEN t.current_temp_c IS NULL THEN 'hygiene_pending'
           WHEN p.is_frozen = 1 AND t.current_temp_c > -18 THEN 'non_compliant'
           WHEN t.current_temp_c < b.required_min_temp_c OR t.current_temp_c > b.required_max_temp_c THEN 'non_compliant'
           ELSE 'compliant'
         END AS transport_compliance
       FROM transport_orders t
       JOIN product_batches b ON b.id = t.batch_id
       JOIN products p ON p.id = b.product_id
       LEFT JOIN users u ON u.id = t.transporter_id
       ORDER BY t.created_at DESC
       LIMIT 20`
    ),
    db.query(
      `SELECT b.id, b.batch_code, p.name AS product_name, p.is_frozen, p.fssai_category,
         b.expiry_date, DATEDIFF(b.expiry_date, CURDATE()) AS days_to_expiry,
         b.remaining_qty_kg, b.available_qty_kg, b.fefo_priority,
         b.current_temp_c, b.required_min_temp_c, b.required_max_temp_c,
         b.compliance_status, w.name AS warehouse_name
       FROM product_batches b
       JOIN products p ON p.id = b.product_id
       LEFT JOIN warehouses w ON w.id = b.warehouse_id
       WHERE b.fefo_priority IS NOT NULL
       ORDER BY b.fefo_priority ASC, b.expiry_date ASC
       LIMIT 10`
    ),
  ]);

  res.json({
    success: true,
    data: {
      kpis: kpis[0],
      warehouse_compliance: warehouseComp,
      transport_compliance: transportComp,
      fefo_pending: fefoPending,
    },
  });
});

const getFefoInventory = asyncHandler(async (req, res) => {
  const conditions = [];
  const params = [];

  if (req.user.role === 'supplier') {
    conditions.push('b.supplier_id = ?');
    params.push(req.user.id);
  } else if (req.user.role === 'warehouse_manager') {
    conditions.push('(b.warehouse_id IN (SELECT id FROM warehouses WHERE manager_id = ?) OR b.warehouse_status = ?)');
    params.push(req.user.id, 'pending');
  } else if (req.user.role === 'retailer') {
    conditions.push("b.expiry_date > CURDATE() AND b.recommended_action != 'disposal' AND b.compliance_status IN ('compliant', 'temperature_warning')");
  } else if (req.user.role === 'ngo') {
    conditions.push("b.expiry_date > CURDATE() AND b.recommended_action != 'disposal' AND b.batch_status NOT IN ('disposed', 'sold_out', 'donated')");
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await db.query(
    `SELECT b.id, b.batch_code, p.name AS product_name, p.is_frozen, p.fssai_category,
       p.storage_instruction, p.transport_instruction,
       b.quantity_kg, b.remaining_qty_kg, b.reserved_qty_kg, b.available_qty_kg,
       b.harvest_date, b.expiry_date, DATEDIFF(b.expiry_date, CURDATE()) AS days_to_expiry,
       b.required_min_temp_c, b.required_max_temp_c, b.current_temp_c,
       b.compliance_status, b.hygiene_status, b.thaw_detected, b.fefo_priority,
       b.recommended_action, b.batch_status, b.rejected_reason,
       w.name AS warehouse_name
     FROM product_batches b
     JOIN products p ON p.id = b.product_id
     LEFT JOIN warehouses w ON w.id = b.warehouse_id
     ${where}
     ORDER BY
       CASE WHEN b.fefo_priority IS NULL THEN 1 ELSE 0 END ASC,
       b.fefo_priority ASC,
       b.expiry_date ASC`,
    params
  );

  res.json({ success: true, data: rows });
});

const recalculateFefo = asyncHandler(async (req, res) => {
  const count = await recalculateFefoPriorities();
  await logAudit({
    userId: req.user.id,
    action: 'FEFO_RECALCULATED',
    entityType: 'system',
    details: { ranked_batches: count },
    ipAddress: req.ip,
  });
  res.json({ success: true, message: `FEFO priorities recalculated for ${count} active batch(es)`, data: { ranked_batches: count } });
});

const listHygieneChecklists = asyncHandler(async (req, res) => {
  const conditions = [];
  const params = [];

  if (req.user.role === 'warehouse_manager') {
    conditions.push('w.manager_id = ?');
    params.push(req.user.id);
  } else if (req.query.warehouse_id) {
    conditions.push('hc.warehouse_id = ?');
    params.push(Number(req.query.warehouse_id));
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await db.query(
    `SELECT hc.*, w.name AS warehouse_name, w.code AS warehouse_code, u.full_name AS submitted_by_name
     FROM hygiene_checklists hc
     JOIN warehouses w ON w.id = hc.warehouse_id
     JOIN users u ON u.id = hc.submitted_by
     ${where}
     ORDER BY hc.submitted_at DESC
     LIMIT 100`,
    params
  );

  res.json({ success: true, data: rows });
});

const submitHygieneChecklist = asyncHandler(async (req, res) => {
  const { warehouse_id, notes } = req.body;
  const whId = Number(warehouse_id);
  if (!whId) throw new AppError('Valid warehouse_id is required', 400);

  const values = HYGIENE_FIELDS.map((f) => (req.body[f] ? 1 : 0));
  const allPassed = values.every((v) => v === 1);
  const overallStatus = allPassed ? 'passed' : 'failed';

  const created = await withTransaction(async (conn) => {
    const [whRows] = await conn.execute('SELECT id, name, manager_id FROM warehouses WHERE id = ? FOR UPDATE', [whId]);
    if (!whRows.length) throw new AppError('Warehouse not found', 404);

    // Ownership check: warehouse_manager may only submit for assigned warehouse
    if (req.user.role === 'warehouse_manager' && Number(whRows[0].manager_id) !== Number(req.user.id)) {
      throw new AppError('You are not authorized to access this resource', 403);
    }

    const [ins] = await conn.execute(
      `INSERT INTO hygiene_checklists
         (warehouse_id, submitted_by, ${HYGIENE_FIELDS.join(', ')}, overall_status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [whId, req.user.id, ...values, overallStatus, notes || null]
    );

    // Update hygiene_status & re-evaluate compliance_status on stored batches in that warehouse
    const [batches] = await conn.execute(
      `SELECT b.*, p.is_frozen
       FROM product_batches b
       JOIN products p ON p.id = b.product_id
       WHERE b.warehouse_id = ? AND b.batch_status NOT IN ('disposed', 'sold_out', 'donated')`,
      [whId]
    );

    for (const b of batches) {
      const nextCompliance = evaluateBatchCompliance({
        expiryDate: b.expiry_date,
        recommendedAction: b.recommended_action,
        warehouseStatus: b.warehouse_status,
        batchStatus: b.batch_status,
        currentTemp: b.current_temp_c,
        minTemp: b.required_min_temp_c,
        maxTemp: b.required_max_temp_c,
        isFrozen: b.is_frozen,
        hygieneStatus: overallStatus,
        thawDetected: b.thaw_detected,
      });
      await conn.execute(
        `UPDATE product_batches
         SET hygiene_status = ?, compliance_status = ?, last_compliance_check_at = NOW(), updated_by = ?
         WHERE id = ?`,
        [overallStatus, nextCompliance, req.user.id, b.id]
      );
    }

    await conn.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, 'HYGIENE_CHECKLIST_SUBMITTED', 'hygiene_checklist', ?, ?, ?)`,
      [
        req.user.id,
        ins.insertId,
        JSON.stringify({ warehouse_id: whId, warehouse_name: whRows[0].name, overall_status: overallStatus, failed_items: HYGIENE_FIELDS.filter((_, i) => !values[i]) }),
        req.ip || null,
      ]
    );

    if (overallStatus === 'failed') {
      await conn.execute(
        `INSERT INTO notifications (target_role, type, severity, title, message, related_entity_type, related_entity_id)
         VALUES ('admin', 'high_risk', 'danger', ?, ?, 'hygiene_checklist', ?)`,
        [
          `Hygiene Check Failed: ${whRows[0].name}`,
          `${req.user.full_name} reported ${values.filter((v) => v === 0).length} failed hygiene item(s). Stored batches flagged non-compliant.`,
          ins.insertId,
        ]
      );
    }

    const [rows] = await conn.execute('SELECT * FROM hygiene_checklists WHERE id = ?', [ins.insertId]);
    return rows[0];
  });

  res.status(201).json({
    success: true,
    message: allPassed
      ? 'Hygiene checklist passed! Stored batches updated.'
      : 'Hygiene checklist recorded with failures — affected batches marked non-compliant.',
    data: created,
  });
});

const overrideCompliance = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { compliance_status, reason, clear_thaw_flag = false } = req.body;

  if (!ALLOWED_COMPLIANCE_STATUSES.includes(compliance_status)) {
    throw new AppError(`Invalid compliance status. Allowed: ${ALLOWED_COMPLIANCE_STATUSES.join(', ')}`, 400);
  }
  if (!reason || String(reason).trim().length < 5) {
    throw new AppError('An override reason (min. 5 characters) is required', 400);
  }

  const updated = await withTransaction(async (conn) => {
    const [rows] = await conn.execute('SELECT * FROM product_batches WHERE id = ? FOR UPDATE', [id]);
    if (!rows.length) throw new AppError('Product batch not found', 404);
    const batch = rows[0];

    await conn.execute(
      `UPDATE product_batches
       SET compliance_status = ?,
           thaw_detected = ?,
           last_compliance_check_at = NOW(),
           updated_by = ?
       WHERE id = ?`,
      [compliance_status, clear_thaw_flag ? 0 : batch.thaw_detected, req.user.id, id]
    );

    await conn.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, 'COMPLIANCE_MANUAL_OVERRIDE', 'product_batch', ?, ?, ?)`,
      [
        req.user.id,
        Number(id),
        JSON.stringify({
          batch_code: batch.batch_code,
          old_status: batch.compliance_status,
          new_status: compliance_status,
          clear_thaw_flag: Boolean(clear_thaw_flag),
          reason: String(reason).trim(),
        }),
        req.ip || null,
      ]
    );

    const [out] = await conn.execute('SELECT * FROM product_batches WHERE id = ?', [id]);
    return out[0];
  });

  res.json({ success: true, message: 'Compliance status overridden and logged', data: updated });
});

const approveDisposal = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;
  if (!reason || String(reason).trim().length < 5) {
    throw new AppError('Disposal approval reason (min. 5 characters) is required', 400);
  }

  const updated = await withTransaction(async (conn) => {
    const [rows] = await conn.execute('SELECT * FROM product_batches WHERE id = ? FOR UPDATE', [id]);
    if (!rows.length) throw new AppError('Product batch not found', 404);
    const batch = rows[0];

    const wasted = Number(batch.wasted_qty_kg || 0) + Number(batch.remaining_qty_kg || 0);
    await conn.execute(
      `UPDATE product_batches
       SET batch_status = 'disposed',
           compliance_status = 'disposal_required',
           recommended_action = 'disposal',
           wasted_qty_kg = ?,
           remaining_qty_kg = 0,
           reserved_qty_kg = 0,
           available_qty_kg = 0,
           fefo_priority = NULL,
           rejected_reason = ?,
           last_compliance_check_at = NOW(),
           updated_by = ?
       WHERE id = ?`,
      [wasted, String(reason).trim(), req.user.id, id]
    );

    await conn.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, 'DISPOSAL_APPROVED', 'product_batch', ?, ?, ?)`,
      [
        req.user.id,
        Number(id),
        JSON.stringify({ batch_code: batch.batch_code, disposed_qty_kg: batch.remaining_qty_kg, reason: String(reason).trim() }),
        req.ip || null,
      ]
    );

    await recalculateFefoPriorities(conn);
    const [out] = await conn.execute('SELECT * FROM product_batches WHERE id = ?', [id]);
    return out[0];
  });

  await createNotification({
    targetRole: 'warehouse_manager',
    type: 'high_risk',
    severity: 'danger',
    title: `Final Disposal Approved: ${updated.batch_code}`,
    message: `Admin approved disposal. Reason: ${String(reason).trim()}`,
    relatedEntityType: 'product_batch',
    relatedEntityId: Number(id),
  });

  res.json({ success: true, message: 'Batch marked as disposed and logged', data: updated });
});

// 8 FSSAI Compliance Reports
const COMPLIANCE_REPORT_TYPES = new Set([
  'temperature-compliance',
  'cold-chain-violations',
  'hygiene-history',
  'expired-disposed',
  'fefo-priority',
  'warehouse-compliance',
  'transport-compliance',
  'fssai-summary',
]);

function toCsv(rows) {
  if (!rows || !rows.length) return '';
  const headers = Object.keys(rows[0]);
  const esc = (v) => {
    if (v === null || v === undefined) return '';
    const s = v instanceof Date ? v.toISOString() : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
}

const getComplianceReport = asyncHandler(async (req, res) => {
  const { type } = req.params;
  if (!COMPLIANCE_REPORT_TYPES.has(type)) {
    throw new AppError(`Invalid compliance report type. Allowed: ${Array.from(COMPLIANCE_REPORT_TYPES).join(', ')}`, 400);
  }

  let title = '';
  let rows = [];
  switch (type) {
    case 'temperature-compliance':
      title = 'Temperature Compliance Report';
      rows = await db.query(
        `SELECT b.batch_code, p.name AS product_name, p.fssai_category, p.is_frozen,
           b.required_min_temp_c, b.required_max_temp_c, b.current_temp_c, b.compliance_status, w.name AS warehouse_name
         FROM product_batches b
         JOIN products p ON p.id = b.product_id
         LEFT JOIN warehouses w ON w.id = b.warehouse_id
         ORDER BY b.compliance_status DESC, p.is_frozen DESC`
      );
      break;
    case 'cold-chain-violations':
      title = 'Cold-Chain Violations Report';
      rows = await db.query(
        `SELECT t.id, b.batch_code, p.name AS product_name, p.is_frozen, w.name AS warehouse_name,
           t.source, t.temperature_c, t.safe_min_c, t.safe_max_c, t.deviation_c, t.recorded_at
         FROM temperature_logs t
         LEFT JOIN product_batches b ON b.id = t.batch_id
         LEFT JOIN products p ON p.id = b.product_id
         LEFT JOIN warehouses w ON w.id = t.warehouse_id
         WHERE t.is_violation = 1
         ORDER BY t.recorded_at DESC`
      );
      break;
    case 'hygiene-history':
      title = 'Hygiene Checklist History Report';
      rows = await db.query(
        `SELECT hc.id, w.name AS warehouse_name, u.full_name AS submitted_by,
           hc.overall_status, hc.storage_area_clean, hc.food_above_floor, hc.separated_from_chemicals,
           hc.raw_processed_separated, hc.rejected_returned_separated, hc.packaging_intact,
           hc.pest_control_completed, hc.cleaning_completed, hc.staff_hygiene_completed, hc.notes, hc.submitted_at
         FROM hygiene_checklists hc
         JOIN warehouses w ON w.id = hc.warehouse_id
         JOIN users u ON u.id = hc.submitted_by
         ORDER BY hc.submitted_at DESC`
      );
      break;
    case 'expired-disposed':
      title = 'Expired & Disposed Food Report';
      rows = await db.query(
        `SELECT b.batch_code, p.name AS product_name, b.expiry_date, b.wasted_qty_kg,
           b.compliance_status, b.batch_status, b.rejected_reason
         FROM product_batches b
         JOIN products p ON p.id = b.product_id
         WHERE b.expiry_date <= CURDATE() OR b.batch_status = 'disposed' OR b.compliance_status IN ('expired', 'disposal_required', 'rejected')
         ORDER BY b.expiry_date ASC`
      );
      break;
    case 'fefo-priority':
      title = 'FEFO Stock Priority Report';
      rows = await db.query(
        `SELECT b.fefo_priority, b.batch_code, p.name AS product_name, p.is_frozen,
           b.expiry_date, DATEDIFF(b.expiry_date, CURDATE()) AS days_to_expiry,
           b.remaining_qty_kg, b.available_qty_kg, b.compliance_status, w.name AS warehouse_name
         FROM product_batches b
         JOIN products p ON p.id = b.product_id
         LEFT JOIN warehouses w ON w.id = b.warehouse_id
         WHERE b.fefo_priority IS NOT NULL
         ORDER BY b.fefo_priority ASC`
      );
      break;
    case 'warehouse-compliance':
      title = 'Warehouse Compliance Report';
      rows = await db.query(
        `SELECT w.name AS warehouse_name, w.code, w.city, w.target_temp_c, w.current_temp_c,
           COUNT(b.id) AS total_batches,
           COALESCE(SUM(CASE WHEN b.compliance_status = 'compliant' THEN 1 ELSE 0 END), 0) AS compliant_batches,
           COALESCE(SUM(CASE WHEN b.compliance_status = 'non_compliant' THEN 1 ELSE 0 END), 0) AS non_compliant_batches,
           COALESCE(SUM(CASE WHEN b.compliance_status = 'expired' THEN 1 ELSE 0 END), 0) AS expired_batches
         FROM warehouses w
         LEFT JOIN product_batches b ON b.warehouse_id = w.id
         GROUP BY w.id ORDER BY w.name ASC`
      );
      break;
    case 'transport-compliance':
      title = 'Transport Compliance Report';
      rows = await db.query(
        `SELECT t.order_code, b.batch_code, p.name AS product_name, p.is_frozen,
           t.origin, t.destination, b.required_min_temp_c, b.required_max_temp_c,
           t.current_temp_c, t.delay_hours, t.status
         FROM transport_orders t
         JOIN product_batches b ON b.id = t.batch_id
         JOIN products p ON p.id = b.product_id
         ORDER BY t.created_at DESC`
      );
      break;
    case 'fssai-summary':
      title = 'FSSAI Compliance Summary Report';
      rows = await db.query(
        `SELECT compliance_status, COUNT(*) AS batch_count,
           COALESCE(SUM(remaining_qty_kg), 0) AS remaining_qty_kg,
           COALESCE(SUM(wasted_qty_kg), 0) AS wasted_qty_kg
         FROM product_batches
         GROUP BY compliance_status
         ORDER BY batch_count DESC`
      );
      break;
  }

  if (req.query.format === 'csv') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="freshflow-fssai-${type}.csv"`);
    return res.send(toCsv(rows));
  }

  res.json({
    success: true,
    data: {
      title,
      generated_at: new Date().toISOString(),
      disclaimer: 'FreshFlow is an academic software project and does not replace official FSSAI certification, inspection or legal advice.',
      total_records: rows.length,
      rows,
    },
  });
});

module.exports = {
  getComplianceDashboard,
  getFefoInventory,
  recalculateFefo,
  listHygieneChecklists,
  submitHygieneChecklist,
  overrideCompliance,
  approveDisposal,
  getComplianceReport,
};
