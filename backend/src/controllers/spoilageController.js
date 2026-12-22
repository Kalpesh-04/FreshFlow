const db = require('../config/db');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { recalculateBatchRisk, calculateSpoilageRisk } = require('../services/spoilageService');

const listPredictions = asyncHandler(async (req, res) => {
  const { risk_level } = req.query;
  const conditions = ["b.batch_status NOT IN ('disposed', 'sold_out')"];
  const params = [];

  if (risk_level) {
    conditions.push('b.risk_level = ?');
    params.push(risk_level);
  }

  const rows = await db.query(
    `SELECT b.id AS batch_id, b.batch_code, b.quantity_kg, b.remaining_qty_kg,
       b.harvest_date, b.expiry_date, b.required_min_temp_c, b.required_max_temp_c,
       b.current_temp_c, b.storage_location, b.batch_status, b.warehouse_status,
       b.risk_score, b.risk_level, b.recommended_action,
       p.name AS product_name, p.category AS product_category,
       w.name AS warehouse_name,
       DATEDIFF(b.expiry_date, CURDATE()) AS days_to_expiry,
       sp.expiry_risk_score, sp.temperature_risk_score, sp.delay_risk_score,
       sp.storage_duration_risk_score, sp.max_temp_deviation_c, sp.transport_delay_hours,
       sp.storage_days, sp.explanation, sp.predicted_at
     FROM product_batches b
     JOIN products p ON p.id = b.product_id
     LEFT JOIN warehouses w ON w.id = b.warehouse_id
     LEFT JOIN spoilage_predictions sp ON sp.id = (
       SELECT sp2.id FROM spoilage_predictions sp2
       WHERE sp2.batch_id = b.id
       ORDER BY sp2.predicted_at DESC, sp2.id DESC
       LIMIT 1
     )
     WHERE ${conditions.join(' AND ')}
     ORDER BY b.risk_score DESC`,
    params
  );

  // Summary counts
  const summary = {
    safe: 0,
    monitor: 0,
    near_expiry: 0,
    high_risk: 0,
    total: rows.length,
  };
  for (const r of rows) {
    if (summary[r.risk_level] !== undefined) summary[r.risk_level] += 1;
  }

  res.json({ success: true, data: { summary, items: rows } });
});

const recalculateBatch = asyncHandler(async (req, res) => {
  const result = await recalculateBatchRisk(req.params.batchId, { emitAlerts: true });
  if (!result) throw new AppError('Product batch not found', 404);
  res.json({ success: true, message: 'Spoilage risk recalculated', data: result });
});

const recalculateAll = asyncHandler(async (_req, res) => {
  const batches = await db.query(
    "SELECT id FROM product_batches WHERE batch_status NOT IN ('disposed', 'sold_out')"
  );
  const results = [];
  for (const b of batches) {
    const pred = await recalculateBatchRisk(b.id, { emitAlerts: true });
    if (pred) results.push(pred);
  }
  res.json({
    success: true,
    message: `Recalculated spoilage risk for ${results.length} active batch(es)`,
    data: results,
  });
});

// Pure what-if preview endpoint for live demo / viva explanation
const previewRisk = asyncHandler(async (req, res) => {
  const result = calculateSpoilageRisk(req.body);
  res.json({ success: true, data: result });
});

module.exports = { listPredictions, recalculateBatch, recalculateAll, previewRisk };
