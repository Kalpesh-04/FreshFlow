/**
 * Simulated IoT cold-chain temperature generator.
 * Produces realistic readings within the safe range most of the time,
 * or intentional thermal excursions when simulateSpike is enabled.
 */
function generateSimulatedReading({ minTemp = 2, maxTemp = 8, simulateSpike = false }) {
  const min = Number(minTemp);
  const max = Number(maxTemp);
  const midpoint = (min + max) / 2;
  const halfSpan = Math.max(0.5, (max - min) / 2);

  let temperature;
  if (simulateSpike) {
    // Push 2.5°C to 6.5°C above max safe temperature (cooling failure simulation)
    const excursion = 2.5 + Math.random() * 4.0;
    temperature = max + excursion;
  } else {
    // 80% normal, 20% mild drift slightly outside range
    if (Math.random() < 0.8) {
      temperature = midpoint + (Math.random() * 2 - 1) * halfSpan * 0.85;
    } else {
      const drift = 0.8 + Math.random() * 2.5;
      temperature = Math.random() < 0.8 ? max + drift : min - drift * 0.6;
    }
  }

  const humidity = 76 + Math.random() * 18;
  return {
    temperature_c: Math.round(temperature * 100) / 100,
    humidity_percent: Math.round(humidity * 10) / 10,
  };
}

module.exports = { generateSimulatedReading };
