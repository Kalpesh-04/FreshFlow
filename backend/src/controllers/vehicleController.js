const db = require('../config/db');
const { AppError, asyncHandler } = require('../middleware/errorHandler');

const listVehicles = asyncHandler(async (_req, res) => {
  const rows = await db.query(
    `SELECT v.*, u.full_name AS transporter_name
     FROM vehicles v
     LEFT JOIN users u ON u.id = v.transporter_id
     ORDER BY v.created_at DESC`
  );
  res.json({ success: true, data: rows });
});

const createVehicle = asyncHandler(async (req, res) => {
  const { vehicle_number, vehicle_type, driver_name, driver_phone, capacity_kg, min_temp_c, max_temp_c, transporter_id } = req.body;
  const ownerId = transporter_id || (req.user.role === 'transporter' ? req.user.id : null);

  const result = await db.query(
    `INSERT INTO vehicles (vehicle_number, vehicle_type, driver_name, driver_phone, transporter_id, capacity_kg, min_temp_c, max_temp_c, current_temp_c)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      vehicle_number.trim().toUpperCase(),
      vehicle_type || 'Refrigerated Truck',
      driver_name.trim(),
      driver_phone.trim(),
      ownerId,
      Number(capacity_kg) || 3000,
      Number(min_temp_c) || 0,
      Number(max_temp_c) || 8,
      (Number(min_temp_c || 0) + Number(max_temp_c || 8)) / 2,
    ]
  );

  const created = await db.query('SELECT * FROM vehicles WHERE id = ?', [result.insertId]);
  res.status(201).json({ success: true, message: 'Vehicle registered successfully', data: created[0] });
});

const updateVehicle = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const rows = await db.query('SELECT * FROM vehicles WHERE id = ?', [id]);
  if (!rows.length) throw new AppError('Vehicle not found', 404);
  const v = rows[0];

  await db.query(
    `UPDATE vehicles
     SET driver_name = ?, driver_phone = ?, vehicle_type = ?, capacity_kg = ?,
         current_temp_c = ?, status = ?
     WHERE id = ?`,
    [
      req.body.driver_name ?? v.driver_name,
      req.body.driver_phone ?? v.driver_phone,
      req.body.vehicle_type ?? v.vehicle_type,
      req.body.capacity_kg !== undefined ? Number(req.body.capacity_kg) : v.capacity_kg,
      req.body.current_temp_c !== undefined ? Number(req.body.current_temp_c) : v.current_temp_c,
      req.body.status ?? v.status,
      id,
    ]
  );

  const updated = await db.query('SELECT * FROM vehicles WHERE id = ?', [id]);
  res.json({ success: true, message: 'Vehicle updated successfully', data: updated[0] });
});

module.exports = { listVehicles, createVehicle, updateVehicle };
