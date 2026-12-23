const fs = require('fs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const env = require('../config/env');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { analyzeProduceImage } = require('../services/aiScannerService');
const { logAudit } = require('../services/auditService');

/**
 * Resolves authenticated user optionally (scanner works publicly,
 * while logged-in users get scan attribution & history).
 */
function extractOptionalUser(req) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.slice(7).trim();
    if (!token) return null;
    const decoded = jwt.verify(token, env.jwt.secret);
    if (decoded.typ && decoded.typ !== 'access') return null;
    return { id: Number(decoded.sub || decoded.id), role: decoded.role || null };
  } catch {
    return null;
  }
}

async function loadBatchContext(batchCode) {
  if (!batchCode) return null;
  const code = String(batchCode).trim();
  if (!code || code.length > 64) return null;

  const rows = await db.query(
    `SELECT b.id, b.batch_code, b.harvest_date, b.expiry_date,
       b.current_temp_c, b.required_min_temp_c, b.required_max_temp_c,
       b.risk_level, b.risk_score, b.batch_status, b.thaw_detected,
       DATEDIFF(b.expiry_date, CURDATE()) AS days_to_expiry,
       p.name AS product_name, p.category AS product_category,
       (SELECT COUNT(*) FROM temperature_logs tl WHERE tl.batch_id = b.id AND tl.is_violation = 1) AS violation_count
     FROM product_batches b
     JOIN products p ON p.id = b.product_id
     WHERE b.batch_code = ?
     LIMIT 1`,
    [code]
  );
  return rows.length ? rows[0] : null;
}

const analyzeProduce = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Please upload or capture a produce image (JPEG, PNG, WebP)', 400);
  }

  const optionalUser = extractOptionalUser(req);
  const {
    batch_code,
    produce_name,
    vision_label,
    vision_confidence,
  } = req.body || {};

  let batchContext = null;
  try {
    if (batch_code) {
      batchContext = await loadBatchContext(batch_code);
    }
  } catch {
    batchContext = null;
  }

  let analysis;
  try {
    analysis = await analyzeProduceImage({
      filePath: req.file.path,
      mimeType: req.file.mimetype,
      originalName: req.file.originalname,
      produceNameHint: produce_name || '',
      visionLabel: vision_label || '',
      visionConfidence:
        vision_confidence !== undefined && vision_confidence !== ''
          ? Number(vision_confidence)
          : null,
      batchContext,
    });
  } catch (err) {
    // Clean up failed file upload
    fs.unlink(req.file.path, () => {});
    throw new AppError(`Image analysis failed: ${err.message}`, 422);
  }

  const imageUrl = `/uploads/${req.file.filename}`;
  let scanId = null;

  // Persist scan record in MySQL (gracefully tolerate unmigrated DBs)
  try {
    const ins = await db.query(
      `INSERT INTO produce_scans
         (batch_id, batch_code, scanned_by, produce_name, produce_category, image_url,
          freshness_score, defect_score, browning_percent, fresh_color_percent, surface_uniformity,
          estimated_shelf_life_days, grade, defect_classification, confidence_percent,
          recommended_action, suggested_discount_percent, recommendations_json, metrics_json, ai_engine)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        batchContext ? batchContext.id : null,
        batchContext ? batchContext.batch_code : (batch_code ? String(batch_code).trim().slice(0, 40) : null),
        optionalUser ? optionalUser.id : null,
        analysis.produce_name,
        analysis.produce_category,
        imageUrl,
        analysis.freshness_score,
        analysis.defect_score,
        analysis.browning_percent,
        analysis.fresh_color_percent,
        analysis.surface_uniformity,
        analysis.estimated_shelf_life_days,
        analysis.grade,
        analysis.defect_classification,
        analysis.confidence_percent,
        analysis.recommended_action,
        analysis.suggested_discount_percent,
        JSON.stringify(analysis.recommendations),
        JSON.stringify({
          ...analysis.metrics,
          detected_issues: analysis.detected_issues,
          dark_spot_percent: analysis.dark_spot_percent,
          mold_risk_percent: analysis.mold_risk_percent,
        }),
        analysis.ai_engine,
      ]
    );
    scanId = ins.insertId;

    if (optionalUser?.id) {
      await logAudit({
        userId: optionalUser.id,
        action: 'AI_PRODUCE_SCAN',
        entityType: 'produce_scan',
        entityId: scanId,
        details: {
          batch_code: batchContext?.batch_code || null,
          produce_name: analysis.produce_name,
          freshness_score: analysis.freshness_score,
          recommended_action: analysis.recommended_action,
          ai_engine: analysis.ai_engine,
        },
        ipAddress: req.ip,
      });
    }
  } catch (err) {
    if (env.nodeEnv !== 'test') {
      console.warn('⚠️  Could not persist produce_scan record (run migrateNewFeatures.js):', err.message);
    }
  }

  res.status(201).json({
    success: true,
    message: 'Produce image analyzed successfully',
    data: {
      id: scanId,
      image_url: imageUrl,
      batch_code: batchContext?.batch_code || null,
      batch_status: batchContext?.batch_status || null,
      batch_days_to_expiry: batchContext ? Number(batchContext.days_to_expiry) : null,
      batch_temp_c: batchContext?.current_temp_c ?? null,
      ...analysis,
      scanned_at: new Date().toISOString(),
    },
  });
});

const listRecentScans = asyncHandler(async (req, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 15));
  const conditions = [];
  const params = [];

  if (req.query.batch_code) {
    conditions.push('s.batch_code = ?');
    params.push(String(req.query.batch_code).trim());
  } else if (req.user.role !== 'admin') {
    conditions.push('s.scanned_by = ?');
    params.push(req.user.id);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  try {
    const rows = await db.query(
      `SELECT s.*, u.full_name AS scanned_by_name
       FROM produce_scans s
       LEFT JOIN users u ON u.id = s.scanned_by
       ${where}
       ORDER BY s.created_at DESC
       LIMIT ?`,
      [...params, limit]
    );
    res.json({ success: true, data: rows });
  } catch {
    res.json({ success: true, data: [] });
  }
});

module.exports = { analyzeProduce, listRecentScans };
