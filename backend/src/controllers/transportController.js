const db = require('../config/db');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { getTemperatureDeviation, recalculateBatchRisk } = require('../services/spoilageService');
const { createNotification } = require('../services/notificationService');
const { generateSimulatedReading } = require('../services/simulatorService');
const { logAudit } = require('../services/auditService');
const { broadcastTemperatureReading } = require('../services/realtimeService');

function genOrderCode() {
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `TRN-${rand}`;
}

const listTransportOrders = asyncHandler(async (req, res) => {
  const { status, batch_id } = req.query;
  const conditions = [];
  const params = [];

  if (req.user.role === 'transporter') {
    conditions.push('t.transporter_id = ?');
    params.push(req.user.id);
  } else if (req.user.role === 'supplier') {
    conditions.push('b.supplier_id = ?');
    params.push(req.user.id);
  }

  if (status) {
    conditions.push('t.status = ?');
    params.push(status);
  }
  if (batch_id) {
    conditions.push('t.batch_id = ?');
    params.push(batch_id);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await db.query(
    `SELECT t.*,
       b.batch_code, b.quantity_kg, b.required_min_temp_c, b.required_max_temp_c, b.risk_level, b.risk_score,
       p.name AS product_name,
       v.vehicle_number, v.vehicle_type, v.driver_name, v.driver_phone,
       u.full_name AS transporter_name
     FROM transport_orders t
     JOIN product_batches b ON b.id = t.batch_id
     JOIN products p ON p.id = b.product_id
     LEFT JOIN vehicles v ON v.id = t.vehicle_id
     LEFT JOIN users u ON u.id = t.transporter_id
     ${where}
     ORDER BY t.created_at DESC`,
    params
  );

  res.json({ success: true, data: rows });
});

const createTransportOrder = asyncHandler(async (req, res) => {
  const { batch_id, vehicle_id, transporter_id, origin, destination, scheduled_pickup, scheduled_delivery, notes } = req.body;

  const batches = await db.query('SELECT * FROM product_batches WHERE id = ?', [batch_id]);
  if (!batches.length) throw new AppError('Product batch not found', 404);
  const batch = batches[0];

  let resolvedTransporterId = transporter_id || (req.user.role === 'transporter' ? req.user.id : null);
  if (vehicle_id) {
    const vehicles = await db.query('SELECT * FROM vehicles WHERE id = ?', [vehicle_id]);
    if (!vehicles.length) throw new AppError('Vehicle not found', 404);
    if (!resolvedTransporterId) resolvedTransporterId = vehicles[0].transporter_id;
  }

  const orderCode = genOrderCode();
  const result = await db.query(
    `INSERT INTO transport_orders
       (order_code, batch_id, vehicle_id, transporter_id, origin, destination,
        scheduled_pickup, scheduled_delivery, current_temp_c, status, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'assigned', ?)`,
    [
      orderCode,
      batch_id,
      vehicle_id || null,
      resolvedTransporterId,
      origin,
      destination,
      scheduled_pickup,
      scheduled_delivery,
      batch.current_temp_c,
      notes || null,
    ]
  );

  await createNotification({
    userId: resolvedTransporterId,
    targetRole: 'transporter',
    type: 'system',
    severity: 'info',
    title: `New Delivery Assigned: ${orderCode}`,
    message: `Pickup from ${origin} to ${destination} for batch ${batch.batch_code}.`,
    relatedEntityType: 'transport_order',
    relatedEntityId: result.insertId,
  });

  await logAudit({
    userId: req.user.id,
    action: 'TRANSPORT_CREATED',
    entityType: 'transport_order',
    entityId: result.insertId,
    details: { order_code: orderCode, batch_id, origin, destination },
    ipAddress: req.ip,
  });

  const created = await db.query('SELECT * FROM transport_orders WHERE id = ?', [result.insertId]);
  res.status(201).json({ success: true, message: 'Transport order created', data: created[0] });
});

const updateTransportStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status, delay_hours, delay_reason, current_temp_c, notes } = req.body;

  const rows = await db.query(
    `SELECT t.*, b.batch_code, b.supplier_id, b.required_min_temp_c, b.required_max_temp_c, b.warehouse_id, p.name AS product_name
     FROM transport_orders t
     JOIN product_batches b ON b.id = t.batch_id
     JOIN products p ON p.id = b.product_id
     WHERE t.id = ?`,
    [id]
  );
  if (!rows.length) throw new AppError('Transport order not found', 404);
  const order = rows[0];

  if (req.user.role === 'transporter' && Number(order.transporter_id) !== Number(req.user.id)) {
    throw new AppError('You are not authorized to access this resource', 403);
  }

  const newStatus = status || order.status;
  const newDelay = delay_hours !== undefined ? Number(delay_hours) : order.delay_hours;
  const actualPickup =
    newStatus === 'picked_up' || (newStatus === 'in_transit' && !order.actual_pickup)
      ? 'NOW()'
      : null;
  const actualDelivery = newStatus === 'delivered' ? 'NOW()' : null;

  await db.query(
    `UPDATE transport_orders
     SET status = ?,
         delay_hours = ?,
         delay_reason = COALESCE(?, delay_reason),
         current_temp_c = COALESCE(?, current_temp_c),
         notes = COALESCE(?, notes),
         actual_pickup = ${actualPickup ? 'COALESCE(actual_pickup, NOW())' : 'actual_pickup'},
         actual_delivery = ${actualDelivery ? 'COALESCE(actual_delivery, NOW())' : 'actual_delivery'}
     WHERE id = ?`,
    [newStatus, newDelay, delay_reason ?? null, current_temp_c ?? null, notes ?? null, id]
  );

  // Sync vehicle and batch statuses
  if (order.vehicle_id) {
    if (newStatus === 'picked_up' || newStatus === 'in_transit' || newStatus === 'delayed') {
      await db.query("UPDATE vehicles SET status = 'in_transit', current_temp_c = COALESCE(?, current_temp_c) WHERE id = ?", [current_temp_c ?? null, order.vehicle_id]);
    } else if (newStatus === 'delivered' || newStatus === 'cancelled') {
      await db.query("UPDATE vehicles SET status = 'available' WHERE id = ?", [order.vehicle_id]);
    }
  }

  if (newStatus === 'picked_up' || newStatus === 'in_transit' || newStatus === 'delayed') {
    await db.query("UPDATE product_batches SET batch_status = 'in_transit' WHERE id = ? AND batch_status = 'harvested'", [order.batch_id]);
  }

  // Record in-transit temperature if provided
  if (current_temp_c !== undefined && current_temp_c !== null) {
    const { isViolation, deviation } = getTemperatureDeviation(
      current_temp_c,
      order.required_min_temp_c,
      order.required_max_temp_c
    );
    await db.query(
      `INSERT INTO temperature_logs
         (batch_id, warehouse_id, source, temperature_c, safe_min_c, safe_max_c, is_violation, deviation_c, recorded_by, recorded_at)
       VALUES (?, ?, 'transport_sensor', ?, ?, ?, ?, ?, ?, NOW())`,
      [order.batch_id, order.warehouse_id, Number(current_temp_c), order.required_min_temp_c, order.required_max_temp_c, isViolation ? 1 : 0, deviation, req.user.id]
    );
    await db.query('UPDATE product_batches SET current_temp_c = ? WHERE id = ?', [Number(current_temp_c), order.batch_id]);
    if (isViolation) {
      await createNotification({
        targetRole: 'admin',
        type: 'temperature_alert',
        severity: 'danger',
        title: `In-Transit Temp Alert: ${order.order_code}`,
        message: `${order.product_name} (${order.batch_code}) hit ${current_temp_c}°C during transit (deviation ${deviation}°C).`,
        relatedEntityType: 'transport_order',
        relatedEntityId: Number(id),
      });
    }
  }

  // Delay notification
  if (newDelay > 0 && (newStatus === 'delayed' || newDelay > order.delay_hours)) {
    await createNotification({
      targetRole: 'warehouse_manager',
      type: 'delivery_delay',
      severity: 'warning',
      title: `Delivery Delay: ${order.order_code} (${newDelay}h)`,
      message: `${order.product_name} (${order.batch_code}) is delayed by ${newDelay} hour(s). ${delay_reason || ''}`.trim(),
      relatedEntityType: 'transport_order',
      relatedEntityId: Number(id),
    });
    await createNotification({
      userId: order.supplier_id,
      targetRole: 'supplier',
      type: 'delivery_delay',
      severity: 'warning',
      title: `Delivery Delayed: ${order.order_code}`,
      message: `Your batch ${order.batch_code} has a reported transit delay of ${newDelay} hour(s).`,
      relatedEntityType: 'transport_order',
      relatedEntityId: Number(id),
    });
  }

  await recalculateBatchRisk(order.batch_id, { emitAlerts: true });
  await logAudit({
    userId: req.user.id,
    action: 'TRANSPORT_STATUS_UPDATED',
    entityType: 'transport_order',
    entityId: Number(id),
    details: { status: newStatus, delay_hours: newDelay, current_temp_c },
    ipAddress: req.ip,
  });

  const updated = await db.query('SELECT * FROM transport_orders WHERE id = ?', [id]);
  res.json({ success: true, message: 'Transport order updated', data: updated[0] });
});

