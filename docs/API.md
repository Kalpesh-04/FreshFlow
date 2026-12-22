# FreshFlow REST API Documentation

Base URL: `http://localhost:5000/api`  
Authentication: `Authorization: Bearer <JWT_TOKEN>` (required on all endpoints except `/health`, `/auth/login`, `/auth/register`).

## Health
- `GET /api/health` — Returns service and MySQL connectivity status.

## Authentication (`/api/auth`)
- `POST /api/auth/register` — Register new user (creates linked retailer/NGO profile automatically).
- `POST /api/auth/login` — Authenticate user and receive JWT + profile.
- `POST /api/auth/logout` — Log audit event and end session.
- `GET /api/auth/me` — Fetch logged-in user and role-specific profile.
- `PUT /api/auth/profile` — Update name, phone, organization, address.
- `PUT /api/auth/change-password` — Update password after verifying current password.

## User Management (`/api/users`) — Admin only
- `GET /api/users` — List/filter users (`role`, `search`, `is_active`).
- `GET /api/users/transporters` — List active transporters (Admin/Warehouse/Supplier/Transporter).
- `GET /api/users/audit-logs` — Recent system audit entries.
- `POST /api/users` — Create user account.
- `PUT /api/users/:id` — Update role, info, or active flag.
- `DELETE /api/users/:id` — Remove user account.

## Products & Batches (`/api/products`, `/api/batches`)
- `GET /api/products` — List catalog with stock aggregates.
- `POST /api/products` — Create product (multipart `image` supported).
- `GET /api/batches` — List batches with filters (`risk_level`, `warehouse_id`, `warehouse_status`, `search`).
- `GET /api/batches/:id` — Full batch detail with temperature logs, transport orders, and predictions.
- `POST /api/batches` — Add new supplier batch (multipart `image` supported); auto-computes initial risk.
- `PATCH /api/batches/:id/review` — Accept or reject incoming batch (`action: 'accept' | 'reject'`).
- `PUT /api/batches/:id` — Update storage bay or batch status.
- `DELETE /api/batches/:id` — Delete batch (Admin).

## Warehouses (`/api/warehouses`)
- `GET /api/warehouses` — List warehouses with live risk-bucketed stock sums.
- `GET /api/warehouses/:id` — Warehouse detail + stored batches.
- `POST /api/warehouses` — Create cold-storage hub (Admin).
- `PUT /api/warehouses/:id` — Update target temperature, status, capacity.

## Temperature Logs (`/api/temperature-logs`)
- `GET /api/temperature-logs` — List logs (`batch_id`, `warehouse_id`, `violations_only`, `limit`).
- `POST /api/temperature-logs` — Record manual/sensor reading; checks range, emits alert, recalculates risk.
- `POST /api/temperature-logs/simulate` — Simulate readings (`batch_id?`, `simulate_spike?`).

## Vehicles & Transport Orders (`/api/vehicles`, `/api/transport-orders`)
- `GET /api/vehicles` — List fleet vehicles.
- `POST /api/vehicles` — Add vehicle & driver.
- `PUT /api/vehicles/:id` — Update vehicle status or temp.
- `GET /api/transport-orders` — List assigned/all transport orders.
- `POST /api/transport-orders` — Create dispatch order.
- `PATCH /api/transport-orders/:id/status` — Update pickup/delivery status, delay hours, reason, temp.
- `POST /api/transport-orders/:id/simulate-temp` — Simulate in-transit temperature reading.

## Spoilage Predictions (`/api/spoilage`)
- `GET /api/spoilage` — Summary counts + latest 4-factor risk breakdown per active batch.
- `POST /api/spoilage/preview` — Pure what-if risk preview.
- `POST /api/spoilage/recalculate` — Recalculate all active batches.
- `POST /api/spoilage/recalculate/:batchId` — Recalculate a specific batch.

## Discount Listings (`/api/discounts`)
- `GET /api/discounts` — List discount offers.
- `GET /api/discounts/sales` — Retailer order & sale history ledger.
- `POST /api/discounts` — Create near-expiry markdown listing.
- `POST /api/discounts/:id/sell` — Record sale, decrement stock, accumulate revenue.

## NGO Donations (`/api/donations`)
- `GET /api/donations/available` — Edible high-risk & near-expiry batches available for NGOs.
- `GET /api/donations` — List donation requests & history.
- `POST /api/donations` — Submit NGO donation request with quantity & pickup date.
- `PATCH /api/donations/:id/status` — Approve, schedule, or confirm distribution (`beneficiaries_count`).

## Notifications & Dashboard (`/api/notifications`, `/api/dashboard`)
- `GET /api/notifications` — Role-scoped alerts with unread count (`type`, `unread_only`).
- `PATCH /api/notifications/:id/read` — Mark single notification read.
- `PATCH /api/notifications/read-all` — Mark all visible notifications read.
- `GET /api/dashboard/summary` — KPIs, risk chart, temp alerts, recent audit logs, warehouse & product reports.

## Reports (`/api/reports/:type`)
Supported types (append `?format=csv` for downloadable CSV):
- `daily-stock`
- `expiry`
- `spoilage-risk`
- `temperature-violations`
- `food-wastage`
- `donations`
- `discount-sales`
- `warehouse-performance`
