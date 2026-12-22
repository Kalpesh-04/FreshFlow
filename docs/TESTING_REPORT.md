# FreshFlow Testing Report

## Test Environment
- **Runtime:** Node.js v24.21.0
- **Test Runner:** Built-in `node:test` + `node:assert/strict` + `supertest`
- **Build Verification:** Vite 5 production build (`npm run build`)

## Test Coverage Matrix

| Area | Test Type | Description | Status |
|------|-----------|-------------|--------|
| Expiry Calculation | Unit | Computes exact calendar days between harvest and expiry dates | Pass |
| Temperature Alerts | Unit | Detects safe, heat excursion, and cold excursion deviations | Pass |
| Simulator | Unit | Generates numeric readings and forced thermal spikes | Pass |
| Spoilage Risk Engine | Unit | Safe (0–30%), Monitor (31–60%), Near Expiry (61–80%), High Risk (81–100%), Disposal on expired | Pass |
| Authentication | Integration | Rejects invalid credentials (401) and missing Bearer tokens (401) | Pass |
| Role-Based Access | Integration | Blocks Supplier from Admin `/api/users` (403); allows Admin (200) | Pass |
| Batch Validation | Integration | Rejects expiry < harvest (400) and negative quantity (400); accepts valid batch (201) | Pass |
| Temp Violation Alert | Integration | Out-of-range reading creates `temperature_alert` notification | Pass |
| Donation Request | Integration | Blocks over-requesting stock (400); creates pending request (201) | Pass |
| Report Generation | Integration | Serves JSON & CSV reports; rejects unknown report type (400) | Pass |
| Frontend Build | Build | Compiles all 16 React pages, Tailwind CSS, and Chart.js bundle | Pass |

## Running Tests
```bash
npm test
npm run build
```

## Calibration Note
During unit testing, the temperature risk slope (`deviation * 12 → 16`) and transport delay slope (`delayHours * 8.5 → 14`) were calibrated so that produce expiring within 1–2 days alongside a 4°C+ cooling breach and multi-hour delay reliably scores in the **High Risk (81–100%)** band, matching real-world food safety urgency.
