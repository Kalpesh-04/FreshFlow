import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { Line } from 'react-chartjs-2';
import {
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Leaf,
  MapPin,
  Printer,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Thermometer,
  TriangleAlert,
  Truck,
  Warehouse,
  Wifi,
} from 'lucide-react';
import api, { extractErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import PublicHeader from '../components/PublicHeader';
import PublicFooter from '../components/PublicFooter';
import SeoHead from '../components/SeoHead';

function buildPublicWsUrl(batchCode) {
  const customBase = import.meta.env.VITE_WS_URL;
  const query = `track=${encodeURIComponent(batchCode)}`;
  if (customBase) return `${customBase.replace(/\/$/, '')}?${query}`;
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws?${query}`;
}

export default function TrackBatchPage() {
  const { batchCode } = useParams();
  const toast = useToast();
  const [batch, setBatch] = useState(null);
  const [qr, setQr] = useState('');
  const [error, setError] = useState('');
  const [wsLive, setWsLive] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const { data } = await api.get(`/public/track/${encodeURIComponent(batchCode || '')}`);
        if (!active) return;
        setBatch(data.data);
        const url = `${window.location.origin}/track/${encodeURIComponent(data.data.batch_code)}`;
        const qrDataUrl = await QRCode.toDataURL(url, {
          width: 320,
          margin: 2,
          color: { dark: '#063b36', light: '#ffffff' },
        });
        if (active) setQr(qrDataUrl);
      } catch (err) {
        if (active) setError(extractErrorMessage(err, 'This batch passport could not be found.'));
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [batchCode]);

  // Public read-only live WebSocket subscription for temperature updates
  useEffect(() => {
    if (!batch?.batch_code) return undefined;
    let ws;
    let unmounted = false;

    try {
      ws = new WebSocket(buildPublicWsUrl(batch.batch_code));
      ws.onopen = () => {
        if (!unmounted) setWsLive(true);
      };
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'track:temperature' && msg.data) {
            const reading = msg.data;
            setBatch((prev) => {
              if (!prev) return prev;
              const nextHistory = [...(prev.temperature_history || []), reading].slice(-30);
              const safe =
                reading.temperature_c >= prev.required_min_temp_c &&
                reading.temperature_c <= prev.required_max_temp_c;
              return {
                ...prev,
                current_temp_c: reading.temperature_c,
                temperature_safe: safe,
                temperature_status: safe ? 'Within safe range' : 'Temperature review required',
                temperature_history: nextHistory,
                temperature_summary: {
                  ...prev.temperature_summary,
                  total_readings: (prev.temperature_summary?.total_readings || 0) + 1,
                  violation_count:
                    (prev.temperature_summary?.violation_count || 0) + (reading.is_violation ? 1 : 0),
                },
              };
            });
          }
        } catch {
          // Ignore malformed WS message
        }
      };
      ws.onclose = () => {
        if (!unmounted) setWsLive(false);
      };
    } catch {
      setWsLive(false);
    }

    return () => {
      unmounted = true;
      if (ws) ws.close();
    };
  }, [batch?.batch_code]);

  const handleCopyLink = async () => {
    const url = `${window.location.origin}/track/${encodeURIComponent(batch.batch_code)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Passport link copied!');
    } catch {
      toast.info(url);
    }
  };

  const handleDownloadQr = () => {
    if (!qr) return;
    const link = document.createElement('a');
    link.href = qr;
    link.download = `FreshFlow-${batch.batch_code}-QR.png`;
    link.click();
  };

  const expired = batch?.status === 'expired';
  const latestScan = batch?.ai_scans?.[0] || null;
  const tempHistory = batch?.temperature_history || [];
  const rec = batch?.ai_recommendation;

  const chartData = {
    labels: tempHistory.map((l) =>
      new Date(l.recorded_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    ),
    datasets: [
      {
        label: 'Observed Temp (°C)',
        data: tempHistory.map((l) => Number(l.temperature_c)),
        borderColor: '#047857',
        backgroundColor: 'rgba(16, 185, 129, 0.12)',
        pointBackgroundColor: tempHistory.map((l) => (l.is_violation ? '#ef4444' : '#10b981')),
        pointRadius: 4,
        tension: 0.35,
        fill: true,
      },
      {
        label: 'Max Safe Limit (°C)',
        data: tempHistory.map(() => Number(batch?.required_max_temp_c ?? 8)),
        borderColor: '#f97316',
        borderDash: [5, 5],
        pointRadius: 0,
        fill: false,
      },
      {
        label: 'Min Safe Limit (°C)',
        data: tempHistory.map(() => Number(batch?.required_min_temp_c ?? 0)),
        borderColor: '#0284c7',
        borderDash: [5, 5],
        pointRadius: 0,
        fill: false,
      },
    ],
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <SeoHead
        title={batch ? `${batch.product_name} QR Passport` : 'Batch Traceability Passport'}
        description="Public FreshFlow cold-chain batch traceability passport with origin, temperature history, AI quality scan, and journey timeline."
      />
      <PublicHeader />

      <main className="px-4 pb-20 pt-28 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl">
          {error ? (
            <div className="card mx-auto max-w-xl p-8 text-center">
              <TriangleAlert className="mx-auto h-12 w-12 text-amber-500" />
              <h1 className="mt-4 text-2xl font-bold">Batch not found</h1>
              <p className="mt-2 text-sm text-gray-500">{error}</p>
              <Link to="/" className="btn-primary mt-6">
                Back to FreshFlow
              </Link>
            </div>
          ) : !batch ? (
            <div className="card mx-auto max-w-xl p-8 text-center">
              <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600" />
              <p className="mt-4 text-sm text-gray-500">Loading traceability passport...</p>
            </div>
          ) : (
            <>
              {/* Hero Header */}
              <div className="text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-forest-900 text-emerald-300 shadow-lg">
                  <Leaf className="h-7 w-7" />
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-800">
                    <ShieldCheck className="h-3.5 w-3.5" /> Verified QR Traceability Passport
                  </span>
                  {wsLive && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-1 text-xs font-bold text-sky-700">
                      <Wifi className="h-3 w-3" /> Live Temp Feed
                    </span>
                  )}
                </div>
                <h1 className="mt-3 text-3xl font-extrabold text-gray-900 sm:text-4xl">
                  {batch.product_name}
                </h1>
                <p className="mt-1 text-sm text-gray-500">
                  Batch ID <span className="font-bold text-gray-900">{batch.batch_code}</span> •{' '}
                  <span className="capitalize">{batch.product_category?.replace(/_/g, ' ')}</span>
                </p>
              </div>

              {/* Top Summary + QR Panel */}
              <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_290px]">
                <section className="card p-6 sm:p-7 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
                    <div className="flex items-center gap-3">
                      {batch.image_url && (
                        <img
                          src={batch.image_url}
                          alt={batch.product_name}
                          className="h-14 w-14 rounded-xl object-cover border border-gray-200"
                        />
                      )}
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Origin Partner</p>
                        <p className="font-bold text-gray-900">{batch.origin_name}</p>
                        <p className="flex items-center gap-1 text-xs text-gray-500">
                          <MapPin className="h-3.5 w-3.5" /> {batch.origin_region}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${
                        expired
                          ? 'bg-red-100 text-red-700'
                          : batch.temperature_safe
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      {batch.status?.replace(/_/g, ' ')}
                    </span>
                  </div>

                  {/* Key Traceability Cards */}
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl bg-gray-50 p-3.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Harvest Date</p>
                      <p className="mt-1 font-bold text-gray-900">{String(batch.harvest_date).slice(0, 10)}</p>
                    </div>
                    <div className="rounded-xl bg-gray-50 p-3.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Expiry Date</p>
                      <p className={`mt-1 font-bold ${expired ? 'text-red-600' : 'text-gray-900'}`}>
                        {String(batch.expiry_date).slice(0, 10)}
                      </p>
                      {batch.days_to_expiry !== null && (
                        <p className="text-[11px] text-gray-500">
                          {batch.days_to_expiry < 0 ? 'Expired' : `${batch.days_to_expiry} day(s) left`}
                        </p>
                      )}
                    </div>
                    <div className={`rounded-xl p-3.5 ${batch.temperature_safe ? 'bg-emerald-50' : 'bg-red-50'}`}>
                      <div className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${batch.temperature_safe ? 'text-emerald-700' : 'text-red-700'}`}>
                        <Thermometer className="h-3.5 w-3.5" /> Current Temp
                      </div>
                      <p className={`mt-1 text-lg font-extrabold ${batch.temperature_safe ? 'text-emerald-900' : 'text-red-900'}`}>
                        {batch.current_temp_c !== null ? `${batch.current_temp_c}°C` : '—'}
                      </p>
                      <p className="text-[11px] text-gray-600">
                        Safe {batch.required_min_temp_c}°C–{batch.required_max_temp_c}°C
                      </p>
                    </div>
                    <div className="rounded-xl bg-forest-50 p-3.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-forest-700">Freshness Index</p>
                      <p className="mt-1 text-lg font-extrabold text-forest-900">
                        {Math.round(batch.freshness_score)}%
                      </p>
                      <p className="text-[11px] capitalize text-forest-700">
                        Risk: {batch.risk_level?.replace(/_/g, ' ')}
                      </p>
                    </div>
                  </div>

                  {/* Warehouse Info */}
                  <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-white p-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-forest-100 text-forest-800">
                      <Warehouse className="h-5 w-5" />
                    </div>
                    <div className="flex-1 min-w-[200px]">
                      <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Current Cold Storage</p>
                      <p className="font-bold text-gray-900">
                        {batch.warehouse
                          ? `${batch.warehouse.name} (${batch.warehouse.city})`
                          : 'Awaiting Warehouse Intake'}
                      </p>
                      <p className="text-xs text-gray-500">
                        {batch.warehouse?.storage_location
                          ? `Bay: ${batch.warehouse.storage_location} • Code: ${batch.warehouse.code}`
                          : 'Storage details will appear once received.'}
                      </p>
                    </div>
                    <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold capitalize text-gray-700">
                      Hygiene: {batch.hygiene_status}
                    </span>
                  </div>

                  {/* Smart AI Recommendation */}
                  {rec && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-800">
                        <Sparkles className="h-4 w-4" /> AI Handling Recommendation
                      </div>
                      <p className="mt-1 text-base font-extrabold text-gray-900">{rec.headline}</p>
                      {rec.gujarati_hint && (
                        <p className="mt-0.5 text-sm font-medium text-emerald-900">{rec.gujarati_hint}</p>
                      )}
                    </div>
                  )}
                </section>

                {/* QR Download Card */}
                <aside className="card flex flex-col items-center p-6 text-center h-fit">
                  <p className="text-sm font-bold text-gray-900">Scan to Verify Passport</p>
                  {qr && (
                    <img
                      src={qr}
                      alt={`QR code for ${batch.batch_code}`}
                      className="mt-4 h-52 w-52 rounded-xl border border-gray-200 bg-white p-2 shadow-sm"
                    />
                  )}
                  <p className="mt-3 break-all text-xs font-semibold text-gray-600">{batch.batch_code}</p>
                  <div className="mt-5 grid w-full gap-2 no-print">
                    <button onClick={handleDownloadQr} className="btn-primary w-full text-xs">
                      <Download className="h-4 w-4" /> Download QR (PNG)
                    </button>
                    <button onClick={handleCopyLink} className="btn-secondary w-full text-xs">
                      <Copy className="h-4 w-4" /> Copy Share Link
                    </button>
                    <button onClick={() => window.print()} className="btn-secondary w-full text-xs">
                      <Printer className="h-4 w-4" /> Print Passport
                    </button>
                  </div>
                </aside>
              </div>

              {/* 5-Stage Journey Timeline */}
              <section className="card mt-6 p-6">
                <h2 className="text-lg font-bold text-gray-900">Farm-to-Table Journey</h2>
                <div className="mt-5 grid gap-4 md:grid-cols-5">
                  {(batch.journey_stages || []).map((stage, idx) => (
                    <div
                      key={stage.key}
                      className={`rounded-xl border p-4 ${
                        stage.completed
                          ? 'border-emerald-200 bg-emerald-50/50'
                          : 'border-gray-200 bg-gray-50/60'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold text-gray-400">STEP {idx + 1}</span>
                        {stage.completed ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Clock className="h-4 w-4 text-gray-400" />
                        )}
                      </div>
                      <p className="mt-2 text-sm font-bold text-gray-900">{stage.label}</p>
                      <p className="mt-1 text-xs text-gray-600">{stage.detail}</p>
                      {stage.timestamp && (
                        <p className="mt-2 text-[10px] text-gray-400">
                          {new Date(stage.timestamp).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              {/* Cold-Chain Temperature History Chart */}
              <section className="card mt-6 p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900">
                      <Thermometer className="h-5 w-5 text-emerald-700" /> Cold-Chain Temperature History
                    </h2>
                    <p className="text-xs text-gray-500">
                      {batch.temperature_summary?.total_readings || 0} reading(s) recorded •{' '}
                      {batch.temperature_summary?.violation_count || 0} violation(s)
                      {batch.temperature_summary?.avg_temp_c !== null &&
                        ` • Avg ${batch.temperature_summary.avg_temp_c}°C`}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      batch.temperature_summary?.violation_count > 0
                        ? 'bg-red-100 text-red-700'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {batch.temperature_status}
                  </span>
                </div>
                {tempHistory.length === 0 ? (
                  <p className="mt-6 text-center text-sm text-gray-400">
                    No temperature sensor readings logged for this batch yet.
                  </p>
                ) : (
                  <div className="mt-5 h-[260px]">
                    <Line
                      data={chartData}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { position: 'top' } },
                      }}
                    />
                  </div>
                )}
              </section>

              {/* Transport & Latest AI Scan Grid */}
              <div className="mt-6 grid gap-6 md:grid-cols-2">
                <section className="card p-6">
                  <h2 className="flex items-center gap-2 text-base font-bold text-gray-900">
                    <Truck className="h-5 w-5 text-forest-700" /> Transport History
                  </h2>
                  {(batch.transport_timeline || []).length === 0 ? (
                    <p className="mt-4 text-sm text-gray-400">No transport orders recorded yet.</p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {batch.transport_timeline.map((t) => (
                        <div key={t.order_code} className="rounded-xl border border-gray-200 p-3.5 text-sm">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-gray-900">{t.order_code}</span>
                            <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-gray-700">
                              {t.status?.replace(/_/g, ' ')}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-gray-600">
                            {t.origin} → {t.destination}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-gray-500">
                            {t.current_temp_c !== null && <span>Temp: {t.current_temp_c}°C</span>}
                            {Number(t.delay_hours) > 0 && (
                              <span className="font-semibold text-amber-700">Delay: +{t.delay_hours}h</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="card p-6">
                  <h2 className="flex items-center gap-2 text-base font-bold text-gray-900">
                    <ScanLine className="h-5 w-5 text-emerald-700" /> Latest AI Quality Scan
                  </h2>
                  {latestScan ? (
                    <div className="mt-4 flex gap-4">
                      {latestScan.image_url && (
                        <img
                          src={latestScan.image_url}
                          alt={latestScan.produce_name}
                          className="h-24 w-24 shrink-0 rounded-xl object-cover border border-gray-200"
                        />
                      )}
                      <div className="text-sm">
                        <p className="font-bold text-gray-900">
                          {latestScan.grade} — {Math.round(latestScan.freshness_score)}% Fresh
                        </p>
                        <p className="mt-1 text-xs text-gray-600">{latestScan.defect_classification}</p>
                        <p className="mt-2 text-xs text-gray-500">
                          Shelf life est: <strong>{latestScan.estimated_shelf_life_days} day(s)</strong> • Engine:{' '}
                          {latestScan.ai_engine}
                        </p>
                        <p className="mt-1 text-[11px] text-gray-400">
                          Scanned {new Date(latestScan.created_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 rounded-xl border border-dashed border-gray-200 bg-gray-50 p-4 text-sm text-gray-500">
                      <p>No AI camera scan linked to this batch yet.</p>
                      <Link
                        to={`/scan?batch=${encodeURIComponent(batch.batch_code)}`}
                        className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:underline no-print"
                      >
                        <ScanLine className="h-3.5 w-3.5" /> Scan this batch now
                      </Link>
                    </div>
                  )}
                </section>
              </div>

              <div className="mt-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <p>
                  This public traceability passport verifies food origin, cold-chain temperature logs, and quality status while protecting private contact details and commercial pricing.
                </p>
              </div>
            </>
          )}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
