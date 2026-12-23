/**
 * Shared Smart AI Recommendations Engine for FreshFlow.
 * Used by both the Real AI Produce Scanner API and the QR Traceability Passport
 * to produce consistent, actionable cold-chain decisions.
 */

const ACTION_META = {
  normal_sale: {
    code: 'normal_sale',
    headline: 'Send to retailer',
    summary: 'Freshness and cold-chain conditions are optimal for regular retail dispatch.',
    urgency: 'low',
    suggested_discount_percent: 0,
  },
  temperature_correction: {
    code: 'temperature_correction',
    headline: 'Temperature risk is high',
    summary: 'Immediate cooling inspection required before dispatch or storage extension.',
    urgency: 'high',
    suggested_discount_percent: 15,
  },
  discount_sale: {
    code: 'discount_sale',
    headline: 'Apply markdown discount',
    summary: 'Sell quickly through retailer discount listings to prevent food waste.',
    urgency: 'medium',
    suggested_discount_percent: 20,
  },
  ngo_donation: {
    code: 'ngo_donation',
    headline: 'Suitable for NGO donation',
    summary: 'Still safe for consumption with short remaining shelf life — prioritize NGO pickup.',
    urgency: 'high',
    suggested_discount_percent: 0,
  },
  disposal: {
    code: 'disposal',
    headline: 'Hold & inspect for disposal',
    summary: 'Do not send to retailers or NGOs. Expired, thawed, or severe quality degradation detected.',
    urgency: 'critical',
    suggested_discount_percent: 0,
  },
};

function computeSuggestedDiscount({ freshnessScore = 80, daysToExpiry = null, tempViolation = false }) {
  if (daysToExpiry !== null && daysToExpiry <= 0) return 0;
  if (freshnessScore < 40) return 0;
  if (freshnessScore < 60 || (daysToExpiry !== null && daysToExpiry <= 2)) return 35;
  if (freshnessScore < 72 || (daysToExpiry !== null && daysToExpiry <= 3)) return 25;
  if (freshnessScore < 82 || tempViolation || (daysToExpiry !== null && daysToExpiry <= 4)) return 20;
  if (freshnessScore < 88) return 10;
  return 0;
}

/**
 * Generates an ordered list of human-readable actionable recommendations
 * combining visual freshness, cold-chain temperature status, and expiry countdown.
 */
function buildRecommendations({
  freshnessScore = 85,
  defectScore = 10,
  estimatedShelfLifeDays = 5,
  daysToExpiry = null,
  riskLevel = null,
  currentTemp = null,
  minTemp = null,
  maxTemp = null,
  violationCount = 0,
  thawDetected = false,
}) {
  const recommendations = [];
  const tempNum = currentTemp !== null && currentTemp !== undefined ? Number(currentTemp) : null;
  const minNum = minTemp !== null && minTemp !== undefined ? Number(minTemp) : null;
  const maxNum = maxTemp !== null && maxTemp !== undefined ? Number(maxTemp) : null;

  const isTempOutOfRange =
    tempNum !== null && minNum !== null && maxNum !== null && (tempNum < minNum || tempNum > maxNum);
  const tempDeviation = isTempOutOfRange
    ? Math.round((tempNum < minNum ? minNum - tempNum : tempNum - maxNum) * 100) / 100
    : 0;

  const expired = daysToExpiry !== null && daysToExpiry <= 0;
  const severeQualityLoss = freshnessScore < 40 || defectScore >= 65;

  if (expired || thawDetected || severeQualityLoss) {
    const reasons = [];
    if (expired) reasons.push('batch has reached or passed expiry');
    if (thawDetected) reasons.push('frozen cold-chain thaw breach detected');
    if (severeQualityLoss) reasons.push(`visual quality dropped to ${Math.round(freshnessScore)}%`);

    recommendations.push({
      code: 'disposal',
      title: 'Hold batch — do not distribute',
      gujarati_hint: 'આ batch distributor/NGOને ન મોકલો — inspection & disposal જરૂરી છે',
      detail: `Flagged because ${reasons.join(' and ')}. Quarantine and follow safe disposal workflow.`,
      priority: 'critical',
      suggested_discount_percent: 0,
    });
  }

  if (isTempOutOfRange || Number(violationCount) > 0) {
    recommendations.push({
      code: 'temperature_correction',
      title: 'Temperature risk is high',
      gujarati_hint: 'Temperature risk high છે — તરત cold storage check કરો',
      detail: isTempOutOfRange
        ? `Current temp ${tempNum}°C is ${tempDeviation}°C outside the safe range (${minNum}°C to ${maxNum}°C). Check cooling immediately.`
        : `${violationCount} past temperature violation(s) recorded on this batch. Monitor thermal stability closely.`,
      priority: isTempOutOfRange ? 'high' : 'medium',
      suggested_discount_percent: 0,
    });
  }

  const discountPct = computeSuggestedDiscount({
    freshnessScore,
    daysToExpiry,
    tempViolation: isTempOutOfRange,
  });

  if (!expired && !thawDetected && !severeQualityLoss) {
    const effectiveShelf = daysToExpiry !== null ? Math.min(estimatedShelfLifeDays, daysToExpiry) : estimatedShelfLifeDays;

    if (effectiveShelf <= 2 || riskLevel === 'high_risk' || (freshnessScore >= 40 && freshnessScore < 62)) {
      recommendations.push({
        code: 'ngo_donation',
        title: 'Suitable for NGO donation',
        gujarati_hint: 'આ batch NGO donation માટે યોગ્ય છે',
        detail: `Edible produce with only ~${Math.max(1, effectiveShelf)} day(s) of safe life remaining. Prioritize rapid NGO pickup to avoid waste.`,
        priority: 'high',
        suggested_discount_percent: 0,
      });
    }

    if (discountPct > 0) {
      recommendations.push({
        code: 'discount_sale',
        title: `Apply ${discountPct}% discount`,
        gujarati_hint: `${discountPct}% discount આપીને ઝડપથી sale કરો`,
        detail: `Markdown pricing accelerates retail sell-through before quality drops further (${Math.round(freshnessScore)}% freshness, ~${Math.max(1, effectiveShelf)} day(s) left).`,
        priority: effectiveShelf <= 3 ? 'high' : 'medium',
        suggested_discount_percent: discountPct,
      });
    }

    if (freshnessScore >= 78 && !isTempOutOfRange && effectiveShelf >= 4) {
      recommendations.push({
        code: 'normal_sale',
        title: 'Send to retailer',
        gujarati_hint: 'આ batch retailerને મોકલવા માટે યોગ્ય છે',
        detail: `Freshness (${Math.round(freshnessScore)}%) and temperature are healthy with ~${effectiveShelf} day(s) shelf life remaining.`,
        priority: 'low',
        suggested_discount_percent: 0,
      });
    }
  }

  if (!recommendations.length) {
    recommendations.push({
      code: 'normal_sale',
      title: 'Send to retailer',
      gujarati_hint: 'આ batch retailerને મોકલવા માટે યોગ્ય છે',
      detail: 'No critical spoilage signals detected.',
      priority: 'low',
      suggested_discount_percent: 0,
    });
  }

  const primary = recommendations[0];
  const primaryAction = ACTION_META[primary.code] ? primary.code : 'normal_sale';

  return {
    primary_action: primaryAction,
    headline: primary.title,
    gujarati_hint: primary.gujarati_hint,
    suggested_discount_percent: discountPct,
    recommendations,
  };
}

module.exports = {
  buildRecommendations,
  computeSuggestedDiscount,
  ACTION_META,
};
