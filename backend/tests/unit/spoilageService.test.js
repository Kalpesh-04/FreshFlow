const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  calculateSpoilageRisk,
  getTemperatureDeviation,
  daysBetween,
} = require('../../src/services/spoilageService');
const { generateSimulatedReading } = require('../../src/services/simulatorService');

describe('Expiry & Date Calculation', () => {
  it('computes exact days between harvest and expiry dates', () => {
    assert.equal(daysBetween('2026-12-01', '2026-12-11'), 10);
    assert.equal(daysBetween('2026-12-10', '2026-12-10'), 0);
    assert.equal(daysBetween('2026-12-12', '2026-12-10'), -2);
  });
});

describe('Temperature Deviation & Alert Detection', () => {
  it('marks temperature inside safe range as non-violation', () => {
    const res = getTemperatureDeviation(4.5, 2, 8);
    assert.equal(res.isViolation, false);
    assert.equal(res.deviation, 0);
  });

  it('detects heat excursion above max safe temp', () => {
    const res = getTemperatureDeviation(11.5, 2, 8);
    assert.equal(res.isViolation, true);
    assert.equal(res.deviation, 3.5);
  });

  it('detects cold excursion below min safe temp', () => {
    const res = getTemperatureDeviation(-1.2, 1, 5);
    assert.equal(res.isViolation, true);
    assert.equal(res.deviation, 2.2);
  });

  it('simulator generates numeric readings and spikes when requested', () => {
    const spike = generateSimulatedReading({ minTemp: 0, maxTemp: 4, simulateSpike: true });
    assert.equal(typeof spike.temperature_c, 'number');
    assert.ok(spike.temperature_c > 4, 'spike reading should exceed max temp');
    assert.ok(spike.humidity_percent >= 70 && spike.humidity_percent <= 100);
  });
});

describe('Spoilage Risk Prediction Engine', () => {
  const ref = new Date('2026-12-21T00:00:00Z');

  it('classifies fresh produce in safe cold chain as Safe (0–30%)', () => {
    const res = calculateSpoilageRisk({
      harvestDate: '2026-12-19',
      expiryDate: '2027-01-10',
      requiredMinTemp: 0,
      requiredMaxTemp: 4,
      currentTemp: 2.2,
      maxObservedTempDeviation: 0,
      violationCount: 0,
      transportDelayHours: 0,
      referenceDate: ref,
    });
    assert.equal(res.risk_level, 'safe');
    assert.ok(res.total_risk_score <= 30, `expected <= 30, got ${res.total_risk_score}`);
    assert.equal(res.recommended_action, 'normal_sale');
  });

  it('classifies moderate ageing/temp drift as Monitor (31–60%)', () => {
    const res = calculateSpoilageRisk({
      harvestDate: '2026-12-11',
      expiryDate: '2026-12-26',
      requiredMinTemp: 2,
      requiredMaxTemp: 6,
      currentTemp: 7.2,
      maxObservedTempDeviation: 1.2,
      violationCount: 1,
      transportDelayHours: 1,
      referenceDate: ref,
    });
    assert.equal(res.risk_level, 'monitor');
    assert.ok(res.total_risk_score >= 31 && res.total_risk_score <= 60, `got ${res.total_risk_score}`);
  });

  it('classifies approaching expiry with moderate excursion as Near Expiry (61–80%)', () => {
    const res = calculateSpoilageRisk({
      harvestDate: '2026-12-12',
      expiryDate: '2026-12-23',
      requiredMinTemp: 1,
      requiredMaxTemp: 4,
      currentTemp: 6.0,
      maxObservedTempDeviation: 2.0,
      violationCount: 1,
      transportDelayHours: 2.5,
      referenceDate: ref,
    });
    assert.equal(res.risk_level, 'near_expiry');
    assert.ok(res.total_risk_score >= 61 && res.total_risk_score <= 80, `got ${res.total_risk_score}`);
    assert.equal(res.recommended_action, 'discount_sale');
  });

  it('classifies critical expiry + heat violation + delay as High Risk (81–100%) with NGO donation', () => {
    const res = calculateSpoilageRisk({
      harvestDate: '2026-12-14',
      expiryDate: '2026-12-22',
      requiredMinTemp: 0,
      requiredMaxTemp: 4,
      currentTemp: 6.5,
      maxObservedTempDeviation: 4.5,
      violationCount: 3,
      transportDelayHours: 4,
      referenceDate: ref,
    });
    assert.equal(res.risk_level, 'high_risk');
    assert.ok(res.total_risk_score >= 81, `got ${res.total_risk_score}`);
    assert.ok(['ngo_donation', 'disposal'].includes(res.recommended_action));
  });

  it('returns exact 100% high_risk disposal for expired batch even with perfect temp & 0 delay', () => {
    const res = calculateSpoilageRisk({
      harvestDate: '2026-12-01',
      expiryDate: '2026-12-16',
      requiredMinTemp: 0,
      requiredMaxTemp: 4,
      currentTemp: 2.0,
      maxObservedTempDeviation: 0,
      violationCount: 0,
      transportDelayHours: 0,
      referenceDate: ref,
    });
    assert.equal(res.total_risk_score, 100);
    assert.equal(res.risk_level, 'high_risk');
    assert.equal(res.recommended_action, 'disposal');
    assert.ok(res.days_to_expiry < 0);
  });

  it('scores batch expiring today as 100% high_risk disposal even with ideal storage', () => {
    const res = calculateSpoilageRisk({
      harvestDate: '2026-12-14',
      expiryDate: '2026-12-21',
      requiredMinTemp: 2,
      requiredMaxTemp: 6,
      currentTemp: 4.0,
      maxObservedTempDeviation: 0,
      violationCount: 0,
      transportDelayHours: 0,
      referenceDate: ref,
    });
    assert.equal(res.total_risk_score, 100);
    assert.equal(res.risk_level, 'high_risk');
    assert.equal(res.recommended_action, 'disposal');
  });

  it('never assigns normal_sale when 2 days or fewer remain before expiry', () => {
    const res = calculateSpoilageRisk({
      harvestDate: '2026-12-19',
      expiryDate: '2026-12-23',
      requiredMinTemp: 2,
      requiredMaxTemp: 6,
      currentTemp: 4.0,
      maxObservedTempDeviation: 0,
      violationCount: 0,
      transportDelayHours: 0,
      referenceDate: ref,
    });
    assert.notEqual(res.recommended_action, 'normal_sale');
  });
});
