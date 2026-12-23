import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { CheckCircle2, Leaf, ShieldCheck, Thermometer, TriangleAlert } from 'lucide-react';
import api, { extractErrorMessage } from '../api/client';
import PublicHeader from '../components/PublicHeader';
import PublicFooter from '../components/PublicFooter';
import SeoHead from '../components/SeoHead';

export default function TrackBatchPage() {
  const { batchCode } = useParams();
  const [batch, setBatch] = useState(null);
  const [qr, setQr] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const { data } = await api.get(`/public/track/${encodeURIComponent(batchCode || '')}`);
        if (!active) return;
        setBatch(data.data);
        const url = `${window.location.origin}/track/${encodeURIComponent(data.data.batch_code)}`;
        setQr(await QRCode.toDataURL(url, { width: 220, margin: 2, color: { dark: '#063b36', light: '#ffffff' } }));
      } catch (err) {
        if (active) setError(extractErrorMessage(err, 'This batch passport could not be found.'));
      }
    };
    load();
    return () => { active = false; };
  }, [batchCode]);

  const expired = batch?.status === 'expired';
  const statusGood = !expired && ['accepted', 'in_storage', 'available'].includes(batch?.status);

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <SeoHead title={batch ? `${batch.product_name} Batch Passport` : 'Batch Passport'} description="Public FreshFlow cold-chain batch traceability passport." />
      <PublicHeader />
      <main className="px-4 pb-20 pt-28 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl">
          {error ? (
            <div className="card mx-auto max-w-xl p-8 text-center"><TriangleAlert className="mx-auto h-12 w-12 text-amber-500" /><h1 className="mt-4 text-2xl font-bold">Batch not found</h1><p className="mt-2 text-sm text-gray-500">{error}</p><Link to="/" className="btn-primary mt-6">Back to FreshFlow</Link></div>
          ) : !batch ? (
            <div className="card mx-auto max-w-xl p-8 text-center"><div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600" /><p className="mt-4 text-sm text-gray-500">Loading batch passport...</p></div>
          ) : (
            <>
              <div className="text-center"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-forest-900 text-emerald-300 shadow-lg"><Leaf className="h-7 w-7" /></div><p className="mt-5 text-xs font-bold uppercase tracking-[.2em] text-emerald-700">FreshFlow Traceability Passport</p><h1 className="mt-2 text-3xl font-extrabold text-gray-900 sm:text-4xl">{batch.product_name}</h1><p className="mt-2 text-sm text-gray-500">Public verification for batch <span className="font-bold text-gray-800">{batch.batch_code}</span></p></div>
              <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_260px]">
                <section className="card p-6 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-5"><div><p className="text-xs font-bold uppercase tracking-wider text-gray-500">Product category</p><p className="mt-1 font-semibold capitalize">{batch.product_category?.replace(/_/g, ' ')}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${expired ? 'bg-red-100 text-red-700' : statusGood ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{batch.status?.replace(/_/g, ' ')}</span></div>
                  <div className="mt-6 grid gap-5 sm:grid-cols-2"><div><p className="text-xs font-bold uppercase tracking-wider text-gray-500">Harvest date</p><p className="mt-1 font-semibold">{String(batch.harvest_date).slice(0, 10)}</p></div><div><p className="text-xs font-bold uppercase tracking-wider text-gray-500">Expiry date</p><p className={`mt-1 font-semibold ${expired ? 'text-red-600' : ''}`}>{String(batch.expiry_date).slice(0, 10)}</p></div><div className="rounded-xl bg-emerald-50 p-4"><div className="flex items-center gap-2 text-emerald-700"><Thermometer className="h-4 w-4" /><span className="text-xs font-bold uppercase tracking-wider">Cold-chain status</span></div><p className="mt-2 font-bold text-emerald-900">{batch.temperature_status}</p></div><div className="rounded-xl bg-forest-50 p-4"><div className="flex items-center gap-2 text-forest-700"><ShieldCheck className="h-4 w-4" /><span className="text-xs font-bold uppercase tracking-wider">Freshness risk</span></div><p className="mt-2 font-bold capitalize text-forest-900">{batch.risk_level?.replace(/_/g, ' ') || 'Under review'}</p></div></div>
                  <div className="mt-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm text-emerald-900"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /><p>This passport shares only safe traceability information. Private supplier, quantity and warehouse details are protected.</p></div>
                </section>
                <aside className="card flex flex-col items-center p-6 text-center"><p className="text-sm font-bold text-gray-900">Scan to verify</p>{qr && <img src={qr} alt={`QR code for ${batch.batch_code}`} className="mt-4 h-48 w-48 rounded-xl border border-gray-100 p-2" />}<p className="mt-3 break-all text-xs text-gray-500">{batch.batch_code}</p></aside>
              </div>
            </>
          )}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
