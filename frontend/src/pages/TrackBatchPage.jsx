import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  Copy,
  Download,
  Leaf,
  Printer,
  ShieldCheck,
  Thermometer,
  TriangleAlert,
  Warehouse,
  Wifi,
} from 'lucide-react';
import api, { extractErrorMessage } from '../api/client';
import { buildWsUrl } from '../utils/wsUrl';
import { useToast } from '../context/ToastContext';
import PublicHeader from '../components/PublicHeader';
import PublicFooter from '../components/PublicFooter';
import SeoHead from '../components/SeoHead';

function buildPublicWsUrl(batchCode) {
  return buildWsUrl(`track=${encodeURIComponent(batchCode)}`);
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

  // Public read-only live WebSocket subscription for current temperature updates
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
              const safe =
                reading.temperature_c >= prev.required_min_temp_c &&
                reading.temperature_c <= prev.required_max_temp_c;
              return {
                ...prev,
                current_temp_c: reading.temperature_c,
                temperature_safe: safe,
                temperature_status: safe ? 'Within safe range' : 'Temperature review required',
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

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <SeoHead
        title={batch ? `${batch.product_name} QR Passport` : 'Batch Traceability Passport'}
        description="Public FreshFlow cold-chain batch traceability passport."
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

              {/* Summary + QR Panel */}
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
                        <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Product Category</p>
                        <p className="mt-0.5 font-bold capitalize text-gray-900">
                          {batch.product_category?.replace(/_/g, ' ')}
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

                  <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs text-emerald-900">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <p>
                      This passport shares only safe traceability details. Private supplier, contact, quantity, and commercial details are protected.
                    </p>
                  </div>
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
            </>
          )}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
