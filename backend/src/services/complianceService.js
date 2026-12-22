const db = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const { toDateOnly, getTodayDateString } = require('./stockGuard');

const FROZEN_MAX_TEMP_C = -18;

const HYGIENE_FIELDS = [
  'storage_area_clean',
  'food_above_floor',
  'separated_from_chemicals',
  'raw_processed_separated',
  'rejected_returned_separated',
  'packaging_intact',
  'pest_control_completed',
  'cleaning_completed',
  'staff_hygiene_completed',
];

function validateProductTempSpec({ isFrozen = false, minTemp, maxTemp }) {
  if (minTemp === undefined || maxTemp === undefined || minTemp === '' || maxTemp === '') {
    throw new AppError('Valid minimum and maximum safe temperatures are required', 400);
  }
  const min = Number(minTemp);
  const max = Number(maxTemp);
  if (Number.isNaN(min) || Number.isNaN(max)) {
    throw new AppError('Temperature values must be numeric', 400);
  }
  if (min > max) {
    throw new AppError('Minimum temperature cannot exceed maximum temperature', 400);
  }
  if (Boolean(Number(isFrozen)) && max > FROZEN_MAX_TEMP_C) {
    throw new AppError(`Frozen products must have a maximum safe temperature of ${FROZEN_MAX_TEMP_C}°C or below`, 400);
  }
  return { min, max };
}

function assertFrozenReceivingTemp({ isFrozen, temperature }) {
  if (!Boolean(Number(isFrozen))) return;
  if (temperature === undefined || temperature === null || temperature === '' || Number.isNaN(Number(temperature))) {
    throw new AppError(`Frozen product receiving temperature is required and must be ${FROZEN_MAX_TEMP_C}°C or below`, 400);
  }
  if (Number(temperature) > FROZEN_MAX_TEMP_C) {
    throw new AppError(`Frozen product receiving temperature must be ${FROZEN_MAX_TEMP_C}°C or below (received ${temperature}°C)`, 400);
  }
}

/**
 * Evaluates product-specific temperature compliance against min_temp_c / max_temp_c
 * (and enforces <= -18°C strictly when is_frozen = 1).
 */
function checkTemperatureCompliance({ temperature, minTemp, maxTemp, isFrozen = false }) {
  const t = Number(temperature);
  const min = Number(minTemp);
  const effectiveMax = Boolean(Number(isFrozen)) ? Math.min(Number(maxTemp), FROZEN_MAX_TEMP_C) : Number(maxTemp);

  if (t < min) {
    return {
      isViolation: true,
      isFrozenBreach: false,
      deviation: Math.round((min - t) * 100) / 100,
      status: 'temperature_warning',
    };
  }
  if (t > effectiveMax) {
    const dev = Math.round((t - effectiveMax) * 100) / 100;
    const isFrozenBreach = Boolean(Number(isFrozen)) && t > FROZEN_MAX_TEMP_C;
    return {
      isViolation: true,
      isFrozenBreach,
      deviation: dev,
      status: isFrozenBreach || dev >= 2 ? 'non_compliant' : 'temperature_warning',
    };
  }
  return { isViolation: false, isFrozenBreach: false, deviation: 0, status: 'compliant' };
}

/**
 * Determines overall batch compliance_status using the 7 official statuses.
 */
function evaluateBatchCompliance({
  expiryDate,
  recommendedAction,
  warehouseStatus,
  batchStatus,
  currentTemp,
  minTemp,
  maxTemp,
  isFrozen = false,
  hygieneStatus = 'pending',
  thawDetected = false,
}) {
  const today = getTodayDateString();
  const exp = toDateOnly(expiryDate);

  if (warehouseStatus === 'rejected') return 'rejected';
  if (exp && exp <= today) return 'expired';
  if (recommendedAction === 'disposal' || batchStatus === 'disposed') return 'disposal_required';
  if (Boolean(Number(thawDetected))) return 'non_compliant';

  if (currentTemp !== null && currentTemp !== undefined) {
    const tempCheck = checkTemperatureCompliance({ temperature: currentTemp, minTemp, maxTemp, isFrozen });
    if (tempCheck.isViolation) return tempCheck.status;
  }

  if (hygieneStatus === 'failed') return 'non_compliant';
  if (hygieneStatus === 'pending') return 'hygiene_pending';
  return 'compliant';
}

