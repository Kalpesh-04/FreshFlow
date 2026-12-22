# System Architecture & ER Diagram

## 1. High-Level Architecture

FreshFlow follows a clean three-tier MVC/Service-oriented web architecture:

```mermaid
flowchart LR
  subgraph Client["Presentation Tier (React + Vite + Tailwind)"]
    UI["16 Role-Based Pages & Chart.js Dashboards"]
    AuthCtx["AuthContext & ProtectedRoute (RBAC)"]
    Axios["Axios API Client (JWT Bearer)"]
  end

  subgraph Server["Application Tier (Node.js + Express)"]
    Routes["14 REST Route Modules"]
    MW["Helmet, CORS, Rate Limit, JWT Auth, Multer, Validator"]
    Ctrl["Domain Controllers"]
    Risk["Spoilage Risk Engine (spoilageService.js)"]
    Sim["IoT Temp Simulator (simulatorService.js)"]
    Notif["Notification & Audit Services"]
  end

  subgraph Data["Data Tier (MySQL 8 / InnoDB)"]
    DB[("freshflow_db — 14 Normalized Tables")]
    FS["Local /uploads Storage"]
  end

  UI --> AuthCtx --> Axios --> Routes
  Routes --> MW --> Ctrl
  Ctrl --> Risk & Sim & Notif
  Ctrl --> DB
  MW --> FS
```

## 2. Database Schema & Entity-Relationship Diagram (14 Tables)

```mermaid
erDiagram
  users ||--o{ product_batches : supplies
  users ||--o{ warehouses : manages
  users ||--o| retailers : owns
  users ||--o| ngos : operates
  users ||--o{ vehicles : drives
  users ||--o{ transport_orders : executes
  users ||--o{ notifications : receives
  users ||--o{ audit_logs : triggers

  products ||--o{ product_batches : defines
  warehouses ||--o{ product_batches : stores
  warehouses ||--o{ temperature_logs : logs

  product_batches ||--o{ temperature_logs : monitors
  product_batches ||--o{ transport_orders : ships
  product_batches ||--o{ spoilage_predictions : predicts
  product_batches ||--o{ discount_listings : discounts
  product_batches ||--o{ donation_requests : donates

  vehicles ||--o{ transport_orders : assigned_to
  retailers ||--o{ discount_listings : lists
  ngos ||--o{ donation_requests : requests
```

### Table Summary

| # | Table | Purpose |
|---|-------|---------|
| 1 | `users` | Auth credentials, role ENUM (6 roles), profile, active state |
| 2 | `products` | Produce master catalog, ideal temperature ranges & shelf life |
| 3 | `warehouses` | Cold-storage hubs, capacity, target & live temperature |
| 4 | `retailers` | Retailer store profiles linked to `users` |
| 5 | `ngos` | Verified NGO organization profiles linked to `users` |
| 6 | `product_batches` | End-to-end batch lifecycle, expiry, risk score & action |
| 7 | `temperature_logs` | Time-series simulated/manual sensor readings & violations |
| 8 | `vehicles` | Refrigerated fleet & driver metadata |
| 9 | `transport_orders` | Pickups, deliveries, delays & transit temps |
| 10 | `spoilage_predictions` | Historical 4-factor risk calculations & explanations |
| 11 | `discount_listings` | Near-expiry retailer markdowns, stock sold & revenue |
| 12 | `donation_requests` | NGO claims, pickup schedules & beneficiary distribution |
| 13 | `notifications` | Multi-channel role/user alerts for all 6 event types |
| 14 | `audit_logs` | Immutable governance trail & discount sales ledger |

## 3. Spoilage Prediction Algorithm (`rule_engine_v1`)

Total spoilage risk score $R \in [0, 100]$:

$$
R = 0.40 \cdot R_{\text{expiry}} + 0.30 \cdot R_{\text{temp}} + 0.15 \cdot R_{\text{delay}} + 0.15 \cdot R_{\text{storage}}
$$

- **Expiry Risk (40%):** Based on remaining shelf life ratio, with floor thresholds at ≤3 days (68%), 2 days (80%), 1 day (92%), expired (100%).
- **Temperature Risk (30%):** $\min(100, \Delta T_{\max} \times 16 + \min(25, V \times 6))$ where $\Delta T_{\max}$ is max deviation outside `[min_temp, max_temp]` and $V$ is violation count.
- **Transport Delay Risk (15%):** $\min(100, \text{delayHours} \times 14)$.
- **Storage Duration Risk (15%):** $\min(100, (\text{storageDays} / \text{totalShelfLife}) \times 100)$.

### Risk Bands & Actions
| Score | Level | Color | Typical Action |
|-------|-------|-------|----------------|
| 0–30% | `safe` | Green | Normal Sale |
| 31–60% | `monitor` | Yellow | Temperature Correction / Normal Sale |
| 61–80% | `near_expiry` | Orange | Discount Sale / Temp Correction |
| 81–100% | `high_risk` | Red | NGO Donation / Disposal |