const simulateTransitTemperature = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { simulate_spike = false } = req.body;

  const rows = await db.query(
    `SELECT t.*, b.batch_code, b.required_min_temp_c, b.required_max_temp_c, b.warehouse_id, p.name AS product_name
     FROM transport_orders t
     JOIN product_batches b ON b.id = t.batch_id
     JOIN products p ON p.id = b.product_id
     WHERE t.id = ?`,
    [id]
  );
  if (!rows.length) throw new AppError('Transport order not found', 404);
  const order = rows[0];

  if (req.user.role === 'transporter' && Number(order.transporter_id) !== Number(req.user.id)) {
    throw new AppError('You are not authorized to access this resource', 403);
  }

  const reading = generateSimulatedReading({
    minTemp: order.required_min_temp_c,
    maxTemp: order.required_max_temp_c,
    simulateSpike: Boolean(simulate_spike),
  });
  const { isViolation, deviation } = getTemperatureDeviation(
    reading.temperature_c,
    order.required_min_temp_c,
    order.required_max_temp_c
  );

  await db.query('UPDATE transport_orders SET current_temp_c = ? WHERE id = ?', [reading.temperature_c, id]);
  if (order.vehicle_id) {
    await db.query('UPDATE vehicles SET current_temp_c = ? WHERE id = ?', [reading.temperature_c, order.vehicle_id]);
  }
  await db.query('UPDATE product_batches SET current_temp_c = ? WHERE id = ?', [reading.temperature_c, order.batch_id]);

  const ins = await db.query(
    `INSERT INTO temperature_logs
       (batch_id, warehouse_id, source, temperature_c, humidity_percent, safe_min_c, safe_max_c, is_violation, deviation_c, recorded_by, recorded_at)
     VALUES (?, ?, 'transport_sensor', ?, ?, ?, ?, ?, ?, ?, NOW())`,
    [
      order.batch_id,
      order.warehouse_id,
      reading.temperature_c,
      reading.humidity_percent,
      order.required_min_temp_c,
      order.required_max_temp_c,
      isViolation ? 1 : 0,
      deviation,
      req.user.id,
    ]
  );

  broadcastTemperatureReading({
    id: ins.insertId,
    batch_id: order.batch_id,
    batch_code: order.batch_code,
    product_name: order.product_name,
    warehouse_id: order.warehouse_id,
    source: 'transport_sensor',
    temperature_c: reading.temperature_c,
    humidity_percent: reading.humidity_percent,
    safe_min_c: order.required_min_temp_c,
    safe_max_c: order.required_max_temp_c,
    is_violation: isViolation,
    deviation_c: deviation,
    recorded_at: new Date().toISOString(),
  });

  if (isViolation) {
    await createNotification({
      targetRole: 'admin',
      type: 'temperature_alert',
      severity: 'danger',
      title: `Transit Thermal Excursion: ${order.order_code}`,
      message: `${order.product_name} reached ${reading.temperature_c}°C (safe: ${order.required_min_temp_c}°C–${order.required_max_temp_c}°C).`,
      relatedEntityType: 'transport_order',
      relatedEntityId: Number(id),
    });
  }

  const prediction = await recalculateBatchRisk(order.batch_id, { emitAlerts: true });
  res.json({
    success: true,
    message: isViolation
      ? `Simulated ${reading.temperature_c}°C — VIOLATION detected!`
      : `Simulated ${reading.temperature_c}°C — within safe range`,
    data: { reading, is_violation: isViolation, deviation_c: deviation, prediction },
  });
});

module.exports = { listTransportOrders, createTransportOrder, updateTransportStatus, simulateTransitTemperature };