/**
 * Recomputes FEFO (First Expire, First Out) priority across all active non-expired batches.
 */
async function recalculateFefoPriorities(conn = null) {
  const exec = (sql, params = []) => (conn ? conn.execute(sql, params) : db.query(sql, params).then((r) => [r]));

  // Reset expired / closed batches
  await exec(
    `UPDATE product_batches
     SET fefo_priority = NULL
     WHERE remaining_qty_kg <= 0
        OR expiry_date <= CURDATE()
        OR batch_status IN ('disposed', 'sold_out', 'donated')
        OR recommended_action = 'disposal'`
  );

  // Rank active edible batches by nearest expiry_date ASC, then id ASC
  const [rows] = await exec(
    `SELECT id FROM product_batches
     WHERE remaining_qty_kg > 0
       AND expiry_date > CURDATE()
       AND batch_status NOT IN ('disposed', 'sold_out', 'donated')
       AND recommended_action != 'disposal'
     ORDER BY expiry_date ASC, id ASC`
  );

  for (let i = 0; i < rows.length; i++) {
    await exec('UPDATE product_batches SET fefo_priority = ? WHERE id = ?', [i + 1, rows[i].id]);
  }
  return rows.length;
}

/**
 * Enforces FEFO during discount listing: blocks picking a later-expiry safe batch
 * of the same product if an earlier-expiry safe batch still has unreserved stock,
 * unless an authorized Admin explicitly supplies fefo_override + override_reason.
 */
async function assertFefoOrder({ conn, batch, user, fefoOverride = false, overrideReason = '' }) {
  const [earlierRows] = await conn.execute(
    `SELECT id, batch_code, expiry_date, remaining_qty_kg, reserved_qty_kg
     FROM product_batches
     WHERE product_id = ?
       AND id != ?
       AND remaining_qty_kg > reserved_qty_kg
       AND expiry_date > CURDATE()
       AND expiry_date < ?
       AND recommended_action != 'disposal'
       AND batch_status NOT IN ('disposed', 'sold_out', 'donated')
       AND compliance_status NOT IN ('expired', 'rejected', 'disposal_required', 'non_compliant')
     ORDER BY expiry_date ASC
     LIMIT 1`,
    [batch.product_id, batch.id, toDateOnly(batch.expiry_date)]
  );

  if (!earlierRows.length) return { overridden: false };

  const earlier = earlierRows[0];
  if (fefoOverride) {
    if (user.role !== 'admin') {
      throw new AppError('Only Admin is authorized to override FEFO order', 403);
    }
    if (!overrideReason || String(overrideReason).trim().length < 5) {
      throw new AppError('A reason (min. 5 characters) is required for a FEFO override', 400);
    }
    await conn.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
       VALUES (?, 'FEFO_OVERRIDE', 'product_batch', ?, ?)`,
      [
        user.id,
        batch.id,
        JSON.stringify({
          selected_batch: batch.batch_code,
          skipped_earlier_batch: earlier.batch_code,
          earlier_expiry: toDateOnly(earlier.expiry_date),
          reason: String(overrideReason).trim(),
        }),
      ]
    );
    return { overridden: true, skippedBatch: earlier.batch_code };
  }

  throw new AppError(
    `FEFO violation: earlier-expiry batch ${earlier.batch_code} (expires ${toDateOnly(earlier.expiry_date)}) must be used first`,
    400
  );
}

module.exports = {
  FROZEN_MAX_TEMP_C,
  HYGIENE_FIELDS,
  validateProductTempSpec,
  assertFrozenReceivingTemp,
  checkTemperatureCompliance,
  evaluateBatchCompliance,
  recalculateFefoPriorities,
  assertFefoOrder,
};
