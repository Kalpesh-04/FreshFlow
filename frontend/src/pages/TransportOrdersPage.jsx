import React, { useEffect, useState, useCallback } from 'react';
import { Truck, Plus, Thermometer, Clock } from 'lucide-react';
import api, { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge, { RiskBadge } from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import Modal from '../components/Modal';

export default function TransportOrdersPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [orders, setOrders] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [vehicleModal, setVehicleModal] = useState(false);
  const [orderModal, setOrderModal] = useState(false);
  const [statusModal, setStatusModal] = useState(null);

  const [vehicleForm, setVehicleForm] = useState({
    vehicle_number: '',
    vehicle_type: 'Refrigerated Truck',
    driver_name: '',
    driver_phone: '',
    capacity_kg: 3000,
    min_temp_c: 0,
    max_temp_c: 8,
  });

  const nowIso = new Date().toISOString().slice(0, 16);
  const laterIso = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 16);
  const [orderForm, setOrderForm] = useState({
    batch_id: '',
    vehicle_id: '',
    origin: 'Kolar Agro Belt',
    destination: 'North Cold Hub',
    scheduled_pickup: nowIso,
    scheduled_delivery: laterIso,
  });

  const [statusForm, setStatusForm] = useState({ status: 'in_transit', delay_hours: 0, delay_reason: '', current_temp_c: '' });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [oRes, vRes, bRes] = await Promise.all([
        api.get('/transport-orders'),
        api.get('/vehicles'),
        api.get('/batches'),
      ]);
      setOrders(oRes.data.data || []);
      setVehicles(vRes.data.data || []);
      setBatches(bRes.data.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAddVehicle = async (e) => {
    e.preventDefault();
    try {
      await api.post('/vehicles', vehicleForm);
      toast.success('Vehicle added to cold fleet!');
      setVehicleModal(false);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    try {
      await api.post('/transport-orders', orderForm);
      toast.success('Transport order created!');
      setOrderModal(false);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/transport-orders/${statusModal.id}/status`, {
        status: statusForm.status,
        delay_hours: Number(statusForm.delay_hours) || 0,
        delay_reason: statusForm.delay_reason || undefined,
        current_temp_c: statusForm.current_temp_c !== '' ? Number(statusForm.current_temp_c) : undefined,
      });
      toast.success('Transport status updated!');
      setStatusModal(null);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleSimulateTemp = async (orderId, spike = false) => {
    try {
      const { data } = await api.post(`/transport-orders/${orderId}/simulate-temp`, { simulate_spike: spike });
      toast[data.data.is_violation ? 'warning' : 'success'](data.message);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Transport Orders & Fleet</h2>
          <p className="text-sm text-gray-500">Manage refrigerated vehicles, deliveries, delays, and in-transit temperature simulation.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {['transporter', 'admin'].includes(user?.role) && (
            <button onClick={() => setVehicleModal(true)} className="btn-secondary">
              <Plus className="h-4 w-4" /> Add Vehicle
            </button>
          )}
          {['admin', 'warehouse_manager', 'supplier'].includes(user?.role) && (
            <button onClick={() => setOrderModal(true)} className="btn-primary">
              <Plus className="h-4 w-4" /> New Order
            </button>
          )}
        </div>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {/* Fleet Vehicles */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {vehicles.map((v) => (
          <div key={v.id} className="card p-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest-100 text-forest-800">
                  <Truck className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-bold text-gray-900">{v.vehicle_number}</div>
                  <div className="text-xs text-gray-500">{v.vehicle_type}</div>
                </div>
              </div>
              <StatusBadge status={v.status} />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-gray-600">
              <div>Driver: <span className="font-semibold text-gray-900">{v.driver_name}</span></div>
              <div>Phone: <span className="font-semibold text-gray-900">{v.driver_phone}</span></div>
              <div>Capacity: <span className="font-semibold text-gray-900">{v.capacity_kg} kg</span></div>
              <div>Temp: <span className="font-semibold text-forest-800">{v.current_temp_c}°C</span></div>
            </div>
          </div>
        ))}
      </div>

      {/* Transport Orders Table */}
      <div className="card overflow-hidden">
        <div className="border-b border-gray-200 px-5 py-4">
          <h3 className="text-sm font-bold text-gray-900">Assigned Deliveries ({orders.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="table-th">Order / Batch</th>
                <th className="table-th">Route</th>
                <th className="table-th">Vehicle / Driver</th>
                <th className="table-th">Temp</th>
                <th className="table-th">Delay</th>
                <th className="table-th">Status</th>
                <th className="table-th text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-gray-50">
                  <td className="table-td">
                    <div className="font-bold text-gray-900">{o.order_code}</div>
                    <div className="text-xs text-gray-500">{o.product_name} ({o.batch_code})</div>
                    <div className="mt-1"><RiskBadge level={o.risk_level} score={o.risk_score} /></div>
                  </td>
                  <td className="table-td text-xs">
                    <div className="font-semibold text-gray-900">{o.origin}</div>
                    <div className="text-gray-500">→ {o.destination}</div>
                  </td>
                  <td className="table-td text-xs">
                    <div className="font-semibold">{o.vehicle_number || 'Unassigned'}</div>
                    <div className="text-gray-500">{o.driver_name || '—'}</div>
                  </td>
                  <td className="table-td">
                    <span className="font-bold">{o.current_temp_c ?? '—'}°C</span>
                    <div className="text-[11px] text-gray-400">Safe: {o.required_min_temp_c}–{o.required_max_temp_c}°C</div>
                  </td>
                  <td className="table-td">
                    {Number(o.delay_hours) > 0 ? (
                      <div className="text-xs font-semibold text-orange-600 flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" /> {o.delay_hours}h
                      </div>
                    ) : (
                      <span className="text-xs text-emerald-700">On Time</span>
                    )}
                  </td>
                  <td className="table-td"><StatusBadge status={o.status} /></td>
                  <td className="table-td text-right space-x-1.5">
                    {['transporter', 'admin', 'warehouse_manager'].includes(user?.role) && (
                      <>
                        <button
                          onClick={() => handleSimulateTemp(o.id, false)}
                          className="btn-secondary px-2.5 py-1 text-xs"
                          title="Simulate normal transit temp"
                        >
                          <Thermometer className="h-3.5 w-3.5" /> Sim
                        </button>
                        <button
                          onClick={() => {
                            setStatusModal(o);
                            setStatusForm({
                              status: o.status,
                              delay_hours: o.delay_hours || 0,
                              delay_reason: o.delay_reason || '',
                              current_temp_c: o.current_temp_c ?? '',
                            });
                          }}
                          className="btn-primary px-2.5 py-1 text-xs"
                        >
                          Update
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Vehicle Modal */}
      <Modal open={vehicleModal} onClose={() => setVehicleModal(false)} title="Add Vehicle & Driver">
        <form onSubmit={handleAddVehicle} className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Vehicle Number *</label>
            <input required value={vehicleForm.vehicle_number} onChange={(e) => setVehicleForm({ ...vehicleForm, vehicle_number: e.target.value })} className="input-field" placeholder="KA-01-RF-9999" />
          </div>
          <div>
            <label className="label">Type</label>
            <input value={vehicleForm.vehicle_type} onChange={(e) => setVehicleForm({ ...vehicleForm, vehicle_type: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label">Driver Name *</label>
            <input required value={vehicleForm.driver_name} onChange={(e) => setVehicleForm({ ...vehicleForm, driver_name: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label">Driver Phone *</label>
            <input required value={vehicleForm.driver_phone} onChange={(e) => setVehicleForm({ ...vehicleForm, driver_phone: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label">Capacity (kg)</label>
            <input type="number" value={vehicleForm.capacity_kg} onChange={(e) => setVehicleForm({ ...vehicleForm, capacity_kg: e.target.value })} className="input-field" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">Min °C</label>
              <input type="number" value={vehicleForm.min_temp_c} onChange={(e) => setVehicleForm({ ...vehicleForm, min_temp_c: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label">Max °C</label>
              <input type="number" value={vehicleForm.max_temp_c} onChange={(e) => setVehicleForm({ ...vehicleForm, max_temp_c: e.target.value })} className="input-field" />
            </div>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setVehicleModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Vehicle</button>
          </div>
        </form>
      </Modal>

      {/* Create Order Modal */}
      <Modal open={orderModal} onClose={() => setOrderModal(false)} title="Create Transport Order">
        <form onSubmit={handleCreateOrder} className="space-y-3">
          <div>
            <label className="label">Batch *</label>
            <select required value={orderForm.batch_id} onChange={(e) => setOrderForm({ ...orderForm, batch_id: e.target.value })} className="input-field">
              <option value="">Choose batch...</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>{b.product_name} ({b.batch_code})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Vehicle</label>
            <select value={orderForm.vehicle_id} onChange={(e) => setOrderForm({ ...orderForm, vehicle_id: e.target.value })} className="input-field">
              <option value="">Assign later</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>{v.vehicle_number} — {v.driver_name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Origin *</label><input required value={orderForm.origin} onChange={(e) => setOrderForm({ ...orderForm, origin: e.target.value })} className="input-field" /></div>
            <div><label className="label">Destination *</label><input required value={orderForm.destination} onChange={(e) => setOrderForm({ ...orderForm, destination: e.target.value })} className="input-field" /></div>
            <div><label className="label">Scheduled Pickup *</label><input type="datetime-local" required value={orderForm.scheduled_pickup} onChange={(e) => setOrderForm({ ...orderForm, scheduled_pickup: e.target.value })} className="input-field" /></div>
            <div><label className="label">Scheduled Delivery *</label><input type="datetime-local" required value={orderForm.scheduled_delivery} onChange={(e) => setOrderForm({ ...orderForm, scheduled_delivery: e.target.value })} className="input-field" /></div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOrderModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Dispatch Order</button>
          </div>
        </form>
      </Modal>

      {/* Update Status Modal */}
      <Modal open={Boolean(statusModal)} onClose={() => setStatusModal(null)} title={`Update Order ${statusModal?.order_code}`}>
        <form onSubmit={handleUpdateStatus} className="space-y-4">
          <div>
            <label className="label">Delivery Status *</label>
            <select value={statusForm.status} onChange={(e) => setStatusForm({ ...statusForm, status: e.target.value })} className="input-field">
              <option value="assigned">Assigned</option>
              <option value="picked_up">Picked Up</option>
              <option value="in_transit">In Transit</option>
              <option value="delayed">Delayed</option>
              <option value="delivered">Delivered</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Transport Delay (hours)</label>
              <input type="number" step="0.5" min="0" value={statusForm.delay_hours} onChange={(e) => setStatusForm({ ...statusForm, delay_hours: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label">Current Temp (°C)</label>
              <input type="number" step="0.1" value={statusForm.current_temp_c} onChange={(e) => setStatusForm({ ...statusForm, current_temp_c: e.target.value })} className="input-field" />
            </div>
          </div>
          <div>
            <label className="label">Delay Reason / Notes</label>
            <input value={statusForm.delay_reason} onChange={(e) => setStatusForm({ ...statusForm, delay_reason: e.target.value })} className="input-field" placeholder="e.g., Traffic congestion, cooling check" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setStatusModal(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Update</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
