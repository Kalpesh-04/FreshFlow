/**
 * Real AI Produce Scanner Service
 *
 * Performs genuine server-side image analysis on uploaded produce photos:
 *  1. Optional Gemini Vision API inspection (when GEMINI_API_KEY is configured)
 *  2. Local Computer Vision pixel pipeline via `sharp` (freshflow_cv_v2):
 *     - Resizes image to 160x160 RGB and analyzes every pixel
 *     - Computes fresh pigment ratio, browning/necrosis %, dark-spot/bruise %,
 *       pale/mold-like anomaly %, brightness, saturation, and 4x4 grid uniformity
 *  3. Optional MobileNet hint fusion (vision_label, vision_confidence)
 *  4. Optional live DB batch context fusion (expiry, temperature deviations, violations)
 *  5. Actionable AI recommendations (send to retailer, apply X% discount, NGO donation, high temp risk)
 */
const fs = require('fs');
const env = require('../config/env');
const { buildRecommendations } = require('./recommendationService');

let sharp = null;
try {
  // Optional fast native image decoder
  sharp = require('sharp');
} catch {
  sharp = null;
}

const PRODUCE_PROFILES = {
  apple: { category: 'fruit', baseShelfDays: 14, idealTemp: [0, 4] },
  banana: { category: 'fruit', baseShelfDays: 6, idealTemp: [13, 15] },
  strawberry: { category: 'berry', baseShelfDays: 5, idealTemp: [0, 2] },
  berry: { category: 'berry', baseShelfDays: 5, idealTemp: [0, 2] },
  blueberry: { category: 'berry', baseShelfDays: 7, idealTemp: [0, 2] },
  avocado: { category: 'fruit', baseShelfDays: 6, idealTemp: [4, 7] },
  tomato: { category: 'vegetable', baseShelfDays: 7, idealTemp: [8, 12] },
  mango: { category: 'fruit', baseShelfDays: 8, idealTemp: [10, 13] },
  orange: { category: 'fruit', baseShelfDays: 18, idealTemp: [3, 8] },
  lemon: { category: 'fruit', baseShelfDays: 21, idealTemp: [7, 12] },
  grape: { category: 'fruit', baseShelfDays: 10, idealTemp: [0, 2] },
  spinach: { category: 'leafy_green', baseShelfDays: 5, idealTemp: [0, 2] },
  lettuce: { category: 'leafy_green', baseShelfDays: 7, idealTemp: [0, 2] },
  coriander: { category: 'leafy_green', baseShelfDays: 4, idealTemp: [0, 2] },
  carrot: { category: 'root_vegetable', baseShelfDays: 21, idealTemp: [0, 2] },
  potato: { category: 'root_vegetable', baseShelfDays: 30, idealTemp: [4, 10] },
  onion: { category: 'root_vegetable', baseShelfDays: 30, idealTemp: [2, 8] },
  cucumber: { category: 'vegetable', baseShelfDays: 8, idealTemp: [7, 10] },
  pepper: { category: 'vegetable', baseShelfDays: 10, idealTemp: [7, 10] },
  broccoli: { category: 'vegetable', baseShelfDays: 8, idealTemp: [0, 2] },
  cauliflower: { category: 'vegetable', baseShelfDays: 10, idealTemp: [0, 2] },
};

function clamp(val, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Number(val) || 0));
}

function round1(val) {
  return Math.round((Number(val) || 0) * 10) / 10;
}

function rgbToHsv(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }
  const s = max === 0 ? 0 : d / max;
  const v = max;
  return { h, s, v };
}

function resolveProfile(name = '', fallbackCategory = '') {
  const lower = String(name || '').toLowerCase();
  for (const [key, profile] of Object.entries(PRODUCE_PROFILES)) {
    if (lower.includes(key)) {
      return { key, ...profile };
    }
  }
  const catDefaults = {
    leafy_green: { category: 'leafy_green', baseShelfDays: 5, idealTemp: [0, 3] },
    berry: { category: 'berry', baseShelfDays: 5, idealTemp: [0, 2] },
    root_vegetable: { category: 'root_vegetable', baseShelfDays: 21, idealTemp: [2, 8] },
    vegetable: { category: 'vegetable', baseShelfDays: 9, idealTemp: [4, 10] },
    fruit: { category: 'fruit', baseShelfDays: 10, idealTemp: [2, 8] },
  };
  return catDefaults[fallbackCategory] || { category: 'produce', baseShelfDays: 9, idealTemp: [2, 8] };
}

