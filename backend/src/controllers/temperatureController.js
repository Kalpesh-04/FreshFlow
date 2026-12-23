const db = require('../config/db');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { getTemperatureDeviation, recalculateBatchRisk } = require('../services/spoilageService');
const { createNotification } = require('../services/notificationService');
const { generateSimulatedReading } = require('../services/simulatorService');
const { checkTemperatureCompliance } = require('../services/complianceService');
const { logAudit } = require('../services/auditService');
const { broadcastTemperatureReading } = require('../services/realtimeService');

const listTemperatureLogs = asyncHandler(async (req, res) => {
  const { batch_id, warehouse_id, violations_only, limit } = req.query;
  const conditions = [];
  const params = [];

  if (batch_id) {
    conditions.push('t.batch_id = ?');
    params.push(batch_id);
  }
  if (warehouse_id) {
    conditions.push('t.warehouse_id = ?');
    params.push(warehouse_id);
  }
  if (violations_only === 'true' || violations_only === '1') {
    conditions.push('t.is_violation = 1');
  }

  const maxRows = Math.min(300, Math.max(1, Number(limit) || 100));
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await db.query(
    `SELECT t.*,
       b.batch_code, p.name AS product_name,
       w.name AS warehouse_name, w.code AS warehouse_code,
       u.full_name AS recorded_by_name
     FROM temperature_logs t
     LEFT JOIN product_batches b ON b.id = t.batch_id
     LEFT JOIN products p ON p.id = b.product_id
     LEFT JOIN warehouses w ON w.id = t.warehouse_id
     LEFT JOIN users u ON u.id = t.recorded_by
     ${where}
     ORDER BY t.recorded_at DESC
     LIMIT ?`,
    [...params, maxRows]
  );

  res.json({ success: true, data: rows });
});

