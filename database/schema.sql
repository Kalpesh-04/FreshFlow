-- ============================================================================
-- FreshFlow: Cold-Chain Food Spoilage Prediction and Redistribution System
-- MySQL Database Schema (14 Core Tables)
-- Engine: InnoDB | Charset: utf8mb4
-- ============================================================================

USE railway;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS push_subscriptions;
DROP TABLE IF EXISTS produce_scans;
DROP TABLE IF EXISTS hygiene_checklists;
DROP TABLE IF EXISTS contact_messages;
DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS donation_requests;
DROP TABLE IF EXISTS discount_listings;
DROP TABLE IF EXISTS spoilage_predictions;
DROP TABLE IF EXISTS transport_orders;
DROP TABLE IF EXISTS vehicles;
DROP TABLE IF EXISTS temperature_logs;
DROP TABLE IF EXISTS product_batches;
DROP TABLE IF EXISTS ngos;
DROP TABLE IF EXISTS retailers;
DROP TABLE IF EXISTS warehouses;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

-- ----------------------------------------------------------------------------
-- 1. users: Authentication, profiles, and RBAC for all 6 FreshFlow roles
-- ----------------------------------------------------------------------------
CREATE TABLE users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'supplier', 'warehouse_manager', 'transporter', 'retailer', 'ngo') NOT NULL,
  phone VARCHAR(25) DEFAULT NULL,
  organization_name VARCHAR(160) DEFAULT NULL,
  address VARCHAR(255) DEFAULT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at DATETIME DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role (role),
  KEY idx_users_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. products: Master catalog of fruits & vegetables and ideal cold-chain specs