function gradeFromScore(score) {
  if (score >= 90) return 'Grade A';
  if (score >= 80) return 'Grade A-';
  if (score >= 70) return 'Grade B+';
  if (score >= 58) return 'Grade B';
  if (score >= 42) return 'Grade C';
  return 'Rejected / Critical';
}

/**
 * Genuine pixel-level computer vision inspection using Sharp.
 * Separates foreground produce pixels from flat white/black/gray backgrounds
 * before computing browning, dark-spot bruising, mold-like haze, and uniformity.
 */
async function analyzeImagePixels(imageBuffer) {
  if (!sharp) {
    throw new Error('Sharp image analyzer is not installed');
  }

  const metadata = await sharp(imageBuffer).metadata();
  const size = 160;
  const { data, info } = await sharp(imageBuffer)
    .rotate()
    .resize(size, size, { fit: 'cover' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const channels = info.channels;
  let totalPixels = 0;
  let foregroundPixels = 0;
  let freshPigmentPixels = 0;
  let browningPixels = 0;
  let darkSpotPixels = 0;
  let moldLikePixels = 0;
  let sumSat = 0;
  let sumVal = 0;

  // 4x4 grid to measure surface color uniformity (bruises/patches raise variance)
  const gridSums = Array.from({ length: 16 }, () => ({ r: 0, g: 0, b: 0, n: 0 }));

  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const idx = (y * info.width + x) * channels;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const { h, s, v } = rgbToHsv(r, g, b);
      totalPixels++;

      // Ignore obvious plain studio white / near-black backgrounds
      const isPlainWhiteBg = v > 0.93 && s < 0.08;
      const isPlainBlackBg = v < 0.06 && s < 0.15;
      if (isPlainWhiteBg || isPlainBlackBg) continue;

      // Focus slightly more on non-edge pixels when checking produce quality
      const isEdge = x < 8 || y < 8 || x >= info.width - 8 || y >= info.height - 8;
      if (isEdge && s < 0.12) continue;

      foregroundPixels++;
      sumSat += s;
      sumVal += v;

      const gx = Math.min(3, Math.floor((x / info.width) * 4));
      const gy = Math.min(3, Math.floor((y / info.height) * 4));
      const cell = gridSums[gy * 4 + gx];
      cell.r += r;
      cell.g += g;
      cell.b += b;
      cell.n++;

      // Dark necrotic spots / deep bruises
      if (v < 0.22 && (h < 55 || s < 0.35)) {
        darkSpotPixels++;
        continue;
      }

      // Browning / over-ripe / oxidized patches (amber-brown, dull orange-brown)
      const isBrownHue = h >= 12 && h <= 46;
      if (isBrownHue && v >= 0.18 && v <= 0.62 && s >= 0.22 && s <= 0.85 && r > g && g > b * 1.15) {
        browningPixels++;
        continue;
      }

      // Pale grayish-green/white low-saturation fuzzy regions (possible mold/wilting)
      if (s >= 0.05 && s <= 0.2 && v >= 0.42 && v <= 0.86) {
        moldLikePixels++;
        continue;
      }

      // Healthy vibrant produce pigments: red/pink, orange/yellow, fresh green, berry purple
      const isVibrant = s >= 0.26 && v >= 0.24;
      const isFreshGreen = h >= 58 && h <= 165 && s >= 0.2 && v >= 0.2;
      const isFreshRedYellow = (h <= 56 || h >= 325) && s >= 0.28 && v >= 0.28;
      const isBerryPurple = h >= 250 && h <= 335 && s >= 0.22 && v >= 0.18;
      if (isVibrant && (isFreshGreen || isFreshRedYellow || isBerryPurple)) {
        freshPigmentPixels++;
      }
    }
  }

  const denom = Math.max(1, foregroundPixels);
  const browningPct = (browningPixels / denom) * 100;
  const darkSpotPct = (darkSpotPixels / denom) * 100;
  const moldLikePct = (moldLikePixels / denom) * 100;
  const freshColorPct = (freshPigmentPixels / denom) * 100;
  const avgSat = (sumSat / denom) * 100;
  const avgBrightness = (sumVal / denom) * 100;

  // Compute grid uniformity using mean color deviation from average cell
  const activeCells = gridSums.filter((c) => c.n > 15).map((c) => ({
    r: c.r / c.n,
    g: c.g / c.n,
    b: c.b / c.n,
  }));
  let uniformity = 82;
  if (activeCells.length >= 4) {
    const meanR = activeCells.reduce((s, c) => s + c.r, 0) / activeCells.length;
    const meanG = activeCells.reduce((s, c) => s + c.g, 0) / activeCells.length;
    const meanB = activeCells.reduce((s, c) => s + c.b, 0) / activeCells.length;
    const avgDist =
      activeCells.reduce(
        (s, c) => s + Math.sqrt((c.r - meanR) ** 2 + (c.g - meanG) ** 2 + (c.b - meanB) ** 2),
        0
      ) / activeCells.length;
    uniformity = clamp(100 - avgDist * 0.42, 25, 99);
  }

  // Defect & freshness composite calculation grounded in real pixel distributions
  const defectScore = clamp(
    browningPct * 1.45 + darkSpotPct * 1.8 + moldLikePct * 0.55 + Math.max(0, 75 - uniformity) * 0.35
  );
  const pigmentBonus = clamp((freshColorPct - 35) * 0.25, -8, 12);
  const brightnessPenalty = avgBrightness < 28 ? 8 : avgBrightness > 88 ? 5 : 0;
  const freshnessScore = clamp(94 - defectScore * 0.92 + pigmentBonus - brightnessPenalty, 15, 98);

  const detectedIssues = [];
  if (darkSpotPct >= 14) detectedIssues.push(`Significant dark spots / bruising detected (${round1(darkSpotPct)}% area)`);
  else if (darkSpotPct >= 6) detectedIssues.push(`Minor dark spotting observed (${round1(darkSpotPct)}% area)`);

  if (browningPct >= 18) detectedIssues.push(`Heavy surface browning / oxidation (${round1(browningPct)}% area)`);
  else if (browningPct >= 8) detectedIssues.push(`Early browning or ripening patches (${round1(browningPct)}% area)`);

  if (moldLikePct >= 22) detectedIssues.push(`Possible pale/desaturated patches or wilting (${round1(moldLikePct)}%)`);
  if (uniformity < 58) detectedIssues.push('Uneven surface coloration — inspect for soft spots');
  if (avgBrightness < 28) detectedIssues.push('Low image lighting — capture in brighter light for best accuracy');
  if (!detectedIssues.length) detectedIssues.push('No major visible surface defects detected');

  const defectClassification =
    darkSpotPct >= 14 || browningPct >= 20
      ? 'Moderate-to-heavy surface bruising / oxidation'
      : darkSpotPct >= 6 || browningPct >= 8
        ? 'Early surface spotting / minor blemish'
        : moldLikePct >= 22
          ? 'Possible wilting or desaturated skin patches'
          : 'Healthy surface appearance';

  return {
    width: metadata.width || size,
    height: metadata.height || size,
    format: metadata.format || 'unknown',
    foreground_coverage_percent: round1((foregroundPixels / Math.max(1, totalPixels)) * 100),
    fresh_color_percent: round1(freshColorPct),
    browning_percent: round1(browningPct),
    dark_spot_percent: round1(darkSpotPct),
    mold_risk_percent: round1(moldLikePct),
    saturation_percent: round1(avgSat),
    brightness_percent: round1(avgBrightness),
    surface_uniformity: round1(uniformity),
    defect_score: round1(defectScore),
    freshness_score: round1(freshnessScore),
    detected_issues: detectedIssues,
    defect_classification: defectClassification,
  };
}

