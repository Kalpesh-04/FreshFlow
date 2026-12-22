const db = require('../config/db');
const { AppError, asyncHandler } = require('../middleware/errorHandler');

const REPORT_TYPES = new Set([
  'daily-stock',
  'expiry',
  'spoilage-risk',
  'temperature-violations',
  'food-wastage',
  'donations',
  'discount-sales',
  'warehouse-performance',
]);

async function fetchReportData(type) {
  switch (type) {
    case 'daily-stock': {
      const rows = await db.query(
        `SELECT b.batch_code, p.name AS product_name, p.category,
           w.name AS warehouse_name, b.quantity_kg, b.remaining_qty_kg,
           b.current_temp_c, b.risk_score, b.risk_level, b.batch_status, b.expiry_date
         FROM product_batches b
         JOIN products p ON p.id = b.product_id
         LEFT JOIN warehouses w ON w.id = b.warehouse_id
         ORDER BY b.created_at DESC`
      );
      return {
        title: 'Daily Stock Report',
        generated_at: new Date().toISOString(),
        summary: {
          total_batches: rows.length,
          total_initial_kg: rows.reduce((s, r) => s + Number(r.quantity_kg || 0), 0),
          total_remaining_kg: rows.reduce((s, r) => s + Number(r.remaining_qty_kg || 0), 0),
        },
        rows,
      };
    }

    case 'expiry': {
      const rows = await db.query(
        `SELECT b.batch_code, p.name AS product_name, p.category,
           w.name AS warehouse_name, b.remaining_qty_kg, b.harvest_date, b.expiry_date,
           DATEDIFF(b.expiry_date, CURDATE()) AS days_to_expiry,
           b.risk_level, b.recommended_action
         FROM product_batches b
         JOIN products p ON p.id = b.product_id
         LEFT JOIN warehouses w ON w.id = b.warehouse_id
         WHERE b.batch_status NOT IN ('sold_out', 'disposed')
         ORDER BY b.expiry_date ASC`
      );
      return {
        title: 'Product Expiry Report',
        generated_at: new Date().toISOString(),
        summary: {
          total_tracked: rows.length,
          expired_count: rows.filter((r) => Number(r.days_to_expiry) < 0).length,
          expiring_3_days: rows.filter((r) => Number(r.days_to_expiry) >= 0 && Number(r.days_to_expiry) <= 3).length,
        },
        rows,
      };
    }

    case 'spoilage-risk': {
      const rows = await db.query(
        `SELECT b.batch_code, p.name AS product_name, w.name AS warehouse_name,
           b.remaining_qty_kg, b.risk_score, b.risk_level, b.recommended_action,
           sp.expiry_risk_score, sp.temperature_risk_score, sp.delay_risk_score, sp.storage_duration_risk_score
         FROM product_batches b
         JOIN products p ON p.id = b.product_id
         LEFT JOIN warehouses w ON w.id = b.warehouse_id
         LEFT JOIN spoilage_predictions sp ON sp.id = (
           SELECT sp2.id FROM spoilage_predictions sp2
           WHERE sp2.batch_id = b.id ORDER BY sp2.predicted_at DESC, sp2.id DESC LIMIT 1
         )
         ORDER BY b.risk_score DESC`
      );
      return {
        title: 'Spoilage Risk Report',
        generated_at: new Date().toISOString(),
        summary: {
          safe: rows.filter((r) => r.risk_level === 'safe').length,
          monitor: rows.filter((r) => r.risk_level === 'monitor').length,
          near_expiry: rows.filter((r) => r.risk_level === 'near_expiry').length,
          high_risk: rows.filter((r) => r.risk_level === 'high_risk').length,
        },
        rows,
      };
    }

    case 'temperature-violations': {
      const rows = await db.query(
        `SELECT t.id, b.batch_code, p.name AS product_name, w.name AS warehouse_name,
           t.source, t.temperature_c, t.safe_min_c, t.safe_max_c, t.deviation_c, t.recorded_at
         FROM temperature_logs t
         LEFT JOIN product_batches b ON b.id = t.batch_id
         LEFT JOIN products p ON p.id = b.product_id
         LEFT JOIN warehouses w ON w.id = t.warehouse_id
         WHERE t.is_violation = 1
         ORDER BY t.recorded_at DESC`
      );
      return {
        title: 'Temperature Violation Report',
        generated_at: new Date().toISOString(),
        summary: {
          total_violations: rows.length,
          max_deviation_c: rows.reduce((m, r) => Math.max(m, Number(r.deviation_c || 0)), 0),
        },
        rows,
      };
    }

    case 'food-wastage': {
      const rows = await db.query(
        `SELECT b.batch_code, p.name AS product_name, p.category,
           w.name AS warehouse_name, b.quantity_kg, b.wasted_qty_kg, b.donated_qty_kg,
           b.sold_qty_kg, b.risk_level, b.batch_status, b.notes
         FROM product_batches b
         JOIN products p ON p.id = b.product_id
         LEFT JOIN warehouses w ON w.id = b.warehouse_id
         WHERE b.wasted_qty_kg > 0 OR b.batch_status = 'disposed' OR b.risk_level = 'high_risk'
         ORDER BY b.wasted_qty_kg DESC, b.risk_score DESC`
      );
      return {
        title: 'Food Wastage Report',
        generated_at: new Date().toISOString(),
        summary: {
          total_wasted_kg: rows.reduce((s, r) => s + Number(r.wasted_qty_kg || 0), 0),
          at_risk_batches: rows.length,
        },
        rows,
      };
    }

    case 'donations': {
      const rows = await db.query(
        `SELECT dr.request_code, n.organization_name AS ngo_name, b.batch_code,
           p.name AS product_name, dr.requested_qty_kg, dr.approved_qty_kg,
           dr.beneficiaries_count, dr.status, dr.pickup_date, dr.distributed_at
         FROM donation_requests dr
         JOIN ngos n ON n.id = dr.ngo_id
         JOIN product_batches b ON b.id = dr.batch_id
         JOIN products p ON p.id = b.product_id
         ORDER BY dr.created_at DESC`
      );
      return {
        title: 'NGO Donation Report',
        generated_at: new Date().toISOString(),
        summary: {
          total_requests: rows.length,
          distributed_count: rows.filter((r) => r.status === 'distributed').length,
          total_donated_kg: rows
            .filter((r) => r.status === 'distributed')
            .reduce((s, r) => s + Number(r.approved_qty_kg || r.requested_qty_kg || 0), 0),
          total_beneficiaries: rows.reduce((s, r) => s + Number(r.beneficiaries_count || 0), 0),
        },
        rows,
      };
    }

    case 'discount-sales': {
      const rows = await db.query(
        `SELECT d.id, d.title, r.store_name, b.batch_code, p.name AS product_name,
           d.quantity_kg, d.sold_quantity_kg, d.original_price_per_kg,
           d.discount_percent, d.discounted_price_per_kg, d.revenue, d.status, d.valid_until
         FROM discount_listings d
         JOIN retailers r ON r.id = d.retailer_id
         JOIN product_batches b ON b.id = d.batch_id
         JOIN products p ON p.id = b.product_id
         ORDER BY d.created_at DESC`
      );
      return {
        title: 'Discount Sale Report',
        generated_at: new Date().toISOString(),
        summary: {
          total_listings: rows.length,
          total_sold_kg: rows.reduce((s, r) => s + Number(r.sold_quantity_kg || 0), 0),
          total_revenue: rows.reduce((s, r) => s + Number(r.revenue || 0), 0),
        },
        rows,
      };
    }

    case 'warehouse-performance': {
      const rows = await db.query(
        `SELECT w.name AS warehouse_name, w.code, w.city, w.capacity_kg,
           w.used_capacity_kg, w.target_temp_c, w.current_temp_c, w.status,
           COUNT(b.id) AS total_batches,
           COALESCE(SUM(b.remaining_qty_kg), 0) AS active_stock_kg,
           COALESCE(SUM(b.donated_qty_kg), 0) AS donated_qty_kg,
           COALESCE(SUM(b.wasted_qty_kg), 0) AS wasted_qty_kg,
           COALESCE(ROUND(AVG(b.risk_score), 1), 0) AS avg_risk_score
         FROM warehouses w
         LEFT JOIN product_batches b ON b.warehouse_id = w.id
         GROUP BY w.id
         ORDER BY w.name ASC`
      );
      return {
        title: 'Warehouse Performance Report',
        generated_at: new Date().toISOString(),
        summary: {
          total_warehouses: rows.length,
          total_capacity_kg: rows.reduce((s, r) => s + Number(r.capacity_kg || 0), 0),
          total_active_stock_kg: rows.reduce((s, r) => s + Number(r.active_stock_kg || 0), 0),
        },
        rows,
      };
    }

    default:
      throw new AppError(`Unknown report type: ${type}`, 400);
  }
}

function toCsv(rows) {
  if (!rows || !rows.length) return '';
  const headers = Object.keys(rows[0]);
  const escape = (val) => {
    if (val === null || val === undefined) return '';
    const str = val instanceof Date ? val.toISOString() : String(val);
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  return [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(',')),
  ].join('\n');
}

const getReport = asyncHandler(async (req, res) => {
  const { type } = req.params;
  if (!REPORT_TYPES.has(type)) {
    throw new AppError(`Invalid report type. Allowed: ${Array.from(REPORT_TYPES).join(', ')}`, 400);
  }

  const report = await fetchReportData(type);

  if (req.query.format === 'csv') {
    const csv = toCsv(report.rows);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="freshflow-${type}-report.csv"`);
    return res.send(csv);
  }

  res.json({ success: true, data: report });
});

module.exports = { getReport, REPORT_TYPES };
