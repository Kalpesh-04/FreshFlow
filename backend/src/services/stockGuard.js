const db = require('../config/db');
const { AppError } = require('../middleware/errorHandler');

function toDateOnly(value) {
  if (!value) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
}

function isDatePast(value) {
  const d = toDateOnly(value);
  if (!d) return false;
  return d < getTodayDateString();
}

/**
 * Throws 400 if a product batch is expired, marked for disposal, closed, or out of stock.
 */
function assertBatchSafeForRedistribution(batch) {
  if (!batch) {
    throw new AppError('Product batch not found', 404);
  }
  const today = getTodayDateString();
  const exp = toDateOnly(batch.expiry_date);
  if (
    (exp && exp <= today) ||
    batch.recommended_action === 'disposal' ||
    ['disposed', 'sold_out', 'donated'].includes(batch.batch_status) ||
    Number(batch.remaining_qty_kg) <= 0
  ) {
    throw new AppError('Expired or disposal-marked food cannot be sold or donated', 400);
  }
}

/**
 * Recomputes and persists reserved_qty_kg and available_qty_kg on product_batches
 * inside the active locked transaction.
 */
async function syncBatchReservations(conn, batchId, updatedBy = null) {
  const { totalReserved, reservedDonations } = await getReservedQuantities(conn, batchId);
  await conn.execute(
    `UPDATE product_batches
     SET reserved_qty_kg = ?,
         available_qty_kg = GREATEST(0, remaining_qty_kg - ?),
         approved_donation_qty_kg = ?,
         updated_by = COALESCE(?, updated_by)
     WHERE id = ?`,
    [totalReserved, totalReserved, reservedDonations, updatedBy, batchId]
  );
  return { totalReserved, reservedDonations };
}

/**
 * Computes stock currently reserved by active discount listings
 * and open donation requests (pending / approved / scheduled).
 * Runs against the provided transaction connection.
 */
async function getReservedQuantities(conn, batchId, { excludeDiscountId = null, excludeDonationId = null } = {}) {
  // Use locking read (FOR UPDATE) so REPEATABLE READ transactions never read a stale MVCC snapshot.
  const discSql = excludeDiscountId
    ? `SELECT COALESCE(SUM(GREATEST(0, quantity_kg - sold_quantity_kg)), 0) AS qty
       FROM discount_listings WHERE batch_id = ? AND status = 'active' AND id != ? FOR UPDATE`
    : `SELECT COALESCE(SUM(GREATEST(0, quantity_kg - sold_quantity_kg)), 0) AS qty
       FROM discount_listings WHERE batch_id = ? AND status = 'active' FOR UPDATE`;
  const discParams = excludeDiscountId ? [batchId, excludeDiscountId] : [batchId];
  const [discRows] = await conn.execute(discSql, discParams);

  const donSql = excludeDonationId
    ? `SELECT COALESCE(SUM(COALESCE(approved_qty_kg, requested_qty_kg)), 0) AS qty
       FROM donation_requests WHERE batch_id = ? AND status IN ('pending', 'approved', 'scheduled') AND id != ? FOR UPDATE`
    : `SELECT COALESCE(SUM(COALESCE(approved_qty_kg, requested_qty_kg)), 0) AS qty
       FROM donation_requests WHERE batch_id = ? AND status IN ('pending', 'approved', 'scheduled') FOR UPDATE`;
  const donParams = excludeDonationId ? [batchId, excludeDonationId] : [batchId];
  const [donRows] = await conn.execute(donSql, donParams);

  const reservedDiscounts = Number(discRows[0]?.qty || 0);
  const reservedDonations = Number(donRows[0]?.qty || 0);

  return {
    reservedDiscounts,
    reservedDonations,
    totalReserved: Math.round((reservedDiscounts + reservedDonations) * 100) / 100,
  };
}

/**
 * Runs an async callback inside a MySQL InnoDB transaction with automatic rollback on error.
 */
async function withTransaction(fn) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    try {
      await conn.rollback();
    } catch {
      // Ignore rollback errors after fatal connection loss
    }
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = {
  isDatePast,
  toDateOnly,
  getTodayDateString,
  assertBatchSafeForRedistribution,
  getReservedQuantities,
  syncBatchReservations,
  withTransaction,
};
