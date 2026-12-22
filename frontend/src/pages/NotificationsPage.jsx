import React, { useEffect, useState, useCallback } from 'react';
import { Bell, CheckCheck, AlertTriangle, Thermometer, Truck, HeartHandshake, Info } from 'lucide-react';
import api, { extractErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import { formatLabel } from '../components/StatusBadge';

const TYPE_ICONS = {
  temperature_alert: Thermometer,
  near_expiry: AlertTriangle,
  high_risk: AlertTriangle,
  delivery_delay: Truck,
  donation_request: HeartHandshake,
  donation_completed: HeartHandshake,
  system: Info,
};

const SEVERITY_COLORS = {
  danger: 'bg-red-100 text-red-700',
  warning: 'bg-orange-100 text-orange-700',
  success: 'bg-emerald-100 text-emerald-700',
  info: 'bg-sky-100 text-sky-700',
};

export default function NotificationsPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const url = typeFilter ? `/notifications?type=${typeFilter}` : '/notifications';
      const { data } = await api.get(url);
      setItems(data.data.items || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [typeFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setItems((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      toast.success('All notifications marked as read');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Notifications & Alerts</h2>
          <p className="text-sm text-gray-500">Cold-chain alerts for expiry, temperature breaches, transport delays, and NGO donations.</p>
        </div>
        <button onClick={markAllRead} className="btn-secondary">
          <CheckCheck className="h-4 w-4" /> Mark All Read
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { key: '', label: 'All' },
          { key: 'near_expiry', label: 'Near Expiry' },
          { key: 'temperature_alert', label: 'Temp Alerts' },
          { key: 'delivery_delay', label: 'Delays' },
          { key: 'high_risk', label: 'High Risk' },
          { key: 'donation_request', label: 'Donation Requests' },
          { key: 'donation_completed', label: 'Donated' },
        ].map((f) => (
          <button
            key={f.key}
            onClick={() => setTypeFilter(f.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              typeFilter === f.key ? 'bg-forest-800 text-white' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {loading ? (
        <LoadingSpinner />
      ) : items.length === 0 ? (
        <EmptyState title="No notifications found" description="You're all caught up on cold-chain alerts." />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => {
            const Icon = TYPE_ICONS[n.type] || Bell;
            return (
              <div
                key={n.id}
                className={`card flex items-start gap-4 p-4 transition ${!n.is_read ? 'border-l-4 border-l-forest-700 bg-forest-50/30' : ''}`}
              >
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${SEVERITY_COLORS[n.severity] || SEVERITY_COLORS.info}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className={`text-sm ${!n.is_read ? 'font-bold text-gray-900' : 'font-medium text-gray-700'}`}>
                      {n.title}
                    </h4>
                    <span className="text-[11px] text-gray-400">{new Date(n.created_at).toLocaleString()}</span>
                  </div>
                  <p className="mt-1 text-xs text-gray-600">{n.message}</p>
                  <div className="mt-2 flex items-center gap-3 text-[11px] text-gray-500">
                    <span className="rounded bg-gray-100 px-2 py-0.5 font-medium">{formatLabel(n.type)}</span>
                    {!n.is_read && (
                      <button onClick={() => markRead(n.id)} className="font-semibold text-forest-800 hover:underline">
                        Mark as read
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
