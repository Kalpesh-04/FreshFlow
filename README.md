# FreshFlow: Cold-Chain Food Spoilage Prediction and Redistribution System

**MCA Software Project-II** — Full-stack web application designed to reduce fruits and vegetables wastage by monitoring product batches, expiry dates, cold-storage temperatures, transportation status, predictive spoilage risk, dynamic discount sales, and NGO donations.

## Key Features

- **JWT Authentication & RBAC** across 6 roles (`admin`, `supplier`, `warehouse_manager`, `transporter`, `retailer`, `ngo`) with `bcrypt` password hashing and protected React routes.
- **Supplier Module** — Add product batches with harvest/expiry dates, target temperature range, product image upload, batch history, and delivery tracking.
- **Warehouse Module** — Inspect incoming batches, accept/reject shipments, assign cold storage bays, log temperatures, and view risk-categorized stock.
- **Transportation Module** — Manage refrigerated vehicles & drivers, dispatch transport orders, update pickup/delivery status, record delays, and simulate in-transit temperatures.
- **Spoilage Prediction Engine** — Multi-factor scoring across expiry (40%), temperature deviation (30%), transport delay (15%), and storage duration (15%), classifying batches into:
  - **Safe (0–30%)** — Green
  - **Monitor (31–60%)** — Yellow
  - **Near Expiry (61–80%)** — Orange
  - **High Risk (81–100%)** — Red
  - With actionable recommendations: *Normal Sale*, *Temperature Correction*, *Discount Sale*, *NGO Donation*, or *Disposal*.
- **Retailer Discount Module** — Create percentage-based markdown listings for near-expiry produce, record sales, manage stock, and inspect order history.
- **NGO Redistribution Module** — Browse edible high-risk/near-expiry batches, request specific quantities, schedule pickups, confirm distribution with beneficiary counts, and view history.
- **Admin Dashboard & Notifications** — Real-time KPIs, Chart.js visualizations, temperature alerts, recent audit activities, and 6 notification triggers.
- **8 Operational Reports** — Daily stock, product expiry, spoilage risk, temperature violations, food wastage, donations, discount sales, and warehouse performance (JSON, CSV export, and print view).

## Tech Stack

- **Frontend:** React 18, Vite 5, Tailwind CSS 3, React Router 6, Axios, Chart.js, Lucide Icons
- **Backend:** Node.js, Express.js 4, MySQL2, JWT, bcryptjs, Multer, Express Validator, Helmet, Morgan
- **Database:** MySQL 8 (14 normalized InnoDB tables with PKs, FKs, indexes, checks, timestamps)
- **Testing:** Node.js built-in test runner (`node --test`) + Supertest

## Quick Start (Local Installation)

### 1. Prerequisites
- Node.js >= 18
- MySQL 8+ (e.g., WampServer, XAMPP, or standalone MySQL Server)

### 2. Configure Environment
```bash
cp backend/.env.example backend/.env
```
Update `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` inside `backend/.env`.

### 3. Install Dependencies
```bash
npm run install:all
```

### 4. Initialize Schema & Seed Demo Data
Make sure MySQL is running, then run:
```bash
npm run seed
```
*(This imports `database/schema.sql`, creates all 14 tables in `freshflow_db`, and populates demo users, warehouses, products, 12 batches, temperature logs, transport orders, predictions, discounts, donations, notifications, and audit logs.)*

### 5. Run Backend & Frontend
In two terminals:
```bash
# Terminal 1 — Express API (http://localhost:5000)
npm run dev:backend

# Terminal 2 — React Vite App (http://localhost:5173)
npm run dev:frontend
```

### 6. Run Tests & Production Build
```bash
npm test          # Runs backend unit & integration tests
npm run build     # Builds frontend/dist production bundle
```

## Sample Login Credentials

All demo accounts share the password: **`FreshFlow@123`**

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@freshflow.in` | `FreshFlow@123` |
| Supplier 1 | `supplier1@freshflow.in` | `FreshFlow@123` |
| Supplier 2 | `supplier2@freshflow.in` | `FreshFlow@123` |
| Warehouse Manager 1 | `warehouse1@freshflow.in` | `FreshFlow@123` |
| Warehouse Manager 2 | `warehouse2@freshflow.in` | `FreshFlow@123` |
| Transporter 1 | `transporter1@freshflow.in` | `FreshFlow@123` |
| Transporter 2 | `transporter2@freshflow.in` | `FreshFlow@123` |
| Retailer 1 | `retailer1@freshflow.in` | `FreshFlow@123` |
| Retailer 2 | `retailer2@freshflow.in` | `FreshFlow@123` |
| NGO 1 | `ngo1@freshflow.in` | `FreshFlow@123` |
| NGO 2 | `ngo2@freshflow.in` | `FreshFlow@123` |

## Documentation Index

- [System Architecture & ER Diagram](docs/ARCHITECTURE.md)
- [REST API Documentation](docs/API.md)
- [User Manual](docs/USER_MANUAL.md)
- [Testing Report](docs/TESTING_REPORT.md)
- [Future Scope](docs/FUTURE_SCOPE.md)
- [Database Schema SQL](database/schema.sql)