const recordTemperature = asyncHandler(async (req, res) => {
  const { batch_id, warehouse_id, temperature_c, humidity_percent, source } = req.body;
  if (!batch_id && !warehouse_id) {
    throw new AppError('Either batch_id or warehouse_id is required', 400);
  }

  let safeMin = 2;
  let safeMax = 8;
  let isFrozen = 0;
  let label = 'Cold Storage';
  let resolvedWarehouseId = warehouse_id ? Number(warehouse_id) : null;

  if (batch_id) {
    const batches = await db.query(
      'SELECT b.*, p.name AS product_name, p.is_frozen FROM product_batches b JOIN products p ON p.id = b.product_id WHERE b.id = ?',
      [batch_id]
    );
    if (!batches.length) throw new AppError('Product batch not found', 404);
    const batch = batches[0];
    safeMin = batch.required_min_temp_c;
    safeMax = batch.required_max_temp_c;
    isFrozen = batch.is_frozen || 0;
    label = `${batch.product_name} (${batch.batch_code})`;
    if (!resolvedWarehouseId) resolvedWarehouseId = batch.warehouse_id;
  } else if (resolvedWarehouseId) {
    const wh = await db.query('SELECT * FROM warehouses WHERE id = ?', [resolvedWarehouseId]);
    if (!wh.length) throw new AppError('Warehouse not found', 404);
    safeMin = wh[0].target_temp_c - 2;
    safeMax = wh[0].target_temp_c + 2;
    label = wh[0].name;
  }

  const tempCheck = checkTemperatureCompliance({
    temperature: temperature_c,
    minTemp: safeMin,
    maxTemp: safeMax,
    isFrozen,
  });
  const isViolation = tempCheck.isViolation;
  const deviation = tempCheck.deviation;

  const result = await db.query(
    `INSERT INTO temperature_logs
       (batch_id, warehouse_id, source, temperature_c, humidity_percent, safe_min_c, safe_max_c, is_violation, deviation_c, recorded_by, recorded_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
    [
      batch_id ? Number(batch_id) : null,
      resolvedWarehouseId,
      source || 'manual',
      Number(temperature_c),
      humidity_percent !== undefined ? Number(humidity_percent) : null,
      safeMin,
      safeMax,
      isViolation ? 1 : 0,
      deviation,
      req.user.id,
    ]
  );

  if (resolvedWarehouseId) {
    await db.query('UPDATE warehouses SET current_temp_c = ? WHERE id = ?', [Number(temperature_c), resolvedWarehouseId]);
  }

  let updatedPrediction = null;
  if (batch_id) {
    if (tempCheck.isFrozenBreach) {
      // Frozen food above -18°C sets thaw_detected and prevents auto-returning to compliant
      await db.query(
        `UPDATE product_batches
         SET current_temp_c = ?, thaw_detected = 1, compliance_status = 'non_compliant', last_compliance_check_at = NOW()
         WHERE id = ?`,
        [Number(temperature_c), batch_id]
      );
    } else if (isViolation) {
      await db.query(
        `UPDATE product_batches
         SET current_temp_c = ?, compliance_status = ?, last_compliance_check_at = NOW()
         WHERE id = ?`,
        [Number(temperature_c), tempCheck.status, batch_id]
      );
    } else {
      await db.query(
        `UPDATE product_batches
         SET current_temp_c = ?,
             compliance_status = CASE WHEN thaw_detected = 1 THEN 'non_compliant' WHEN hygiene_status = 'passed' THEN 'compliant' ELSE 'hygiene_pending' END,
             last_compliance_check_at = NOW()
         WHERE id = ?`,
        [Number(temperature_c), batch_id]
      );
    }
    updatedPrediction = await recalculateBatchRisk(batch_id, { emitAlerts: true });
  }

  if (isViolation) {
    await logAudit({
      userId: req.user.id,
      action: tempCheck.isFrozenBreach ? 'FROZEN_TEMP_VIOLATION' : 'TEMPERATURE_VIOLATION',
      entityType: batch_id ? 'product_batch' : 'warehouse',
      entityId: batch_id ? Number(batch_id) : resolvedWarehouseId,
      details: { temperature_c: Number(temperature_c), safe_min_c: safeMin, safe_max_c: safeMax, deviation_c: deviation, is_frozen: Boolean(isFrozen) },
      ipAddress: req.ip,
    });
    await createNotification({
      targetRole: 'warehouse_manager',
      type: 'temperature_alert',
      severity: 'danger',
      title: tempCheck.isFrozenBreach ? `FROZEN BREACH (>-18°C): ${label}` : `Temperature Violation: ${label}`,
      message: tempCheck.isFrozenBreach
        ? `Frozen product reached ${temperature_c}°C (must remain ≤ -18°C). Do NOT refreeze without authorized review.`
        : `Recorded ${temperature_c}°C (safe range: ${safeMin}°C – ${safeMax}°C, deviation ${deviation}°C). Immediate inspection advised.`,
      relatedEntityType: batch_id ? 'product_batch' : 'warehouse',
      relatedEntityId: batch_id ? Number(batch_id) : resolvedWarehouseId,
    });
    await createNotification({
      targetRole: 'admin',
      type: 'temperature_alert',
      severity: 'danger',
      title: `Temperature Alert: ${label}`,
      message: `Cold-chain excursion of ${deviation}°C detected (${temperature_c}°C).`,
      relatedEntityType: batch_id ? 'product_batch' : 'warehouse',
      relatedEntityId: batch_id ? Number(batch_id) : resolvedWarehouseId,
    });
  }

  const created = await db.query(
    `SELECT t.*, b.batch_code, p.name AS product_name, w.name AS warehouse_name, w.code AS warehouse_code
     FROM temperature_logs t
     LEFT JOIN product_batches b ON b.id = t.batch_id
     LEFT JOIN products p ON p.id = b.product_id
     LEFT JOIN warehouses w ON w.id = t.warehouse_id
     WHERE t.id = ?`,
    [result.insertId]
  );

  if (created[0]) {
    broadcastTemperatureReading({
      ...created[0],
      is_violation: Boolean(isViolation),
      deviation_c: deviation,
    });
  }

  res.status(201).json({
    success: true,
    message: isViolation
      ? `Temperature logged with VIOLATION (${deviation}°C outside safe range)`
      : 'Temperature logged within safe range',
    data: {
      log: created[0],
      is_violation: isViolation,
      deviation_c: deviation,
      prediction: updatedPrediction,
    },
  });
});

const simulateTemperatures = asyncHandler(async (req, res) => {
  const { batch_id, simulate_spike = false } = req.body;

  let targets;
  if (batch_id) {
    targets = await db.query(
      `SELECT b.*, p.name AS product_name FROM product_batches b
       JOIN products p ON p.id = b.product_id
       WHERE b.id = ? AND b.batch_status NOT IN ('disposed', 'sold_out')`,
      [batch_id]
    );
  } else {
    targets = await db.query(
      `SELECT b.*, p.name AS product_name FROM product_batches b
       JOIN products p ON p.id = b.product_id
       WHERE b.batch_status NOT IN ('disposed', 'sold_out')`
    );
  }

  if (!targets.length) {
    throw new AppError('No active batches found to simulate readings for', 404);
  }

  const results = [];
  for (const batch of targets) {
    const reading = generateSimulatedReading({
      minTemp: batch.required_min_temp_c,
      maxTemp: batch.required_max_temp_c,
      simulateSpike: Boolean(simulate_spike),
    });

    const { isViolation, deviation } = getTemperatureDeviation(
      reading.temperature_c,
      batch.required_min_temp_c,
      batch.required_max_temp_c
    );

    const ins = await db.query(
      `INSERT INTO temperature_logs
         (batch_id, warehouse_id, source, temperature_c, humidity_percent, safe_min_c, safe_max_c, is_violation, deviation_c, recorded_by, recorded_at)
       VALUES (?, ?, 'simulator', ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        batch.id,
        batch.warehouse_id,
        reading.temperature_c,
        reading.humidity_percent,
        batch.required_min_temp_c,
        batch.required_max_temp_c,
        isViolation ? 1 : 0,
        deviation,
        req.user.id,
      ]
    );

    await db.query('UPDATE product_batches SET current_temp_c = ? WHERE id = ?', [reading.temperature_c, batch.id]);
    if (batch.warehouse_id) {
      await db.query('UPDATE warehouses SET current_temp_c = ? WHERE id = ?', [reading.temperature_c, batch.warehouse_id]);
    }

    if (isViolation) {
      await createNotification({
        targetRole: 'warehouse_manager',
        type: 'temperature_alert',
        severity: 'danger',
        title: `Simulated Temp Alert: ${batch.product_name} (${batch.batch_code})`,
        message: `Sensor reported ${reading.temperature_c}°C (safe: ${batch.required_min_temp_c}°C–${batch.required_max_temp_c}°C).`,
        relatedEntityType: 'product_batch',
        relatedEntityId: batch.id,
      });
    }

    const prediction = await recalculateBatchRisk(batch.id, { emitAlerts: true });
    const readingPayload = {
      id: ins.insertId,
      batch_id: batch.id,
      batch_code: batch.batch_code,
      product_name: batch.product_name,
      warehouse_id: batch.warehouse_id,
      source: 'simulator',
      temperature_c: reading.temperature_c,
      humidity_percent: reading.humidity_percent,
      safe_min_c: batch.required_min_temp_c,
      safe_max_c: batch.required_max_temp_c,
      is_violation: isViolation,
      deviation_c: deviation,
      risk_score: prediction?.total_risk_score,
      risk_level: prediction?.risk_level,
      recorded_at: new Date().toISOString(),
    };
    broadcastTemperatureReading(readingPayload);
    results.push(readingPayload);
  }

  res.status(201).json({
    success: true,
    message: `Simulated ${results.length} temperature reading(s)`,
    data: results,
  });
});

module.exports = { listTemperatureLogs, recordTemperature, simulateTemperatures };