-- ----------------------------------------------------------------------------
CREATE TABLE products (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  category ENUM('fruit', 'vegetable', 'leafy_green', 'berry', 'root_vegetable') NOT NULL,
  description TEXT DEFAULT NULL,
  unit VARCHAR(20) NOT NULL DEFAULT 'kg',
  min_temp_c DECIMAL(5,2) NOT NULL DEFAULT 2.00,
  max_temp_c DECIMAL(5,2) NOT NULL DEFAULT 8.00,
  is_frozen TINYINT(1) NOT NULL DEFAULT 0,
  storage_instruction TEXT DEFAULT NULL,
  transport_instruction TEXT DEFAULT NULL,
  shelf_life_days SMALLINT UNSIGNED DEFAULT NULL,
  fssai_category VARCHAR(80) NOT NULL DEFAULT 'Fresh Produce',
  optimal_shelf_life_days SMALLINT UNSIGNED NOT NULL DEFAULT 10,
  base_price_per_unit DECIMAL(10,2) NOT NULL DEFAULT 50.00,
  image_url VARCHAR(255) DEFAULT NULL,
  created_by INT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_products_name (name),
  KEY idx_products_category (category),
  CONSTRAINT fk_products_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_products_temp_range CHECK (min_temp_c <= max_temp_c),
  CONSTRAINT chk_products_price CHECK (base_price_per_unit >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. warehouses: Cold-storage facilities managed by Warehouse Managers
-- ----------------------------------------------------------------------------
CREATE TABLE warehouses (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(140) NOT NULL,
  code VARCHAR(30) NOT NULL,
  location VARCHAR(200) NOT NULL,
  city VARCHAR(80) NOT NULL,
  manager_id INT UNSIGNED DEFAULT NULL,
  capacity_kg DECIMAL(12,2) NOT NULL DEFAULT 10000.00,
  used_capacity_kg DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  target_temp_c DECIMAL(5,2) NOT NULL DEFAULT 4.00,
  current_temp_c DECIMAL(5,2) NOT NULL DEFAULT 4.00,
  humidity_percent DECIMAL(5,2) DEFAULT 85.00,
  status ENUM('active', 'maintenance', 'full') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_warehouses_code (code),
  KEY idx_warehouses_manager (manager_id),
  KEY idx_warehouses_status (status),
  CONSTRAINT fk_warehouses_manager FOREIGN KEY (manager_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_warehouses_capacity CHECK (capacity_kg > 0 AND used_capacity_kg >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. retailers: Retailer business profiles linked to user accounts
-- ----------------------------------------------------------------------------
CREATE TABLE retailers (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  store_name VARCHAR(160) NOT NULL,
  license_number VARCHAR(80) DEFAULT NULL,
  location VARCHAR(200) NOT NULL,
  city VARCHAR(80) NOT NULL,
  contact_phone VARCHAR(25) DEFAULT NULL,
  storage_capacity_kg DECIMAL(10,2) DEFAULT 2000.00,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_retailers_user (user_id),
  CONSTRAINT fk_retailers_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. ngos: NGO organization profiles for food redistribution
-- ----------------------------------------------------------------------------
CREATE TABLE ngos (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  organization_name VARCHAR(180) NOT NULL,
  registration_number VARCHAR(80) DEFAULT NULL,
  location VARCHAR(200) NOT NULL,
  city VARCHAR(80) NOT NULL,
  contact_phone VARCHAR(25) DEFAULT NULL,
  daily_capacity_kg DECIMAL(10,2) DEFAULT 500.00,
  verified TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_ngos_user (user_id),
  KEY idx_ngos_verified (verified),
  CONSTRAINT fk_ngos_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. product_batches: Individual harvest lots tracked end-to-end
-- ----------------------------------------------------------------------------
CREATE TABLE product_batches (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  batch_code VARCHAR(40) NOT NULL,
  product_id INT UNSIGNED NOT NULL,
  supplier_id INT UNSIGNED NOT NULL,
  warehouse_id INT UNSIGNED DEFAULT NULL,
  quantity_kg DECIMAL(10,2) NOT NULL,
  remaining_qty_kg DECIMAL(10,2) NOT NULL,
  harvest_date DATE NOT NULL,
  expiry_date DATE NOT NULL,
  required_min_temp_c DECIMAL(5,2) NOT NULL,
  required_max_temp_c DECIMAL(5,2) NOT NULL,
  current_temp_c DECIMAL(5,2) DEFAULT NULL,
  storage_location VARCHAR(80) DEFAULT NULL,
  image_url VARCHAR(255) DEFAULT NULL,
  notes TEXT DEFAULT NULL,
  warehouse_status ENUM('pending', 'accepted', 'rejected') NOT NULL DEFAULT 'pending',
  batch_status ENUM('harvested', 'in_transit', 'in_storage', 'listed_discount', 'donated', 'disposed', 'sold_out') NOT NULL DEFAULT 'harvested',
  risk_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  risk_level ENUM('safe', 'monitor', 'near_expiry', 'high_risk') NOT NULL DEFAULT 'safe',
  recommended_action ENUM('normal_sale', 'temperature_correction', 'discount_sale', 'ngo_donation', 'disposal') NOT NULL DEFAULT 'normal_sale',
  donated_qty_kg DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  wasted_qty_kg DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  sold_qty_kg DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  reserved_qty_kg DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  available_qty_kg DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  approved_donation_qty_kg DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  compliance_status ENUM('compliant','temperature_warning','hygiene_pending','non_compliant','expired','rejected','disposal_required') NOT NULL DEFAULT 'hygiene_pending',
  hygiene_status ENUM('pending','passed','failed') NOT NULL DEFAULT 'pending',
  last_compliance_check_at DATETIME DEFAULT NULL,
  rejected_reason VARCHAR(255) DEFAULT NULL,
  fefo_priority INT UNSIGNED DEFAULT NULL,
  thaw_detected TINYINT(1) NOT NULL DEFAULT 0,
  updated_by INT UNSIGNED DEFAULT NULL,
  received_at DATETIME DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_batches_code (batch_code),
  KEY idx_batches_product (product_id),
  KEY idx_batches_supplier (supplier_id),
  KEY idx_batches_warehouse (warehouse_id),
  KEY idx_batches_expiry (expiry_date),
  KEY idx_batches_risk_level (risk_level),
  KEY idx_batches_status (batch_status),
  KEY idx_batches_wh_status (warehouse_status),
  KEY idx_batches_remaining (remaining_qty_kg),
  KEY idx_batches_reserved (reserved_qty_kg),
  CONSTRAINT fk_batches_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT,
  CONSTRAINT fk_batches_supplier FOREIGN KEY (supplier_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_batches_warehouse FOREIGN KEY (warehouse_id) REFERENCES warehouses(id) ON DELETE SET NULL,
  CONSTRAINT chk_batches_qty CHECK (quantity_kg > 0 AND remaining_qty_kg >= 0),
  CONSTRAINT chk_batches_dates CHECK (expiry_date >= harvest_date),
  CONSTRAINT chk_batches_temps CHECK (required_min_temp_c <= required_max_temp_c),
  CONSTRAINT chk_batches_risk CHECK (risk_score >= 0 AND risk_score <= 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. temperature_logs: Time-series warehouse & in-transit readings (simulated/IoT)
-- ----------------------------------------------------------------------------
CREATE TABLE temperature_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  batch_id INT UNSIGNED DEFAULT NULL,
  warehouse_id INT UNSIGNED DEFAULT NULL,
  source ENUM('warehouse_sensor', 'transport_sensor', 'manual', 'simulator') NOT NULL DEFAULT 'simulator',
  temperature_c DECIMAL(5,2) NOT NULL,
  humidity_percent DECIMAL(5,2) DEFAULT NULL,
  safe_min_c DECIMAL(5,2) DEFAULT NULL,
  safe_max_c DECIMAL(5,2) DEFAULT NULL,
  is_violation TINYINT(1) NOT NULL DEFAULT 0,
  deviation_c DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  recorded_by INT UNSIGNED DEFAULT NULL,
  recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_templogs_batch (batch_id),
  KEY idx_templogs_warehouse (warehouse_id),
  KEY idx_templogs_violation (is_violation),
  KEY idx_templogs_recorded_at (recorded_at),
  CONSTRAINT fk_templogs_batch FOREIGN KEY (batch_id) REFERENCES product_batches(id) ON DELETE CASCADE,
  CONSTRAINT fk_templogs_warehouse FOREIGN KEY (warehouse_id) REFERENCES warehouses(id) ON DELETE SET NULL,
  CONSTRAINT fk_templogs_user FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. vehicles: Refrigerated fleet managed by Transporters
-- ----------------------------------------------------------------------------
CREATE TABLE vehicles (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  vehicle_number VARCHAR(30) NOT NULL,
  vehicle_type VARCHAR(60) NOT NULL DEFAULT 'Refrigerated Truck',
  driver_name VARCHAR(120) NOT NULL,
  driver_phone VARCHAR(25) NOT NULL,
  transporter_id INT UNSIGNED DEFAULT NULL,
  capacity_kg DECIMAL(10,2) NOT NULL DEFAULT 3000.00,
  min_temp_c DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  max_temp_c DECIMAL(5,2) NOT NULL DEFAULT 8.00,
  current_temp_c DECIMAL(5,2) DEFAULT 4.00,
  status ENUM('available', 'in_transit', 'maintenance') NOT NULL DEFAULT 'available',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_vehicles_number (vehicle_number),
  KEY idx_vehicles_transporter (transporter_id),
  KEY idx_vehicles_status (status),
  CONSTRAINT fk_vehicles_transporter FOREIGN KEY (transporter_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 9. transport_orders: Cold-chain shipments from suppliers to warehouses/NGOs
-- ----------------------------------------------------------------------------
CREATE TABLE transport_orders (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_code VARCHAR(40) NOT NULL,
  batch_id INT UNSIGNED NOT NULL,
  vehicle_id INT UNSIGNED DEFAULT NULL,
  transporter_id INT UNSIGNED DEFAULT NULL,
  origin VARCHAR(200) NOT NULL,
  destination VARCHAR(200) NOT NULL,
  scheduled_pickup DATETIME NOT NULL,
  actual_pickup DATETIME DEFAULT NULL,
  scheduled_delivery DATETIME NOT NULL,
  actual_delivery DATETIME DEFAULT NULL,
  delay_hours DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  delay_reason VARCHAR(255) DEFAULT NULL,
  current_temp_c DECIMAL(5,2) DEFAULT NULL,
  status ENUM('assigned', 'picked_up', 'in_transit', 'delayed', 'delivered', 'cancelled') NOT NULL DEFAULT 'assigned',
  notes TEXT DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_transport_code (order_code),
  KEY idx_transport_batch (batch_id),
  KEY idx_transport_vehicle (vehicle_id),
  KEY idx_transport_transporter (transporter_id),
  KEY idx_transport_status (status),
  CONSTRAINT fk_transport_batch FOREIGN KEY (batch_id) REFERENCES product_batches(id) ON DELETE CASCADE,
  CONSTRAINT fk_transport_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE SET NULL,
  CONSTRAINT fk_transport_transporter FOREIGN KEY (transporter_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 10. spoilage_predictions: Historical risk calculations & recommendations
-- ----------------------------------------------------------------------------
CREATE TABLE spoilage_predictions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  batch_id INT UNSIGNED NOT NULL,
  expiry_risk_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  temperature_risk_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  delay_risk_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  storage_duration_risk_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  total_risk_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  risk_level ENUM('safe', 'monitor', 'near_expiry', 'high_risk') NOT NULL,
  recommended_action ENUM('normal_sale', 'temperature_correction', 'discount_sale', 'ngo_donation', 'disposal') NOT NULL,
  days_to_expiry INT NOT NULL DEFAULT 0,
  storage_days INT NOT NULL DEFAULT 0,
  max_temp_deviation_c DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  transport_delay_hours DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  prediction_engine VARCHAR(50) NOT NULL DEFAULT 'rule_engine_v1',
  explanation TEXT DEFAULT NULL,
  predicted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_predictions_batch (batch_id),
  KEY idx_predictions_level (risk_level),
  KEY idx_predictions_date (predicted_at),
  CONSTRAINT fk_predictions_batch FOREIGN KEY (batch_id) REFERENCES product_batches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 11. discount_listings: Retailer markdown listings for near-expiry produce
-- ----------------------------------------------------------------------------
CREATE TABLE discount_listings (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  batch_id INT UNSIGNED NOT NULL,
  retailer_id INT UNSIGNED NOT NULL,
  title VARCHAR(180) NOT NULL,
  quantity_kg DECIMAL(10,2) NOT NULL,
  sold_quantity_kg DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  original_price_per_kg DECIMAL(10,2) NOT NULL,
  discount_percent DECIMAL(5,2) NOT NULL,
  discounted_price_per_kg DECIMAL(10,2) NOT NULL,
  revenue DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  reserved_qty_kg DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  created_by INT UNSIGNED DEFAULT NULL,
  sold_out_at DATETIME DEFAULT NULL,
  valid_until DATE NOT NULL,
  status ENUM('active', 'sold_out', 'expired', 'paused') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_discounts_batch (batch_id),
  KEY idx_discounts_retailer (retailer_id),
  KEY idx_discounts_status (status),
  CONSTRAINT fk_discounts_batch FOREIGN KEY (batch_id) REFERENCES product_batches(id) ON DELETE CASCADE,
  CONSTRAINT fk_discounts_retailer FOREIGN KEY (retailer_id) REFERENCES retailers(id) ON DELETE CASCADE,
  CONSTRAINT chk_discounts_percent CHECK (discount_percent >= 0 AND discount_percent <= 95),
  CONSTRAINT chk_discounts_qty CHECK (quantity_kg > 0 AND sold_quantity_kg >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 12. donation_requests: NGO claims, pickup scheduling, & confirmed donations
-- ----------------------------------------------------------------------------
CREATE TABLE donation_requests (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  request_code VARCHAR(40) NOT NULL,
  batch_id INT UNSIGNED NOT NULL,
  ngo_id INT UNSIGNED NOT NULL,
  requested_qty_kg DECIMAL(10,2) NOT NULL,
  approved_qty_kg DECIMAL(10,2) DEFAULT NULL,
  pickup_date DATETIME DEFAULT NULL,
  pickup_location VARCHAR(200) DEFAULT NULL,
  distributed_at DATETIME DEFAULT NULL,
  beneficiaries_count INT UNSIGNED DEFAULT NULL,
  status ENUM('pending', 'approved', 'scheduled', 'distributed', 'rejected', 'cancelled') NOT NULL DEFAULT 'pending',
  approved_by INT UNSIGNED DEFAULT NULL,
  approved_at DATETIME DEFAULT NULL,
  scheduled_by INT UNSIGNED DEFAULT NULL,
  distributed_by INT UNSIGNED DEFAULT NULL,
  cancelled_by INT UNSIGNED DEFAULT NULL,
  status_history JSON DEFAULT NULL,
  notes TEXT DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_donations_code (request_code),
  KEY idx_donations_batch (batch_id),
  KEY idx_donations_ngo (ngo_id),
  KEY idx_donations_status (status),
  CONSTRAINT fk_donations_batch FOREIGN KEY (batch_id) REFERENCES product_batches(id) ON DELETE CASCADE,
  CONSTRAINT fk_donations_ngo FOREIGN KEY (ngo_id) REFERENCES ngos(id) ON DELETE CASCADE,
  CONSTRAINT chk_donations_qty CHECK (requested_qty_kg > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 13. notifications: Real-time alerts for expiry, temp, delays, risk & NGOs
-- ----------------------------------------------------------------------------
CREATE TABLE notifications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED DEFAULT NULL,
  target_role ENUM('all', 'admin', 'supplier', 'warehouse_manager', 'transporter', 'retailer', 'ngo') DEFAULT NULL,
  type ENUM('near_expiry', 'temperature_alert', 'delivery_delay', 'high_risk', 'donation_request', 'donation_completed', 'system') NOT NULL,
  severity ENUM('info', 'warning', 'danger', 'success') NOT NULL DEFAULT 'info',
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  related_entity_type VARCHAR(50) DEFAULT NULL,
  related_entity_id INT UNSIGNED DEFAULT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notifications_user (user_id),
  KEY idx_notifications_role (target_role),
  KEY idx_notifications_type (type),
  KEY idx_notifications_read (is_read),
  KEY idx_notifications_created (created_at),
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 14. audit_logs: Immutable activity trail for governance & sales history
-- ----------------------------------------------------------------------------
CREATE TABLE audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED DEFAULT NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id INT UNSIGNED DEFAULT NULL,
  details JSON DEFAULT NULL,
  ip_address VARCHAR(45) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_audit_user (user_id),
  KEY idx_audit_entity (entity_type, entity_id),
  KEY idx_audit_action (action),
  KEY idx_audit_created (created_at),
  CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 15. contact_messages: Public Contact Us inquiries reviewed by Admin
-- ----------------------------------------------------------------------------
CREATE TABLE contact_messages (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL,
  subject VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  status ENUM('new', 'read', 'replied') NOT NULL DEFAULT 'new',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_contact_status (status),
  KEY idx_contact_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 16. hygiene_checklists: FSSAI-aligned 9-point warehouse hygiene inspections
-- ----------------------------------------------------------------------------
CREATE TABLE hygiene_checklists (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  warehouse_id INT UNSIGNED NOT NULL,
  submitted_by INT UNSIGNED NOT NULL,
  storage_area_clean TINYINT(1) NOT NULL DEFAULT 0,
  food_above_floor TINYINT(1) NOT NULL DEFAULT 0,
  separated_from_chemicals TINYINT(1) NOT NULL DEFAULT 0,
  raw_processed_separated TINYINT(1) NOT NULL DEFAULT 0,
  rejected_returned_separated TINYINT(1) NOT NULL DEFAULT 0,
  packaging_intact TINYINT(1) NOT NULL DEFAULT 0,
  pest_control_completed TINYINT(1) NOT NULL DEFAULT 0,
  cleaning_completed TINYINT(1) NOT NULL DEFAULT 0,
  staff_hygiene_completed TINYINT(1) NOT NULL DEFAULT 0,
  overall_status ENUM('passed', 'failed') NOT NULL DEFAULT 'failed',
  notes TEXT DEFAULT NULL,
  submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_hygiene_warehouse (warehouse_id),
  KEY idx_hygiene_status (overall_status),
  KEY idx_hygiene_submitted (submitted_at),
  CONSTRAINT fk_hygiene_warehouse FOREIGN KEY (warehouse_id) REFERENCES warehouses(id) ON DELETE CASCADE,
  CONSTRAINT fk_hygiene_user FOREIGN KEY (submitted_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 17. produce_scans: Real AI Produce Scanner history linked to batches
-- ----------------------------------------------------------------------------
CREATE TABLE produce_scans (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  batch_id INT UNSIGNED DEFAULT NULL,
  batch_code VARCHAR(40) DEFAULT NULL,
  scanned_by INT UNSIGNED DEFAULT NULL,
  produce_name VARCHAR(120) NOT NULL,
  produce_category VARCHAR(60) DEFAULT NULL,
  image_url VARCHAR(255) DEFAULT NULL,
  freshness_score DECIMAL(5,2) NOT NULL,
  defect_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  browning_percent DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  fresh_color_percent DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  surface_uniformity DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  estimated_shelf_life_days SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  grade VARCHAR(40) NOT NULL,
  defect_classification VARCHAR(200) DEFAULT NULL,
  confidence_percent DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  recommended_action ENUM('normal_sale', 'temperature_correction', 'discount_sale', 'ngo_donation', 'disposal') NOT NULL DEFAULT 'normal_sale',
  suggested_discount_percent TINYINT UNSIGNED NOT NULL DEFAULT 0,
  recommendations_json JSON DEFAULT NULL,
  metrics_json JSON DEFAULT NULL,
  ai_engine VARCHAR(60) NOT NULL DEFAULT 'freshflow_cv_v2',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_scans_batch (batch_id),
  KEY idx_scans_batch_code (batch_code),
  KEY idx_scans_user (scanned_by),
  KEY idx_scans_created (created_at),
  CONSTRAINT fk_scans_batch FOREIGN KEY (batch_id) REFERENCES product_batches(id) ON DELETE SET NULL,
  CONSTRAINT fk_scans_user FOREIGN KEY (scanned_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 18. push_subscriptions: Web Push API subscriptions for real-time alerts
-- ----------------------------------------------------------------------------
CREATE TABLE push_subscriptions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  role VARCHAR(32) NOT NULL,
  endpoint VARCHAR(700) NOT NULL,
  p256dh VARCHAR(255) NOT NULL,
  auth VARCHAR(255) NOT NULL,
  user_agent VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_push_endpoint (endpoint(500)),
  KEY idx_push_user (user_id),
  KEY idx_push_role (role),
  CONSTRAINT fk_push_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