/**
 * Optional Gemini Vision call if GEMINI_API_KEY is configured in backend/.env.
 */
async function tryGeminiVision(imageBuffer, mimeType = 'image/jpeg') {
  if (!env.geminiApiKey || typeof fetch !== 'function') return null;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.geminiModel
  )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

  const prompt = [
    'You are a cold-chain food quality inspector AI.',
    'Analyze this fruit/vegetable image and respond ONLY with strict JSON (no markdown fences) with these exact keys:',
    '{',
    '  "produce_name": string,',
    '  "produce_category": "fruit"|"vegetable"|"leafy_green"|"berry"|"root_vegetable",',
    '  "freshness_score": number (0-100),',
    '  "defect_score": number (0-100),',
    '  "estimated_shelf_life_days": integer (0-30),',
    '  "defect_classification": string,',
    '  "detected_issues": string[],',
    '  "confidence_percent": number (0-100)',
    '}',
  ].join('\n');

  const body = {
    contents: [
      {
        parts: [
          { text: prompt },
          { inlineData: { mimeType, data: imageBuffer.toString('base64') } },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
    },
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!resp.ok) return null;
    const json = await resp.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    const parsed = JSON.parse(text.replace(/```json|```/gi, '').trim());
    if (typeof parsed.freshness_score !== 'number') return null;
    return {
      produce_name: String(parsed.produce_name || 'Fresh Produce').slice(0, 120),
      produce_category: parsed.produce_category || 'fruit',
      freshness_score: round1(clamp(parsed.freshness_score, 0, 100)),
      defect_score: round1(clamp(parsed.defect_score ?? 100 - parsed.freshness_score, 0, 100)),
      estimated_shelf_life_days: Math.max(0, Math.min(30, Math.round(parsed.estimated_shelf_life_days ?? 4))),
      defect_classification: String(parsed.defect_classification || 'Visual inspection completed').slice(0, 200),
      detected_issues: Array.isArray(parsed.detected_issues) ? parsed.detected_issues.slice(0, 5) : [],
      confidence_percent: round1(clamp(parsed.confidence_percent ?? 82, 0, 100)),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Full AI produce analysis orchestrator.
 */
async function analyzeProduceImage({
  filePath,
  mimeType = 'image/jpeg',
  originalName = '',
  produceNameHint = '',
  visionLabel = '',
  visionConfidence = null,
  batchContext = null,
}) {
  const imageBuffer = fs.readFileSync(filePath);

  const [cvMetrics, geminiResult] = await Promise.all([
    analyzeImagePixels(imageBuffer),
    tryGeminiVision(imageBuffer, mimeType),
  ]);

  // Resolve best produce name & profile
  const cleanFileHint = String(originalName || '')
    .replace(/\.[^/.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .trim();

  let produceName =
    geminiResult?.produce_name ||
    (produceNameHint && produceNameHint.trim()) ||
    (visionLabel && visionLabel.split(',')[0].trim()) ||
    batchContext?.product_name ||
    (cleanFileHint && !/^(img|image|photo|capture|camera|live)/i.test(cleanFileHint) ? cleanFileHint : 'Uploaded Produce');

  produceName = produceName.slice(0, 120);
  const profile = resolveProfile(produceName, geminiResult?.produce_category || batchContext?.product_category || '');

  // Blend CV pixel metrics + optional Gemini Vision result
  let freshnessScore = cvMetrics.freshness_score;
  let defectScore = cvMetrics.defect_score;
  let defectClassification = cvMetrics.defect_classification;
  let detectedIssues = [...cvMetrics.detected_issues];
  let confidencePercent = 76;
  let aiEngine = 'freshflow_cv_v2';

  if (geminiResult) {
    freshnessScore = round1(geminiResult.freshness_score * 0.7 + cvMetrics.freshness_score * 0.3);
    defectScore = round1(geminiResult.defect_score * 0.7 + cvMetrics.defect_score * 0.3);
    defectClassification = geminiResult.defect_classification || defectClassification;
    detectedIssues = [...new Set([...(geminiResult.detected_issues || []), ...detectedIssues])].slice(0, 6);
    confidencePercent = round1(geminiResult.confidence_percent);
    aiEngine = 'gemini_vision+cv_v2';
  } else if (visionLabel && Number.isFinite(Number(visionConfidence))) {
    const mobilenetConf = clamp(Number(visionConfidence), 1, 99);
    confidencePercent = round1(Math.max(68, Math.min(96, 58 + mobilenetConf * 0.38)));
    aiEngine = 'freshflow_cv_v2+mobilenet';
  } else {
    confidencePercent = round1(clamp(64 + cvMetrics.foreground_coverage_percent * 0.25, 60, 89));
  }

  // Compute shelf life estimate from freshness + produce baseline (+ batch expiry if linked)
  let estimatedShelfLifeDays = geminiResult
    ? geminiResult.estimated_shelf_life_days
    : Math.max(1, Math.round((freshnessScore / 100) * profile.baseShelfDays));

  if (freshnessScore < 35) estimatedShelfLifeDays = 0;

  let daysToExpiry = null;
  if (batchContext) {
    daysToExpiry = Number(batchContext.days_to_expiry);
    if (Number.isFinite(daysToExpiry)) {
      estimatedShelfLifeDays = Math.max(0, Math.min(estimatedShelfLifeDays, daysToExpiry));
    }
    // Reflect live thermal violations in combined quality assessment
    if (Number(batchContext.violation_count) > 0) {
      const thermalPenalty = Math.min(18, Number(batchContext.violation_count) * 4);
      freshnessScore = round1(clamp(freshnessScore - thermalPenalty, 10, 98));
      defectScore = round1(clamp(defectScore + thermalPenalty * 0.7, 0, 100));
    }
    if (batchContext.thaw_detected) {
      freshnessScore = round1(Math.min(freshnessScore, 30));
    }
  }

  const grade = gradeFromScore(freshnessScore);
  const recBundle = buildRecommendations({
    freshnessScore,
    defectScore,
    estimatedShelfLifeDays,
    daysToExpiry,
    riskLevel: batchContext?.risk_level || null,
    currentTemp: batchContext?.current_temp_c ?? null,
    minTemp: batchContext?.required_min_temp_c ?? null,
    maxTemp: batchContext?.required_max_temp_c ?? null,
    violationCount: batchContext?.violation_count ?? 0,
    thawDetected: Boolean(batchContext?.thaw_detected),
  });

  return {
    produce_name: produceName,
    produce_category: geminiResult?.produce_category || profile.category,
    freshness_score: round1(freshnessScore),
    defect_score: round1(defectScore),
    browning_percent: cvMetrics.browning_percent,
    fresh_color_percent: cvMetrics.fresh_color_percent,
    dark_spot_percent: cvMetrics.dark_spot_percent,
    mold_risk_percent: cvMetrics.mold_risk_percent,
    surface_uniformity: cvMetrics.surface_uniformity,
    estimated_shelf_life_days: estimatedShelfLifeDays,
    grade,
    defect_classification: defectClassification,
    detected_issues: detectedIssues,
    confidence_percent: confidencePercent,
    ai_engine: aiEngine,
    recommended_action: recBundle.primary_action,
    suggested_discount_percent: recBundle.suggested_discount_percent,
    recommendation_headline: recBundle.headline,
    recommendation_hint: recBundle.gujarati_hint,
    recommendations: recBundle.recommendations,
    metrics: {
      image_resolution: `${cvMetrics.width}×${cvMetrics.height}`,
      image_format: cvMetrics.format,
      foreground_coverage_percent: cvMetrics.foreground_coverage_percent,
      brightness_percent: cvMetrics.brightness_percent,
      saturation_percent: cvMetrics.saturation_percent,
      ideal_temp_range_c: `${profile.idealTemp[0]}°C – ${profile.idealTemp[1]}°C`,
      vision_label_hint: visionLabel || null,
      vision_confidence_hint: visionConfidence !== null ? round1(Number(visionConfidence)) : null,
      batch_linked: Boolean(batchContext),
      batch_code: batchContext?.batch_code || null,
    },
  };
}

module.exports = { analyzeProduceImage };
