const db = require('../config/db');
const { createNotification } = require('./notificationService');

const DAY_MS = 24 * 60 * 60 * 1000;

function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Number(value) || 0));
}

function round2(value) {
  return Math.round(Number(value) * 100) / 100;
}

function daysBetween(fromDate, toDate) {
  const start = new Date(fromDate);
  const end = new Date(toDate);
  const startUtc = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  const endUtc = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  return Math.round((endUtc - startUtc) / DAY_MS);
}

/**
 * Pure spoilage risk calculation function (unit-testable with no DB).
 * Factors & weights:
 *  - Expiry risk:           40%
 *  - Temperature risk:      30%
 *  - Transport delay risk:  15%
 *  - Storage duration risk: 15%
 */
function calculateSpoilageRisk({
  harvestDate,
  expiryDate,
  requiredMinTemp = 2,
  requiredMaxTemp = 8,
  currentTemp = null,
  maxObservedTempDeviation = 0,
  violationCount = 0,
  transportDelayHours = 0,
  referenceDate = new Date(),
}) {
  const totalShelfLife = Math.max(1, daysBetween(harvestDate, expiryDate));
  const daysToExpiry = daysBetween(referenceDate, expiryDate);
  const storageDays = Math.max(0, daysBetween(harvestDate, referenceDate));

  // 1. Expiry risk (0–100)
  let expiryRisk = 0;
  if (daysToExpiry <= 0) {
    expiryRisk = 100;
  } else {
    const remainingRatio = daysToExpiry / totalShelfLife;
    expiryRisk = clamp((1 - remainingRatio) * 100);
    if (daysToExpiry === 1) expiryRisk = Math.max(expiryRisk, 92);
    else if (daysToExpiry === 2) expiryRisk = Math.max(expiryRisk, 80);
    else if (daysToExpiry <= 3) expiryRisk = Math.max(expiryRisk, 68);
  }

  // 2. Temperature risk (0–100)
  let currentDeviation = 0;
  if (currentTemp !== null && currentTemp !== undefined && !Number.isNaN(Number(currentTemp))) {
    const t = Number(currentTemp);
    if (t < Number(requiredMinTemp)) currentDeviation = Number(requiredMinTemp) - t;
    else if (t > Number(requiredMaxTemp)) currentDeviation = t - Number(requiredMaxTemp);
  }
  const effectiveDeviation = Math.max(currentDeviation, Number(maxObservedTempDeviation) || 0);
  const violationPenalty = Math.min(25, (Number(violationCount) || 0) * 6);
  const tempRisk = clamp(effectiveDeviation * 16 + violationPenalty);

  // 3. Transport delay risk (0–100)
  const delayHours = Math.max(0, Number(transportDelayHours) || 0);
  let delayRisk = 0;
  if (delayHours > 0) {
    delayRisk = clamp(delayHours * 14);
  }

  // 4. Storage duration risk (0–100)
  const storageRatio = storageDays / totalShelfLife;
  const storageDurationRisk = clamp(storageRatio * 100);

  // Weighted total risk score
  let totalRisk = round2(
    clamp(
      expiryRisk * 0.40 +
        tempRisk * 0.30 +
        delayRisk * 0.15 +
        storageDurationRisk * 0.15
    )
  );

  // Critical expiry overrides: expired OR expiring today is ALWAYS 100% high_risk disposal.
  if (daysToExpiry <= 0) {
    totalRisk = 100;
  }

  // Risk band mapping
  let riskLevel = 'safe';
  if (totalRisk >= 81) riskLevel = 'high_risk';
  else if (totalRisk >= 61) riskLevel = 'near_expiry';
  else if (totalRisk >= 31) riskLevel = 'monitor';

  // Recommended action logic
  let recommendedAction = 'normal_sale';
  if (daysToExpiry <= 0 || totalRisk >= 93) {
    recommendedAction = 'disposal';
  } else if (daysToExpiry <= 2) {
    // Within 2 days of expiry: never allow normal sale
    if (currentDeviation >= 3) {
      recommendedAction = 'disposal';
    } else if (riskLevel === 'high_risk') {
      recommendedAction = 'ngo_donation';
    } else {
      recommendedAction = 'discount_sale';
    }
  } else if (riskLevel === 'high_risk') {
    recommendedAction = currentDeviation >= 3 ? 'temperature_correction' : 'discount_sale';
  } else if (riskLevel === 'near_expiry') {
    recommendedAction = currentDeviation >= 2.5 ? 'temperature_correction' : 'discount_sale';
  } else if (riskLevel === 'monitor') {
    recommendedAction = currentDeviation >= 1.5 ? 'temperature_correction' : 'normal_sale';
  }

  const reasons = [];
  if (daysToExpiry < 0) reasons.push(`Expired ${Math.abs(daysToExpiry)} day(s) ago`);
  else if (daysToExpiry === 0) reasons.push('Expires today');
  else reasons.push(`${daysToExpiry} day(s) remaining before expiry`);

  if (effectiveDeviation > 0) {
    reasons.push(`Max temp deviation ${round2(effectiveDeviation)}°C outside [${requiredMinTemp}°C, ${requiredMaxTemp}°C]`);
  } else {
    reasons.push('Temperature maintained within safe range');
  }

  if (delayHours > 0) reasons.push(`Transport delayed by ${round2(delayHours)} hour(s)`);
  reasons.push(`Stored for ${storageDays} of ${totalShelfLife} shelf-life days`);

  return {
    expiry_risk_score: round2(expiryRisk),
    temperature_risk_score: round2(tempRisk),
    delay_risk_score: round2(delayRisk),
    storage_duration_risk_score: round2(storageDurationRisk),
    total_risk_score: totalRisk,
    risk_level: riskLevel,
    recommended_action: recommendedAction,
    days_to_expiry: daysToExpiry,
    storage_days: storageDays,
    max_temp_deviation_c: round2(effectiveDeviation),
    transport_delay_hours: round2(delayHours),
    prediction_engine: 'rule_engine_v1',
    explanation: reasons.join('. ') + '.',
  };
}

