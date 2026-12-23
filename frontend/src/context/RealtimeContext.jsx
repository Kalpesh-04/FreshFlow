import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { getToken } from '../utils/authStorage';
import api from '../api/client';

const RealtimeContext = createContext(null);

function buildWsUrl(queryParams) {
  const customBase = import.meta.env.VITE_WS_URL;
  if (customBase) {
    const base = customBase.replace(/\/$/, '');
    return `${base}?${queryParams}`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws?${queryParams}`;
}

export function RealtimeProvider({ children }) {
  const { isAuthenticated, token } = useAuth();
  const toast = useToast();
  const [connected, setConnected] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [lastAlert, setLastAlert] = useState(null);
  const listenersRef = useRef(new Map());
  const wsRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const attemptRef = useRef(0);

  const subscribe = useCallback((eventType, handler) => {
    if (!listenersRef.current.has(eventType)) {
      listenersRef.current.set(eventType, new Set());
    }
    listenersRef.current.get(eventType).add(handler);
    return () => {
      listenersRef.current.get(eventType)?.delete(handler);
    };
  }, []);

  const emit = useCallback((eventType, payload) => {
    const handlers = listenersRef.current.get(eventType);
    if (!handlers) return;
    handlers.forEach((fn) => {
      try {
        fn(payload);
      } catch {
        // Keep other listeners running
      }
    });
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    if (!getToken()) return;
    try {
      const { data } = await api.get('/notifications?unread_only=true&limit=100');
      setUnreadCount(data?.data?.unread_count || 0);
    } catch {
      // Ignore transient errors
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setConnected(false);
      setUnreadCount(0);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      return undefined;
    }

    refreshUnreadCount();
    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      const activeToken = getToken();
      if (!activeToken) return;

      const ws = new WebSocket(buildWsUrl(`token=${encodeURIComponent(activeToken)}`));
      wsRef.current = ws;

      ws.onopen = () => {
        if (unmounted) {
          ws.close();
          return;
        }
        attemptRef.current = 0;
        setConnected(true);
      };

      ws.onmessage = (event) => {
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }
        if (!msg?.type) return;

        emit(msg.type, msg.data);

        if (msg.type === 'temperature:alert' && msg.data) {
          const item = msg.data;
          setLastAlert(item);
          toast.error(
            `Live Temp Alert: ${item.product_name || item.batch_code || 'Batch'} reached ${item.temperature_c}°C (limit ${item.safe_min_c}°C–${item.safe_max_c}°C)`
          );
        } else if (msg.type === 'notification:new' && msg.data) {
          setUnreadCount((c) => c + 1);
          const n = msg.data;
          if (n.type !== 'temperature_alert') {
            const level = n.severity === 'danger' ? 'error' : n.severity === 'warning' ? 'warning' : n.severity === 'success' ? 'success' : 'info';
            toast[level](n.title);
          }
        }
      };

      ws.onclose = (ev) => {
        setConnected(false);
        if (unmounted || ev.code === 4001) return;
        const delay = Math.min(20000, 1500 * 2 ** Math.min(attemptRef.current, 4));
        attemptRef.current += 1;
        reconnectTimerRef.current = setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      unmounted = true;
      clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [isAuthenticated, token, emit, toast, refreshUnreadCount]);

  return (
    <RealtimeContext.Provider
      value={{
        connected,
        unreadCount,
        setUnreadCount,
        lastAlert,
        refreshUnreadCount,
        subscribe,
      }}
    >
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtime() {
  const ctx = useContext(RealtimeContext);
  if (!ctx) {
    return {
      connected: false,
      unreadCount: 0,
      setUnreadCount: () => {},
      lastAlert: null,
      refreshUnreadCount: () => {},
      subscribe: () => () => {},
    };
  }
  return ctx;
}
