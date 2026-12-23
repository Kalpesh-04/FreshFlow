import React, { useEffect, useState, useCallback } from 'react';
import { Bell, BellRing, BellOff, CheckCheck, AlertTriangle, Thermometer, Truck, HeartHandshake, Info, Send, Wifi } from 'lucide-react';
import api, { extractErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { useRealtime } from '../context/RealtimeContext';
import {
  getPushStatus,
  subscribeToPush,
  unsubscribeFromPush,
  sendTestPushNotification,
} from '../utils/pushNotifications';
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
  const { connected, subscribe, setUnreadCount } = useRealtime();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [pushState, setPushState] = useState({ supported: false, permission: 'default', subscribed: false });
  const [pushBusy, setPushBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const url = typeFilter ? `/notifications?type=${typeFilter}` : '/notifications';
      const { data } = await api.get(url);
      const list = data.data.items || [];
      setItems(list);
      if (!typeFilter) {
        setUnreadCount(list.filter((n) => !n.is_read).length);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [typeFilter, setUnreadCount]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    getPushStatus().then(setPushState).catch(() => {});
  }, []);

  // Append live WebSocket notifications immediately
  useEffect(() => {
    return subscribe('notification:new', (notif) => {
      if (!notif) return;
      if (typeFilter && notif.type !== typeFilter) return;
      setItems((prev) => {
        if (prev.some((n) => Number(n.id) === Number(notif.id))) return prev;
        return [notif, ...prev];
      });
    });
  }, [subscribe, typeFilter]);

  const handleEnablePush = async () => {
    setPushBusy(true);
    try {
      await subscribeToPush();
      setPushState(await getPushStatus());
      toast.success('Browser/Mobile push alerts enabled for this device!');
    } catch (err) {
      toast.error(extractErrorMessage(err, err.message));
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePush = async () => {
    setPushBusy(true);
    try {
      await unsubscribeFromPush();
      setPushState(await getPushStatus());
      toast.info('Push alerts disabled for this device.');
    } catch (err) {
      toast.error(extractErrorMessage(err, err.message));
    } finally {
      setPushBusy(false);
    }
  };

  const handleTestPush = async () => {
    setPushBusy(true);
    try {
      const res = await sendTestPushNotification();
      toast.success(res.message || 'Test push notification sent!');
    } catch (err) {
      toast.error(extractErrorMessage(err, err.message));
    } finally {
      setPushBusy(false);
    }
  };

  const markRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setItems((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      setUnreadCount(0);
      toast.success('All notifications marked as read');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-2xl font-bold text-gray-900">Notifications & Alerts</h2>
            {connected && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                <Wifi className="h-3 w-3" /> Live
              </span>
            )}
          </div>
          <p className="text-sm text-gray-500">Cold-chain alerts for expiry, temperature breaches, transport delays, and NGO donations.</p>
        </div>
        <button onClick={markAllRead} className="btn-secondary">
          <CheckCheck className="h-4 w-4" /> Mark All Read
        </button>
      </div>

      {/* Push Notifications Control Card */}
      <div className="card flex flex-wrap items-center justify-between gap-4 border-emerald-200 bg-gradient-to-r from-forest-50/70 to-emerald-50/50 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${pushState.subscribed ? 'bg-emerald-600 text-white' : 'bg-white text-forest-800 border border-forest-200'}`}>
            {pushState.subscribed ? <BellRing className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-900">
              Device Push Notifications {pushState.subscribed ? '— Active' : '— Off'}
            </h3>
            <p className="mt-0.5 text-xs text-gray-600">
              {!pushState.supported
                ? 'Your browser does not support Web Push API (requires modern browser over HTTPS or localhost).'
                : pushState.permission === 'denied'
                  ? 'Notification permission is blocked in browser settings. Enable it to receive live temperature & expiry alerts.'
                  : pushState.subscribed
                    ? 'You will receive instant alerts even when this tab is in the background.'
                    : 'Get instant alerts on this device when temperatures cross safe limits or batches near expiry.'}
            </p>
          </div>
        </div>
        {pushState.supported && pushState.permission !== 'denied' && (
          <div className="flex flex-wrap gap-2">
            {pushState.subscribed ? (
              <>
                <button onClick={handleTestPush} disabled={pushBusy} className="btn-accent text-xs">
                  <Send className="h-3.5 w-3.5" /> Send Test Push
                </button>
                <button onClick={handleDisablePush} disabled={pushBusy} className="btn-secondary text-xs">
                  <BellOff className="h-3.5 w-3.5" /> Disable
                </button>
              </>
            ) : (
              <button onClick={handleEnablePush} disabled={pushBusy} className="btn-primary text-xs">
                <BellRing className="h-3.5 w-3.5" /> Enable Push Alerts
              </button>
            )}
          </div>
        )}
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