function getTemperatureDeviation(temp, minTemp, maxTemp) {
  const t = Number(temp);
  const min = Number(minTemp);
  const max = Number(maxTemp);
  if (t < min) return { isViolation: true, deviation: round2(min - t) };
  if (t > max) return { isViolation: true, deviation: round2(t - max) };
  return { isViolation: false, deviation: 0 };
}

/**
 * Recalculates spoilage risk for a batch using live DB data,
 * persists a new row in spoilage_predictions, updates product_batches,
 * and emits relevant notifications.
 */
async function recalculateBatchRisk(batchId, { emitAlerts = true, referenceDate = new Date() } = {}) {
  const rows = await db.query(
    `SELECT b.*, p.name AS product_name
     FROM product_batches b
     JOIN products p ON p.id = b.product_id
     WHERE b.id = ?`,
    [batchId]
  );
  if (!rows || rows.length === 0) return null;
  const batch = rows[0];

  const tempStats = await db.query(
    `SELECT
       COALESCE(MAX(ABS(deviation_c)), 0) AS max_deviation,
       COALESCE(SUM(CASE WHEN is_violation = 1 THEN 1 ELSE 0 END), 0) AS violation_count
     FROM temperature_logs
     WHERE batch_id = ?`,
    [batchId]
  );

  const delayStats = await db.query(
    `SELECT COALESCE(MAX(delay_hours), 0) AS max_delay
     FROM transport_orders
     WHERE batch_id = ?`,
    [batchId]
  );

  const prediction = calculateSpoilageRisk({
    harvestDate: batch.harvest_date,
    expiryDate: batch.expiry_date,
    requiredMinTemp: batch.required_min_temp_c,
    requiredMaxTemp: batch.required_max_temp_c,
    currentTemp: batch.current_temp_c,
    maxObservedTempDeviation: tempStats[0]?.max_deviation || 0,
    violationCount: tempStats[0]?.violation_count || 0,
    transportDelayHours: delayStats[0]?.max_delay || 0,
    referenceDate,
  });

  const insertResult = await db.query(
    `INSERT INTO spoilage_predictions
       (batch_id, expiry_risk_score, temperature_risk_score, delay_risk_score,
        storage_duration_risk_score, total_risk_score, risk_level, recommended_action,
        days_to_expiry, storage_days, max_temp_deviation_c, transport_delay_hours,
        prediction_engine, explanation)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      batchId,
      prediction.expiry_risk_score,
      prediction.temperature_risk_score,
      prediction.delay_risk_score,
      prediction.storage_duration_risk_score,
      prediction.total_risk_score,
      prediction.risk_level,
      prediction.recommended_action,
      prediction.days_to_expiry,
      prediction.storage_days,
      prediction.max_temp_deviation_c,
      prediction.transport_delay_hours,
      prediction.prediction_engine,
      prediction.explanation,
    ]
  );

  await db.query(
    `UPDATE product_batches
     SET risk_score = ?, risk_level = ?, recommended_action = ?
     WHERE id = ?`,
    [prediction.total_risk_score, prediction.risk_level, prediction.recommended_action, batchId]
  );

  if (emitAlerts && batch.batch_status !== 'disposed' && batch.batch_status !== 'sold_out') {
    const previousLevel = batch.risk_level;
    if (prediction.risk_level === 'high_risk' && previousLevel !== 'high_risk') {
      await createNotification({
        targetRole: 'admin',
        type: 'high_risk',
        severity: 'danger',
        title: `High Spoilage Risk: ${batch.product_name} (${batch.batch_code})`,
        message: `Risk score reached ${prediction.total_risk_score}%. Recommended action: ${prediction.recommended_action.replace(/_/g, ' ')}.`,
        relatedEntityType: 'product_batch',
        relatedEntityId: batchId,
      });
      await createNotification({
        targetRole: 'ngo',
        type: 'high_risk',
        severity: 'warning',
        title: `Potential Donation Available: ${batch.product_name}`,
        message: `Batch ${batch.batch_code} (${batch.remaining_qty_kg} kg) is marked high-risk and may be available for NGO redistribution.`,
        relatedEntityType: 'product_batch',
        relatedEntityId: batchId,
      });
    } else if (prediction.risk_level === 'near_expiry' && previousLevel !== 'near_expiry') {
      await createNotification({
        targetRole: 'retailer',
        type: 'near_expiry',
        severity: 'warning',
        title: `Near Expiry Alert: ${batch.product_name} (${batch.batch_code})`,
        message: `Expires in ${Math.max(0, prediction.days_to_expiry)} day(s). Risk score: ${prediction.total_risk_score}%. Consider creating a discount listing.`,
        relatedEntityType: 'product_batch',
        relatedEntityId: batchId,
      });
    }
  }

  return { id: insertResult.insertId, batch_id: Number(batchId), ...prediction };
}

module.exports = {
  calculateSpoilageRisk,
  getTemperatureDeviation,
  recalculateBatchRisk,
  daysBetween,
};
