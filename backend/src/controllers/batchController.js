const db = require('../config/db');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { recalculateBatchRisk } = require('../services/spoilageService');
const { createNotification } = require('../services/notificationService');
const { logAudit } = require('../services/auditService');
const { withTransaction } = require('../services/stockGuard');
const {
  validateProductTempSpec,
  assertFrozenReceivingTemp,
  recalculateFefoPriorities,
} = require('../services/complianceService');
const { buildRecommendations } = require('../services/recommendationService');

function generateBatchCode() {
  const now = new Date();
  const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `FF-${ymd}-${rand}`;
}

const listBatches = asyncHandler(async (req, res) => {
  const { risk_level, warehouse_id, warehouse_status, batch_status, supplier_id, search } = req.query;
  const conditions = [];
  const params = [];

  // Strict ownership scoping for suppliers & warehouse managers
  if (req.user.role === 'supplier') {
    conditions.push('b.supplier_id = ?');
    params.push(req.user.id);
  } else if (req.user.role === 'warehouse_manager') {
    conditions.push('(b.warehouse_id IN (SELECT id FROM warehouses WHERE manager_id = ?) OR b.warehouse_status = ?)');
    params.push(req.user.id, 'pending');
  } else if (req.user.role === 'transporter') {
    conditions.push('b.id IN (SELECT batch_id FROM transport_orders WHERE transporter_id = ?)');
    params.push(req.user.id);
  } else if (supplier_id && req.user.role === 'admin') {
    conditions.push('b.supplier_id = ?');
    params.push(supplier_id);
  }

  if (risk_level) {
    conditions.push('b.risk_level = ?');
    params.push(risk_level);
  }
  if (warehouse_id) {
    conditions.push('b.warehouse_id = ?');
    params.push(warehouse_id);
  }
  if (warehouse_status) {
    conditions.push('b.warehouse_status = ?');
    params.push(warehouse_status);
  }
  if (batch_status) {
    conditions.push('b.batch_status = ?');
    params.push(batch_status);
  }
  if (search) {
    conditions.push('(b.batch_code LIKE ? OR p.name LIKE ? OR p.category LIKE ?)');
    const q = `%${search}%`;
    params.push(q, q, q);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await db.query(
    `SELECT b.*,
       p.name AS product_name,
       p.category AS product_category,
       p.unit AS product_unit,
       p.base_price_per_unit,
       p.image_url AS product_image_url,
       u.full_name AS supplier_name,
       w.name AS warehouse_name,
       w.code AS warehouse_code,
       DATEDIFF(b.expiry_date, CURDATE()) AS days_to_expiry
     FROM product_batches b
     JOIN products p ON p.id = b.product_id
     JOIN users u ON u.id = b.supplier_id
     LEFT JOIN warehouses w ON w.id = b.warehouse_id
     ${where}
     ORDER BY b.created_at DESC`,
    params
  );

  res.json({ success: true, data: rows });
});

const getBatchById = asyncHandler(async (req, res) => {
  const rows = await db.query(
    `SELECT b.*,
       p.name AS product_name, p.category AS product_category, p.unit AS product_unit, p.base_price_per_unit,
       u.full_name AS supplier_name, u.organization_name AS supplier_org,
       w.name AS warehouse_name, w.code AS warehouse_code, w.city AS warehouse_city,
       DATEDIFF(b.expiry_date, CURDATE()) AS days_to_expiry
     FROM product_batches b
     JOIN products p ON p.id = b.product_id
     JOIN users u ON u.id = b.supplier_id
     LEFT JOIN warehouses w ON w.id = b.warehouse_id
     WHERE b.id = ?`,
    [req.params.id]
  );
  if (!rows.length) throw new AppError('Product batch not found', 404);
  const batchDetail = rows[0];

  if (req.user.role === 'supplier' && Number(batchDetail.supplier_id) !== Number(req.user.id)) {
    throw new AppError('You are not authorized to access this resource', 403);
  }
  if (req.user.role === 'warehouse_manager' && batchDetail.warehouse_id && batchDetail.warehouse_status !== 'pending') {
    const owned = await db.query('SELECT id FROM warehouses WHERE id = ? AND manager_id = ?', [batchDetail.warehouse_id, req.user.id]);
    if (!owned.length) {
      throw new AppError('You are not authorized to access this resource', 403);
    }
  }
  if (req.user.role === 'transporter') {
    const assigned = await db.query('SELECT id FROM transport_orders WHERE batch_id = ? AND transporter_id = ?', [req.params.id, req.user.id]);
    if (!assigned.length) {
      throw new AppError('You are not authorized to access this resource', 403);
    }
  }

  const [tempLogs, transportOrders, predictions] = await Promise.all([
    db.query('SELECT * FROM temperature_logs WHERE batch_id = ? ORDER BY recorded_at DESC LIMIT 30', [req.params.id]),
    db.query(
      `SELECT t.*, v.vehicle_number, v.driver_name, u.full_name AS transporter_name
       FROM transport_orders t
       LEFT JOIN vehicles v ON v.id = t.vehicle_id
       LEFT JOIN users u ON u.id = t.transporter_id
       WHERE t.batch_id = ? ORDER BY t.created_at DESC`,
      [req.params.id]
    ),
    db.query('SELECT * FROM spoilage_predictions WHERE batch_id = ? ORDER BY predicted_at DESC LIMIT 10', [req.params.id]),
  ]);

  res.json({
    success: true,
    data: {
      ...rows[0],
      temperature_logs: tempLogs,
      transport_orders: transportOrders,
      spoilage_predictions: predictions,
    },
  });
});

const getPublicBatchByCode = asyncHandler(async (req, res) => {
  const code = String(req.params.batchCode || '').trim();
  if (!code || code.length > 64) throw new AppError('Invalid batch code', 400);

  const rows = await db.query(
    `SELECT b.id, b.batch_code, b.harvest_date, b.expiry_date, b.received_at,
       b.current_temp_c, b.required_min_temp_c, b.required_max_temp_c,
       b.storage_location, b.image_url, b.warehouse_status, b.batch_status,
       b.risk_level, b.risk_score, b.recommended_action, b.compliance_status,
       b.hygiene_status, b.thaw_detected, b.created_at,
       DATEDIFF(b.expiry_date, CURDATE()) AS days_to_expiry,
       p.name AS product_name, p.category AS product_category,
       p.unit AS product_unit, p.fssai_category, p.storage_instruction,
       p.transport_instruction, p.image_url AS product_image_url,
       u.organization_name AS origin_partner, u.address AS origin_region,
       w.name AS warehouse_name, w.code AS warehouse_code, w.city AS warehouse_city
     FROM product_batches b
     JOIN products p ON p.id = b.product_id
     LEFT JOIN users u ON u.id = b.supplier_id
     LEFT JOIN warehouses w ON w.id = b.warehouse_id
     WHERE b.batch_code = ?
     LIMIT 1`,
    [code]
  );
  if (!rows.length) throw new AppError('Batch not found', 404);

  const batch = rows[0];
  const [tempLogs, transportOrders] = await Promise.all([
    db.query(
      `SELECT id, source, temperature_c, humidity_percent, safe_min_c, safe_max_c,
         is_violation, deviation_c, recorded_at
       FROM temperature_logs
       WHERE batch_id = ?
       ORDER BY recorded_at DESC
       LIMIT 30`,
      [batch.id]
    ),
    db.query(
      `SELECT order_code, origin, destination, status, scheduled_pickup,
         scheduled_delivery, actual_pickup, actual_delivery, delay_hours, current_temp_c
       FROM transport_orders
       WHERE batch_id = ?
       ORDER BY created_at ASC`,
      [batch.id]
    ),
  ]);

  let latestScans = [];
  try {
    latestScans = await db.query(
      `SELECT id, produce_name, image_url, freshness_score, defect_score,
         browning_percent, surface_uniformity, estimated_shelf_life_days,
         grade, defect_classification, confidence_percent, recommended_action,
         suggested_discount_percent, ai_engine, created_at
       FROM produce_scans
       WHERE batch_id = ? OR batch_code = ?
       ORDER BY created_at DESC
       LIMIT 5`,
      [batch.id, batch.batch_code]
    );
  } catch {
    latestScans = [];
  }

  const currentTemp = Number(batch.current_temp_c);
  const minTemp = Number(batch.required_min_temp_c);
  const maxTemp = Number(batch.required_max_temp_c);
  const temperatureSafe = Number.isFinite(currentTemp) && currentTemp >= minTemp && currentTemp <= maxTemp;
  const daysToExpiry = Number(batch.days_to_expiry);
  const expired = Number.isFinite(daysToExpiry) ? daysToExpiry < 0 : new Date(batch.expiry_date) < new Date();
  const violationCount = tempLogs.filter((l) => Boolean(l.is_violation)).length;
  const latestScan = latestScans[0] || null;

  const tempValues = tempLogs.map((l) => Number(l.temperature_c)).filter(Number.isFinite);
  const tempSummary = {
    total_readings: tempLogs.length,
    violation_count: violationCount,
    avg_temp_c: tempValues.length ? Math.round((tempValues.reduce((a, b) => a + b, 0) / tempValues.length) * 100) / 100 : null,
    min_temp_c: tempValues.length ? Math.min(...tempValues) : null,
    max_temp_c: tempValues.length ? Math.max(...tempValues) : null,
  };

  // Freshness score derived from latest AI scan or inverse spoilage risk
  const freshnessScore = latestScan
    ? Number(latestScan.freshness_score)
    : Math.max(0, Math.min(100, Math.round(100 - Number(batch.risk_score || 0))));

  const recBundle = buildRecommendations({
    freshnessScore,
    defectScore: latestScan ? Number(latestScan.defect_score) : Number(batch.risk_score || 0) * 0.6,
    estimatedShelfLifeDays: latestScan
      ? Number(latestScan.estimated_shelf_life_days)
      : Math.max(0, daysToExpiry),
    daysToExpiry: Number.isFinite(daysToExpiry) ? daysToExpiry : null,
    riskLevel: batch.risk_level,
    currentTemp: Number.isFinite(currentTemp) ? currentTemp : null,
    minTemp,
    maxTemp,
    violationCount,
    thawDetected: Boolean(batch.thaw_detected),
  });

  // Clean ordered journey timeline without exposing PII
  const hasTransport = transportOrders.length > 0;
  const delivered = transportOrders.some((t) => t.status === 'delivered');
  const inStorage = batch.warehouse_status === 'accepted' || Boolean(batch.received_at);
  const journeyStages = [
    {
      key: 'harvested',
      label: 'Harvested & Registered',
      completed: true,
      timestamp: batch.harvest_date,
      detail: batch.origin_region || batch.origin_partner || 'Verified partner farm',
    },
    {
      key: 'transit',
      label: 'Cold-Chain Transit',
      completed: hasTransport,
      timestamp: transportOrders[0]?.actual_pickup || transportOrders[0]?.scheduled_pickup || null,
      detail: hasTransport
        ? `${transportOrders[0].origin} → ${transportOrders[0].destination}${delivered ? ' (Delivered)' : ''}`
        : 'Awaiting transport dispatch',
    },
    {
      key: 'storage',
      label: 'Cold Storage Warehouse',
      completed: inStorage,
      timestamp: batch.received_at || null,
      detail: batch.warehouse_name
        ? `${batch.warehouse_name}${batch.warehouse_city ? `, ${batch.warehouse_city}` : ''}${batch.storage_location ? ` • ${batch.storage_location}` : ''}`
        : 'Pending warehouse assignment',
    },
    {
      key: 'quality',
      label: 'AI & Cold-Chain Check',
      completed: Boolean(latestScan) || tempLogs.length > 0,
      timestamp: latestScan?.created_at || tempLogs[0]?.recorded_at || null,
      detail: latestScan
        ? `${latestScan.grade} • ${latestScan.freshness_score}% fresh`
        : tempLogs.length > 0
          ? `${tempLogs.length} sensor reading(s) logged`
          : 'Inspection pending',
    },
    {
      key: 'outcome',
      label: 'Distribution Status',
      completed: ['listed_discount', 'donated', 'sold_out', 'disposed'].includes(batch.batch_status),
      timestamp: null,
      detail: recBundle.headline,
    },
  ];

  // Safe sanitized origin (never expose personal email/phone/street house info)
  const originLabel = batch.origin_partner || 'Verified FreshFlow Partner Farm';
  const regionParts = String(batch.origin_region || '').split(',').map((s) => s.trim()).filter(Boolean);
  const originRegion = regionParts.length >= 2 ? regionParts.slice(-2).join(', ') : (regionParts[0] || 'India');

  res.json({
    success: true,
    data: {
      batch_code: batch.batch_code,
      product_name: batch.product_name,
      product_category: batch.product_category,
      fssai_category: batch.fssai_category,
      image_url: batch.image_url || batch.product_image_url || null,
      storage_instruction: batch.storage_instruction,
      transport_instruction: batch.transport_instruction,
      origin_name: originLabel,
      origin_region: originRegion,
      harvest_date: batch.harvest_date,
      expiry_date: batch.expiry_date,
      days_to_expiry: Number.isFinite(daysToExpiry) ? daysToExpiry : null,
      status: expired ? 'expired' : batch.batch_status,
      warehouse_status: batch.warehouse_status,
      warehouse: batch.warehouse_name
        ? {
            name: batch.warehouse_name,
            code: batch.warehouse_code,
            city: batch.warehouse_city,
            storage_location: batch.storage_location,
            received_at: batch.received_at,
          }
        : null,
      current_temp_c: Number.isFinite(currentTemp) ? currentTemp : null,
      required_min_temp_c: minTemp,
      required_max_temp_c: maxTemp,
      temperature_safe: temperatureSafe,
      temperature_status: temperatureSafe ? 'Within safe range' : 'Temperature review required',
      compliance_status: batch.compliance_status,
      hygiene_status: batch.hygiene_status,
      thaw_detected: Boolean(batch.thaw_detected),
      risk_level: batch.risk_level,
      risk_score: Number(batch.risk_score || 0),
      freshness_score: freshnessScore,
      temperature_summary: tempSummary,
      temperature_history: [...tempLogs].reverse(),
      transport_timeline: transportOrders,
      ai_scans: latestScans,
      ai_recommendation: recBundle,
      journey_stages: journeyStages,
    },
  });
});

const createBatch = asyncHandler(async (req, res) => {
  const {
    product_id,
    product_name,
    category,
    quantity_kg,
    harvest_date,
    expiry_date,
    required_min_temp_c,
    required_max_temp_c,
    warehouse_id,
    notes,
  } = req.body;

  if (new Date(expiry_date) < new Date(harvest_date)) {
    throw new AppError('Expiry date must be on or after the harvest date', 400);
  }
  if (Number(quantity_kg) <= 0) {
    throw new AppError('Quantity must be greater than zero', 400);
  }
  validateProductTempSpec({
    isFrozen: req.body.is_frozen,
    minTemp: required_min_temp_c,
    maxTemp: required_max_temp_c,
  });

  let resolvedProductId = product_id ? Number(product_id) : null;
  let productNameForMsg = product_name || '';

  if (!resolvedProductId) {
    if (!product_name || !category) {
      throw new AppError('Either an existing product_id or both product_name and category are required', 400);
    }
    const existingProd = await db.query('SELECT id, name FROM products WHERE name = ?', [product_name.trim()]);
    if (existingProd.length) {
      resolvedProductId = existingProd[0].id;
      productNameForMsg = existingProd[0].name;
    } else {
      const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;
      const insertedProd = await db.query(
        `INSERT INTO products (name, category, min_temp_c, max_temp_c, image_url, created_by)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [product_name.trim(), category, Number(required_min_temp_c), Number(required_max_temp_c), imageUrl, req.user.id]
      );
      resolvedProductId = insertedProd.insertId;
      productNameForMsg = product_name.trim();
    }
  } else {
    const prod = await db.query('SELECT id, name, is_frozen FROM products WHERE id = ?', [resolvedProductId]);
    if (!prod.length) throw new AppError('Selected product does not exist', 404);
    validateProductTempSpec({
      isFrozen: prod[0].is_frozen,
      minTemp: required_min_temp_c,
      maxTemp: required_max_temp_c,
    });
    productNameForMsg = prod[0].name;
  }

  const imageUrl = req.file ? `/uploads/${req.file.filename}` : req.body.image_url || null;
  const batchCode = req.body.batch_code || generateBatchCode();
  const initialTemp = Math.round(((Number(required_min_temp_c) + Number(required_max_temp_c)) / 2) * 100) / 100;

  const result = await db.query(
    `INSERT INTO product_batches
       (batch_code, product_id, supplier_id, warehouse_id, quantity_kg, remaining_qty_kg,
        harvest_date, expiry_date, required_min_temp_c, required_max_temp_c,
        current_temp_c, image_url, notes, warehouse_status, batch_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'harvested')`,
    [
      batchCode,
      resolvedProductId,
      req.user.id,
      warehouse_id ? Number(warehouse_id) : null,
      Number(quantity_kg),
      Number(quantity_kg),
      harvest_date,
      expiry_date,
      Number(required_min_temp_c),
      Number(required_max_temp_c),
      initialTemp,
      imageUrl,
      notes || null,
    ]
  );

  const batchId = result.insertId;
  await recalculateBatchRisk(batchId, { emitAlerts: true });

  await createNotification({
    targetRole: 'warehouse_manager',
    type: 'system',
    severity: 'info',
    title: `Incoming Batch: ${productNameForMsg} (${batchCode})`,
    message: `${req.user.full_name} added ${quantity_kg} kg awaiting warehouse acceptance.`,
    relatedEntityType: 'product_batch',
    relatedEntityId: batchId,
  });

  await logAudit({
    userId: req.user.id,
    action: 'BATCH_CREATED',
    entityType: 'product_batch',
    entityId: batchId,
    details: { batch_code: batchCode, product_id: resolvedProductId, quantity_kg: Number(quantity_kg) },
    ipAddress: req.ip,
  });

  const created = await db.query(
    `SELECT b.*, p.name AS product_name, p.category AS product_category
     FROM product_batches b JOIN products p ON p.id = b.product_id WHERE b.id = ?`,
    [batchId]
  );

  res.status(201).json({
    success: true,
    message: 'Product batch added successfully',
    data: created[0],
  });
});

const reviewBatch = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { action, warehouse_id, storage_location, notes, received_temp_c, rejected_reason } = req.body;

  const { batch, whName } = await withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      `SELECT b.*, p.name AS product_name, p.is_frozen
       FROM product_batches b
       JOIN products p ON p.id = b.product_id
       WHERE b.id = ? FOR UPDATE`,
      [id]
    );
    if (!rows.length) throw new AppError('Product batch not found', 404);
    const lockedBatch = rows[0];

    if (lockedBatch.warehouse_status !== 'pending') {
      throw new AppError(`Batch has already been ${lockedBatch.warehouse_status}`, 400);
    }

    let targetWhName = '';
    if (action === 'accept') {
      // Strictly enforce -18°C or below for frozen products on receiving
      if (Boolean(Number(lockedBatch.is_frozen))) {
        assertFrozenReceivingTemp({
          isFrozen: lockedBatch.is_frozen,
          temperature: received_temp_c !== undefined ? received_temp_c : lockedBatch.current_temp_c,
        });
      }

      const targetWarehouseId = warehouse_id ? Number(warehouse_id) : lockedBatch.warehouse_id;
      if (!targetWarehouseId) throw new AppError('A warehouse must be assigned when accepting a batch', 400);

      const [wh] = await conn.execute('SELECT id, name, manager_id FROM warehouses WHERE id = ? FOR UPDATE', [targetWarehouseId]);
      if (!wh.length) throw new AppError('Warehouse not found', 404);
      if (req.user.role === 'warehouse_manager' && Number(wh[0].manager_id) !== Number(req.user.id)) {
        throw new AppError('You are not authorized to access this resource', 403);
      }
      targetWhName = wh[0].name;

      const resolvedTemp = received_temp_c !== undefined ? Number(received_temp_c) : lockedBatch.current_temp_c;
      await conn.execute(
        `UPDATE product_batches
         SET warehouse_status = 'accepted',
             batch_status = 'in_storage',
             warehouse_id = ?,
             storage_location = ?,
             current_temp_c = ?,
             available_qty_kg = remaining_qty_kg - reserved_qty_kg,
             received_at = NOW(),
             last_compliance_check_at = NOW(),
             notes = COALESCE(?, notes),
             updated_by = ?
         WHERE id = ?`,
        [targetWarehouseId, storage_location || 'Bay A-01', resolvedTemp, notes ?? null, req.user.id, id]
      );

      await conn.execute(
        'UPDATE warehouses SET used_capacity_kg = used_capacity_kg + ? WHERE id = ?',
        [lockedBatch.remaining_qty_kg, targetWarehouseId]
      );
      await recalculateFefoPriorities(conn);
    } else if (action === 'reject') {
      const reason = rejected_reason || notes || 'Rejected during warehouse quality check';
      await conn.execute(
        `UPDATE product_batches
         SET warehouse_status = 'rejected',
             batch_status = 'disposed',
             compliance_status = 'rejected',
             rejected_reason = ?,
             wasted_qty_kg = remaining_qty_kg,
             remaining_qty_kg = 0,
             reserved_qty_kg = 0,
             available_qty_kg = 0,
             fefo_priority = NULL,
             last_compliance_check_at = NOW(),
             notes = COALESCE(?, notes),
             updated_by = ?
         WHERE id = ?`,
        [reason, reason, req.user.id, id]
      );
      await recalculateFefoPriorities(conn);
    } else {
      throw new AppError('Action must be either "accept" or "reject"', 400);
    }

    return { batch: lockedBatch, whName: targetWhName };
  });

  if (action === 'accept') {
    await createNotification({
      userId: batch.supplier_id,
      targetRole: 'supplier',
      type: 'system',
      severity: 'success',
      title: `Batch Accepted: ${batch.product_name} (${batch.batch_code})`,
      message: `Accepted at ${whName} and assigned to ${storage_location || 'Bay A-01'}.`,
      relatedEntityType: 'product_batch',
      relatedEntityId: Number(id),
    });
  } else {
    await createNotification({
      userId: batch.supplier_id,
      targetRole: 'supplier',
      type: 'high_risk',
      severity: 'danger',
      title: `Batch Rejected: ${batch.product_name} (${batch.batch_code})`,
      message: notes || 'Batch did not pass incoming cold-chain inspection.',
      relatedEntityType: 'product_batch',
      relatedEntityId: Number(id),
    });
  }

  await recalculateBatchRisk(id, { emitAlerts: true });
  await logAudit({
    userId: req.user.id,
    action: action === 'accept' ? 'BATCH_ACCEPTED' : 'BATCH_REJECTED',
    entityType: 'product_batch',
    entityId: Number(id),
    details: { warehouse_id, storage_location, notes },
    ipAddress: req.ip,
  });

  const updated = await db.query(
    `SELECT b.*, p.name AS product_name, w.name AS warehouse_name
     FROM product_batches b
     JOIN products p ON p.id = b.product_id
     LEFT JOIN warehouses w ON w.id = b.warehouse_id
     WHERE b.id = ?`,
    [id]
  );

  res.json({ success: true, message: `Batch ${action}ed successfully`, data: updated[0] });
});

const updateBatchLocation = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { warehouse_id, storage_location, batch_status } = req.body;

  const rows = await db.query('SELECT * FROM product_batches WHERE id = ?', [id]);
  if (!rows.length) throw new AppError('Product batch not found', 404);
  const batch = rows[0];

  if (req.user.role === 'warehouse_manager' && batch.warehouse_id) {
    const owned = await db.query('SELECT id FROM warehouses WHERE id = ? AND manager_id = ?', [batch.warehouse_id, req.user.id]);
    if (!owned.length) {
      throw new AppError('You are not authorized to access this resource', 403);
    }
  }

  const wastedUpdate = batch_status === 'disposed' ? batch.remaining_qty_kg : batch.wasted_qty_kg;
  const remainingUpdate = batch_status === 'disposed' ? 0 : batch.remaining_qty_kg;

  await db.query(
    `UPDATE product_batches
     SET warehouse_id = COALESCE(?, warehouse_id),
         storage_location = COALESCE(?, storage_location),
         batch_status = COALESCE(?, batch_status),
         wasted_qty_kg = ?,
         remaining_qty_kg = ?
     WHERE id = ?`,
    [warehouse_id ?? null, storage_location ?? null, batch_status ?? null, wastedUpdate, remainingUpdate, id]
  );

  await logAudit({
    userId: req.user.id,
    action: 'BATCH_UPDATED',
    entityType: 'product_batch',
    entityId: Number(id),
    details: req.body,
    ipAddress: req.ip,
  });

  const updated = await db.query('SELECT * FROM product_batches WHERE id = ?', [id]);
  res.json({ success: true, message: 'Batch updated successfully', data: updated[0] });
});

const deleteBatch = asyncHandler(async (req, res) => {
  const existing = await db.query('SELECT id, batch_code FROM product_batches WHERE id = ?', [req.params.id]);
  if (!existing.length) throw new AppError('Product batch not found', 404);
  await db.query('DELETE FROM product_batches WHERE id = ?', [req.params.id]);
  await logAudit({
    userId: req.user.id,
    action: 'BATCH_DELETED',
    entityType: 'product_batch',
    entityId: Number(req.params.id),
    details: { batch_code: existing[0].batch_code },
    ipAddress: req.ip,
  });
  res.json({ success: true, message: 'Batch deleted successfully' });
});

module.exports = { listBatches, getBatchById, getPublicBatchByCode, createBatch, reviewBatch, updateBatchLocation, deleteBatch };
