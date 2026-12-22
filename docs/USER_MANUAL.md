# FreshFlow User Manual

## Role-by-Role Workflows

### 1. Admin (`admin@freshflow.in` / `FreshFlow@123`)
- Monitor system-wide KPIs, spoilage risk distribution, temperature alerts, and warehouse utilization on **Dashboard**.
- Manage all stakeholder accounts, assign roles, and activate/deactivate users on **User Management**.
- Review all 8 operational reports and export CSV / print on **Reports**.
- Trigger global spoilage risk recalculations on **Spoilage Risk**.

### 2. Supplier (`supplier1@freshflow.in` / `FreshFlow@123`)
- Register new produce lots via **Add Product Batch** (choose existing or create new product, enter quantity, harvest/expiry dates, safe temp range, and upload image).
- Track incoming acceptance, storage status, and linked shipments on **Products & Batches** and **Transport Orders**.

### 3. Warehouse Manager (`warehouse1@freshflow.in` / `FreshFlow@123`)
- Inspect pending supplier shipments on **Warehouse Stock**, click **Accept** (assign cold hub & bay) or **Reject**.
- Monitor cold-storage temperatures on **Temperature Monitor**; click **Simulate Readings** or **Simulate Heat Spike** to test excursion alerts and automatic risk updates.
- Approve and schedule NGO donation pickups on **NGO Donations**.

### 4. Transporter (`transporter1@freshflow.in` / `FreshFlow@123`)
- Register refrigerated vehicles and drivers on **Transport Orders → Add Vehicle**.
- Update delivery statuses (`picked_up`, `in_transit`, `delayed`, `delivered`), log delay hours and reasons, and simulate in-transit cooling changes (**Sim** button).

### 5. Retailer (`retailer1@freshflow.in` / `FreshFlow@123`)
- Open **Discount Sales** to browse near-expiry and monitor-level stock.
- Create markdown listings with a target discount percentage (live price preview calculated automatically).
- Click **Record Sale** to deduct stock and update revenue & order history.

### 6. NGO (`ngo1@freshflow.in` / `FreshFlow@123`)
- Open **NGO Donations** to view edible near-expiry and high-risk batches.
- Submit a claim specifying required quantity and pickup date.
- Once delivered, click **Confirm Distributed** and enter beneficiaries served to close the redistribution loop.

## Notifications & Profile
- Click the **Bell** icon in the header or open **Notifications** to filter alerts by type (`near_expiry`, `temperature_alert`, `delivery_delay`, `high_risk`, `donation_request`, `donation_completed`) and mark them read.
- Visit **Profile & Settings** to update personal/organization details or change your password.
